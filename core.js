/* ==========================================================================
   LYRICA 4 · Çekirdek
   Durum, kalıcılık, tarih, erişilebilirlik ve ortak arayüz araçları.
   ========================================================================== */
'use strict';

const Ly = window.Lyrica = {
  version: '4.0.0',
  state: null,
  user: null,
  route: 'bugun',
  params: {},
  pages: {},
  booted: false
};

const L_STORE = {
  legacy: 'yks_v1',
  uid: 'yks_uid',
  ui: 'lyrica_ui',
  legacyClaim: 'lyrica_legacy_claim',
  guest: 'lyrica_guest_v4'
};
Ly.store = L_STORE;

const VARSAYILAN_DERSLER = [
  'Matematik', 'Geometri', 'Fizik', 'Kimya', 'Biyoloji',
  'Türkçe', 'Edebiyat', 'Tarih', 'Coğrafya', 'Felsefe',
  'Din Kültürü', 'İngilizce', 'Diğer'
];
const GUNLER = [
  { k: 1, kisa: 'Pzt', uzun: 'Pazartesi' }, { k: 2, kisa: 'Sal', uzun: 'Salı' },
  { k: 3, kisa: 'Çar', uzun: 'Çarşamba' }, { k: 4, kisa: 'Per', uzun: 'Perşembe' },
  { k: 5, kisa: 'Cum', uzun: 'Cuma' }, { k: 6, kisa: 'Cmt', uzun: 'Cumartesi' },
  { k: 0, kisa: 'Paz', uzun: 'Pazar' }
];
Ly.DERSLER = VARSAYILAN_DERSLER;
Ly.GUNLER = GUNLER;

const AY_ADLARI = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const KISA_GUNLER = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];

function lyDefaults() {
  return {
    surum: 4,
    profil: {
      ad: '', alan: 'SAY', universite: '', bolum: 'Tıp Fakültesi',
      hedefSiralama: '', tytHedef: '', aytHedef: '',
      sinavTarihi: '2027-06-19', gunlukVideoHedef: 2, gunlukSoruHedef: 120,
      gunlukDakikaHedef: 240, motto: ''
    },
    ayar: {
      rutinler: ['Paragraf', 'Problem', 'Geometri'],
      gunBaslangic: '08:00', gunBitis: '23:00',
      haftaSonuCalis: true, otomatikPlan: true,
      kaynakOnceligi: 'bitis', dersRenkleri: {},
      bildirim: false, odakSesi: true, nefes: true,
      planHorizon: 14, gunlukMola: 10, pomodoro: 25,
      yedekleme: true, unutmaSuresi: 7
    },
    kaynaklar: [],
    gorevler: [],
    sureler: [],
    aktifSayac: null,
    haftalar: [],
    kacan: {},
    program: {},
    yanlislar: [],
    konuTakip: {},
    konuTakipU: 0,
    rutinler: [],
    kaynakTamam: {},
    programTamam: {},
    elleGorevler: {},
    sinavlar: [],
    kartlar: [],
    notlar: [],
    takvim: [],
    saglik: [],
    videoNotlari: [],
    hedefler: [],
    aiMemory: [],
    aiChats: [],
    cop: [],
    silinen: {},
    aiAyar: { model: '', proxyUrl: '', grounding: true, kisisel: true, ton: 'samimi' },
    meta: { olusturma: Date.now(), sonKaydet: 0, migration: 0 }
  };
}
Ly.defaults = lyDefaults;

Ly.esc = function (s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
};
Ly.attr = Ly.esc;
Ly.icon = function (ad, sinif) {
  return '<svg class="icon ' + (sinif || '') + '" aria-hidden="true"><use href="#i-' + Ly.esc(ad) + '"></use></svg>';
};
Ly.iconlariDoldur = function (kok) {
  (kok || document).querySelectorAll('[data-ic]').forEach(el => {
    if (el.dataset.icDoldu === '1') return;
    const sinif = el.getAttribute('class') || '';
    el.innerHTML = Ly.icon(el.dataset.ic, /icon-sm/.test(sinif) ? 'icon-sm' : /icon-lg/.test(sinif) ? 'icon-lg' : '');
    el.dataset.icDoldu = '1';
  });
};
Ly.uid = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); };
Ly.now = function () { return Date.now(); };
Ly.clone = function (x) { return x == null ? x : JSON.parse(JSON.stringify(x)); };
Ly.safeUrl = function (u) {
  if (!u) return '';
  try {
    const x = new URL(String(u), location.href);
    return /^https?:$/.test(x.protocol) ? x.href : '';
  } catch (e) { return ''; }
};
Ly.dom = function (html) {
  const t = document.createElement('template');
  t.innerHTML = String(html || '').trim();
  return t.content.firstElementChild;
};

/* ---------- Tarih ve biçim ---------- */
Ly.today = function () { return Ly.dateStr(new Date()); };
Ly.dateStr = function (d) {
  if (!(d instanceof Date) || isNaN(d.getTime())) return '';
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
};
Ly.parseDate = function (s) {
  if (s instanceof Date) return new Date(s.getFullYear(), s.getMonth(), s.getDate());
  if (!s || typeof s !== 'string') return new Date(NaN);
  const p = s.slice(0, 10).split('-');
  if (p.length !== 3) return new Date(NaN);
  return new Date(+p[0], +p[1] - 1, +p[2]);
};
Ly.addDays = function (s, n) {
  const d = Ly.parseDate(s);
  d.setDate(d.getDate() + n);
  return Ly.dateStr(d);
};
Ly.daysBetween = function (a, b) {
  const A = Ly.parseDate(a), B = Ly.parseDate(b);
  if (isNaN(A) || isNaN(B)) return 0;
  return Math.round((B - A) / 86400000);
};
Ly.startOfWeek = function (s) {
  const d = Ly.parseDate(s || Ly.today());
  const w = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - w);
  return Ly.dateStr(d);
};
Ly.endOfWeek = function (s) { return Ly.addDays(Ly.startOfWeek(s), 6); };
Ly.dayOfWeek = function (s) { return Ly.parseDate(s).getDay(); };
Ly.fmtDate = function (s, opt) {
  const d = Ly.parseDate(s);
  if (isNaN(d)) return '—';
  return d.toLocaleDateString('tr-TR', Object.assign({ day: 'numeric', month: 'long', year: 'numeric' }, opt || {}));
};
Ly.fmtShort = function (s) {
  const d = Ly.parseDate(s);
  if (isNaN(d)) return '—';
  return d.getDate() + ' ' + AY_ADLARI[d.getMonth()].slice(0, 3);
};
Ly.fmtDay = function (s) {
  const d = Ly.parseDate(s);
  if (isNaN(d)) return '—';
  return KISA_GUNLER[d.getDay()] + ', ' + d.getDate() + ' ' + AY_ADLARI[d.getMonth()];
};
Ly.dayName = function (s) {
  const d = Ly.parseDate(s);
  if (isNaN(d)) return '';
  return d.toLocaleDateString('tr-TR', { weekday: 'long' });
};
Ly.relativeDay = function (s) {
  if (!s) return '';
  const f = Ly.daysBetween(Ly.today(), s);
  if (f === 0) return 'Bugün';
  if (f === 1) return 'Yarın';
  if (f === -1) return 'Dün';
  if (f > 1 && f < 7) return f + ' gün sonra';
  if (f < -1 && f > -7) return Math.abs(f) + ' gün önce';
  return Ly.fmtDate(s, { year: undefined });
};
Ly.weekLabel = function (monday) {
  return Ly.fmtShort(monday) + ' – ' + Ly.fmtShort(Ly.addDays(monday, 6));
};
Ly.minutes = function (sn) {
  if (!sn) return '0 dk';
  const dk = Math.round(sn / 60);
  if (dk < 60) return dk + ' dk';
  const s = Math.floor(dk / 60), k = dk % 60;
  return s + ' sa' + (k ? ' ' + k + ' dk' : '');
};
Ly.clockFmt = function (sn) {
  sn = Math.max(0, Math.floor(sn || 0));
  const h = Math.floor(sn / 3600), m = Math.floor((sn % 3600) / 60), s = sn % 60;
  return (h ? String(h).padStart(2, '0') + ':' : '') + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
};
Ly.timeAgo = function (ts) {
  if (!ts) return '';
  const f = Math.floor((Date.now() - ts) / 60000);
  if (f < 1) return 'az önce';
  if (f < 60) return f + ' dk önce';
  const s = Math.floor(f / 60);
  if (s < 24) return s + ' sa önce';
  return Math.floor(s / 24) + ' gün önce';
};
Ly.examCountdown = function () {
  const t = (Ly.state && Ly.state.profil.sinavTarihi) || '2027-06-19';
  return Ly.daysBetween(Ly.today(), t);
};

/* ---------- Durum / kalıcılık ---------- */
Ly.guestMode = function () { return !Ly.user || Ly.user.uid === 'local'; };
Ly.dataKey = function (uid) {
  if (!uid || uid === 'local') return L_STORE.guest;
  return 'lyrica_v4_' + uid;
};
Ly.hasContent = function (s) {
  if (!s) return false;
  return !!(s.profil && (s.profil.ad || s.profil.universite || s.profil.sinavTarihi)) ||
    (s.kaynaklar && s.kaynaklar.length) || (s.gorevler && s.gorevler.length) ||
    (s.notlar && s.notlar.length) || (s.yanlislar && s.yanlislar.length) ||
    (s.sinavlar && s.sinavlar.length) || (s.sureler && s.sureler.length) ||
    (s.kartlar && s.kartlar.length) || (s.haftalar && s.haftalar.length) ||
    (s.konuTakip && Object.keys(s.konuTakip).length) ||
    (s.program && Object.keys(s.program).length) ||
    (s.elleGorevler && Object.keys(s.elleGorevler).length);
};
Ly.readJson = function (key) {
  try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; }
};
Ly.normalize = function (raw, uid) {
  const base = lyDefaults();
  const s = Object.assign(base, raw && typeof raw === 'object' ? raw : {});
  s.profil = Object.assign(lyDefaults().profil, s.profil || {});
  s.ayar = Object.assign(lyDefaults().ayar, s.ayar || {});
  s.meta = Object.assign({ olusturma: Date.now(), sonKaydet: 0, migration: 0 }, s.meta || {});
  ['kaynaklar', 'gorevler', 'sureler', 'haftalar', 'yanlislar', 'rutinler', 'sinavlar', 'kartlar', 'notlar', 'takvim', 'saglik', 'videoNotlari', 'hedefler', 'aiMemory', 'aiChats', 'cop'].forEach(k => {
    if (!Array.isArray(s[k])) s[k] = [];
  });
  ['program', 'kaynakTamam', 'programTamam', 'elleGorevler', 'konuTakip', 'kacan', 'silinen'].forEach(k => {
    if (!s[k] || typeof s[k] !== 'object' || Array.isArray(s[k])) s[k] = {};
  });
  s.ayar.rutinler = Array.isArray(s.ayar.rutinler) ? s.ayar.rutinler.filter(Boolean) : lyDefaults().ayar.rutinler;
  if (!s.profil.bolum) s.profil.bolum = 'Tıp Fakültesi';
  if (!s.profil.sinavTarihi || !/^\d{4}-\d{2}-\d{2}$/.test(s.profil.sinavTarihi)) s.profil.sinavTarihi = '2027-06-19';
  if (uid) s.meta.sonUid = uid;
  s.kaynaklar.forEach(k => {
    if (!k.id) k.id = Ly.uid();
    if (!k.ders) k.ders = 'Diğer';
    k.toplamVideo = Math.max(0, parseInt(k.toplamVideo, 10) || (Array.isArray(k.videolar) ? k.videolar.length : 0));
    k.gunlukVideo = Math.max(1, parseInt(k.gunlukVideo, 10) || 1);
    if (!Array.isArray(k.gunler) || !k.gunler.length) k.gunler = [1, 2, 3, 4, 5];
    if (!Array.isArray(k.videolar)) k.videolar = [];
    if (!k.baslangic) k.baslangic = Ly.today();
    if (k.gunlukVideo > 12) k.gunlukVideo = 12;
  });
  s.elleGorevler = s.elleGorevler || {};
  Object.values(s.elleGorevler).forEach(g => {
    if (!g.id) g.id = Ly.uid();
    if (!g.tarih) g.tarih = Ly.today();
  });
  s.sinavlar.forEach(e => { if (!e.id) e.id = Ly.uid(); });
  s.kartlar.forEach(c => { if (!c.id) c.id = Ly.uid(); });
  s.notlar.forEach(n => { if (!n.id) n.id = Ly.uid(); });
  s.meta.migration = Math.max(4, s.meta.migration || 0);
  return s;
};
Ly.loadForUser = function (uid) {
  const key = Ly.dataKey(uid);
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { raw = null; }
  if (!raw) {
    const claim = localStorage.getItem(L_STORE.legacyClaim);
    const guestRaw = Ly.readJson(L_STORE.guest);
    const legacyRaw = Ly.readJson(L_STORE.legacy);
    let kaynakRaw = null, kaynakAd = '';
    if (!uid || uid === 'local') {
      if (guestRaw) { kaynakRaw = guestRaw; kaynakAd = 'guest'; }
      else if (legacyRaw) { kaynakRaw = legacyRaw; kaynakAd = 'legacy'; }
    } else if (guestRaw && Ly.hasContent(guestRaw) && (!claim || claim === uid)) {
      kaynakRaw = guestRaw; kaynakAd = 'guest';
    } else if (legacyRaw && Ly.hasContent(legacyRaw) && (!claim || claim === uid)) {
      kaynakRaw = legacyRaw; kaynakAd = 'legacy';
    }
    raw = kaynakRaw ? Ly.clone(kaynakRaw) : lyDefaults();
    if (kaynakRaw && Ly.hasContent(kaynakRaw)) {
      localStorage.setItem(L_STORE.legacyClaim, uid || 'local');
      raw.meta = Object.assign({}, raw.meta || {}, { migration: 4, migratedFrom: kaynakAd, migratedAt: Date.now() });
      try { localStorage.setItem(key, JSON.stringify(raw)); } catch (e) {}
    }
  }
  Ly.state = Ly.normalize(raw, uid);
  Ly.user = uid ? (uid === 'local' ? { uid: 'local', isAnonymous: true, displayName: 'Misafir' } : { uid }) : null;
  Ly.rebuildTasks({ save: false });
  return Ly.state;
};
Ly.save = function (opts) {
  const o = opts || {};
  if (!Ly.state) return;
  Ly.state.meta.sonKaydet = Date.now();
  try {
    localStorage.setItem(Ly.dataKey(Ly.user && Ly.user.uid), JSON.stringify(Ly.state));
  } catch (e) {
    console.warn('Kaydetme hatası', e);
    if (!o.silent) Ly.toast('Cihaz depolaması dolu olabilir. Fotoğrafları küçültmeyi dene.', { type: 'bad' });
  }
  window.dispatchEvent(new CustomEvent('lyrica:save', { detail: { state: Ly.state } }));
};
Ly.syncPlan = function () { Ly.rebuildTasks({ save: false }); };
Ly.planYenile = function () { Ly.rebuildTasks({ save: true }); };
Ly.reloadAfterAuth = function () { if (Ly.state) Ly.renderPage(); Ly.refreshShell(); };

/* ---------- Plan motoru ---------- */
Ly.sourceDoneSet = function (k) {
  const map = (Ly.state.kaynakTamam || {})[k.id] || {};
  const set = new Set();
  Object.keys(map).forEach(no => { if (map[no] && map[no].bitti) set.add(+no); });
  return set;
};
Ly.sourceProgress = function (k) {
  const done = Ly.sourceDoneSet(k);
  const toplam = Math.max(1, k.toplamVideo || done.size || 1);
  return { done: done.size, total: toplam, pct: Math.min(100, Math.round(done.size / toplam * 100)) };
};
Ly.videoLabel = function (k, nos) {
  if (!nos || !nos.length) return 'Video';
  if (k && Array.isArray(k.videolar)) {
    const withTitle = nos.filter(n => k.videolar[n - 1] && k.videolar[n - 1].baslik);
    if (withTitle.length === nos.length) return nos.map(n => n + '. ' + k.videolar[n - 1].baslik).join(', ');
  }
  if (nos.length === 1) return nos[0] + '. video';
  if (nos.length === 2) return nos[0] + '. ve ' + nos[1] + '. video';
  return nos[0] + '–' + nos[nos.length - 1] + '. videolar';
};
Ly.sourceLinks = function (k, nos) {
  const links = [];
  (nos || []).forEach(n => {
    const v = k.videolar && k.videolar[n - 1];
    if (v && v.link) links.push({ no: n, url: Ly.safeUrl(v.link) });
  });
  if (!links.length && k.link) links.push({ no: 0, url: Ly.safeUrl(k.link) });
  return links.filter(l => l.url);
};
Ly.makeSourceTask = function (k, nos, date, doneInfo) {
  return {
    id: 'kaynak_' + k.id + '_v' + nos.join('-'),
    tarih: date, metin: k.ders + ' · ' + k.ad + ': ' + Ly.videoLabel(k, nos),
    kaynakId: k.id, videoNos: nos.slice(), linkler: Ly.sourceLinks(k, nos),
    tur: 'kaynak', bitti: !!(doneInfo && doneInfo.bitti), bitisGun: doneInfo ? doneInfo.g : null,
    u: doneInfo ? (doneInfo.u || 0) : 0
  };
};
Ly.rebuildTasks = function (opts) {
  const o = opts || {};
  if (!Ly.state) return;
  const S = Ly.state, bg = Ly.today(), out = [];
  const today = bg;
  (S.kaynaklar || []).forEach(k => {
    if (k.s === 1) return;
    const done = Ly.sourceDoneSet(k);
    const doneMap = (S.kaynakTamam || {})[k.id] || {};
    const kalan = [];
    for (let n = 1; n <= k.toplamVideo; n++) if (!done.has(n)) kalan.push(n);
    Object.keys(doneMap).forEach(no => {
      const info = doneMap[no];
      if (!info || !info.bitti) return;
      out.push(Ly.makeSourceTask(k, [+no], info.g || bg, info));
    });
    if (!kalan.length || !Array.isArray(k.gunler) || !k.gunler.length || !k.gunlukVideo) return;
    const hedefTarih = k.baslangic && k.baslangic > today ? k.baslangic : today;
    let d = Ly.parseDate(hedefTarih);
    let i = 0, guard = 0;
    const horizon = Math.max(7, Math.min(60, S.ayar.planHorizon || 14));
    while (i < kalan.length && guard++ < 500) {
      const ds = Ly.dateStr(d);
      if (k.gunler.includes(d.getDay()) && Ly.daysBetween(today, ds) <= horizon) {
        const bugunBiten = out.filter(t => t.kaynakId === k.id && t.bitti && t.bitisGun === ds)
          .reduce((sum, t) => sum + t.videoNos.length, 0);
        const kota = Math.max(0, k.gunlukVideo - (ds === today ? bugunBiten : 0));
        if (kota > 0) {
          const nos = kalan.slice(i, i + kota);
          out.push(Ly.makeSourceTask(k, nos, ds, null));
          i += nos.length;
        }
      }
      d.setDate(d.getDate() + 1);
      if (Ly.daysBetween(today, Ly.dateStr(d)) > horizon + 2) break;
    }
  });
  if (S.ayar.otomatikPlan !== false) {
    Object.values(S.elleGorevler || {}).forEach(g => {
      if (!g || g.s) return;
      out.push({
        id: g.id || Ly.uid(), tarih: g.tarih || bg, metin: g.metin || 'Görev',
        kaynakId: null, videoNos: [], linkler: Array.isArray(g.linkler) ? g.linkler.filter(l => Ly.safeUrl(l.url)) : [],
        tur: 'elle', bitti: !!g.bitti, bitisGun: g.bitisGun || null, u: g.u || 0
      });
    });
    Object.keys(S.program || {}).forEach(m => {
      const hafta = S.program[m];
      if (!Array.isArray(hafta)) return;
      hafta.forEach((liste, i) => {
        if (!Array.isArray(liste)) return;
        const ds = Ly.addDays(m, i);
        liste.forEach(it => {
          if (!it || !it.id || it.s) return;
          const info = (S.programTamam || {})[it.id];
          out.push({
            id: 'program_' + it.id, tarih: ds, metin: it.metin || 'Program',
            kaynakId: null, videoNos: [], linkler: [], tur: 'program', progId: it.id,
            bitti: !!(info && info.bitti), bitisGun: info ? info.g : null,
            u: it.u || (info && info.u) || 0
          });
        });
      });
    });
  }
  const seen = new Set();
  S.gorevler = out.filter(g => {
    if (!g || !g.id || seen.has(g.id)) return false;
    seen.add(g.id); return true;
  }).sort((a, b) => (a.tarih || '').localeCompare(b.tarih || '') || (a.metin || '').localeCompare(b.metin || '', 'tr'));
  if (o.save !== false) Ly.save({ silent: true });
};
Ly.taskToday = function () {
  const bg = Ly.today();
  return (Ly.state.gorevler || []).filter(g => g.tarih === bg || (!g.bitti && g.tur === 'elle' && g.tarih < bg));
};
Ly.taskOverdue = function () {
  const bg = Ly.today();
  return (Ly.state.gorevler || []).filter(g => !g.bitti && g.tarih < bg && g.tur === 'elle');
};
Ly.toggleTask = function (id, opts) {
  const S = Ly.state, g = (S.gorevler || []).find(x => x.id === id);
  if (!g) return false;
  const target = !g.bitti, u = Ly.now(), bg = Ly.today();
  if (g.tur === 'kaynak' && g.kaynakId) {
    if (!S.kaynakTamam[g.kaynakId]) S.kaynakTamam[g.kaynakId] = {};
    g.videoNos.forEach(n => {
      S.kaynakTamam[g.kaynakId][n] = target ? { u, bitti: true, g: bg } : { u, bitti: false };
    });
  } else if (g.tur === 'program' && g.progId) {
    S.programTamam[g.progId] = target ? { u, bitti: true, g: bg } : { u, bitti: false };
  } else if (g.tur === 'elle') {
    if (!S.elleGorevler[g.id]) S.elleGorevler[g.id] = { id: g.id, tarih: g.tarih, metin: g.metin };
    S.elleGorevler[g.id].bitti = target;
    S.elleGorevler[g.id].bitisGun = target ? bg : null;
    S.elleGorevler[g.id].u = u;
  }
  g.bitti = target;
  g.bitisGun = target ? bg : null;
  g.u = u;
  Ly.rebuildTasks({ save: false });
  Ly.save();
  if (target) Ly.confetti(g.id);
  if (!opts || opts.render !== false) Ly.renderPage();
  return true;
};
Ly.undoTask = function (id) { Ly.toggleTask(id, { render: true }); };
Ly.completeDays = function () {
  const set = new Set();
  (Ly.state.gorevler || []).forEach(g => { if (g.bitti && g.bitisGun) set.add(g.bitisGun); });
  (Ly.state.sureler || []).forEach(s => { if (s.gun && s.sn >= 60) set.add(s.gun); });
  return set;
};
Ly.streak = function () {
  const set = Ly.completeDays();
  let d = Ly.parseDate(Ly.today());
  if (!set.has(Ly.dateStr(d))) d.setDate(d.getDate() - 1);
  let n = 0, guard = 0;
  while (set.has(Ly.dateStr(d)) && guard++ < 3650) { n++; d.setDate(d.getDate() - 1); }
  return n;
};
Ly.bestStreak = function () {
  const days = [...Ly.completeDays()].sort();
  let best = 0, cur = 0, prev = null;
  days.forEach(d => {
    if (prev && Ly.daysBetween(prev, d) === 1) cur++; else cur = 1;
    best = Math.max(best, cur); prev = d;
  });
  return best;
};
Ly.todayMinutes = function () {
  const bg = Ly.today();
  return Math.round((Ly.state.sureler || []).filter(s => s.gun === bg).reduce((a, s) => a + (+s.sn || 0), 0) / 60);
};
Ly.todayTasks = function () {
  const t = Ly.taskToday();
  return { total: t.length, done: t.filter(g => g.bitti).length, pct: t.length ? Math.round(t.filter(g => g.bitti).length / t.length * 100) : 0 };
};
Ly.studyHeat = function (weeks) {
  const w = weeks || 20, set = Ly.completeDays(), days = [];
  const start = Ly.addDays(Ly.startOfWeek(Ly.today()), -(w - 1) * 7);
  for (let i = 0; i < w * 7; i++) {
    const d = Ly.addDays(start, i);
    days.push({ date: d, n: set.has(d) ? 1 + (Ly.state.sureler || []).filter(s => s.gun === d).length : 0 });
  }
  return days;
};

/* ---------- Arayüz yardımcıları ---------- */
Ly.empty = function (icon, title, text, action) {
  return '<div class="empty"><div class="empty-icon">' + Ly.icon(icon, 'icon-lg') + '</div><h3>' + Ly.esc(title) + '</h3><p>' + Ly.esc(text) + '</p>' + (action || '') + '</div>';
};
Ly.card = function (title, body, opts) {
  const o = opts || {};
  return '<section class="card ' + (o.cls || '') + '">' +
    (title ? '<div class="card-head"><div><div class="card-title">' + title + '</div>' + (o.sub ? '<div class="card-sub">' + Ly.esc(o.sub) + '</div>' : '') + '</div>' + (o.right || '') + '</div>' : '') +
    body + '</section>';
};
Ly.bar = function (pct, cls) {
  return '<div class="bar ' + (cls || '') + '" role="progressbar" aria-valuenow="' + Math.round(pct) + '" aria-valuemin="0" aria-valuemax="100"><i style="width:' + Math.max(0, Math.min(100, pct)) + '%"></i></div>';
};
Ly.ring = function (pct, num, label, size) {
  return '<div class="ring" style="--p:' + Math.max(0, Math.min(100, pct)) + ';' + (size ? '--size:' + size + 'px' : '') + '"><div class="ring-inner"><div class="ring-num">' + num + '</div><div class="ring-lbl">' + Ly.esc(label) + '</div></div></div>';
};
Ly.badge = function (text, kind) { return '<span class="badge ' + (kind || '') + '">' + Ly.esc(text) + '</span>'; };
Ly.pill = function (icon, text) { return '<span class="pill">' + (icon ? Ly.icon(icon, 'icon-sm') : '') + Ly.esc(text) + '</span>'; };
Ly.motivation = [
  ['Beyaz önlük bir hayal değil; her gün biraz daha yaklaştığın bir tarih.', 'Bugünün 1 sorusu, yarının 1 neti.'],
  ['Hedefin büyükse, bugünün küçük adımı daha kıymetli.', 'Beyaz önlük sabırla dikilir.'],
  ['Sınav zekâyı değil, istikrarı ödüllendirir.', 'Bugün defterini aç; geleceğin sana teşekkür edecek.'],
  ['Tıp fakültesi, vazgeçmeyenlerin kampüsüdür.', 'Motivasyon bekleme; rutinini başlat.'],
  ['Netler bir günlük değil, bir yılın izidir.', 'Bugünü boş geçirme; yarın iki kat çalışmak zorunda kalırsın.'],
  ['Doktor olmak, her şeyden önce kendini yönetmektir.', 'Şimdi 25 dakika odaklan.'],
  ['Zor konular, kolay günlerde değil; ısrar eden günlerde çözülür.', 'Bir konu daha biterse, bir adım daha yaklaşırsın.'],
  ['Hedefin sadece puan değil; bir insanın hayatına dokunmak.', 'Bugünkü çalışman bir gün bir hastaya umut olacak.']
];
Ly.quote = function () {
  const d = new Date();
  const i = (d.getFullYear() * 372 + d.getMonth() * 31 + d.getDate()) % Ly.motivation.length;
  return Ly.motivation[i];
};
Ly.greeting = function () {
  const h = new Date().getHours();
  const ad = (Ly.state && Ly.state.profil.ad || '').trim().split(' ')[0];
  const base = h < 6 ? 'İyi geceler' : h < 12 ? 'Günaydın' : h < 18 ? 'İyi günler' : 'İyi akşamlar';
  return base + (ad ? ', ' + ad : '');
};
Ly.toastSeq = 0;
Ly.toast = function (message, opts) {
  const o = opts || {};
  const box = document.getElementById('toasts');
  if (!box) return;
  const id = 'toast_' + (++Ly.toastSeq);
  const el = document.createElement('div');
  el.className = 'toast ' + (o.type || '');
  el.id = id;
  el.setAttribute('role', o.type === 'bad' ? 'alert' : 'status');
  const ic = o.type === 'bad' ? 'alert' : o.type === 'good' ? 'check-circle' : 'info';
  el.innerHTML = Ly.icon(ic) + '<span style="flex:1;min-width:0">' + Ly.esc(message) + '</span>' +
    (o.undo ? '<button type="button" data-toast-undo>Geri al</button>' : '') +
    '<button type="button" data-toast-close aria-label="Kapat">' + Ly.icon('x', 'icon-sm') + '</button>';
  box.appendChild(el);
  const close = () => { el.classList.add('out'); setTimeout(() => el.remove(), 250); };
  el.querySelector('[data-toast-close]').addEventListener('click', close);
  if (o.undo) el.querySelector('[data-toast-undo]').addEventListener('click', () => { try { o.undo(); } finally { close(); } });
  setTimeout(close, o.duration || (o.undo ? 7000 : 3800));
  return el;
};
Ly.confetti = function (anchorId) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'off') return;
  const box = document.getElementById('toasts');
  if (!box) return;
  for (let i = 0; i < 12; i++) {
    const p = document.createElement('i');
    p.className = 'confetti';
    p.style.left = (18 + Math.random() * 64) + 'vw';
    p.style.top = (58 + Math.random() * 22) + 'vh';
    p.style.background = i % 3 === 0 ? 'var(--accent)' : i % 3 === 1 ? 'var(--good)' : 'var(--accent-2)';
    p.style.setProperty('--dx', (Math.random() * 160 - 80) + 'px');
    p.style.setProperty('--dy', (-60 - Math.random() * 120) + 'px');
    p.style.setProperty('--rot', Math.round(Math.random() * 360) + 'deg');
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 900);
  }
};
Ly.sheetEl = null;
Ly.openSheet = function (opts) {
  const o = opts || {};
  const sheet = document.getElementById('sheet');
  const overlay = document.getElementById('overlay');
  if (!sheet) return;
  document.getElementById('sheetTitle').textContent = o.title || 'Lyrica';
  document.getElementById('sheetBody').innerHTML = o.body || '';
  const foot = document.getElementById('sheetFoot');
  foot.innerHTML = o.foot || '';
  foot.classList.toggle('hide', !o.foot);
  sheet.classList.toggle('wide', !!o.wide);
  sheet.classList.add('open');
  sheet.setAttribute('aria-hidden', 'false');
  overlay.classList.remove('hide');
  Ly.sheetEl = sheet;
  document.body.style.overflow = 'hidden';
  const focusEl = sheet.querySelector('input:not([type=hidden]),textarea,select,button.btn');
  setTimeout(() => { if (focusEl) focusEl.focus({ preventScroll: true }); }, 120);
  if (typeof o.onOpen === 'function') setTimeout(() => o.onOpen(sheet), 30);
  return sheet;
};
Ly.closeSheet = function () {
  const sheet = document.getElementById('sheet');
  const overlay = document.getElementById('overlay');
  if (sheet) { sheet.classList.remove('open'); sheet.setAttribute('aria-hidden', 'true'); }
  if (overlay) overlay.classList.add('hide');
  document.body.style.overflow = '';
  Ly.sheetEl = null;
};
Ly.confirm = function (opts) {
  return new Promise(resolve => {
    const o = opts || {};
    Ly.openSheet({
      title: o.title || 'Emin misin?',
      body: '<p style="font-size:13.5px;line-height:1.6;color:var(--text-2)">' + Ly.esc(o.message || '') + '</p>' +
        (o.detail ? '<p class="field-hint mt-3">' + Ly.esc(o.detail) + '</p>' : ''),
      foot: '<button class="btn btn-soft" data-confirm-no type="button">' + Ly.esc(o.cancelText || 'Vazgeç') + '</button>' +
        '<button class="btn ' + (o.danger ? 'btn-danger' : '') + '" data-confirm-yes type="button">' + Ly.esc(o.confirmText || 'Onayla') + '</button>',
      onOpen(sheet) {
        const finish = val => { Ly.closeSheet(); resolve(val); };
        sheet.querySelector('[data-confirm-yes]').addEventListener('click', () => finish(true), { once: true });
        sheet.querySelector('[data-confirm-no]').addEventListener('click', () => finish(false), { once: true });
        sheet._cancel = () => finish(false);
      }
    });
  });
};
Ly.openLightbox = function (src, alt) {
  const box = document.getElementById('lightbox'), img = document.getElementById('lightboxImg');
  if (!box || !img) return;
  img.src = src;
  img.alt = alt || 'Fotoğraf';
  box.classList.remove('hide');
  document.body.style.overflow = 'hidden';
};
Ly.closeLightbox = function () {
  const box = document.getElementById('lightbox');
  if (box) box.classList.add('hide');
  document.getElementById('lightboxImg').removeAttribute('src');
  document.body.style.overflow = '';
};
Ly.theme = {
  read() {
    const u = Ly.readJson(L_STORE.ui) || {};
    return Object.assign({ tema: 'sistem', vurgu: 'aurora', yazi: 'normal', hareket: true }, u);
  },
  apply(patch) {
    const u = Object.assign(Ly.theme.read(), patch || {});
    localStorage.setItem(L_STORE.ui, JSON.stringify(u));
    const h = document.documentElement;
    const systemLight = window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches;
    h.dataset.theme = u.tema === 'sistem' ? (systemLight ? 'light' : 'dark') : u.tema;
    h.dataset.accent = u.vurgu || 'aurora';
    h.dataset.font = u.yazi || 'normal';
    h.dataset.motion = u.hareket === false ? 'off' : 'on';
    const meta = document.getElementById('metaTheme');
    if (meta) meta.content = h.dataset.theme === 'light' ? '#f2f3f8' : '#07090f';
    Ly.refreshShell();
    return u;
  },
  toggle() {
    const current = document.documentElement.dataset.theme;
    return Ly.theme.apply({ tema: current === 'light' ? 'dark' : 'light' });
  }
};
if (window.matchMedia) {
  try { matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => { if (Ly.theme.read().tema === 'sistem') Ly.theme.apply({}); }); } catch (e) {}
}

/* ---------- Fotoğraflar (IndexedDB) ---------- */
Ly.photoStore = (function () {
  let dbp = null;
  function open() {
    if (dbp) return dbp;
    dbp = new Promise((resolve, reject) => {
      if (!window.indexedDB) return reject(new Error('IndexedDB yok'));
      const req = indexedDB.open('lyrica_files_v4', 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('photos')) db.createObjectStore('photos');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbp;
  }
  return {
    async put(id, blob, meta) {
      const db = await open();
      return new Promise((res, rej) => {
        const tx = db.transaction('photos', 'readwrite');
        tx.objectStore('photos').put({ blob, meta: meta || {}, ts: Date.now() }, id);
        tx.oncomplete = () => res(id);
        tx.onerror = () => rej(tx.error);
      });
    },
    async get(id) {
      const db = await open();
      return new Promise((res, rej) => {
        const tx = db.transaction('photos', 'readonly');
        const req = tx.objectStore('photos').get(id);
        req.onsuccess = () => res(req.result ? req.result.blob : null);
        req.onerror = () => rej(req.error);
      });
    },
    async delete(id) {
      const db = await open();
      return new Promise((res, rej) => {
        const tx = db.transaction('photos', 'readwrite');
        tx.objectStore('photos').delete(id);
        tx.oncomplete = () => res(true);
        tx.onerror = () => rej(tx.error);
      });
    },
    async usage() {
      const db = await open();
      return new Promise((res, rej) => {
        let count = 0, bytes = 0;
        const tx = db.transaction('photos', 'readonly');
        const req = tx.objectStore('photos').openCursor();
        req.onsuccess = () => {
          const cur = req.result;
          if (!cur) { res({ count, bytes }); return; }
          count++;
          const v = cur.value;
          bytes += v && v.blob && v.blob.size ? v.blob.size : 0;
          cur.continue();
        };
        req.onerror = () => rej(req.error);
      });
    },
    async clear() {
      const db = await open();
      return new Promise((res, rej) => {
        const tx = db.transaction('photos', 'readwrite');
        tx.objectStore('photos').clear();
        tx.oncomplete = () => res(true);
        tx.onerror = () => rej(tx.error);
      });
    }
  };
})();
Ly.compressImage = function (file, opts) {
  const o = Object.assign({ maxDim: 1600, thumbDim: 560, quality: .78, thumbQuality: .62 }, opts || {});
  return new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type)) return reject(new Error('Bu bir fotoğraf değil.'));
    const finish = (bitmap, w, h) => {
      const scale = Math.min(1, o.maxDim / Math.max(w, h));
      const cw = Math.max(1, Math.round(w * scale)), ch = Math.max(1, Math.round(h * scale));
      const c = document.createElement('canvas'); c.width = cw; c.height = ch;
      const ctx = c.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bitmap, 0, 0, cw, ch);
      const tscale = Math.min(1, o.thumbDim / Math.max(w, h));
      const tw = Math.max(1, Math.round(w * tscale)), th = Math.max(1, Math.round(h * tscale));
      const tc = document.createElement('canvas'); tc.width = tw; tc.height = th;
      tc.getContext('2d').drawImage(bitmap, 0, 0, tw, th);
      c.toBlob(blob => {
        if (!blob) return reject(new Error('Fotoğraf sıkıştırılamadı.'));
        resolve({ blob, thumb: tc.toDataURL('image/jpeg', o.thumbQuality), width: cw, height: ch });
      }, 'image/jpeg', o.quality);
    };
    if (window.createImageBitmap) {
      createImageBitmap(file, { imageOrientation: 'from-image' }).then(b => finish(b, b.width, b.height)).catch(() => legacy());
    } else legacy();
    function legacy() {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => { finish(img, img.naturalWidth, img.naturalHeight); URL.revokeObjectURL(url); };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Fotoğraf açılamadı.')); };
      img.src = url;
    }
  });
};
Ly.saveExamPhoto = async function (file) {
  const comp = await Ly.compressImage(file, { maxDim: 1600, quality: .8 });
  const id = 'foto_' + Ly.uid();
  try { await Ly.photoStore.put(id, comp.blob, { w: comp.width, h: comp.height }); } catch (e) { console.warn('Fotoğraf yerel kayda alınamadı', e); }
  return { id, thumb: comp.thumb, w: comp.width, h: comp.height };
};
Ly.photoSrc = async function (id, thumb) {
  if (id) {
    try { const b = await Ly.photoStore.get(id); if (b) return URL.createObjectURL(b); } catch (e) {}
  }
  return thumb || '';
};

/* ---------- Biçimlendirme parçacıkları ---------- */
Ly.syncChip = function (type, text) {
  const el = document.getElementById('syncChip');
  if (!el) return;
  el.className = 'sync-chip ' + (type || '');
  el.querySelector('span').textContent = text;
  el.title = text;
};
Ly.setTop = function (eyebrow, title) {
  const e = document.getElementById('topEyebrow'), t = document.getElementById('topTitle');
  if (e) e.textContent = eyebrow || '';
  if (t) t.textContent = title || 'Lyrica';
  document.title = (title ? title + ' · ' : '') + 'Lyrica';
};
Ly.refreshShell = function () {
  if (!Ly.state) return;
  const p = Ly.state.profil;
  const realEmail = Ly.user && Ly.user.email && !/@lyrica\.local$/i.test(Ly.user.email) ? Ly.user.email : '';
  const name = p.ad || (Ly.user && Ly.user.displayName) || (realEmail ? realEmail.split('@')[0] : '') || 'Misafir';
  const sideName = document.getElementById('sideName'), sideSub = document.getElementById('sideSub'), avatar = document.getElementById('sideAvatar');
  if (sideName) sideName.textContent = name;
  if (sideSub) sideSub.textContent = Ly.guestMode() ? 'Yerel kullanıcı' : (realEmail || 'Hesabına bağlı');
  if (avatar) avatar.textContent = (name || 'L').trim().charAt(0).toUpperCase() || 'L';
  const cd = Ly.examCountdown();
  const chip = document.getElementById('countdownChip');
  if (chip) { chip.querySelector('b').textContent = cd >= 0 ? cd : 0; chip.title = 'Sınava ' + Math.max(0, cd) + ' gün'; }
  const aiSub = document.getElementById('aiHeadSub');
  if (aiSub) aiSub.textContent = 'YKS koçun · ' + (navigator.onLine ? 'çevrimiçi' : 'çevrimdışı');
  Ly.markNav();
  const t = document.querySelector('.topbar-title');
  if (t && !document.querySelector('.page-head')) t.textContent = name;
};
Ly.hydrateIcons = function (root) { Ly.iconlariDoldur(root); };

if (typeof window !== 'undefined') window.Ly = Ly;
