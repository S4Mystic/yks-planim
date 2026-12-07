/* ==========================================================================
   LYRICA 4 · Ecoli AI
   Yapay zekâ koçu: Gemini (doğrudan) veya OpenAI uyumlu proxy.
   Anahtarlar yalnızca bu cihazda tutulur; sohbetler hesaba bağlı eşitlenir.
   ========================================================================== */
(function () {
'use strict';

if (!window.Ly) return;
var Ly = window.Ly;

var LS = {
  gemini: 'lyrica_ai_gemini_key',
  proxy: 'lyrica_ai_proxy_key',
  current: 'lyrica_ai_current',
  models: 'lyrica_ai_models_v1',
  mode: 'lyrica_ai_mode',
  migrated: 'lyrica_ai_migrated_v4'
};

var GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta';
var FALLBACK_MODELS = [
  'gemini-4-hydrogen',
  'gemini-4-carbon',
  'gemini-4-neon',
  'gemini-flash-latest',
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
  'gemini-2.5-flash',
  'gemini-2.0-flash'
];
var DEFAULT_MODEL = FALLBACK_MODELS[0];
var MAX_INPUT = 8000;
var MAX_CHAT_MESSAGES = 60;
var MAX_CHATS = 40;
var MAX_CONTEXT = 7800;

var QUICK = [
  { id: 'plan', label: 'Bugünkü plan', icon: 'target', prompt: 'Bugünkü planımı; görevlerimi, odak süremi ve zayıf konularımı dikkate alarak 3 maddelik net bir çalışma planına dönüştür. Saat aralığı öner.' },
  { id: 'weak', label: 'Zayıf konular', icon: 'alert', prompt: 'Son denemelerim ve hata defterime göre en zayıf 3 konumu seç. Her biri için bugün yapabileceğim 20 dakikalık çalışma adımı ver.' },
  { id: 'exam', label: 'Deneme analizi', icon: 'chart', prompt: 'Son denememi analiz et. Netlerimi, ders bazındaki zayıflığımı ve bir sonraki denemede hedeflemem gereken neti yorumla.' },
  { id: 'report', label: 'Haftalık rapor', icon: 'calendar', prompt: 'Son 7 günümün haftalık koç raporunu çıkar: 3 güçlü yön, 3 gelişim alanı ve gelecek hafta için madde madde plan.' },
  { id: 'quiz', label: 'Quiz', icon: 'cards', prompt: 'Bana bugünkü konularımdan 5 soruluk kısa bir quiz hazırla. Soruları numaralı ver; cevap anahtarını en sonda göster.' }
];

var MODE_TEXT = {
  normal: '',
  quiz: 'Şu an QUIZ modundasın. Kullanıcının mevcut konularına göre kısa, çözülebilir sorular hazırla. Soruları numaralandır; cevapları ve kısa çözümleri en sonda ver. Kullanıcı cevap vermeden çözümü açıklama.',
  explain: 'Şu an ANLAT modundasın. Konuyu sıfırdan, basit bir örnekle ve adım adım anlat. Gereksiz süsleme yapma; sonunda 3 maddelik özet ve 1 küçük kontrol sorusu ekle.'
};

var A = {
  bound: false,
  prepared: false,
  open: false,
  busy: false,
  abort: null,
  view: 'chat',
  draft: '',
  pendingPrompt: '',
  pendingImage: null,
  currentId: localStorage.getItem(LS.current) || '',
  mode: localStorage.getItem(LS.mode) || 'normal',
  models: [],
  modelsAt: 0,
  discovering: null,
  recognition: null,
  recording: false,
  streamingIndex: -1,
  streamEl: null,
  streamText: '',
  streamSources: [],
  lastUserText: '',
  saveTimer: 0
};
if (!MODE_TEXT[A.mode]) A.mode = 'normal';

/* ---------- Küçük yardımcılar ---------- */
function $(sel, root) { return (root || document).querySelector(sel); }
function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
function now() { return Date.now(); }
function str(v) { return v == null ? '' : String(v); }
function cut(s, n) { s = str(s); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
function readLS(k, fb) { try { var v = localStorage.getItem(k); return v == null ? fb : v; } catch (e) { return fb; } }
function writeLS(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
function readJSON(k, fb) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? fb : v; } catch (e) { return fb; } }
function writeJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
function escapeHtml(s) { return Ly.esc(s); }

function cfg() {
  if (!Ly.state.aiAyar || typeof Ly.state.aiAyar !== 'object') Ly.state.aiAyar = {};
  return Ly.state.aiAyar;
}
function geminiKey() { return str(readLS(LS.gemini, '')).trim(); }
function proxyKey() { return str(readLS(LS.proxy, '')).trim(); }
function provider() { return cfg().provider === 'proxy' ? 'proxy' : 'gemini'; }
function proxyUrl() { return str(cfg().proxyUrl || '').trim(); }
function selectedModel() { return str(cfg().model || '').trim() || DEFAULT_MODEL; }
function hasConfig() { return provider() === 'proxy' ? !!proxyUrl() : !!geminiKey(); }
function keyMask(k) {
  k = str(k);
  if (!k) return 'Tanımlı değil';
  if (k.length <= 8) return '••••••••';
  return k.slice(0, 4) + '••••••••' + k.slice(-4);
}
function touchCfg() { cfg().u = now(); }
function persistChatsSoon() {
  if (A.saveTimer) return;
  A.saveTimer = setTimeout(function () {
    A.saveTimer = 0;
    if (!Ly.state) return;
    try { Ly.save({ silent: true }); } catch (e) {}
  }, 1600);
}

/* ---------- Eski verileri bir kez taşı ---------- */
function migrateLegacy() {
  if (readLS(LS.migrated, '') === '1') return;
  var oldKey = readLS('dodo_api_anahtari', '');
  if (oldKey && !geminiKey()) writeLS(LS.gemini, oldKey);
  var oldNv = readLS('dodo_nvidia_anahtari', '');
  if (oldNv && !proxyKey()) writeLS(LS.proxy, oldNv);
  var ayar = readJSON('dodo_ayar', null);
  if (ayar && typeof ayar === 'object') {
    var c = cfg();
    if (!c.model && (ayar.geminiModel || ayar.model)) c.model = str(ayar.geminiModel || ayar.model);
    if (!c.proxyUrl && ayar.nvidiaUrl && !/integrate\.api\.nvidia\.com/i.test(str(ayar.nvidiaUrl))) c.proxyUrl = str(ayar.nvidiaUrl);
    if (!c.grounding && ayar.grounding === true) c.grounding = true;
    if (ayar.kisisel === false) c.kisisel = false;
    if (ayar.ton) c.ton = str(ayar.ton);
    if (ayar.nvidiaUrl && !c.provider) c.provider = 'proxy';
  }
  var eskiSohbet = readJSON('dodo_sohbet', null);
  if (Array.isArray(eskiSohbet) && eskiSohbet.length && !(Ly.state.aiChats || []).length) {
    var msgs = eskiSohbet.slice(-60).map(function (m) {
      return {
        r: m.r === 'user' ? 'user' : 'ai',
        t: str(m.g || m.t || m.text || ''),
        z: +m.z || +m.u || 0,
        foto: safeImageSrc(m.fotoUrl || '')
      };
    }).filter(function (m) { return m.t || m.foto; });
    if (msgs.length) {
      var created = msgs[0] && msgs[0].z ? msgs[0].z : now();
      Ly.state.aiChats = Ly.state.aiChats || [];
      Ly.state.aiChats.unshift({
        id: 'chat_' + Ly.uid(),
        baslik: chatTitle(msgs.filter(function (m) { return m.r === 'user'; })[0] ? msgs.filter(function (m) { return m.r === 'user'; })[0].t : 'Eski sohbet'),
        mesajlar: msgs,
        pinned: false,
        olusturma: created,
        guncelleme: msgs[msgs.length - 1].z || created
      });
    }
  }
  writeLS(LS.migrated, '1');
}

/* ---------- Sohbetler ---------- */
function chats() { return Array.isArray(Ly.state && Ly.state.aiChats) ? Ly.state.aiChats : []; }
function getChat(id) { return chats().filter(function (c) { return c && c.id === id; })[0] || null; }
function sortChats(list) {
  return (list || []).slice().sort(function (a, b) {
    if (!!b.pinned !== !!a.pinned) return b.pinned ? 1 : -1;
    return (+b.guncelleme || +b.u || 0) - (+a.guncelleme || +a.u || 0);
  });
}
function currentChat() {
  if (A.currentId) {
    var c = getChat(A.currentId);
    if (c) return c;
  }
  return null;
}
function latestChat() { return sortChats(chats())[0] || null; }
function chatTitle(text) {
  var t = str(text).replace(/\s+/g, ' ').replace(/[#*_>`]/g, '').trim();
  if (!t) return 'Yeni sohbet';
  return cut(t, 52);
}
function normalizeMessages(c) {
  if (!c || !Array.isArray(c.mesajlar)) return [];
  return c.mesajlar.filter(function (m) {
    return m && (m.r === 'user' || m.r === 'ai' || m.r === 'system') && (m.t || m.foto || m.hata);
  });
}
function ensureChat(firstText) {
  var c = currentChat();
  if (c) return c;
  if (!Ly.state) return null;
  Ly.state.aiChats = Ly.state.aiChats || [];
  c = {
    id: 'chat_' + Ly.uid(),
    baslik: chatTitle(firstText) || 'Yeni sohbet',
    mesajlar: [],
    pinned: false,
    olusturma: now(),
    guncelleme: now()
  };
  Ly.state.aiChats.unshift(c);
  A.currentId = c.id;
  writeLS(LS.current, c.id);
  trimChats();
  return c;
}
function trimChats() {
  var list = chats();
  if (list.length <= MAX_CHATS) return;
  var keep = list.filter(function (c) { return c.pinned; });
  var rest = list.filter(function (c) { return !c.pinned; })
    .sort(function (a, b) { return (+b.guncelleme || 0) - (+a.guncelleme || 0); });
  keep = keep.concat(rest.slice(0, Math.max(0, MAX_CHATS - keep.length)));
  Ly.state.aiChats = keep;
}
function touchChat(c) {
  if (!c) return;
  c.guncelleme = now();
  c.baslik = c.baslik || chatTitle((normalizeMessages(c).filter(function (m) { return m.r === 'user'; })[0] || {}).t);
  trimChats();
  persistChatsSoon();
}
function setCurrent(id) {
  A.currentId = id || '';
  if (id) writeLS(LS.current, id); else writeLS(LS.current, null);
}
function newChat() {
  stopSpeech();
  A.view = 'chat';
  A.draft = '';
  setCurrent('');
  A.pendingPrompt = '';
  renderPanel();
  focusComposer();
}

/* ---------- Güvenli görsel kaynağı ---------- */
function safeImageSrc(src) {
  var s = str(src).trim();
  if (/^data:image\/(?:jpeg|jpg|png|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(s)) return s;
  if (/^blob:https?:/i.test(s)) return s;
  return '';
}

/* ---------- Bağlam ---------- */
function buildContext() {
  var S = Ly.state;
  var c = cfg();
  var out = [];
  function add(s) { if (s) out.push(s); }
  add('BUGÜN');
  add('Tarih: ' + Ly.fmtDate(Ly.today()) + ' (' + Ly.dayName(Ly.today()) + '), saat dilimi: ' + (Intl.DateTimeFormat().resolvedOptions().timeZone || 'yerel') + '.');
  add('YKS 2027 sınavına kalan gün: ' + Math.max(0, Ly.examCountdown()) + '.');
  if (c.kisisel !== false) {
    var p = S.profil || {};
    add('KULLANICI');
    add('Ad: ' + (p.ad || 'belirtilmedi') + ' · Alan: ' + (p.alan || 'SAY') + ' · Hedef: ' + (p.universite || 'Tıp Fakültesi') + ' / ' + (p.bolum || 'Tıp') + (p.hedefSiralama ? ' · ilk ' + p.hedefSiralama : '') + '.');
    add('Hedef netler: TYT ' + (p.tytHedef || '—') + ' · AYT ' + (p.aytHedef || '—') + ' · Günlük hedef: ' + (p.gunlukDakikaHedef || 240) + ' dk, ' + (p.gunlukVideoHedef || 2) + ' video.');
    if (p.motto) add('Motto: ' + p.motto);

    var tasks = Ly.taskToday ? Ly.taskToday() : [];
    var stats = Ly.todayTasks ? Ly.todayTasks() : { done: 0, total: tasks.length };
    add('BUGÜNKÜ DURUM');
    add('Bugünkü görev: ' + (stats.done || 0) + '/' + (stats.total || 0) + ' tamam. Odak: ' + (Ly.todayMinutes ? Ly.todayMinutes() : 0) + ' dk. Seri: ' + (Ly.streak ? Ly.streak() : 0) + ' gün.');
    if (tasks.length) {
      add('Bugünün görevleri: ' + tasks.slice(0, 12).map(function (g) {
        return (g.bitti ? '[x] ' : '[ ] ') + cut(g.metin, 90);
      }).join(' | '));
    }
    var active = (S.kaynaklar || []).filter(function (k) { return k.s !== 1; }).slice(0, 5);
    if (active.length) {
      add('KAYNAKLAR');
      active.forEach(function (k) {
        var pr = Ly.sourceProgress ? Ly.sourceProgress(k) : { pct: 0, done: 0, total: 0 };
        add('- ' + cut(k.ad, 80) + ' (' + (k.ders || '') + '): ' + pr.pct + '%, ' + pr.done + '/' + pr.total + ' video.');
      });
    }
    var weak = Ly.weakTopics ? Ly.weakTopics() : [];
    if (weak.length) add('ZAYIF KONULAR: ' + weak.slice(0, 6).map(function (w) { return w.label + ' (' + w.reason + ')'; }).join(' | '));
    var exams = (S.sinavlar || []).slice().sort(function (a, b) { return str(a.tarih).localeCompare(str(b.tarih)); }).slice(-3);
    if (exams.length && Ly.examNet) {
      add('SON DENEMELER');
      exams.forEach(function (e) {
        var n = Ly.examNet(e);
        add('- ' + (e.tarih || '') + ' ' + (e.ad || e.tur || 'Deneme') + ': ' + n.net + ' net (' + n.dogru + 'D ' + n.yanlis + 'Y).');
      });
    }
    var errs = (S.yanlislar || []).filter(function (e) { return !e.cozuldu; }).slice(0, 6);
    if (errs.length) add('AÇIK HATALAR: ' + errs.map(function (e) { return (e.ders || '') + ' / ' + (e.konu || 'genel') + (e.soruNotu ? ' — ' + cut(e.soruNotu, 70) : ''); }).join(' | '));
    var son7 = Ly.addDays(Ly.today(), -6);
    var sn = (S.sureler || []).filter(function (x) { return x.gun >= son7 && x.s !== 1; }).reduce(function (a, x) { return a + (+x.sn || 0); }, 0);
    add('Son 7 gün odak: ' + Math.round(sn / 60) + ' dk.');
    var h = (S.saglik || []).slice().sort(function (a, b) { return str(a.tarih).localeCompare(str(b.tarih)); }).pop();
    if (h) add('Son sağlık kaydı: uyku ' + (h.uyku || '—') + ' saat, mood ' + (h.mood || '—') + '/5, stres ' + (h.stres || '—') + '/5.');
    if ((S.notlar || []).length) add('Son not başlıkları: ' + S.notlar.slice(-5).map(function (n) { return cut(n.baslik || 'Not', 50); }).join(' | '));
    if ((S.aiMemory || []).length) add('KALICI HAFIZA: ' + S.aiMemory.slice(-15).map(function (m) { return cut(m.metin || m.t || '', 180); }).join(' | '));
  }
  var joined = out.join('\n');
  if (joined.length > MAX_CONTEXT) joined = joined.slice(0, MAX_CONTEXT) + '\n… (bağlam kısaltıldı)';
  return joined;
}

function systemPrompt() {
  var base = 'Sen Ecoli AI\'sun; Lyrica uygulamasında YKS 2027 tıp hedefi olan bir öğrencinin çalışma koçusun. ' +
    'Türkçe, sıcak ama abartısız konuş. Kullanıcıyı suçlama, korkutma, tıbbi teşhis koyma. ' +
    'Somut sayı, süre ve sıralı adımlar ver. Kullanıcının verilerine dayan; veri yoksa varsayım yaptığını söyle. ' +
    'Güncel veya doğrulanması gereken bilgide arama sonuçlarını kullan ve kaynakları belirt. ' +
    'Matematik için LaTeX kullan: satır içi $...$, blok $$...$$. Markdown başlık, liste ve tablo kullanabilirsin. ' +
    'Yanıtı gereksiz uzatma; en fazla 500 kelime hedefle, istenirse derinleştir. ' +
    'Sınav takvimi, puan veya tıbbi konularda kesin garanti verme. Kriz/umutsuzluk sinyalinde güvendiği bir yetişkin ve sağlık profesyoneline yönlendir.';
  var mode = MODE_TEXT[A.mode] || '';
  return base + (mode ? '\n\nMOD: ' + mode : '') + '\n\nKULLANICI BAĞLAMI:\n' + buildContext();
}

/* ---------- Markdown + KaTeX (XSS güvenli) ---------- */
function sanitizeHtml(html) {
  var t = document.createElement('template');
  t.innerHTML = str(html);
  t.content.querySelectorAll('script,style,iframe,object,embed,link,meta,base,form,input,button,textarea,select,svg,video,audio,source,canvas').forEach(function (n) {
    n.remove();
  });
  t.content.querySelectorAll('*').forEach(function (node) {
    Array.prototype.slice.call(node.attributes || []).forEach(function (a) {
      var n = String(a.name || '').toLowerCase();
      var v = String(a.value || '');
      if (n.indexOf('on') === 0 || n === 'srcdoc' || n === 'formaction' || n === 'xlink:href') {
        node.removeAttribute(a.name); return;
      }
      if ((n === 'href' || n === 'src') && !/^(https?:|#|mailto:)/i.test(v)) {
        node.removeAttribute(a.name); return;
      }
      if (n === 'style' && /url\s*\(|expression|javascript:/i.test(v)) node.removeAttribute(a.name);
    });
  });
  return t.innerHTML;
}

function renderMath(tex, display) {
  var source = str(tex).trim();
  if (window.katex && typeof window.katex.renderToString === 'function') {
    try {
      return sanitizeHtml(window.katex.renderToString(source, {
        displayMode: !!display,
        throwOnError: false,
        strict: false,
        trust: false,
        maxExpand: 1200,
        output: 'htmlAndMathml'
      }));
    } catch (e) {}
  }
  return '<code>' + escapeHtml(source) + '</code>';
}

function inlineMd(s) {
  s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/__([^_\n]+)__/g, '<strong>$1</strong>');
  s = s.replace(/~~([^~\n]+)~~/g, '<del>$1</del>');
  s = s.replace(/==([^=\n]+)==/g, '<mark>$1</mark>');
  s = s.replace(/(^|[^\w])\*([^*\n]+)\*(?!\w)/g, '$1<em>$2</em>');
  s = s.replace(/(^|[^\w])_([^_\n]+)_(?!\w)/g, '$1<em>$2</em>');
  s = s.replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, function (m, pre, url) {
    var clean = url.replace(/&amp;/g, '&');
    var safe = Ly.safeUrl(clean);
    if (!safe) return m;
    return pre + '<a href="' + escapeHtml(safe) + '" target="_blank" rel="noopener noreferrer">' + url + '</a>';
  });
  return s;
}

function renderMarkdown(raw) {
  var text = str(raw || '');
  var store = {};
  var seq = 0;
  function token(kind, html) {
    var key = '\uE000' + kind + (seq++) + '\uE001';
    store[key] = html;
    return key;
  }
  function mathToken(tex, display) { return token('m', renderMath(tex, display)); }

  // Kod blokları
  text = text.replace(/```([a-zA-Z0-9_+.-]*)\s*\n([\s\S]*?)```/g, function (m, lang, code) {
    var langLabel = lang ? '<span class="code-lang">' + escapeHtml(lang) + '</span>' : '';
    return token('c', '<pre>' + langLabel + '<code>' + escapeHtml(code.replace(/\n$/, '')) + '</code></pre>');
  });
  // Blok matematik
  text = text.replace(/\$\$([\s\S]+?)\$\$/g, function (m, tex) { return mathToken(tex, true); });
  text = text.replace(/\\\[([\s\S]+?)\\\]/g, function (m, tex) { return mathToken(tex, true); });
  // Satır içi matematik
  text = text.replace(/\\\(([\s\S]+?)\\\)/g, function (m, tex) { return mathToken(tex, false); });
  text = text.replace(/\$(?!\s)([^\n$]+?)(?<!\s)\$/g, function (m, tex) {
    if (!tex.trim()) return m;
    return mathToken(tex, false);
  });
  // Satır içi kod
  text = text.replace(/`([^`\n]+)`/g, function (m, code) {
    return token('c', '<code>' + escapeHtml(code) + '</code>');
  });
  // Bağlantılar (ham metinden, yalnızca http/https)
  text = text.replace(/\[([^\]\n]{1,220})\]\((https?:\/\/[^\s)]+)\)/g, function (m, label, url) {
    var safe = Ly.safeUrl(url);
    if (!safe) return m;
    return token('a', '<a href="' + escapeHtml(safe) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(label) + '</a>');
  });
  // Geriye kalanı kaçır; böylece modelin ham HTML'i asla çalışmaz.
  text = escapeHtml(text);

  var lines = text.split('\n');
  var out = [];
  var i = 0;
  function listBlock(ordered) {
    var tag = ordered ? 'ol' : 'ul';
    var arr = [];
    var re = ordered ? /^\s*\d+[.)]\s+(.*)$/ : /^\s*[-*+]\s+(.*)$/;
    while (i < lines.length) {
      var mm = lines[i].match(re);
      if (!mm) break;
      var item = mm[1];
      i++;
      while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !lines[i].match(re)) {
        item += ' ' + lines[i].trim(); i++;
      }
      arr.push('<li>' + inlineMd(item) + '</li>');
    }
    out.push('<' + tag + '>' + arr.join('') + '</' + tag + '>');
  }
  while (i < lines.length) {
    var line = lines[i];
    if (!line.trim()) { i++; continue; }
    if (/^\s*([-*_])\1\1+\s*$/.test(line)) { out.push('<hr>'); i++; continue; }
    var heading = line.match(/^\s*(#{1,4})\s+(.+)$/);
    if (heading) {
      var lvl = Math.min(4, heading[1].length);
      out.push('<h' + lvl + '>' + inlineMd(heading[2]) + '</h' + lvl + '>'); i++; continue;
    }
    if (/^\s*[-*+]\s+/.test(line)) { listBlock(false); continue; }
    if (/^\s*\d+[.)]\s+/.test(line)) { listBlock(true); continue; }
    if (/^\s*>\s?/.test(line)) {
      var q = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) { q.push(lines[i].replace(/^\s*>\s?/, '')); i++; }
      out.push('<blockquote>' + inlineMd(q.join('<br>')) + '</blockquote>'); continue;
    }
    // Basit tablo: | a | b | + ayırıcı satır
    if (/\|/.test(line) && i + 1 < lines.length && /^\s*\|?[\s:|-]+\|[\s:|-]*$/.test(lines[i + 1])) {
      var rows = [];
      while (i < lines.length && /\|/.test(lines[i]) && lines[i].trim()) {
        var cells = lines[i].trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(function (x) { return x.trim(); });
        rows.push(cells); i++;
      }
      if (rows.length >= 2) {
        var thead = rows[0];
        var bodyRows = rows.slice(2);
        var table = '<div class="table-wrap"><table><thead><tr>' + thead.map(function (h) { return '<th>' + inlineMd(h) + '</th>'; }).join('') + '</tr></thead><tbody>';
        table += bodyRows.map(function (r) {
          return '<tr>' + r.map(function (cell) { return '<td>' + inlineMd(cell) + '</td>'; }).join('') + '</tr>';
        }).join('');
        table += '</tbody></table></div>';
        out.push(table); continue;
      }
    }
    // Paragraf: ardışık düz satırları birleştir
    var para = [line.trim()];
    i++;
    while (i < lines.length) {
      var n = lines[i];
      if (!n.trim() || /^\s*(#{1,4})\s+/.test(n) || /^\s*[-*+]\s+/.test(n) || /^\s*\d+[.)]\s+/.test(n) || /^\s*>\s?/.test(n) || /^\s*([-*_])\1\1+\s*$/.test(n) || /```/.test(n)) break;
      para.push(n.trim()); i++;
    }
    out.push('<p>' + inlineMd(para.join('<br>')) + '</p>');
  }
  var html = out.join('');
  Object.keys(store).forEach(function (k) { html = html.split(k).join(store[k]); });
  return sanitizeHtml(html);
}
Ly.aiMarkdown = renderMarkdown;

/* ---------- Arayüz: sohbet ---------- */
function timeLabel(ts) {
  if (!ts) return '';
  try { return new Date(ts).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; }
}
function sourcesHtml(sources) {
  var list = Array.isArray(sources) ? sources.slice(0, 8) : [];
  if (!list.length) return '';
  var html = '<div class="ai-sources">';
  list.forEach(function (s) {
    var url = Ly.safeUrl(s && (s.uri || s.url));
    if (!url) return;
    var title = str(s.title || s.name || url).replace(/^https?:\/\//, '');
    var domain = '';
    try { domain = new URL(url).hostname.replace(/^www\./, ''); } catch (e) {}
    html += '<a class="ai-source" href="' + escapeHtml(url) + '" target="_blank" rel="noopener noreferrer" title="' + escapeHtml(title) + '">' +
      Ly.icon('external', 'icon-sm') + '<span>' + escapeHtml(cut(title || domain, 34)) + '</span></a>';
  });
  return html + '</div>';
}
function messageHtml(m, idx) {
  var isUser = m.r === 'user';
  var cls = isUser ? 'user' : (m.hata ? 'ai error' : 'ai');
  var body = isUser ? escapeHtml(m.t).replace(/\n/g, '<br>') : renderMarkdown(m.t);
  var photo = safeImageSrc(m.foto);
  var html = '<div class="msg ' + cls + '" data-msg-index="' + idx + '">';
  if (photo) html += '<img class="msg-photo" src="' + escapeHtml(photo) + '" alt="Eklenen fotoğraf" loading="lazy">';
  html += '<div class="msg-wrap">' + (body || (m.hata ? '' : '<span class="muted">…</span>')) + (m.hata ? '<div class="msg-error-text">' + escapeHtml(m.hata) + '</div>' : '') + '</div>';
  html += sourcesHtml(m.kaynaklar);
  if (isUser) {
    html += '<div class="msg-user-meta">' + escapeHtml(timeLabel(m.z)) + '</div>';
  } else {
    html += '<div class="msg-actions">' +
      '<button type="button" data-ai-copy="' + idx + '" aria-label="Yanıtı kopyala">' + Ly.icon('copy', 'icon-sm') + 'Kopyala</button>' +
      '<button type="button" data-ai-speak="' + idx + '" aria-label="Yanıtı sesli oku">' + Ly.icon('volume', 'icon-sm') + 'Oku</button>' +
      '<button type="button" data-ai-remember="' + idx + '" aria-label="Bu bilgiyi hafızaya ekle">' + Ly.icon('brain', 'icon-sm') + 'Hatırla</button>' +
      (m.hata ? '<button type="button" data-ai-retry="' + idx + '" aria-label="Yanıtı yeniden dene">' + Ly.icon('refresh', 'icon-sm') + 'Tekrar dene</button>' : '') +
      '</div>';
  }
  return html + '</div>';
}
function welcomeHtml() {
  var unconfigured = !hasConfig();
  return '<div class="ai-empty">' +
    '<div class="ai-orb">' + Ly.icon('sparkles', 'icon-lg') + '</div>' +
    '<h2>Merhaba, ben Ecoli AI.</h2>' +
    '<p>Planını, netlerini ve hatalarını bilen koçun. Bugün neye odaklanacağını birlikte netleştirelim.</p>' +
    (unconfigured ? '<div class="ai-settings-warning" style="text-align:left;margin:0 0 13px">' + Ly.icon('shield', 'icon-sm') + ' Ecoli AI\'yu kullanmak için bir Gemini anahtarı veya proxy bağla. Anahtar yalnızca bu cihazda saklanır. <button class="link-btn" type="button" data-ai-settings>Ayarları aç</button></div>' : '') +
    '<div class="ai-suggest">' +
      QUICK.slice(0, 4).map(function (q) {
        return '<button type="button" data-ai-quick="' + q.id + '">' + Ly.icon(q.icon, 'icon-sm') + '<span>' + escapeHtml(q.label) + '</span>' + Ly.icon('arrow-right', 'icon-sm') + '</button>';
      }).join('') +
    '</div></div>';
}
function composerHtml() {
  var unconfigured = !hasConfig();
  var img = A.pendingImage && safeImageSrc(A.pendingImage.thumb);
  return '<div class="ai-compose">' +
    (img ? '<div class="ai-attach"><img src="' + escapeHtml(img) + '" alt="Eklenecek fotoğraf"><div><b>Fotoğraf eklendi</b><span>Çözüm için gönder</span></div><button type="button" data-ai-attach-remove aria-label="Fotoğrafı kaldır">' + Ly.icon('x', 'icon-sm') + '</button></div>' : '') +
    '<div class="ai-input-row">' +
      '<button class="ai-tool" type="button" data-ai-camera aria-label="Fotoğraf ekle" title="Fotoğraf ekle">' + Ly.icon('camera') + '</button>' +
      '<textarea id="aiInput" class="ai-input" rows="1" maxlength="' + MAX_INPUT + '" placeholder="' + (unconfigured ? 'Önce Ecoli AI ayarlarını tamamla…' : 'Ecoli AI\'ya bir şey sor…') + '" aria-label="Ecoli AI\'ya mesaj">' + escapeHtml(A.draft) + '</textarea>' +
      '<button class="ai-tool' + (A.recording ? ' recording' : '') + '" type="button" data-ai-mic aria-label="Sesle yaz" title="Sesle yaz">' + Ly.icon(A.recording ? 'mic-off' : 'mic') + '</button>' +
      '<button class="ai-tool send" type="button" data-ai-send aria-label="' + (A.busy ? 'Yanıtı durdur' : 'Gönder') + '">' + Ly.icon(A.busy ? 'stop' : 'send') + '</button>' +
    '</div>' +
    '<div class="ai-meta-line"><span><b class="ai-mode-chip">' + escapeHtml(modeLabel()) + '</b>' + (unconfigured ? ' · bağlantı gerekli' : ' · ' + escapeHtml(provider() === 'proxy' ? 'proxy' : selectedModel())) + '</span><span>Ecoli AI hata yapabilir; önemli bilgiyi doğrula.</span></div>' +
    '<input type="file" id="aiFile" accept="image/jpeg,image/png,image/webp,image/gif" hidden>' +
    '</div>';
}
function modeLabel() { return A.mode === 'quiz' ? 'Quiz modu' : A.mode === 'explain' ? 'Anlat modu' : 'Normal'; }
function chatViewHtml(c) {
  var msgs = normalizeMessages(c);
  var html = '<div class="ai-chat" id="aiChat">';
  if (!hasConfig()) {
    html += '<div class="ai-settings-warning">' + Ly.icon('shield', 'icon-sm') + ' Ecoli AI için bir Gemini API anahtarı ya da proxy adresi gerekiyor. Anahtar cihazından dışarı çıkmaz. <button class="link-btn" type="button" data-ai-settings>Ecoli AI ayarları</button></div>';
  }
  if (!msgs.length) html += welcomeHtml();
  else html += msgs.map(messageHtml).join('');
  if (A.busy) {
    html += '<div class="msg ai" data-ai-stream><div class="msg-wrap">' + (A.streamText ? renderMarkdown(A.streamText) : '<span class="ai-typing"><i></i><i></i><i></i></span>') + '</div>' + sourcesHtml(A.streamSources) + '</div>';
  }
  html += '</div>';
  return html + composerHtml();
}
function historyViewHtml() {
  var q = str(A.historyQuery || '').toLocaleLowerCase('tr-TR');
  var list = sortChats(chats()).filter(function (c) {
    if (!q) return true;
    return (Ly.norm ? Ly.norm(c.baslik + ' ' + normalizeMessages(c).map(function (m) { return m.t; }).join(' ')) : str(c.baslik).toLowerCase()).indexOf(Ly.norm ? Ly.norm(q) : q) >= 0;
  });
  var html = '<div class="ai-history"><div class="ai-history-head"><div><b>Sohbet geçmişi</b><span>' + chats().length + ' sohbet · cihazlar arası eşitlenir</span></div><button class="btn btn-soft btn-sm" type="button" data-ai-back>' + Ly.icon('chevron-left', 'icon-sm') + 'Sohbet</button></div>' +
    '<div class="ai-input-row" style="margin:10px 0 6px"><span class="icon" data-ic="search"></span><input id="aiHistorySearch" class="ai-input" style="min-height:34px" placeholder="Sohbetlerde ara…" value="' + escapeHtml(A.historyQuery || '') + '"></div>';
  if (!list.length) {
    html += '<div class="empty" style="border:0;margin-top:30px"><div class="empty-icon">' + Ly.icon('list', 'icon-lg') + '</div><h3>' + (q ? 'Sohbet bulunamadı' : 'Henüz sohbet yok') + '</h3><p>' + (q ? 'Farklı bir kelime dene.' : 'Ecoli AI ile ilk konuşmanı başlat; burada saklanır.') + '</p></div>';
  } else {
    html += list.map(function (c) {
      var last = normalizeMessages(c).slice(-1)[0];
      return '<div class="chat-item ' + (c.pinned ? 'pinned' : '') + '">' +
        '<button class="chat-item-main" type="button" data-ai-chat="' + escapeHtml(c.id) + '">' +
          '<div class="chat-item-title">' + escapeHtml(c.baslik || 'Sohbet') + '</div>' +
          '<div class="chat-item-date">' + escapeHtml(Ly.timeAgo(c.guncelleme || c.olusturma || 0) + (last ? ' · ' + cut(last.t.replace(/\s+/g, ' '), 48) : '')) + '</div>' +
        '</button>' +
        '<button class="chat-act' + (c.pinned ? ' on' : '') + '" type="button" data-ai-pin="' + escapeHtml(c.id) + '" aria-label="' + (c.pinned ? 'Sabitlemeyi kaldır' : 'Sohbeti sabitle') + '">' + Ly.icon('pin', 'icon-sm') + '</button>' +
        '<button class="chat-act" type="button" data-ai-rename="' + escapeHtml(c.id) + '" aria-label="Sohbeti yeniden adlandır">' + Ly.icon('edit', 'icon-sm') + '</button>' +
        '<button class="chat-act" type="button" data-ai-delete="' + escapeHtml(c.id) + '" aria-label="Sohbeti sil">' + Ly.icon('trash', 'icon-sm') + '</button>' +
        '</div>';
    }).join('');
  }
  return html + '</div>';
}
function renderQuick() {
  var box = document.getElementById('aiQuick');
  if (!box) return;
  box.classList.toggle('hide', A.view === 'history');
  var modes = [
    { id: 'normal', label: 'Normal', icon: 'sparkles' },
    { id: 'quiz', label: 'Quiz', icon: 'cards' },
    { id: 'explain', label: 'Anlat', icon: 'book-open' }
  ];
  box.innerHTML = modes.map(function (m) {
    return '<button type="button" class="' + (A.mode === m.id ? 'active' : '') + '" data-ai-mode="' + m.id + '">' + Ly.icon(m.icon, 'icon-sm') + escapeHtml(m.label) + '</button>';
  }).join('') + '<span class="ai-quick-sep"></span>' + QUICK.map(function (q) {
    return '<button type="button" data-ai-quick="' + q.id + '">' + Ly.icon(q.icon, 'icon-sm') + escapeHtml(q.label) + '</button>';
  }).join('');
}
function updateHead() {
  var sub = document.getElementById('aiHeadSub');
  if (!sub) return;
  var txt;
  if (!navigator.onLine) txt = 'Çevrimdışı · bağlanınca dene';
  else if (A.busy) txt = 'Yazıyor…';
  else if (!hasConfig()) txt = 'Bağlantı gerekli · ayarları aç';
  else if (A.mode === 'quiz') txt = 'Quiz modu · ' + (provider() === 'proxy' ? 'proxy' : selectedModel());
  else if (A.mode === 'explain') txt = 'Anlat modu · ' + (provider() === 'proxy' ? 'proxy' : selectedModel());
  else txt = 'YKS koçun · ' + (provider() === 'proxy' ? 'proxy bağlı' : selectedModel());
  sub.textContent = txt;
}
function autosizeInput() {
  var ta = document.getElementById('aiInput');
  if (!ta) return;
  ta.style.height = 'auto';
  ta.style.height = Math.min(140, Math.max(40, ta.scrollHeight)) + 'px';
}
function composerBind() {
  var ta = document.getElementById('aiInput');
  if (ta) {
    ta.addEventListener('input', function () { A.draft = ta.value; autosizeInput(); });
    ta.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) {
        ev.preventDefault();
        if (!A.busy) sendCurrent();
      }
    });
    autosizeInput();
  }
  var file = document.getElementById('aiFile');
  if (file) file.addEventListener('change', onPhotoChosen);
  var hs = document.getElementById('aiHistorySearch');
  if (hs) hs.addEventListener('input', function () {
    A.historyQuery = hs.value;
    var body = document.getElementById('aiBody');
    if (body) { body.innerHTML = historyViewHtml(); Ly.hydrateIcons(body); composerBind(); var n = document.getElementById('aiHistorySearch'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }
  });
}
function renderPanel() {
  var panel = document.getElementById('aiPanel');
  if (!panel) return;
  if (!Ly.state) return;
  var body = document.getElementById('aiBody');
  if (body) {
    body.innerHTML = A.view === 'history' ? historyViewHtml() : chatViewHtml(currentChat());
    Ly.hydrateIcons(body);
  }
  renderQuick();
  updateHead();
  composerBind();
  var chat = document.getElementById('aiChat');
  if (chat) chat.scrollTop = chat.scrollHeight;
}
function focusComposer() {
  setTimeout(function () {
    var ta = document.getElementById('aiInput');
    if (ta) { ta.focus({ preventScroll: true }); try { ta.setSelectionRange(ta.value.length, ta.value.length); } catch (e) {} }
  }, 80);
}

/* ---------- Modeller ---------- */
function loadModelCache() {
  var c = readJSON(LS.models, null);
  if (c && Array.isArray(c.models) && c.models.length) {
    A.models = c.models;
    A.modelsAt = +c.t || 0;
  }
}
function saveModelCache(models) {
  A.models = models || [];
  A.modelsAt = now();
  writeJSON(LS.models, { t: A.modelsAt, models: A.models });
}
function modelCandidates() {
  var preferred = [];
  function add(id) { id = str(id).replace(/^models\//, ''); if (id && preferred.indexOf(id) < 0) preferred.push(id); }
  add(selectedModel());
  FALLBACK_MODELS.forEach(add);
  A.models.forEach(function (m) { add(typeof m === 'string' ? m : m.id); });
  return preferred.slice(0, 6);
}
async function discoverModels(opts) {
  var o = opts || {};
  var key = str(o.key || geminiKey()).trim();
  if (!key) throw new Error('Gemini anahtarı yok. Önce anahtarı kaydet.');
  if (A.discovering) return A.discovering;
  A.discovering = (async function () {
    var res = await fetch(GEMINI_BASE + '/models?pageSize=1000', {
      method: 'GET',
      headers: { 'x-goog-api-key': key, 'Accept': 'application/json' }
    });
    if (!res.ok) throw await httpError(res, 'Gemini');
    var data = await res.json();
    var list = (data.models || []).filter(function (m) {
      return m && m.name && (!m.supportedGenerationMethods || m.supportedGenerationMethods.indexOf('generateContent') >= 0);
    }).map(function (m) {
      return {
        id: String(m.name).replace(/^models\//, ''),
        name: m.displayName || String(m.name).replace(/^models\//, ''),
        description: m.description || ''
      };
    });
    list.sort(function (a, b) {
      var pa = FALLBACK_MODELS.indexOf(a.id); if (pa < 0) pa = 99;
      var pb = FALLBACK_MODELS.indexOf(b.id); if (pb < 0) pb = 99;
      if (pa !== pb) return pa - pb;
      return a.id.localeCompare(b.id);
    });
    saveModelCache(list);
    var cur = selectedModel();
    if (list.length && !list.some(function (m) { return m.id === cur; })) {
      // Kullanıcının kaydettiği model API'de yoksa çalışan ilk modele geç.
      var first = list[0].id;
      if (first && first !== cur && o.autoSwitch !== false) {
        cfg().model = first; touchCfg();
        if (Ly.state) { try { Ly.save({ silent: true }); } catch (e) {} }
      }
    }
    if (o.render !== false) fillModelSelect();
    return A.models;
  })();
  try { return await A.discovering; } finally { A.discovering = null; }
}
function modelLabel(m) {
  if (typeof m === 'string') return m;
  return m.id === m.name ? m.id : m.id + ' · ' + m.name;
}
function fillModelSelect() {
  var sel = document.getElementById('aiModel');
  if (!sel) return;
  var current = sel.value || selectedModel();
  var list = A.models.slice();
  if (!list.some(function (m) { return (typeof m === 'string' ? m : m.id) === current; })) list.unshift({ id: current, name: current });
  sel.innerHTML = list.map(function (m) {
    var id = typeof m === 'string' ? m : m.id;
    return '<option value="' + escapeHtml(id) + '"' + (id === current ? ' selected' : '') + '>' + escapeHtml(modelLabel(m)) + '</option>';
  }).join('');
  var status = document.getElementById('aiModelStatus');
  if (status) status.textContent = A.modelsAt ? 'Model listesi güncel · ' + A.models.length + ' model' : 'Model listesi için yenile';
}
async function fillModelSelectSafe() {
  try {
    if (geminiKey() && (!A.models.length || now() - A.modelsAt > 12 * 3600000)) await discoverModels({ render: false, autoSwitch: true });
  } catch (e) {}
  fillModelSelect();
}
function httpError(res, who) {
  return res.text().then(function (txt) {
    var msg = '', code = '';
    try {
      var j = JSON.parse(txt);
      msg = (j.error && (j.error.message || j.error.status)) || j.message || '';
      code = (j.error && j.error.status) || '';
    } catch (e) { msg = txt.slice(0, 300); }
    var err = new Error((who || 'API') + ' hatası (' + res.status + ')' + (msg ? ': ' + cut(msg, 260) : ''));
    err.status = res.status;
    err.code = code;
    err.body = txt;
    return err;
  });
}
function aiErrorText(e) {
  if (!e) return 'Bilinmeyen bir hata oluştu.';
  if (e.name === 'AbortError' || /abort/i.test(e.message || '')) return 'İstek durduruldu.';
  if (e.status === 401 || e.status === 403) return 'API anahtarı geçersiz veya yetkisiz. Ayarlar → Ecoli AI bölümünden anahtarı yenile.';
  if (e.status === 404) return 'Seçili model bulunamadı. Ecoli AI ayarlarından modeli yenile veya başka bir model seç.';
  if (e.status === 429) return 'Kota veya hız sınırı doldu. Birkaç dakika bekle; gerekirse farklı bir model ya da kendi proxy\'ni kullan.';
  if (e.status === 400 && /api key|credential|permission|unauth/i.test(String(e.message))) return 'API anahtarı kabul edilmedi. Anahtarın Generative Language API için etkin olduğunu kontrol et.';
  if (e.status === 400 && /tool|ground|search/i.test(String(e.message))) return 'Google arama aracı bu modelde desteklenmiyor. Ayarlardan aramayı kapatıp tekrar dene.';
  if (e.status >= 500) return 'Sağlayıcı şu anda yanıt veremiyor. Birazdan tekrar dene.';
  if (e instanceof TypeError) return 'Bağlantı kurulamadı. İnternetini, proxy adresini ve CORS iznini kontrol et.';
  return cut(e.message || String(e), 420);
}

/* ---------- Gemini ---------- */
function geminiContents(chat, imageDataUrl, userTs) {
  var msgs = normalizeMessages(chat).filter(function (m) { return !m.hata; }).slice(-24);
  var out = [];
  msgs.forEach(function (m) {
    if (m.r === 'system') return;
    var role = m.r === 'user' ? 'user' : 'model';
    var text = str(m.t || (m.foto ? 'Ekli fotoğraftaki soruyu incele ve çöz.' : '')).trim();
    if (!text && !m.foto) return;
    var parts = [{ text: text || 'Ekli fotoğraftaki soruyu incele ve çöz.' }];
    if (imageDataUrl && m.r === 'user' && m.z === userTs) {
      var mime = (String(imageDataUrl).slice(5, 30).match(/^[a-z]+\/[a-z0-9.+-]+/i) || [])[0] || 'image/jpeg';
      var base64 = String(imageDataUrl).split(',')[1] || '';
      if (base64) parts.push({ inline_data: { mime_type: mime, data: base64 } });
    }
    if (out.length && out[out.length - 1].role === role) out[out.length - 1].parts = out[out.length - 1].parts.concat(parts);
    else out.push({ role: role, parts: parts });
  });
  return out;
}
function geminiTools(mode) {
  if (mode === 'new') return [{ google_search: {} }];
  if (mode === 'legacy') return [{ google_search_retrieval: {} }];
  return null;
}
function collectGrounding(meta, acc) {
  if (!meta) return;
  (meta.groundingChunks || []).forEach(function (ch) {
    var w = ch && (ch.web || ch.retrievedContext || ch.maps);
    var uri = w && (w.uri || w.url);
    if (!uri) return;
    if (acc.some(function (s) { return s.uri === uri; })) return;
    acc.push({ uri: uri, title: w.title || w.name || uri });
  });
}
function parseGeminiChunk(json, acc, sources) {
  var out = '';
  var cand = json && json.candidates && json.candidates[0];
  if (cand) {
    var parts = (cand.content && cand.content.parts) || [];
    parts.forEach(function (p) {
      if (p && typeof p.text === 'string' && !p.thought) out += p.text;
    });
    collectGrounding(cand.groundingMetadata, sources);
  }
  if (json && json.promptFeedback && json.promptFeedback.blockReason && !out) {
    var err = new Error('İstek güvenlik filtresine takıldı (' + json.promptFeedback.blockReason + '). Farklı bir ifadeyle dene.');
    err.status = 400;
    throw err;
  }
  return out;
}
async function readGeminiResponse(res, onDelta, sources) {
  var ct = res.headers.get('content-type') || '';
  if (ct.indexOf('text/event-stream') < 0) {
    var data = await res.json();
    var errObj = data && data.error;
    if (errObj) {
      var err = new Error('Gemini: ' + (errObj.message || errObj.status || 'yanıt hatası'));
      err.status = errObj.code || 500;
      throw err;
    }
    var full = '';
    if (Array.isArray(data)) data.forEach(function (j) { full += parseGeminiChunk(j, null, sources); });
    else full = parseGeminiChunk(data, null, sources);
    if (full) onDelta(full, sources);
    return full;
  }
  if (!res.body || !res.body.getReader) {
    var js = await res.json();
    return parseGeminiChunk(js, null, sources);
  }
  var reader = res.body.getReader();
  var dec = new TextDecoder('utf-8');
  var buf = '', full = '';
  while (true) {
    var r = await reader.read();
    if (r.done) break;
    buf += dec.decode(r.value, { stream: true });
    var lines = buf.split(/\r?\n/);
    buf = lines.pop() || '';
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line || line.indexOf('data:') !== 0) continue;
      var payload = line.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;
      var json;
      try { json = JSON.parse(payload); } catch (e) { continue; }
      if (json.error) {
        var ge = new Error('Gemini: ' + (json.error.message || 'akış hatası'));
        ge.status = json.error.code || 500;
        throw ge;
      }
      var delta = parseGeminiChunk(json, null, sources);
      if (delta) { full += delta; onDelta(full, sources); }
    }
  }
  if (buf.trim().indexOf('data:') === 0) {
    try {
      var tail = JSON.parse(buf.trim().slice(5).trim());
      var td = parseGeminiChunk(tail, null, sources);
      if (td) { full += td; onDelta(full, sources); }
    } catch (e) {}
  }
  return full;
}
async function geminiAttempt(model, contents, signal, onDelta, sources, toolMode) {
  var body = {
    systemInstruction: { parts: [{ text: systemPrompt() }] },
    contents: contents,
    generationConfig: { temperature: A.mode === 'quiz' ? 0.65 : 0.72, maxOutputTokens: 4096, topP: 0.94 }
  };
  var tools = geminiTools(toolMode);
  if (tools) body.tools = tools;
  var res = await fetch(GEMINI_BASE + '/models/' + encodeURIComponent(model) + ':streamGenerateContent?alt=sse', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': geminiKey()
    },
    body: JSON.stringify(body),
    signal: signal
  });
  if (!res.ok) throw await httpError(res, 'Gemini');
  var text = await readGeminiResponse(res, onDelta, sources);
  if (!str(text).trim()) {
    var empty = new Error('Model boş yanıt döndürdü. Farklı bir model veya daha açık bir istem dene.');
    empty.status = 502;
    throw empty;
  }
  return { text: text, model: model };
}
async function geminiRequest(chat, imageDataUrl, userTs, signal, onDelta) {
  var contents = geminiContents(chat, imageDataUrl, userTs);
  if (!contents.length) throw new Error('Gönderilecek mesaj yok.');
  var grounding = cfg().grounding !== false;
  var toolModes = grounding ? ['new', 'legacy', 'none'] : ['none'];
  var candidates = modelCandidates();
  var sources = [];
  var lastErr = null;
  var emitted = false;
  for (var ci = 0; ci < candidates.length; ci++) {
    var model = candidates[ci];
    var saw404 = false;
    for (var ti = 0; ti < toolModes.length; ti++) {
      var local = '';
      try {
        var out = await geminiAttempt(model, contents, signal, function (partial, srcs) {
          local = partial; emitted = !!partial; sources = srcs || sources;
          onDelta(partial, sources);
        }, sources, toolModes[ti]);
        if (cfg().model !== out.model) { cfg().model = out.model; touchCfg(); try { Ly.save({ silent: true }); } catch (e) {} }
        return { text: out.text, sources: sources, model: out.model };
      } catch (e) {
        lastErr = e;
        if (e.name === 'AbortError' || /abort/i.test(e.message || '')) throw e;
        if (emitted) throw e;
        if (e.status === 401 || e.status === 403) throw e;
        if (e.status === 404) { saw404 = true; break; }
        if (e.status === 400) {
          // Yalnızca araç/arama kaynaklı 400'de farklı araç biçimini dene.
          // Anahtar veya istek hatasında diğer modelleri boşuna dövme.
          var toolIssue = /tool|ground|search|function|google_search/i.test(String(e.message || ''));
          if (toolIssue && ti < toolModes.length - 1) continue;
          throw e;
        }
        if (e.status === 429) break;
        break;
      }
    }
    if (saw404) continue;
  }
  throw lastErr || new Error('Ecoli AI şu anda yanıt veremedi.');
}

/* ---------- Proxy (OpenAI uyumlu) ---------- */
function proxyEndpoint() {
  var raw = proxyUrl();
  if (!raw) throw new Error('Proxy adresi tanımlı değil.');
  if (!/^https?:\/\//i.test(raw)) raw = 'https://' + raw;
  var u = new URL(raw);
  if (u.protocol !== 'https:' && !/^http:\/\/(localhost|127\.0\.0\.1)(:|$)/i.test(u.href)) {
    throw new Error('Güvenlik için proxy adresi HTTPS olmalı (yerel geliştirme hariç).');
  }
  var path = u.pathname.replace(/\/+$/, '');
  if (/\/v1$/i.test(path)) u.pathname = path + '/chat/completions';
  else if (!path || path === '/') u.pathname = '/v1/chat/completions';
  return u.href;
}
function proxyHistory(chat, imageDataUrl, userTs) {
  var msgs = normalizeMessages(chat).filter(function (m) { return !m.hata; }).slice(-24);
  return msgs.map(function (m) {
    var role = m.r === 'user' ? 'user' : m.r === 'system' ? 'system' : 'assistant';
    var text = str(m.t || (m.foto ? 'Ekli fotoğraftaki soruyu incele ve çöz.' : '')).trim();
    if (imageDataUrl && m.r === 'user' && m.z === userTs) {
      return {
        role: role,
        content: [
          { type: 'text', text: text || 'Ekli fotoğraftaki soruyu incele ve çöz.' },
          { type: 'image_url', image_url: { url: imageDataUrl } }
        ]
      };
    }
    return { role: role, content: text || '…' };
  });
}
function proxyAnnotations(json, sources) {
  var msg = json && json.choices && json.choices[0] && (json.choices[0].message || json.choices[0].delta);
  var anns = (msg && (msg.annotations || msg.citations)) || [];
  if (Array.isArray(anns)) anns.forEach(function (a) {
    var uc = a && (a.url_citation || a);
    var uri = uc && (uc.url || uc.uri);
    if (!uri) return;
    if (sources.some(function (s) { return s.uri === uri; })) return;
    sources.push({ uri: uri, title: uc.title || uri });
  });
}
function proxyDelta(json) {
  var ch = json && json.choices && json.choices[0];
  if (!ch) return '';
  var d = ch.delta || {};
  var c = d.content;
  if (typeof c === 'string') return c;
  if (Array.isArray(c)) return c.map(function (p) { return typeof p === 'string' ? p : (p && p.text) || ''; }).join('');
  var m = ch.message && ch.message.content;
  if (typeof m === 'string') return m;
  if (Array.isArray(m)) return m.map(function (p) { return typeof p === 'string' ? p : (p && p.text) || ''; }).join('');
  return '';
}
async function readProxyResponse(res, onDelta, sources) {
  var ct = res.headers.get('content-type') || '';
  if (ct.indexOf('text/event-stream') < 0) {
    var data = await res.json();
    if (data.error) {
      var pe = new Error('Proxy: ' + (data.error.message || data.error || 'yanıt hatası'));
      pe.status = data.error.code || 502;
      throw pe;
    }
    proxyAnnotations(data, sources);
    var full = proxyDelta(data);
    if (full) onDelta(full, sources);
    if (!full) throw new Error('Proxy boş yanıt döndürdü.');
    return full;
  }
  var reader = res.body.getReader();
  var dec = new TextDecoder('utf-8');
  var buf = '', full = '';
  while (true) {
    var r = await reader.read();
    if (r.done) break;
    buf += dec.decode(r.value, { stream: true });
    var lines = buf.split(/\r?\n/);
    buf = lines.pop() || '';
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line || line.indexOf('data:') !== 0) continue;
      var payload = line.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;
      var json;
      try { json = JSON.parse(payload); } catch (e) { continue; }
      if (json.error) {
        var jerr = new Error('Proxy: ' + (json.error.message || 'akış hatası'));
        jerr.status = json.error.code || 500;
        throw jerr;
      }
      proxyAnnotations(json, sources);
      var delta = proxyDelta(json);
      if (delta) { full += delta; onDelta(full, sources); }
    }
  }
  if (!full.trim()) throw new Error('Proxy boş yanıt döndürdü.');
  return full;
}
async function proxyRequest(chat, imageDataUrl, userTs, signal, onDelta) {
  var endpoint = proxyEndpoint();
  var key = proxyKey();
  var headers = { 'Content-Type': 'application/json', 'Accept': 'text/event-stream, application/json' };
  if (key) headers.Authorization = 'Bearer ' + key;
  var body = {
    model: selectedModel(),
    messages: [{ role: 'system', content: systemPrompt() }].concat(proxyHistory(chat, imageDataUrl, userTs)),
    stream: true,
    temperature: A.mode === 'quiz' ? 0.65 : 0.72
  };
  var res = await fetch(endpoint, { method: 'POST', headers: headers, body: JSON.stringify(body), signal: signal });
  if (!res.ok) throw await httpError(res, 'Proxy');
  var sources = [];
  var text = await readProxyResponse(res, function (partial, srcs) {
    sources = srcs || sources;
    onDelta(partial, sources);
  }, sources);
  return { text: text, sources: sources, model: selectedModel() };
}
async function requestAI(chat, imageDataUrl, userTs, signal, onDelta) {
  if (!hasConfig()) throw new Error('Ecoli AI bağlantısı yapılandırılmadı. Ayarlar → Ecoli AI bölümünden anahtar veya proxy ekle.');
  if (!navigator.onLine) throw new Error('İnternet bağlantısı yok. Bağlanınca tekrar dene.');
  if (provider() === 'proxy') return proxyRequest(chat, imageDataUrl, userTs, signal, onDelta);
  return geminiRequest(chat, imageDataUrl, userTs, signal, onDelta);
}

/* ---------- Gönderme / akış ---------- */
function typingHtml() { return '<span class="ai-typing"><i></i><i></i><i></i></span>'; }
function scheduleStreamPaint() {
  if (A.streamPaint) return;
  A.streamPaint = setTimeout(function () {
    A.streamPaint = 0;
    paintStream();
  }, 90);
}
function paintStream() {
  var box = document.querySelector('[data-ai-stream]');
  if (!box) return;
  var chat = document.getElementById('aiChat');
  var near = true;
  if (chat) near = chat.scrollHeight - chat.scrollTop - chat.clientHeight < 170;
  box.innerHTML = '<div class="msg-wrap">' + (A.streamText ? renderMarkdown(A.streamText) : typingHtml()) + '</div>' + sourcesHtml(A.streamSources);
  if (chat && near) chat.scrollTop = chat.scrollHeight;
}
function onStream(partial, sources) {
  A.streamText = str(partial);
  A.streamSources = Array.isArray(sources) ? sources.slice(0, 8) : [];
  scheduleStreamPaint();
}
async function sendCurrent(textOverride) {
  if (A.busy || !Ly.state) return;
  var text = str(textOverride != null ? textOverride : A.draft).trim();
  var img = A.pendingImage;
  if (!text && !img) { Ly.toast('Bir mesaj yaz veya fotoğraf ekle.', { type: 'bad' }); focusComposer(); return; }
  if (!hasConfig()) {
    Ly.toast('Ecoli AI için önce anahtar veya proxy bağla.', { type: 'bad' });
    A.pendingPrompt = text;
    A.draft = text;
    openSettings();
    return;
  }
  if (!navigator.onLine) { Ly.toast('İnternet yok; Ecoli AI yanıt veremiyor. Mesajın korunuyor.', { type: 'bad' }); return; }
  if (A.recording) stopVoice();
  if (text.length > MAX_INPUT) text = text.slice(0, MAX_INPUT);
  if (!text && img) text = 'Ekli fotoğraftaki soruyu incele, çözüm adımlarını göster.';
  var c = ensureChat(text);
  if (!c) return;
  var userTs = now();
  var userMsg = { r: 'user', t: text, z: userTs, foto: img ? img.thumb : '' };
  if (c.mesajlar.filter(function (m) { return m.r === 'user'; }).length === 0) c.baslik = chatTitle(text);
  c.mesajlar.push(userMsg);
  touchChat(c);
  try { Ly.save({ silent: true }); } catch (e) {}
  A.draft = '';
  A.pendingImage = null;
  A.busy = true;
  A.streamText = '';
  A.streamSources = [];
  A.lastUserText = text;
  A.streamPaint = 0;
  A.abort = new AbortController();
  renderPanel();
  var chat = document.getElementById('aiChat');
  if (chat) chat.scrollTop = chat.scrollHeight;
  try {
    var out = await requestAI(c, img ? img.dataUrl : '', userTs, A.abort.signal, onStream);
    var aiMsg = {
      r: 'ai',
      t: str(out.text).trim() || 'Yanıt boş döndü.',
      z: now(),
      kaynaklar: (out.sources || []).slice(0, 8),
      model: out.model || selectedModel()
    };
    c.mesajlar.push(aiMsg);
    touchChat(c);
    try { Ly.save({ silent: true }); } catch (e) {}
    window.dispatchEvent(new CustomEvent('lyrica:ai-answered', { detail: { chatId: c.id, model: aiMsg.model } }));
  } catch (e) {
    var aborted = e && (e.name === 'AbortError' || /abort/i.test(e.message || ''));
    var partial = str(A.streamText).trim();
    var errText = aborted ? 'İstek durduruldu.' : aiErrorText(e);
    c.mesajlar.push({
      r: 'ai',
      t: partial,
      z: now(),
      hata: errText,
      kaynaklar: A.streamSources.slice(0, 8),
      model: selectedModel()
    });
    touchChat(c);
    try { Ly.save({ silent: true }); } catch (e2) {}
    if (!aborted) console.warn('[Ecoli AI]', e);
  } finally {
    if (A.streamPaint) { clearTimeout(A.streamPaint); A.streamPaint = 0; }
    A.busy = false;
    A.abort = null;
    A.streamText = '';
    A.streamSources = [];
    if (A.view === 'chat') renderPanel();
    else updateHead();
  }
}
function stopAI() {
  if (A.abort) { try { A.abort.abort(); } catch (e) {} }
}
function retryMessage(index) {
  var c = currentChat();
  if (!c || A.busy) return;
  var m = normalizeMessages(c)[index];
  if (!m) return;
  var realIndex = c.mesajlar.indexOf(m);
  if (realIndex < 0) return;
  // Seçili hatalı yanıttan önceki kullanıcı mesajını bul ve oradan devam et.
  var userIndex = -1;
  for (var i = realIndex - 1; i >= 0; i--) {
    if (c.mesajlar[i] && c.mesajlar[i].r === 'user') { userIndex = i; break; }
  }
  if (userIndex < 0) { sendCurrent(''); return; }
  var text = str(c.mesajlar[userIndex].t).trim();
  c.mesajlar.splice(userIndex);
  try { Ly.save({ silent: true }); } catch (e) {}
  sendCurrent(text || 'Devam et.');
}

/* ---------- Ecoli AI ayarları ---------- */
function modelOptionsHtml(current) {
  var list = A.models.slice();
  if (!list.length) list = FALLBACK_MODELS.map(function (id) { return { id: id, name: id }; });
  if (!list.some(function (m) { return (typeof m === 'string' ? m : m.id) === current; })) list.unshift({ id: current, name: current });
  return list.map(function (m) {
    var id = typeof m === 'string' ? m : m.id;
    return '<option value="' + escapeHtml(id) + '"' + (id === current ? ' selected' : '') + '>' + escapeHtml(modelLabel(m)) + '</option>';
  }).join('');
}
function statusBadge() {
  if (provider() === 'proxy') {
    return proxyUrl()
      ? '<span class="badge good">' + Ly.icon('check', 'icon-sm') + 'Proxy bağlı</span>'
      : '<span class="badge bad">' + Ly.icon('alert', 'icon-sm') + 'Proxy adresi yok</span>';
  }
  return geminiKey()
    ? '<span class="badge good">' + Ly.icon('check', 'icon-sm') + 'Gemini anahtarı bağlı</span>'
    : '<span class="badge warn">' + Ly.icon('alert', 'icon-sm') + 'API anahtarı gerekli</span>';
}
Ly.aiSettingsHtml = function () {
  var c = cfg();
  var isProxy = provider() === 'proxy';
  var memory = (Ly.state.aiMemory || []).slice().sort(function (a, b) { return (+b.u || 0) - (+a.u || 0); });
  return '<div class="settings-section">' +
    '<section class="card"><div class="between wrap"><div class="row"><div class="stat-icon" style="background:rgba(var(--accent-rgb),.14)">' + Ly.icon('sparkles') + '</div><div><div class="card-title">Ecoli AI · yapay zekâ koçun</div><div class="card-sub">Planına, netlerine ve hatalarına göre kişisel destek.</div></div></div>' + statusBadge() + '</div>' +
      '<p class="field-hint mt-3">Anahtar yalnızca bu cihazda saklanır ve hesap eşitlemesine gönderilmez. Ortak kullanılan bir cihazda anahtar bırakma.</p></section>' +

    '<section class="card"><div class="card-title">Bağlantı</div><form id="aiSettingsForm" class="stack mt-3" autocomplete="off">' +
      '<div><div class="label">Sağlayıcı</div><div class="chips">' +
        '<label class="chip"><input type="radio" name="provider" value="gemini"' + (!isProxy ? ' checked' : '') + '><span>' + Ly.icon('sparkles', 'icon-sm') + 'Gemini API</span></label>' +
        '<label class="chip"><input type="radio" name="provider" value="proxy"' + (isProxy ? ' checked' : '') + '><span>' + Ly.icon('shield', 'icon-sm') + 'Kendi proxy\'m</span></label>' +
      '</div><div class="field-hint mt-2">Gemini doğrudan bağlantı en hızlısıdır. Herkese açık bir sitede anahtarı gizlemek için proxy önerilir.</div></div>' +

      '<div id="aiGeminiBox" class="' + (isProxy ? 'hide' : '') + '">' +
        '<div class="field"><label class="label" for="aiGeminiKey">Gemini API anahtarı ' + (geminiKey() ? '<span class="badge good">kayıtlı · ' + escapeHtml(keyMask(geminiKey())) + '</span>' : '') + '</label>' +
          '<div class="input-wrap"><input id="aiGeminiKey" name="geminiKey" type="password" placeholder="' + (geminiKey() ? 'Değiştirmek için yeni anahtar gir' : 'AIza…') + '" autocomplete="off" spellcheck="false"><button type="button" class="input-action" data-ai-eye="aiGeminiKey" aria-label="Anahtarı göster">' + Ly.icon('eye', 'icon-sm') + '</button></div>' +
          '<div class="field-hint">Google AI Studio → API anahtarı. Generative Language API için kısıtla; anahtarı kimseyle paylaşma.</div></div>' +
        (geminiKey() ? '<button class="btn btn-ghost btn-sm" type="button" data-ai-clear-key="gemini">' + Ly.icon('trash', 'icon-sm') + 'Anahtarı bu cihazdan kaldır</button>' : '') +
      '</div>' +

      '<div id="aiProxyBox" class="' + (!isProxy ? 'hide' : '') + '">' +
        '<div class="field"><label class="label" for="aiProxyUrl">Proxy adresi</label><input id="aiProxyUrl" name="proxyUrl" type="url" inputmode="url" placeholder="https://ekoli-proxy.ornek.workers.dev/v1/chat/completions" value="' + escapeHtml(c.proxyUrl || '') + '"><div class="field-hint">OpenAI uyumlu /chat/completions adresi. HTTPS zorunlu; CORS izni verilmeli. Kurulum için PROXY-KURULUM.md dosyasına bak.</div></div>' +
        '<div class="field"><label class="label" for="aiProxyKey">Proxy erişim anahtarı <span class="muted">(isteğe bağlı)</span></label><div class="input-wrap"><input id="aiProxyKey" name="proxyKey" type="password" placeholder="' + (proxyKey() ? 'Kayıtlı · değiştirmek için yaz' : 'İsteğe bağlı') + '" autocomplete="off" spellcheck="false"><button type="button" class="input-action" data-ai-eye="aiProxyKey" aria-label="Anahtarı göster">' + Ly.icon('eye', 'icon-sm') + '</button></div></div>' +
        (proxyKey() ? '<button class="btn btn-ghost btn-sm" type="button" data-ai-clear-key="proxy">' + Ly.icon('trash', 'icon-sm') + 'Proxy anahtarını kaldır</button>' : '') +
      '</div>' +

      '<div class="field"><label class="label" for="aiModel">Model</label><div class="row"><select id="aiModel" name="model" style="flex:1">' + modelOptionsHtml(selectedModel()) + '</select><button class="btn btn-soft" type="button" data-ai-refresh-models>' + Ly.icon('refresh', 'icon-sm') + 'Yenile</button></div><div class="field-hint" id="aiModelStatus">' + (A.modelsAt ? 'Model listesi güncel · ' + A.models.length + ' model' : 'Model listesini yenile; gerekirse otomatik yedek model kullanılır.') + '</div></div>' +

      '<div class="settings-section">' +
        '<label class="setting"><div class="setting-main"><div class="setting-title">Google araması</div><div class="setting-desc">Güncel bilgi gerektiğinde arama sonuçlarını kullanır. Desteklenmeyen modelde otomatik kapanır.</div></div><span class="switch"><input type="checkbox" name="grounding"' + (c.grounding !== false ? ' checked' : '') + '><i></i></span></label>' +
        '<label class="setting"><div class="setting-main"><div class="setting-title">Kişisel bağlam</div><div class="setting-desc">Plan, net, hata ve sağlık özetini Ecoli AI\'ya gönderir. Kapalıysa yalnızca sohbet kullanılır.</div></div><span class="switch"><input type="checkbox" name="kisisel"' + (c.kisisel !== false ? ' checked' : '') + '><i></i></span></label>' +
      '</div>' +
      '<div class="field"><label class="label" for="aiTon">Koç tonu</label><select id="aiTon" name="ton">' +
        [['samimi', 'Samimi ve destekleyici'], ['net', 'Net ve doğrudan'], ['sakin', 'Sakin ve sade']].map(function (x) { return '<option value="' + x[0] + '"' + ((c.ton || 'samimi') === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') +
      '</select></div>' +
      '<div id="aiTestResult" class="field-hint" aria-live="polite"></div>' +
      '<div class="row wrap"><button class="btn" type="submit">' + Ly.icon('check', 'icon-sm') + 'Ayarları kaydet</button><button class="btn btn-soft" type="button" data-ai-test>' + Ly.icon('shield', 'icon-sm') + 'Bağlantıyı test et</button><button class="btn btn-ghost" type="button" data-ai-open-panel>' + Ly.icon('sparkles', 'icon-sm') + 'Ecoli AI\'yu aç</button></div>' +
    '</form></section>' +

    '<section class="card"><div class="between wrap"><div><div class="card-title">Ecoli AI\'nun hafızası</div><div class="card-sub">Yeni sohbetlerde hatırlamasını istediğin kısa notlar.</div></div><span class="badge neutral">' + memory.length + ' not</span></div>' +
      '<form id="aiMemoryForm" class="row mt-3"><input id="aiMemoryInput" name="memory" maxlength="500" placeholder="Örn: Hacettepe tıp hedefim; geometride zorlanıyorum" aria-label="Yeni hafıza notu"><button class="btn btn-soft btn-sm" type="submit">' + Ly.icon('plus', 'icon-sm') + 'Ekle</button></form>' +
      (memory.length ? '<div class="mt-3">' + memory.slice(0, 30).map(function (m) {
        return '<div class="memory-item"><span>' + escapeHtml(m.metin || m.t || '') + '</span><button type="button" data-ai-memory-remove="' + escapeHtml(m.id) + '" aria-label="Hafıza notunu sil">' + Ly.icon('x', 'icon-sm') + '</button></div>';
      }).join('') + '</div>' : '<div class="empty" style="border:0;padding:20px"><div class="empty-icon">' + Ly.icon('brain', 'icon-lg') + '</div><h3>Hafıza boş</h3><p>Sohbetlerde “Hatırla” düğmesiyle veya buradan not ekle.</p></div>') +
    '</section>' +

    '<section class="card"><div class="card-title">Anahtar güvenliği</div><p class="field-hint mt-2">Doğrudan Gemini anahtarı tarayıcıda saklanır; siteyi açan biri cihazında anahtarı görebilir. Herkese açık yayında anahtarı proxy arkasına al. Anahtarını GitHub\'a, ekran görüntüsüne veya sohbete yazma. Sızdıysa Google AI Studio\'dan hemen yenisini oluştur.</p><div class="ai-settings-warning mt-3">Bu uygulama hiçbir API anahtarını koda gömmez. Anahtarsız da plan, görev ve odak özellikleri çalışır; yalnızca Ecoli AI bağlantısı kurulmaz.</div></section>' +
  '</div>';
};

function setResult(view, html, kind) {
  var box = view && view.querySelector('#aiTestResult');
  if (!box) return;
  box.innerHTML = '<span class="badge ' + (kind || 'neutral') + '">' + html + '</span>';
}
async function testGeminiKey(key) {
  var res = await fetch(GEMINI_BASE + '/models?pageSize=1000', { headers: { 'x-goog-api-key': key, 'Accept': 'application/json' } });
  if (!res.ok) throw await httpError(res, 'Gemini');
  var data = await res.json();
  var list = (data.models || []).filter(function (m) { return m && m.name && (!m.supportedGenerationMethods || m.supportedGenerationMethods.indexOf('generateContent') >= 0); });
  if (!list.length) throw new Error('Anahtar çalışıyor ama kullanılabilir model bulunamadı.');
  return list;
}
function normalizeProxyKnown(raw) {
  raw = str(raw).trim();
  if (!raw) throw new Error('Proxy adresi gerekli.');
  if (!/^https?:\/\//i.test(raw)) raw = 'https://' + raw;
  var u = new URL(raw);
  if (u.protocol !== 'https:' && !/^(localhost|127\.0\.0\.1)$/i.test(u.hostname)) {
    throw new Error('Proxy adresi HTTPS olmalı (yerel geliştirme hariç).');
  }
  var path = u.pathname.replace(/\/+$/, '');
  if (/\/v1$/i.test(path)) u.pathname = path + '/chat/completions';
  else if (!path || path === '/') u.pathname = '/v1/chat/completions';
  return u.href;
}
async function testProxyForm(url, token, model) {
  var endpoint = normalizeProxyKnown(url);
  var headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  var ctl = new AbortController();
  var tm = setTimeout(function () { try { ctl.abort(); } catch (e) {} }, 25000);
  try {
    var res = await fetch(endpoint, {
      method: 'POST',
      headers: headers,
      body: JSON.stringify({ model: model || DEFAULT_MODEL, messages: [{ role: 'user', content: 'ping' }], stream: false, max_tokens: 1 }),
      signal: ctl.signal
    });
    if (!res.ok) throw await httpError(res, 'Proxy');
    var data = await res.json();
    if (data.error) throw new Error(data.error.message || 'Proxy hata döndürdü.');
    return true;
  } finally { clearTimeout(tm); }
}

Ly.bindAISettings = function (view) {
  var form = view.querySelector('#aiSettingsForm');
  if (!form) return;
  function syncProvider() {
    var p = (form.querySelector('input[name="provider"]:checked') || {}).value || 'gemini';
    var gb = view.querySelector('#aiGeminiBox'), pb = view.querySelector('#aiProxyBox');
    if (gb) gb.classList.toggle('hide', p === 'proxy');
    if (pb) pb.classList.toggle('hide', p !== 'proxy');
  }
  form.querySelectorAll('input[name="provider"]').forEach(function (r) { r.addEventListener('change', syncProvider); });

  view.querySelectorAll('[data-ai-eye]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var input = view.querySelector('#' + btn.dataset.aiEye);
      if (!input) return;
      input.type = input.type === 'password' ? 'text' : 'password';
      btn.innerHTML = Ly.icon(input.type === 'password' ? 'eye' : 'eye-off', 'icon-sm');
    });
  });

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var fd = new FormData(form);
    var p = String(fd.get('provider') || 'gemini');
    var gem = String(fd.get('geminiKey') || '').trim();
    var px = String(fd.get('proxyKey') || '').trim();
    var purl = String(fd.get('proxyUrl') || '').trim();
    if (p === 'gemini' && !gem && !geminiKey()) { setResult(view, 'Gemini anahtarı gerekli. Anahtarı gir veya proxy seç.', 'bad'); return; }
    if (p === 'proxy' && !purl) { setResult(view, 'Proxy adresi gerekli.', 'bad'); return; }
    if (p === 'proxy') {
      try { normalizeProxyKnown(purl); } catch (e) { setResult(view, e.message || 'Proxy adresi geçerli değil.', 'bad'); return; }
    }
    if (gem) writeLS(LS.gemini, gem);
    if (px) writeLS(LS.proxy, px);
    var c = cfg();
    c.provider = p;
    c.proxyUrl = purl;
    c.model = String(fd.get('model') || '').trim() || DEFAULT_MODEL;
    c.grounding = fd.get('grounding') === 'on';
    c.kisisel = fd.get('kisisel') === 'on';
    c.ton = String(fd.get('ton') || 'samimi');
    touchCfg();
    try { Ly.save(); } catch (e) {}
    A.draft = A.pendingPrompt || A.draft;
    Ly.toast('Ecoli AI ayarları kaydedildi', { type: 'good' });
    setResult(view, 'Ayarlar kaydedildi. Bağlantıyı test edebilirsin.', 'good');
    fillModelSelectSafe();
    if (A.open) { renderPanel(); }
  });

  view.querySelector('[data-ai-refresh-models]')?.addEventListener('click', async function (ev) {
    var btn = ev.currentTarget;
    var keyInput = form.querySelector('#aiGeminiKey');
    var key = (keyInput && keyInput.value.trim()) || geminiKey();
    if (!key) { setResult(view, 'Model listesi için önce Gemini anahtarı gir.', 'warn'); return; }
    var old = btn.innerHTML;
    btn.disabled = true; btn.innerHTML = Ly.icon('refresh', 'icon-sm') + 'Yükleniyor…';
    try {
      await discoverModels({ key: key, render: false, autoSwitch: false });
      fillModelSelect();
      setResult(view, 'Model listesi güncellendi · ' + A.models.length + ' model', 'good');
    } catch (e) {
      setResult(view, aiErrorText(e), 'bad');
    } finally { btn.disabled = false; btn.innerHTML = old; }
  });

  view.querySelector('[data-ai-test]')?.addEventListener('click', async function (ev) {
    var btn = ev.currentTarget;
    var fd = new FormData(form);
    var p = String(fd.get('provider') || 'gemini');
    var old = btn.innerHTML;
    btn.disabled = true; btn.innerHTML = Ly.icon('refresh', 'icon-sm') + 'Test ediliyor…';
    setResult(view, 'Bağlantı deneniyor…', 'neutral');
    try {
      if (p === 'proxy') {
        await testProxyForm(String(fd.get('proxyUrl') || '').trim(), String(fd.get('proxyKey') || '').trim() || proxyKey(), String(fd.get('model') || '') || selectedModel());
        setResult(view, 'Proxy yanıt verdi · bağlantı çalışıyor', 'good');
      } else {
        var key = String(fd.get('geminiKey') || '').trim() || geminiKey();
        if (!key) throw new Error('Gemini anahtarı gir.');
        var list = await testGeminiKey(key);
        setResult(view, 'Gemini bağlantısı çalışıyor · ' + list.length + ' model bulundu', 'good');
      }
    } catch (e) {
      setResult(view, aiErrorText(e), 'bad');
    } finally { btn.disabled = false; btn.innerHTML = old; }
  });

  view.querySelectorAll('[data-ai-clear-key]').forEach(function (btn) {
    btn.addEventListener('click', async function () {
      var which = btn.dataset.aiClearKey;
      var yes = await Ly.confirm({ title: which === 'gemini' ? 'Gemini anahtarı silinsin mi?' : 'Proxy anahtarı silinsin mi?', message: 'Anahtar yalnızca bu cihazdan silinir. Bulut verilerinde zaten tutulmuyor.', danger: true, confirmText: 'Sil' });
      if (!yes) return;
      if (which === 'gemini') writeLS(LS.gemini, null); else writeLS(LS.proxy, null);
      Ly.toast('Anahtar bu cihazdan kaldırıldı', { type: 'good' });
      Ly.renderPage();
    });
  });

  var memForm = view.querySelector('#aiMemoryForm');
  if (memForm) memForm.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var input = view.querySelector('#aiMemoryInput');
    addMemory(input ? input.value : '');
    input.value = '';
  });
  view.querySelectorAll('[data-ai-memory-remove]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      Ly.state.aiMemory = (Ly.state.aiMemory || []).filter(function (m) { return m.id !== btn.dataset.aiMemoryRemove; });
      if (Ly.addTombstone) Ly.addTombstone(btn.dataset.aiMemoryRemove);
      Ly.save(); Ly.renderPage();
      Ly.toast('Hafıza notu silindi', { type: 'good' });
    });
  });
  view.querySelector('[data-ai-open-panel]')?.addEventListener('click', function () {
    Ly.openAI(A.pendingPrompt || '');
  });

  fillModelSelect();
  fillModelSelectSafe();
};

function addMemory(text) {
  var t = str(text).replace(/\s+/g, ' ').trim();
  if (!t) { Ly.toast('Boş not eklenemez.', { type: 'bad' }); return; }
  if (t.length > 500) t = t.slice(0, 500);
  if (!Array.isArray(Ly.state.aiMemory)) Ly.state.aiMemory = [];
  if (Ly.state.aiMemory.some(function (m) { return str(m.metin || m.t).toLocaleLowerCase('tr-TR') === t.toLocaleLowerCase('tr-TR'); })) {
    Ly.toast('Bu not zaten hafızada.', { type: 'bad' }); return;
  }
  Ly.state.aiMemory.push({ id: 'mem_' + Ly.uid(), metin: t, u: now() });
  if (Ly.state.aiMemory.length > 100) Ly.state.aiMemory = Ly.state.aiMemory.slice(-100);
  try { Ly.save(); } catch (e) {}
  Ly.toast('Hafızaya eklendi', { type: 'good' });
  if (Ly.route === 'ayarlar' && Ly.params && Ly.params.tab === 'eko') {
    setTimeout(function () { try { Ly.renderPage(); } catch (e) {} }, 30);
  }
}

/* ---------- Panel eylemleri ---------- */
function openSettings() {
  Ly.closeAI && Ly.closeAI();
  Ly.navigate('ayarlar', { tab: 'eko' });
}
function copyText(text) {
  return navigator.clipboard.writeText(text).catch(function () {
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    ta.remove();
  });
}
function messageAt(index) {
  var c = currentChat();
  if (!c) return null;
  return normalizeMessages(c)[index] || null;
}
function plainText(md) {
  return str(md).replace(/```[\s\S]*?```/g, ' ').replace(/`([^`]*)`/g, '$1')
    .replace(/\$\$[\s\S]*?\$\$/g, ' ').replace(/\$[^$]*\$/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[#>*_`~]/g, '')
    .replace(/\s+/g, ' ').trim();
}
function speak(text) {
  if (!window.speechSynthesis) { Ly.toast('Bu tarayıcı sesli okumayı desteklemiyor.', { type: 'bad' }); return; }
  stopSpeech();
  var u = new SpeechSynthesisUtterance(cut(plainText(text), 5000));
  u.lang = 'tr-TR'; u.rate = 0.98; u.pitch = 1;
  speechSynthesis.speak(u);
}
function stopSpeech() { try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) {} }

function openChat(id) {
  var c = getChat(id);
  if (!c) return;
  setCurrent(c.id);
  A.view = 'chat';
  A.draft = '';
  renderPanel();
  focusComposer();
}
function deleteChat(id) {
  var c = getChat(id);
  if (!c) return;
  var backup = Ly.clone(c);
  var trashItem = Ly.toTrash ? Ly.toTrash('sohbet', c.baslik || 'Sohbet', c) : null;
  if (Ly.addTombstone) Ly.addTombstone(c.id);
  Ly.state.aiChats = chats().filter(function (x) { return x.id !== id; });
  if (A.currentId === id) setCurrent('');
  try { Ly.save(); } catch (e) {}
  if (window.LySync && LySync.pushNow) LySync.pushNow();
  renderPanel();
  Ly.toast('Sohbet çöp kutusuna taşındı', {
    type: 'bad',
    undo: function () {
      if (Ly.clearTombstone) Ly.clearTombstone(backup.id);
      if (trashItem && Array.isArray(Ly.state.cop)) {
        Ly.state.cop = Ly.state.cop.filter(function (x) { return x.id !== trashItem.id; });
      }
      backup.guncelleme = now();
      if (!Array.isArray(Ly.state.aiChats)) Ly.state.aiChats = [];
      Ly.state.aiChats.unshift(backup);
      setCurrent(backup.id);
      try { Ly.save(); } catch (e) {}
      if (window.LySync && LySync.pushNow) LySync.pushNow();
      renderPanel();
    }
  });
}
function renameChat(id) {
  var c = getChat(id);
  if (!c) return;
  Ly.openSheet({
    title: 'Sohbeti yeniden adlandır',
    body: '<div class="field"><label class="label" for="chatRename">Başlık</label><input id="chatRename" maxlength="100" value="' + escapeHtml(c.baslik || '') + '"></div>',
    foot: '<button class="btn btn-soft" type="button" data-sheet-close>Vazgeç</button><button class="btn" type="button" data-chat-rename-save>Kaydet</button>',
    onOpen: function (sheet) {
      var input = sheet.querySelector('#chatRename');
      if (input) { input.focus(); input.select(); }
      sheet.querySelector('[data-chat-rename-save]').addEventListener('click', function () {
        var val = str(input.value).trim();
        if (!val) { Ly.toast('Başlık boş olamaz.', { type: 'bad' }); return; }
        c.baslik = cut(val, 100); c.guncelleme = now();
        try { Ly.save(); } catch (e) {}
        Ly.closeSheet();
        renderPanel();
        Ly.toast('Sohbet adı güncellendi', { type: 'good' });
      });
    }
  });
}
function togglePin(id) {
  var c = getChat(id);
  if (!c) return;
  c.pinned = !c.pinned;
  c.guncelleme = now();
  try { Ly.save(); } catch (e) {}
  renderPanel();
  Ly.toast(c.pinned ? 'Sohbet sabitlendi' : 'Sabitleme kaldırıldı', { type: 'good', duration: 1600 });
}

/* ---------- Ses ---------- */
function micUi() {
  var btn = document.querySelector('[data-ai-mic]');
  if (!btn) return;
  btn.classList.toggle('recording', A.recording);
  btn.innerHTML = Ly.icon(A.recording ? 'mic-off' : 'mic');
  btn.setAttribute('aria-label', A.recording ? 'Ses kaydını durdur' : 'Sesle yaz');
}
function startVoice() {
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { Ly.toast('Bu tarayıcı sesle yazmayı desteklemiyor. Chrome veya Edge dene.', { type: 'bad' }); return; }
  if (A.recording) { stopVoice(); return; }
  try {
    var recog = new SR();
    A.recognition = recog;
    recog.lang = 'tr-TR';
    recog.continuous = false;
    recog.interimResults = true;
    recog.maxAlternatives = 1;
    var base = (document.getElementById('aiInput') || {}).value || A.draft || '';
    if (base && !/\s$/.test(base)) base += ' ';
    A.voiceBase = base;
    recog.onstart = function () { A.recording = true; micUi(); };
    recog.onresult = function (ev) {
      var txt = '';
      for (var i = ev.resultIndex; i < ev.results.length; i++) txt += ev.results[i][0].transcript;
      var val = (A.voiceBase + txt).slice(0, MAX_INPUT);
      A.draft = val;
      var ta = document.getElementById('aiInput');
      if (ta) { ta.value = val; autosizeInput(); }
    };
    recog.onerror = function (ev) {
      var map = {
        'not-allowed': 'Mikrofon izni verilmedi.',
        'no-speech': 'Ses duyulmadı; tekrar dene.',
        'audio-capture': 'Mikrofon bulunamadı.',
        'network': 'Ses tanıma için internet bağlantısı gerekli.',
        'aborted': ''
      };
      var msg = map[ev.error] != null ? map[ev.error] : 'Ses tanıma hatası: ' + ev.error;
      if (msg) Ly.toast(msg, { type: 'bad' });
    };
    recog.onend = function () { A.recording = false; A.recognition = null; micUi(); };
    recog.start();
  } catch (e) {
    A.recording = false; micUi();
    Ly.toast('Mikrofon başlatılamadı: ' + aiErrorText(e), { type: 'bad' });
  }
}
function stopVoice() {
  if (A.recognition) { try { A.recognition.stop(); } catch (e) {} }
  A.recording = false;
  micUi();
}

/* ---------- Fotoğraf ---------- */
function blobToDataUrl(blob) {
  return new Promise(function (resolve, reject) {
    var r = new FileReader();
    r.onload = function () { resolve(String(r.result || '')); };
    r.onerror = function () { reject(r.error || new Error('Dosya okunamadı.')); };
    r.readAsDataURL(blob);
  });
}
async function onPhotoChosen(ev) {
  var file = ev.target.files && ev.target.files[0];
  ev.target.value = '';
  if (!file) return;
  if (!/^image\//.test(file.type)) { Ly.toast('Yalnızca fotoğraf ekleyebilirsin.', { type: 'bad' }); return; }
  if (file.size > 20 * 1024 * 1024) { Ly.toast('Fotoğraf çok büyük (en fazla 20 MB).', { type: 'bad' }); return; }
  var toast = Ly.toast('Fotoğraf hazırlanıyor…', { duration: 12000 });
  try {
    var comp = await Ly.compressImage(file, { maxDim: 1400, quality: .8, thumbDim: 620, thumbQuality: .66 });
    var dataUrl = await blobToDataUrl(comp.blob);
    A.pendingImage = { dataUrl: dataUrl, thumb: comp.thumb, w: comp.width, h: comp.height, name: file.name || 'foto.jpg' };
    if (toast) toast.remove();
    renderPanel();
    focusComposer();
  } catch (e) {
    if (toast) toast.remove();
    Ly.toast('Fotoğraf açılamadı: ' + (e.message || e), { type: 'bad' });
  }
}

/* ---------- Aç / kapat ---------- */
function initAI() {
  if (!A.bound) {
    A.bound = true;
    loadModelCache();
    if (A.mode === 'normal') {
      var saved = readLS(LS.mode, 'normal');
      if (MODE_TEXT[saved]) A.mode = saved;
    }
    bindPanel();
    window.addEventListener('online', function () { updateHead(); });
    window.addEventListener('offline', function () { updateHead(); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden && A.open) updateHead(); });
  }
  if (!Ly.state || A.prepared) return;
  migrateLegacy();
  if (!Array.isArray(Ly.state.aiChats)) Ly.state.aiChats = [];
  Ly.state.aiChats.forEach(function (c) {
    if (!c.id) c.id = 'chat_' + Ly.uid();
    if (!Array.isArray(c.mesajlar)) c.mesajlar = [];
    if (!c.baslik) c.baslik = 'Sohbet';
    c.olusturma = +c.olusturma || +c.u || now();
    c.guncelleme = +c.guncelleme || +c.u || c.olusturma;
  });
  A.prepared = true;
  if (!currentChat()) {
    var latest = latestChat();
    if (latest) setCurrent(latest.id);
  }
  if (provider() === 'gemini' && geminiKey()) fillModelSelectSafe();
}

function openAIPanel(prompt, chatId) {
  initAI();
  if (!Ly.state) { if (window.LyAuth) LyAuth.showAuth(); return; }
  var panel = document.getElementById('aiPanel');
  if (!panel) return;
  A.open = true;
  A.view = 'chat';
  if (chatId && getChat(chatId)) setCurrent(chatId);
  if (!currentChat()) {
    var latest = latestChat();
    if (latest) setCurrent(latest.id);
  }
  if (!A.busy) {
    A.busy = false;
    A.streamText = '';
    A.streamSources = [];
  }
  panel.classList.add('open');
  panel.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  if (prompt) A.pendingPrompt = str(prompt);
  if (prompt && hasConfig() && !A.busy) {
    A.draft = str(prompt);
    A.pendingPrompt = '';
    renderPanel();
    setTimeout(function () { sendCurrent(); }, 30);
  } else {
    if (A.pendingPrompt && !A.draft) A.draft = A.pendingPrompt;
    renderPanel();
    focusComposer();
  }
}
function closeAIPanel() {
  var panel = document.getElementById('aiPanel');
  if (!panel) return;
  panel.classList.remove('open');
  panel.setAttribute('aria-hidden', 'true');
  A.open = false;
  stopVoice();
  stopSpeech();
  var ta = document.getElementById('aiInput');
  if (ta) A.draft = ta.value;
  if (document.body.style.overflow === 'hidden') document.body.style.overflow = '';
}

/* ---------- Olaylar ---------- */
function bindPanel() {
  var panel = document.getElementById('aiPanel');
  if (!panel) return;
  panel.addEventListener('click', function (ev) {
    var t = ev.target;
    if (t.closest('#aiCloseBtn')) { closeAIPanel(); return; }
    if (t.closest('#aiNewBtn')) { newChat(); return; }
    if (t.closest('#aiHistoryBtn')) { A.view = A.view === 'history' ? 'chat' : 'history'; renderPanel(); focusComposer(); return; }
    if (t.closest('[data-ai-back]')) { A.view = 'chat'; renderPanel(); focusComposer(); return; }
    if (t.closest('[data-ai-settings]')) { openSettings(); return; }
    if (t.closest('[data-ai-send]')) { if (A.busy) stopAI(); else sendCurrent(); return; }
    if (t.closest('[data-ai-camera]')) { var f = document.getElementById('aiFile'); if (f) f.click(); return; }
    if (t.closest('[data-ai-mic]')) { startVoice(); return; }
    if (t.closest('[data-ai-attach-remove]')) { A.pendingImage = null; renderPanel(); focusComposer(); return; }
    if (t.closest('[data-ai-open-panel]')) { return; }
    var modeBtn = t.closest('[data-ai-mode]');
    if (modeBtn) {
      A.mode = MODE_TEXT[modeBtn.dataset.aiMode] ? modeBtn.dataset.aiMode : 'normal';
      writeLS(LS.mode, A.mode);
      renderQuick(); updateHead();
      var chip = document.querySelector('.ai-mode-chip');
      if (chip) chip.textContent = modeLabel();
      Ly.toast(A.mode === 'quiz' ? 'Quiz modu açık: sorular ve cevap anahtarı' : A.mode === 'explain' ? 'Anlat modu açık: adım adım anlatım' : 'Normal mod', { duration: 2200 });
      return;
    }
    var quick = t.closest('[data-ai-quick]');
    if (quick) {
      var q = QUICK.filter(function (x) { return x.id === quick.dataset.aiQuick; })[0];
      if (!q) return;
      A.view = 'chat';
      A.draft = q.prompt;
      if (!hasConfig()) { openAIPanel(q.prompt); return; }
      sendCurrent(q.prompt);
      return;
    }
    var chatBtn = t.closest('[data-ai-chat]');
    if (chatBtn) { openChat(chatBtn.dataset.aiChat); return; }
    var pinBtn = t.closest('[data-ai-pin]');
    if (pinBtn) { togglePin(pinBtn.dataset.aiPin); return; }
    var renBtn = t.closest('[data-ai-rename]');
    if (renBtn) { renameChat(renBtn.dataset.aiRename); return; }
    var delBtn = t.closest('[data-ai-delete]');
    if (delBtn) { deleteChat(delBtn.dataset.aiDelete); return; }
    var copyBtn = t.closest('[data-ai-copy]');
    if (copyBtn) {
      var cm = messageAt(+copyBtn.dataset.aiCopy);
      if (cm) copyText(cm.t).then(function () { Ly.toast('Kopyalandı', { type: 'good', duration: 1500 }); });
      return;
    }
    var speakBtn = t.closest('[data-ai-speak]');
    if (speakBtn) {
      var sm = messageAt(+speakBtn.dataset.aiSpeak);
      if (sm) speak(sm.t);
      return;
    }
    var remBtn = t.closest('[data-ai-remember]');
    if (remBtn) {
      var rm = messageAt(+remBtn.dataset.aiRemember);
      if (rm) { addMemory(plainText(rm.t).slice(0, 500)); if (Array.isArray(Ly.state.aiMemory)) try { Ly.save(); } catch (e) {} }
      return;
    }
    var retryBtn = t.closest('[data-ai-retry]');
    if (retryBtn) { retryMessage(+retryBtn.dataset.aiRetry); return; }
  });
  panel.addEventListener('focusin', function () { /* odak panelin içinde kalır */ });
  panel.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Tab') return;
    var f = $$('button:not([disabled]),textarea:not([disabled]),input:not([disabled]),select:not([disabled]),a[href]', panel).filter(function (x) { return x.offsetParent !== null; });
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
    else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
  });
}

/* ---------- Dışa açılan API ---------- */
Ly.openAI = openAIPanel;
Ly.closeAI = closeAIPanel;
Ly.aiOnRemoteChange = function () {
  if (!A.open) return;
  setTimeout(function () {
    if (!Ly.state) return;
    if (A.busy) return;
    if (A.view === 'chat') renderPanel(); else renderPanel();
  }, 120);
};
Ly.aiRefreshModels = function () { return discoverModels({ render: true }); };
Ly.aiContext = buildContext;
Ly.aiSettingsProvider = provider;
Ly.aiHasConfig = hasConfig;

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initAI);
else initAI();

})();
