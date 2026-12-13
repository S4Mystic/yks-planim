/* ==========================================================================
   LYRICA 4 · Kimlik, açılış ve bulut eşitleme
   Firebase Auth + Firestore (compat), yerel öncelikli birleştirme, kuyruk.
   ========================================================================== */
(function () {
  'use strict';

  var UID_KEY = 'yks_uid';
  var GUEST_PREF = 'lyrica_guest_pref';
  var AI_LEGACY_DOC = 'yapayZeka';
  var SYNC_DEBOUNCE = 1100;
  var TOMBSTONE_DAYS = 120;
  var MAX_CLOUD_CHARS = 700000;

  var authUI = {
    mode: 'login',
    method: 'email',
    busy: false,
    bound: false
  };
  var activeUid = null;
  var activeUser = null;
  var authHandledUid = '';
  var hydrating = false;
  var bootSkipped = false;
  var authListenerBound = false;

  var sync = {
    uid: null,
    user: null,
    started: false,
    unsubs: [],
    timer: null,
    flushing: false,
    queue: new Set(),
    pendingChanges: false,
    last: '',
    error: '',
    state: 'idle',
    prevIds: {},
    sentHashes: {},
    remoteHashes: {},
    renderTimer: null,
    renderLocked: false,
    lastRenderTime: 0,
    retryTimer: null,
    retryDelay: 2500
  };

  var SECTIONS = [
    { name: 'profil', kind: 'profile' },
    { name: 'kaynaklar', kind: 'array', key: 'kaynaklar' },
    { name: 'programMadde', kind: 'program', key: 'program' },
    { name: 'elleGorevler', kind: 'map', key: 'elleGorevler' },
    { name: 'kaynakTamam', kind: 'deepmap', key: 'kaynakTamam' },
    { name: 'programTamam', kind: 'map', key: 'programTamam' },
    { name: 'sureler', kind: 'array', key: 'sureler' },
    { name: 'haftalar', kind: 'array', key: 'haftalar' },
    { name: 'kacan', kind: 'object', key: 'kacan' },
    { name: 'yanlislar', kind: 'array', key: 'yanlislar' },
    { name: 'konuTakip', kind: 'konu', key: 'konuTakip' },
    { name: 'rutinler', kind: 'array', key: 'rutinler' },
    { name: 'sinavlar', kind: 'array', key: 'sinavlar' },
    { name: 'kartlar', kind: 'array', key: 'kartlar' },
    { name: 'notlar', kind: 'array', key: 'notlar' },
    { name: 'takvim', kind: 'array', key: 'takvim' },
    { name: 'saglik', kind: 'array', key: 'saglik' },
    { name: 'videoNotlari', kind: 'array', key: 'videoNotlari' },
    { name: 'hedefler', kind: 'array', key: 'hedefler' },
    { name: 'aiMemory', kind: 'array', key: 'aiMemory' },
    { name: 'aiChats', kind: 'chats', key: 'aiChats' },
    { name: 'aiAyar', kind: 'aiSettings', key: 'aiAyar' },
    { name: 'ayar', kind: 'settings', key: 'ayar' },
    { name: 'cop', kind: 'trash', key: 'cop' },
    { name: 'silinen', kind: 'tombstones', key: 'silinen' }
  ];

  /* ---------- Yardımcılar ---------- */
  function now() { return Math.min(Date.now(), Date.now() + 3600000); }
  function clone(x) { return x == null ? x : JSON.parse(JSON.stringify(x)); }
  function hash(obj) {
    var s = JSON.stringify(obj) || '';
    var h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return s.length + ':' + h;
  }
  function safeTime(v) { var n = +v || 0; return n > 0 ? n : 0; }
  function maxU(list) {
    var n = 0;
    (list || []).forEach(function (x) { n = Math.max(n, safeTime(x && (x.u || x.z || x.ts || x.olusturma))); });
    return n;
  }
  function maxMapU(map) {
    var n = 0;
    Object.keys(map || {}).forEach(function (k) {
      var v = map[k];
      n = Math.max(n, safeTime(v && (v.u || v.z || v.ts)));
    });
    return n;
  }
  function sectionByName(name) {
    for (var i = 0; i < SECTIONS.length; i++) if (SECTIONS[i].name === name) return SECTIONS[i];
    return null;
  }
  function hasKeys(o) { return !!(o && typeof o === 'object' && Object.keys(o).length); }
  function isEmailSynthetic(email) { return /@lyrica\.local$/i.test(String(email || '')); }
  function emailFromUsername(username) { return String(username || '').trim().toLowerCase() + '@lyrica.local'; }
  function validUsername(u) { return /^[a-z0-9_-]{3,30}$/.test(String(u || '')); }
  var RESERVED = ['admin', 'lyrica', 'eko', 'destek', 'support', 'root', 'moderator', 'owner', 'system', 'yardim', 'help'];

  function isTombstoned(id) {
    return !!(id && Ly.state && Ly.state.silinen && Ly.state.silinen[id]);
  }
  function addTombstone(id) {
    if (!id || !Ly.state) return;
    Ly.state.silinen[id] = now();
  }
  function removeTombstone(id) {
    if (Ly.state && Ly.state.silinen && id) delete Ly.state.silinen[id];
  }
  function cleanTombstones() {
    if (!Ly.state || !Ly.state.silinen) return;
    var limit = Date.now() - TOMBSTONE_DAYS * 86400000;
    Object.keys(Ly.state.silinen).forEach(function (id) {
      if ((+Ly.state.silinen[id] || 0) < limit) delete Ly.state.silinen[id];
    });
  }

  function recordKey(sec, x) {
    if (!x) return '';
    if (x.id) return String(x.id);
    if (sec.name === 'haftalar' && x.hafta) return String(x.hafta);
    if (sec.name === 'rutinler' && x.tarih && x.rutin) return x.tarih + '_' + x.rutin;
    if (sec.name === 'saglik' && x.tarih) return String(x.tarih);
    if (x.hafta) return String(x.hafta);
    return '';
  }
  function ensureRecordIds(sec) {
    if (!Ly.state) return;
    var key = sec.key;
    if (!key) return;
    if (sec.kind === 'array' && Array.isArray(Ly.state[key])) {
      Ly.state[key].forEach(function (x) {
        if (!x) return;
        if (!x.id && sec.name !== 'haftalar' && sec.name !== 'rutinler') {
          x.id = Ly.uid();
        }
      });
    }
  }

  /* ---------- Durum / görünüm ---------- */
  function paintStatus() {
    var el = document.getElementById('syncChip');
    if (el) {
      var kind = sync.state === 'ok' ? 'ok' : sync.state === 'syncing' ? 'sync' : sync.state === 'error' ? 'bad' : sync.state === 'offline' ? 'warn' : 'local';
      var text = sync.state === 'ok' ? 'Güncel' : sync.state === 'syncing' ? 'Eşitleniyor' : sync.state === 'error' ? 'Hata' : sync.state === 'offline' ? 'Çevrimdışı' : Ly.guestMode() ? 'Yerel' : 'Bekliyor';
      if (sync.queue.size > 0 && sync.state !== 'syncing') text += ' · ' + sync.queue.size;
      el.className = 'sync-chip ' + kind;
      var span = el.querySelector('span');
      if (span) span.textContent = text;
      el.title = (sync.error ? 'Hata: ' + sync.error : text) + (sync.last ? ' · ' + sync.last : '');
    }
    if (typeof Ly.paintSyncDetail === 'function' && Ly.route === 'ayarlar') {
      try { Ly.paintSyncDetail(document.getElementById('view')); } catch (e) {}
    }
  }
  function statusInfo() {
    var state = sync.state;
    if (Ly.guestMode()) state = 'local';
    var text = state === 'ok' ? 'Güncel' : state === 'syncing' ? 'Eşitleniyor' : state === 'error' ? 'Hata' : state === 'offline' ? 'Çevrimdışı' : state === 'local' ? 'Yalnızca bu cihaz' : 'Bekliyor';
    return {
      kind: state === 'ok' ? 'ok' : state === 'syncing' ? 'warn' : state === 'error' ? 'bad' : state === 'offline' ? 'warn' : 'neutral',
      text: text,
      last: sync.last || '',
      pending: sync.queue.size,
      error: sync.error || ''
    };
  }
  function setStatus(state, error) {
    sync.state = state;
    sync.error = error || '';
    if (state === 'ok') {
      sync.last = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
      sync.retryDelay = 2500;
    }
    paintStatus();
  }
  function safeRender(force) {
    if (!Ly.state) return;
    if (!force) {
      var el = document.activeElement;
      var tag = el && el.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (el && el.isContentEditable)) return;
      if (document.getElementById('aiPanel') && document.getElementById('aiPanel').classList.contains('open') && document.activeElement && document.activeElement.closest && document.activeElement.closest('#aiPanel')) return;
    }
    // Aynı anda iki kez render yapmayı engelle
    if (sync.renderLocked) return;
    var now = Date.now();
    if (!force && now - sync.lastRenderTime < 1500) return;
    clearTimeout(sync.renderTimer);
    sync.renderTimer = setTimeout(function () {
      if (sync.renderLocked) return;
      sync.renderLocked = true;
      sync.lastRenderTime = Date.now();
      try { Ly.renderPage(); } catch (e) { console.warn('[Sync] Görünüm yenilenemedi', e); }
      sync.renderLocked = false;
    }, 400);
  }

  /* ---------- Uzak veri biçimleri ---------- */
  function remoteMap(data) {
    if (!data) return {};
    var k = data.kayitlar;
    if (k == null) k = data.veri != null ? data.veri : data;
    if (Array.isArray(k)) {
      var m = {};
      k.forEach(function (x, i) {
        if (!x) return;
        m[x.id || x.hafta || ('x' + i)] = x;
      });
      return m;
    }
    return (k && typeof k === 'object') ? k : {};
  }
  function arrayFromRemote(map, sec) {
    if (Array.isArray(map)) return map.filter(Boolean);
    if (!map || typeof map !== 'object') return [];
    return Object.keys(map).map(function (k) {
      var v = map[k];
      if (!v || typeof v !== 'object') return null;
      if (!v.id && sec && sec.name !== 'haftalar' && sec.name !== 'rutinler') v.id = k;
      return v;
    }).filter(Boolean);
  }
  function flattenProgram(program) {
    var out = {};
    Object.keys(program || {}).forEach(function (hafta) {
      var gunler = program[hafta];
      if (!Array.isArray(gunler)) return;
      gunler.forEach(function (liste, gi) {
        if (!Array.isArray(liste)) return;
        liste.forEach(function (it) {
          if (!it || !it.id) return;
          out[it.id] = { id: it.id, hafta: hafta, gun: gi, metin: it.metin || '', u: it.u || 0, s: it.s ? 1 : 0 };
        });
      });
    });
    return out;
  }
  function projectProgram(map) {
    if (!Ly.state.program || typeof Ly.state.program !== 'object') Ly.state.program = {};
    Object.keys(map || {}).forEach(function (id) {
      var uz = map[id];
      if (!uz || typeof uz !== 'object') return;
      var hafta = uz.hafta;
      var gun = +uz.gun;
      if (!hafta || !(gun >= 0 && gun <= 6)) return;
      if (!Array.isArray(Ly.state.program[hafta])) Ly.state.program[hafta] = [[], [], [], [], [], [], []];
      var liste = Ly.state.program[hafta][gun];
      if (!Array.isArray(liste)) liste = Ly.state.program[hafta][gun] = [];
      var local = null;
      Object.keys(Ly.state.program).forEach(function (h) {
        var gl = Ly.state.program[h];
        if (!Array.isArray(gl)) return;
        gl.forEach(function (l) {
          if (!Array.isArray(l)) return;
          var f = l.find(function (x) { return x && x.id === uz.id; });
          if (f) local = f;
        });
      });
      if (isTombstoned(uz.id)) {
        if (local) {
          Object.keys(Ly.state.program).forEach(function (h) {
            var gl = Ly.state.program[h];
            if (!Array.isArray(gl)) return;
            gl.forEach(function (l) { if (Array.isArray(l)) { var i = l.indexOf(local); if (i >= 0) l.splice(i, 1); } });
          });
        }
        return;
      }
      if (local) {
        if ((+uz.u || 0) >= (+local.u || 0)) {
          if (uz.s) local.s = 1; else { delete local.s; local.metin = uz.metin || local.metin; local.u = +uz.u || local.u; }
          if (uz.hafta !== hafta || +uz.gun !== gun) { /* eski konumda kalır; sadece içerik güncellenir */ }
        }
        return;
      }
      if (!uz.s) liste.push({ id: uz.id, metin: uz.metin || '', u: +uz.u || 0 });
    });
  }

  /* ---------- Birleştirme ---------- */
  function mergeArray(sec, local, remote) {
    var map = new Map();
    (local || []).forEach(function (x) {
      var k = recordKey(sec, x);
      if (!k || isTombstoned(k)) return;
      map.set(k, x);
    });
    (remote || []).forEach(function (x) {
      if (!x) return;
      var k = recordKey(sec, x);
      if (!k || isTombstoned(k)) return;
      var y = map.get(k);
      if (!y) {
        if (!x.s || sec.name === 'rutinler') map.set(k, x);
        return;
      }
      var uy = safeTime(y.u), ux = safeTime(x.u);
      if (ux >= uy) {
        if (sec.name === 'rutinler') map.set(k, x);
        else if (x.s) map.delete(k);
        else map.set(k, x);
      }
    });
    return Array.from(map.values()).filter(function (x) {
      if (!x) return false;
      var k = recordKey(sec, x);
      if (k && isTombstoned(k)) return false;
      if (x.s && sec.name !== 'rutinler') return false;
      return true;
    });
  }
  function mergeMap(sec, local, remote) {
    var out = Object.assign({}, local || {});
    Object.keys(remote || {}).forEach(function (k) {
      var x = remote[k];
      if (!x || typeof x !== 'object' || isTombstoned(k)) return;
      var y = out[k];
      if (!y || safeTime(x.u) >= safeTime(y.u)) {
        if (x.s) delete out[k]; else out[k] = x;
      }
    });
    Object.keys(out).forEach(function (k) { if (isTombstoned(k)) delete out[k]; });
    return out;
  }
  function mergeDeepMap(local, remote) {
    var out = Object.assign({}, local || {});
    Object.keys(remote || {}).forEach(function (k) {
      var rv = remote[k];
      if (!rv || typeof rv !== 'object') return;
      if (!out[k] || typeof out[k] !== 'object') out[k] = {};
      Object.keys(rv).forEach(function (no) {
        var x = rv[no], y = out[k][no];
        if (!x || typeof x !== 'object') return;
        if (!y || safeTime(x.u) >= safeTime(y.u)) out[k][no] = x;
      });
    });
    return out;
  }
  function mergeObject(local, remote) {
    return Object.assign({}, remote || {}, local || {});
  }
  function mergeChats(local, remote) {
    var map = new Map();
    (local || []).forEach(function (c) { if (c && c.id && !isTombstoned(c.id)) map.set(c.id, c); });
    Object.values(remote || {}).forEach(function (c) {
      if (!c || !c.id || isTombstoned(c.id)) return;
      var y = map.get(c.id);
      if (!y || safeTime(c.guncelleme || c.u) >= safeTime(y.guncelleme || y.u)) map.set(c.id, c);
    });
    return Array.from(map.values()).sort(function (a, b) {
      if (!!b.pinned !== !!a.pinned) return b.pinned ? 1 : -1;
      return safeTime(b.guncelleme || b.u) - safeTime(a.guncelleme || a.u);
    });
  }

  function applyRemote(sec, data) {
    if (!Ly.state || !data) return;
    var rmap = remoteMap(data);
    var remoteU = safeTime(data.u);
    if (sec.kind === 'profile') {
      var p = (data.kayitlar && typeof data.kayitlar === 'object' && !Array.isArray(data.kayitlar)) ? data.kayitlar : data;
      if (!p || typeof p !== 'object' || Array.isArray(p)) return;
      var lu = safeTime(Ly.state.profil.u);
      var ru = safeTime(p.u) || remoteU;
      if (ru > lu || (!lu && (p.ad || p.universite || p.motto))) Object.assign(Ly.state.profil, p);
      return;
    }
    if (sec.kind === 'settings') {
      var a = (data.kayitlar && typeof data.kayitlar === 'object' && !Array.isArray(data.kayitlar)) ? data.kayitlar : data;
      if (!a || typeof a !== 'object' || Array.isArray(a)) return;
      var la = safeTime(Ly.state.ayar.u), ra = safeTime(a.u) || remoteU;
      if (ra > la) Object.assign(Ly.state.ayar, a);
      return;
    }
    if (sec.kind === 'konu') {
      var ku = remoteU || safeTime(data.u);
      if (ku > safeTime(Ly.state.konuTakipU)) {
        var km = (data.kayitlar && typeof data.kayitlar === 'object') ? data.kayitlar : rmap;
        Ly.state.konuTakip = clone(km) || {};
        Ly.state.konuTakipU = ku;
      }
      return;
    }
    if (sec.kind === 'program') {
      projectProgram(rmap);
      if (Ly.rebuildTasks) Ly.rebuildTasks({ save: false });
      return;
    }
    if (sec.kind === 'array') {
      ensureRecordIds(sec);
      Ly.state[sec.key] = mergeArray(sec, Ly.state[sec.key], arrayFromRemote(rmap, sec));
      return;
    }
    if (sec.kind === 'map') {
      Ly.state[sec.key] = mergeMap(sec, Ly.state[sec.key], rmap);
      return;
    }
    if (sec.kind === 'deepmap') {
      Ly.state[sec.key] = mergeDeepMap(Ly.state[sec.key], rmap);
      return;
    }
    if (sec.kind === 'object') {
      Ly.state[sec.key] = mergeObject(Ly.state[sec.key], rmap);
      return;
    }
    if (sec.kind === 'chats') {
      Ly.state.aiChats = mergeChats(Ly.state.aiChats, rmap);
      return;
    }
    if (sec.kind === 'aiSettings') {
      var ai = rmap;
      if (ai && typeof ai === 'object') {
        var lai = safeTime(Ly.state.aiAyar.u), rai = safeTime(ai.u) || remoteU;
        if (rai > lai) {
          var copy = Object.assign({}, ai);
          delete copy.apiKey; delete copy.geminiKey; delete copy.proxyKey; delete copy.nvidiaKey;
          Ly.state.aiAyar = Object.assign({}, Ly.state.aiAyar, copy);
        }
      }
      return;
    }
    if (sec.kind === 'trash') {
      Ly.state.cop = mergeArray(sec, Ly.state.cop, arrayFromRemote(rmap, sec));
      return;
    }
    if (sec.kind === 'tombstones') {
      if (!Ly.state.silinen || typeof Ly.state.silinen !== 'object') Ly.state.silinen = {};
      // Bulut belgesi tamamıyla yazılır. Yerelde bulut yazımından daha yeni
      // oluşmuş (henüz gönderilmemiş) silme kayıtlarını koruyoruz.
      var remoteWrite = safeTime(data.u) || 0;
      var merged = {};
      Object.keys(rmap || {}).forEach(function (id) {
        var v = safeTime(rmap[id]);
        if (v > 0) merged[id] = Math.max(v, safeTime(Ly.state.silinen[id]) || 0);
      });
      Object.keys(Ly.state.silinen).forEach(function (id) {
        if (merged[id]) return;
        if (safeTime(Ly.state.silinen[id]) > remoteWrite) merged[id] = Ly.state.silinen[id];
      });
      Ly.state.silinen = merged;
      return;
    }
  }

  function filterTombstonedLocal() {
    if (!Ly.state) return;
    var tombstones = Ly.state.silinen || {};
    if (!Object.keys(tombstones).length) return;
    SECTIONS.forEach(function (sec) {
      if (sec.kind === 'array' && Array.isArray(Ly.state[sec.key])) {
        Ly.state[sec.key] = Ly.state[sec.key].filter(function (x) {
          var k = recordKey(sec, x);
          return !(k && tombstones[k]);
        });
      } else if (sec.kind === 'map' && Ly.state[sec.key]) {
        Object.keys(Ly.state[sec.key]).forEach(function (k) { if (tombstones[k]) delete Ly.state[sec.key][k]; });
      } else if (sec.kind === 'chats' && Array.isArray(Ly.state.aiChats)) {
        Ly.state.aiChats = Ly.state.aiChats.filter(function (c) { return !(c && c.id && tombstones[c.id]); });
      } else if (sec.kind === 'trash' && Array.isArray(Ly.state.cop)) {
        Ly.state.cop = Ly.state.cop.filter(function (x) { return !(x && x.id && tombstones[x.id]); });
      } else if (sec.kind === 'program') {
        Object.keys(Ly.state.program || {}).forEach(function (h) {
          var gl = Ly.state.program[h];
          if (!Array.isArray(gl)) return;
          gl.forEach(function (liste) {
            if (!Array.isArray(liste)) return;
            for (var i = liste.length - 1; i >= 0; i--) {
              if (liste[i] && tombstones[liste[i].id]) liste.splice(i, 1);
            }
          });
        });
      }
    });
  }

  function currentIds(sec) {
    var set = new Set();
    if (!Ly.state) return set;
    if (sec.kind === 'array' && Array.isArray(Ly.state[sec.key])) {
      Ly.state[sec.key].forEach(function (x) { var k = recordKey(sec, x); if (k) set.add(k); });
    } else if (sec.kind === 'map' && Ly.state[sec.key]) {
      Object.keys(Ly.state[sec.key]).forEach(function (k) { set.add(k); });
    } else if (sec.kind === 'deepmap' && Ly.state[sec.key]) {
      Object.keys(Ly.state[sec.key]).forEach(function (k) { set.add(k); });
    } else if (sec.kind === 'program') {
      Object.keys(flattenProgram(Ly.state.program || {})).forEach(function (k) { set.add(k); });
    } else if (sec.kind === 'chats' && Array.isArray(Ly.state.aiChats)) {
      Ly.state.aiChats.forEach(function (c) { if (c && c.id) set.add(c.id); });
    } else if (sec.kind === 'trash' && Array.isArray(Ly.state.cop)) {
      Ly.state.cop.forEach(function (x) { if (x && x.id) set.add(x.id); });
    }
    return set;
  }

  function detectLocalDeletions(init) {
    if (!Ly.state) return;
    SECTIONS.forEach(function (sec) {
      if (!['array', 'map', 'deepmap', 'program', 'chats', 'trash'].includes(sec.kind)) return;
      if (sec.name === 'rutinler') return;
      var ids = currentIds(sec);
      var prev = sync.prevIds[sec.name];
      if (!prev) { sync.prevIds[sec.name] = ids; return; }
      if (!init) {
        ids.forEach(function (id) { if (Ly.state.silinen[id]) delete Ly.state.silinen[id]; });
        prev.forEach(function (id) {
          if (!ids.has(id) && !Ly.state.silinen[id]) addTombstone(id);
        });
      }
      sync.prevIds[sec.name] = ids;
    });
  }

  /* ---------- Buluta yazılacak veri ---------- */
  function stripSecretKeys(obj, key) {
    if (obj == null) return obj;
    if (typeof obj === 'string') {
      if (/^data:/i.test(obj) && /(fotoUrl|foto|image|base64|data)$/i.test(String(key || ''))) return '';
      return obj.length > 200000 ? obj.slice(0, 200000) : obj;
    }
    if (Array.isArray(obj)) return obj.slice(0, 400).map(function (x) { return stripSecretKeys(x, key); });
    if (typeof obj !== 'object') return obj;
    var out = {};
    Object.keys(obj).forEach(function (k) {
      if (/^(apiKey|geminiKey|proxyKey|nvidiaKey|anahtar|password|sifre)$/i.test(k)) return;
      if (k === 'fotoThumb' || k === 'thumb' || k === 'kapak') {
        var v = obj[k];
        if (typeof v === 'string' && v.length > 60000) return;
        out[k] = v;
        return;
      }
      var val = stripSecretKeys(obj[k], k);
      if (val === undefined || (typeof val === 'number' && isNaN(val))) {
        // Firestore kabul etmeyen deger; atla.
      } else if (val !== '') {
        out[k] = val;
      } else if (!/^(fotoUrl|foto|image|base64|data)$/i.test(k)) {
        out[k] = val;
      }
    });
    return out;
  }
  function sanitizeAiSettings(a) {
    return {
      model: a.model || '',
      proxyUrl: a.proxyUrl || '',
      provider: a.provider || 'gemini',
      grounding: a.grounding !== false,
      kisisel: a.kisisel !== false,
      ton: a.ton || 'samimi',
      u: a.u || now()
    };
  }
  function chatForCloud(c) {
    var msgs = (Array.isArray(c.mesajlar) ? c.mesajlar : []).slice(-60).map(function (m) {
      return {
        r: m.r, t: String(m.t || '').slice(0, 12000), z: m.z || 0,
        kaynaklar: Array.isArray(m.kaynaklar) ? m.kaynaklar.slice(0, 8) : [],
        hata: m.hata || ''
      };
    });
    return { id: c.id, baslik: String(c.baslik || 'Sohbet').slice(0, 120), mesajlar: msgs, pinned: !!c.pinned, olusturma: c.olusturma || 0, guncelleme: c.guncelleme || c.u || 0 };
  }
  function chatMap() {
    var out = {};
    (Ly.state.aiChats || []).slice(0, 40).forEach(function (c) { if (c && c.id) out[c.id] = chatForCloud(c); });
    return out;
  }
  function limitSize(obj) {
    var s = JSON.stringify(obj);
    if (s.length <= MAX_CLOUD_CHARS) return obj;
    if (obj && obj.kayitlar && typeof obj.kayitlar === 'object') {
      var ids = Object.keys(obj.kayitlar);
      while (ids.length > 1 && JSON.stringify(obj).length > MAX_CLOUD_CHARS) {
        delete obj.kayitlar[ids.shift()];
      }
    }
    return obj;
  }
  function payload(sec) {
    var S = Ly.state;
    if (sec.kind === 'profile') return { kayitlar: stripSecretKeys(S.profil), u: safeTime(S.profil.u) || now() };
    if (sec.kind === 'settings') return { kayitlar: stripSecretKeys(S.ayar), u: safeTime(S.ayar.u) || now() };
    if (sec.kind === 'konu') return { kayitlar: stripSecretKeys(S.konuTakip || {}), u: safeTime(S.konuTakipU) || now() };
    if (sec.kind === 'program') {
      var pm = flattenProgram(S.program || {});
      return { kayitlar: pm, u: maxMapU(pm) || now() };
    }
    if (sec.kind === 'array') {
      var arr = Array.isArray(S[sec.key]) ? S[sec.key] : [];
      var map = {};
      arr.forEach(function (x, i) { if (x) map[recordKey(sec, x) || ('x' + i)] = stripSecretKeys(x); });
      return { kayitlar: map, u: maxU(arr) || now() };
    }
    if (sec.kind === 'map' || sec.kind === 'deepmap' || sec.kind === 'object') {
      var m = stripSecretKeys(S[sec.key] || {});
      return { kayitlar: m, u: (sec.kind === 'object' ? 0 : maxMapU(S[sec.key])) || now() };
    }
    if (sec.kind === 'chats') {
      return limitSize({ kayitlar: chatMap(), u: maxU(S.aiChats) || now() });
    }
    if (sec.kind === 'aiSettings') {
      return { kayitlar: sanitizeAiSettings(S.aiAyar || {}), u: safeTime((S.aiAyar || {}).u) || now() };
    }
    if (sec.kind === 'trash') {
      var trash = (S.cop || []).slice(-100).map(function (x) { return stripSecretKeys(x); });
      return limitSize({ kayitlar: trash.reduce(function (o, x, i) { o[x.id || ('t' + i)] = x; return o; }, {}), u: maxU(trash) || now() });
    }
    if (sec.kind === 'tombstones') return { kayitlar: S.silinen || {}, u: now() };
    return { kayitlar: {}, u: now() };
  }
  function sectionHasContent(sec) {
    if (!Ly.state) return false;
    var S = Ly.state;
    if (sec.kind === 'profile') return !!(S.profil.ad || S.profil.universite || S.profil.motto || S.profil.hedefSiralama || S.profil.tytHedef || S.profil.aytHedef);
    if (sec.kind === 'settings') return !!S.ayar.u;
    if (sec.kind === 'konu') return !!(S.konuTakipU || Object.keys(S.konuTakip || {}).length);
    if (sec.kind === 'program') return !!Object.keys(flattenProgram(S.program || {})).length;
    if (sec.kind === 'array') return !!(Array.isArray(S[sec.key]) && S[sec.key].length);
    if (sec.kind === 'map' || sec.kind === 'deepmap' || sec.kind === 'object') return hasKeys(S[sec.key]);
    if (sec.kind === 'chats') return !!(S.aiChats && S.aiChats.length);
    if (sec.kind === 'aiSettings') return !!(S.aiAyar && (S.aiAyar.model || S.aiAyar.proxyUrl || S.aiAyar.provider === 'proxy'));
    if (sec.kind === 'trash') return !!(S.cop && S.cop.length);
    // Silinenler belgesi boş da olsa yazılır; böylece geri yükleme ve
    // temizlik diğer cihazlara da yansır.
    if (sec.kind === 'tombstones') return true;
    return false;
  }

  /* ---------- Firestore ---------- */
  function docRef(name) {
    return window.FB.doc(window.FB.db, 'users/' + sync.uid + '/veri/' + name);
  }
  function readRemote(name) {
    return window.FB.getDoc(docRef(name)).then(function (snap) {
      return snap && snap.exists ? { exists: true, data: snap.data() || {} } : { exists: false, data: {} };
    });
  }
  function writeRemote(sec, data) {
    var merge = !(sec.kind === 'konu' || sec.kind === 'profile' || sec.kind === 'tombstones');
    return window.FB.setDoc(docRef(sec.name), data, { merge: merge });
  }

  /* ---------- İlk birleştirme ---------- */
  async function importLegacyAiDoc() {
    try {
      var snap = await window.FB.getDoc(window.FB.doc(window.FB.db, 'users/' + sync.uid + '/veri/' + AI_LEGACY_DOC));
      if (!snap.exists) return false;
      var d = snap.data() || {};
      if (!Ly.state.aiAyar.model && d.geminiModel) Ly.state.aiAyar.model = d.geminiModel;
      if (!Ly.state.aiAyar.model && d.model) Ly.state.aiAyar.model = d.model;
      if (!Ly.state.aiAyar.proxyUrl && d.proxyUrl) Ly.state.aiAyar.proxyUrl = d.proxyUrl;
      if (!Ly.state.aiAyar.proxyUrl && d.nvidiaUrl && !/integrate\.api\.nvidia\.com/i.test(d.nvidiaUrl)) Ly.state.aiAyar.proxyUrl = d.nvidiaUrl;
      Ly.state.aiAyar.u = safeTime(d.u) || now();
      // Eski sürüm API anahtarlarını buluta yazıyordu. Anahtarları cihaza çekmiyoruz; belgeyi temizliyoruz.
      try { await window.FB.deleteDoc(window.FB.doc(window.FB.db, 'users/' + sync.uid + '/veri/' + AI_LEGACY_DOC)); } catch (e) {}
      return true;
    } catch (e) { return false; }
  }

  async function initialMerge() {
    if (!window.FB || !window.FB.db) return;
    setStatus('syncing');
    // Tombstone'lar önce okunmalı: silinen kayıtlar geri gelmesin.
    try {
      var ts = await withTimeout(readRemote('silinen'), 7000);
      if (ts.exists) applyRemote(sectionByName('silinen'), ts.data);
    } catch (e) { console.warn('[Sync] Silinenler okunamadı', e && e.code); }

    var results = await Promise.allSettled(SECTIONS.filter(function (s) { return s.name !== 'silinen'; }).map(async function (sec) {
      var r = await withTimeout(readRemote(sec.name), 8000);
      if (r.exists) {
        applyRemote(sec, r.data);
        sec._remoteData = r.data;
      }
      return sec.name;
    }));
    var failed = results.filter(function (r) { return r.status === 'rejected'; }).length;
    if (failed && !navigator.onLine) setStatus('offline');
    filterTombstonedLocal();
    if (Ly.rebuildTasks) Ly.rebuildTasks({ save: false });
    detectLocalDeletions(true);
    cleanTombstones();
    try { Ly.save({ silent: true }); } catch (e) {}
    await importLegacyAiDoc();
    detectLocalDeletions(true);
    await pushAll();
    setStatus(failed ? (navigator.onLine ? 'error' : 'offline') : 'ok', failed && navigator.onLine ? 'Bazı bölümler okunamadı' : '');
  }

  function withTimeout(p, ms) {
    return new Promise(function (resolve, reject) {
      var t = setTimeout(function () { reject(new Error('timeout')); }, ms);
      p.then(function (v) { clearTimeout(t); resolve(v); }, function (e) { clearTimeout(t); reject(e); });
    });
  }

  async function pushAll() {
    if (!sync.uid || !window.FB) return;
    for (var i = 0; i < SECTIONS.length; i++) {
      var sec = SECTIONS[i];
      if (!sectionHasContent(sec)) continue;
      var data = payload(sec);
      var h = hash(data);
      if (sync.remoteHashes[sec.name] === h) { sync.sentHashes[sec.name] = h; continue; }
      try {
        await writeRemote(sec, data);
        sync.sentHashes[sec.name] = h;
        sync.remoteHashes[sec.name] = h;
      } catch (e) {
        if (isPermissionError(e)) { setStatus('error', 'Firestore izni yok. Kuralları kontrol et.'); throw e; }
        console.warn('[Sync] İlk yazma başarısız:', sec.name, e && e.code);
        throw e;
      }
    }
  }

  /* ---------- Değişiklik kuyruğu ---------- */
  function markDirty() {
    if (!sync.started || !sync.uid || !Ly.state) return;
    sync.pendingChanges = true;
    clearTimeout(sync.timer);
    sync.timer = setTimeout(function () { flush(); }, SYNC_DEBOUNCE);
    if (!sync.queue.size) {
      // Görünür bir "bekliyor" durumu; gerçek kuyruk flush'ta dolar.
      sync.queue.add('*');
      paintStatus();
      setTimeout(function () { if (!sync.flushing) { sync.queue.delete('*'); paintStatus(); } }, 250);
    }
  }

  async function flush() {
    if (!sync.started || !sync.uid || sync.flushing) {
      if (sync.flushing) sync.pendingChanges = true;
      return;
    }
    if (!navigator.onLine) {
      setStatus('offline');
      sync.queue.add('offline');
      paintStatus();
      return;
    }
    sync.flushing = true;
    clearTimeout(sync.timer);
    sync.timer = null;
    detectLocalDeletions(false);
    cleanTombstones();
    var dirty = [];
    SECTIONS.forEach(function (sec) {
      if (!sectionHasContent(sec)) return;
      var data = payload(sec);
      var h = hash(data);
      if (sync.sentHashes[sec.name] !== h) dirty.push({ sec: sec, data: data, hash: h });
    });
    if (!dirty.length) {
      sync.pendingChanges = false;
      sync.queue.clear();
      setStatus('ok');
      sync.flushing = false;
      return;
    }
    sync.queue = new Set(dirty.map(function (d) { return d.sec.name; }));
    setStatus('syncing');
    paintStatus();
    var hadError = null;
    for (var i = 0; i < dirty.length; i++) {
      var d = dirty[i];
      try {
        await writeRemote(d.sec, d.data);
        sync.sentHashes[d.sec.name] = d.hash;
        sync.remoteHashes[d.sec.name] = d.hash;
        sync.queue.delete(d.sec.name);
        paintStatus();
      } catch (e) {
        hadError = e;
        console.warn('[Sync] Yazma hatası:', d.sec.name, e && (e.code || e.message));
        break;
      }
    }
    sync.flushing = false;
    if (hadError) {
      if (isPermissionError(hadError)) {
        setStatus('error', 'Firestore izni yok. Kuralları yayınla.');
      } else if (!navigator.onLine || /unavailable|network|timeout|offline/i.test(String(hadError.code || hadError.message))) {
        setStatus('offline');
      } else {
        setStatus('error', String(hadError.code || hadError.message || 'Eşitleme hatası'));
      }
      clearTimeout(sync.retryTimer);
      sync.retryTimer = setTimeout(function () { flush(); }, sync.retryDelay);
      sync.retryDelay = Math.min(30000, sync.retryDelay * 1.8);
      sync.pendingChanges = true;
    } else if (sync.pendingChanges) {
      sync.pendingChanges = false;
      // Yazma sırasında yeni değişiklik olduysa bir tur daha.
      if (sync.queue.size === 0) setTimeout(function () { flush(); }, 200);
      else setStatus('ok');
    } else {
      setStatus('ok');
    }
  }

  function isPermissionError(e) {
    return e && (e.code === 'permission-denied' || /permission|insufficient/i.test(String(e.message || '')));
  }

  /* ---------- Gerçek zamanlı dinleme ---------- */
  function subscribe() {
    unsubscribe();
    SECTIONS.forEach(function (sec) {
      var ref = docRef(sec.name);
      var unsub = window.FB.onSnapshot(ref, function (snap) {
        if (!snap || snap.metadata.hasPendingWrites) return;
        if (!snap.exists) return;
        var before = hash(payload(sec));
        applyRemote(sec, snap.data() || {});
        if (sec.kind === 'tombstones') filterTombstonedLocal();
        if (Ly.rebuildTasks) Ly.rebuildTasks({ save: false });
        filterTombstonedLocal();
        sync.prevIds[sec.name] = currentIds(sec);
        var after = hash(payload(sec));
        sync.remoteHashes[sec.name] = after;
        if (after !== before) {
          try { Ly.save({ silent: true }); } catch (e) {}
          safeRender(false);
          if (sec.name === 'aiChats' && typeof Ly.aiOnRemoteChange === 'function') Ly.aiOnRemoteChange();
          if (sec.name === 'silinen') setStatus('ok');
        }
      }, function (e) {
        console.warn('[Sync] Dinleme:', sec.name, e && e.code);
        if (isPermissionError(e)) setStatus('error', 'Firestore okuma izni yok.');
      });
      sync.unsubs.push(unsub);
    });
  }
  function unsubscribe() {
    sync.unsubs.forEach(function (u) { try { u(); } catch (e) {} });
    sync.unsubs = [];
  }

  /* ---------- Genel API ---------- */
  function start(user) {
    if (!user || !user.uid || user.uid === 'local' || !window.FB || !window.FB.db) {
      setStatus('local');
      return Promise.resolve();
    }
    if (sync.started && sync.uid === user.uid) return Promise.resolve();
    stop();
    sync.uid = user.uid;
    sync.user = user;
    sync.started = true;
    sync.sentHashes = {};
    sync.remoteHashes = {};
    sync.prevIds = {};
    setStatus('syncing');
    return initialMerge().then(function () {
      subscribe();
      setStatus('ok');
    }).catch(function (e) {
      console.error('[Sync] Başlatma:', e);
      if (isPermissionError(e)) setStatus('error', 'Firestore izni yok. Kuralları yayınla.');
      else if (!navigator.onLine) setStatus('offline');
      else setStatus('error', String(e.code || e.message || 'Eşitleme başlatılamadı'));
      subscribe();
    });
  }
  function stop() {
    unsubscribe();
    clearTimeout(sync.timer); clearTimeout(sync.retryTimer);
    sync.timer = null; sync.retryTimer = null;
    sync.started = false;
    sync.uid = null;
    sync.user = null;
    sync.flushing = false;
    sync.pendingChanges = false;
    sync.queue.clear();
    sync.prevIds = {};
    sync.sentHashes = {};
    sync.remoteHashes = {};
    setStatus('local');
  }
  function pushNow() {
    if (!sync.started) return Promise.resolve();
    sync.pendingChanges = true;
    clearTimeout(sync.timer);
    sync.timer = null;
    return flush();
  }

  window.LySync = {
    SECTIONS: SECTIONS,
    start: start,
    stop: stop,
    pushNow: pushNow,
    status: statusInfo,
    markDirty: markDirty,
    deleteCloudData: async function (uid) {
      if (!window.FB || !uid) return;
      var names = SECTIONS.map(function (s) { return s.name; }).concat([AI_LEGACY_DOC]);
      for (var i = 0; i < names.length; i++) {
        try { await window.FB.deleteDoc(window.FB.doc(window.FB.db, 'users/' + uid + '/veri/' + names[i])); } catch (e) { console.warn('[Hesap] Belge silinemedi', names[i], e && e.code); }
      }
      try { await window.FB.deleteDoc(window.FB.doc(window.FB.db, 'users/' + uid)); } catch (e) {}
    }
  };

  window.addEventListener('lyrica:save', function () {
    if (sync.started && !sync.flushing) markDirty();
  });
  window.addEventListener('online', function () {
    if (sync.started) { setStatus('syncing'); flush(); }
  });
  window.addEventListener('offline', function () { if (sync.started) setStatus('offline'); });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden' && sync.started && sync.pendingChanges) pushNow();
  });

  /* ======================================================================
     KİMLİK
     ====================================================================== */
  function $(id) { return document.getElementById(id); }
  function msg(text, ok) {
    var el = $('authMsg');
    if (!el) return;
    el.textContent = text || '';
    el.className = 'auth-msg' + (ok ? ' ok' : '');
  }
  function resetMsg(text) {
    var el = $('resetMsg');
    if (el) { el.textContent = text || ''; el.className = 'auth-msg'; }
  }
  function busy(on, label) {
    authUI.busy = !!on;
    var b = $('authSubmit');
    if (!b) return;
    b.disabled = !!on;
    b.innerHTML = on ? '<span class="spin"></span> ' + Ly.esc(label || 'Bekle…') : (authUI.mode === 'register' ? 'Hesap oluştur' : 'Giriş yap') + ' ' + Ly.icon('arrow-right');
  }

  var HATA_METIN = {
    'auth/invalid-email': 'E-posta adresi geçerli görünmüyor.',
    'auth/user-disabled': 'Bu hesap devre dışı bırakılmış.',
    'auth/user-not-found': 'Bu bilgilerle bir hesap bulunamadı.',
    'auth/wrong-password': 'Şifre hatalı. Tekrar dene.',
    'auth/invalid-credential': 'E-posta/kullanıcı adı veya şifre hatalı.',
    'auth/invalid-login-credentials': 'E-posta/kullanıcı adı veya şifre hatalı.',
    'auth/email-already-in-use': 'Bu e-posta veya kullanıcı adı zaten kullanılıyor.',
    'auth/weak-password': 'Şifre çok zayıf. En az 8 karakter kullan.',
    'auth/too-many-requests': 'Çok fazla deneme yapıldı. Birkaç dakika sonra tekrar dene.',
    'auth/network-request-failed': 'Ağ bağlantısı kurulamadı. İnternetini kontrol et.',
    'auth/operation-not-allowed': 'Bu giriş yöntemi Firebase’de etkin değil. Authentication > Sign-in method bölümünden aç.',
    'auth/unauthorized-domain': 'Bu alan adı Firebase’de yetkili değil. Authentication > Settings > Authorized domains bölümüne ekle.',
    'auth/popup-blocked': 'Tarayıcı giriş penceresini engelledi. Yönlendirme ile deniyorum…',
    'auth/popup-closed-by-user': 'Giriş penceresi kapatıldı. Tekrar dene.',
    'auth/cancelled-popup-request': 'Önceki giriş isteği iptal edildi. Tekrar dene.',
    'auth/account-exists-with-different-credential': 'Bu e-posta başka bir giriş yöntemiyle kullanılıyor. Önce e-posta/şifre ile giriş yap.',
    'auth/credential-already-in-use': 'Bu Google hesabı başka bir Lyrica hesabına bağlı.',
    'auth/requires-recent-login': 'Bu işlem için yeniden giriş yapman gerekiyor. Çıkıp tekrar giriş yap.',
    'auth/provider-already-linked': 'Bu sağlayıcı zaten bağlı.',
    'auth/missing-email': 'E-posta adresi gerekli.',
    'auth/internal-error': 'Firebase beklenmeyen bir hata verdi. Sayfayı yenileyip tekrar dene.',
    'auth/invalid-api-key': 'Firebase API anahtarı geçersiz. Yapılandırmayı kontrol et.',
    'auth/app-not-authorized': 'Bu uygulama Firebase projesinde yetkili değil.',
    'fb/yuklenemedi': 'Bulut bağlantısı kurulamadı. Misafir olarak devam edebilirsin.'
  };
  function authError(e, method) {
    var code = e && (e.code || e.errorCode) || '';
    var text = HATA_METIN[code];
    if (!text) {
      if (/network/i.test(String(e && e.message))) text = 'Ağ bağlantısı sorunu. İnternetini kontrol et.';
      else if (/password/i.test(code)) text = 'Şifre işlemi tamamlanamadı. Bilgileri kontrol et.';
      else text = 'Giriş yapılamadı. ' + (e && (e.message || e.code) ? String(e.message || e.code) : 'Tekrar dene.');
    }
    if (method === 'username' && (code === 'auth/user-not-found' || code === 'auth/invalid-credential' || code === 'auth/invalid-login-credentials')) {
      text = 'Bu kullanıcı adıyla hesap bulunamadı veya şifre hatalı.';
    }
    return text;
  }

  function setAuthMethod(method) {
    authUI.method = method || 'email';
    var form = $('authForm');
    var methodBtns = document.querySelectorAll('[data-method]');
    methodBtns.forEach(function (b) { b.classList.toggle('active', b.dataset.method === authUI.method); });
    var isUser = authUI.method === 'username';
    var isGoogle = authUI.method === 'google';
    var emailField = $('fieldEmail'), userField = $('fieldUsername'), pass2 = $('fieldPassword2');
    if (emailField) emailField.classList.toggle('hide', isUser || isGoogle);
    if (userField) userField.classList.toggle('hide', !isUser || isGoogle);
    if (pass2) pass2.classList.toggle('hide', authUI.mode === 'login' || isGoogle);
    var forgot = $('forgotBtn');
    if (forgot) forgot.classList.toggle('hide', authUI.mode !== 'login' || authUI.method !== 'email');
    var submit = $('authSubmit');
    if (submit) submit.classList.toggle('hide', isGoogle);
    var google = $('googleBtn');
    if (google) google.classList.toggle('hide', false);
    var divider = form && form.querySelector('.auth-divider');
    if (divider) divider.classList.toggle('hide', isGoogle);
    var strength = $('strength');
    if (strength) strength.classList.toggle('hide', authUI.mode === 'login' || isGoogle);
    var hidden = $('authMethod');
    if (hidden) hidden.value = authUI.method;
    msg('');
    updateStrength(($('aSifre') && $('aSifre').value) || '');
    if (isGoogle) {
      // Google sekmesi doğrudan girişi başlatır; kullanıcı ayrıca butona basmak zorunda kalmasın.
      googleAuth();
    }
  }
  function setAuthMode(mode) {
    authUI.mode = mode === 'register' ? 'register' : 'login';
    document.querySelectorAll('#authMode [data-mode]').forEach(function (b) {
      var on = b.dataset.mode === authUI.mode;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    var title = $('authTitle'), sub = $('authSub');
    if (title) title.textContent = authUI.mode === 'register' ? 'Aramıza hoş geldin.' : 'Tekrar hoş geldin.';
    if (sub) sub.textContent = authUI.mode === 'register' ? 'İlk adımı bugün at. Planın ve hedefin seni bekliyor.' : 'Kaldığın yerden devam et. Bugünü boş geçirmeyelim.';
    var submit = $('authSubmit');
    if (submit) submit.innerHTML = (authUI.mode === 'register' ? 'Hesap oluştur' : 'Giriş yap') + ' ' + Ly.icon('arrow-right');
    var guest = $('guestBtn');
    if (guest) guest.classList.toggle('hide', authUI.mode === 'register');
    var verify = $('verifyBanner');
    if (verify) verify.classList.toggle('show', false);
    setAuthMethod(authUI.method === 'google' ? 'email' : authUI.method);
    var passInput = $('aSifre');
    if (passInput) passInput.autocomplete = authUI.mode === 'register' ? 'new-password' : 'current-password';
  }

  function updateStrength(val) {
    var box = $('strength');
    if (!box) return;
    var s = String(val || '');
    var score = 0;
    if (s.length >= 8) score++;
    if (/[A-Z]/.test(s) && /[a-z]/.test(s)) score++;
    if (/\d/.test(s)) score++;
    if (/[^A-Za-z0-9]/.test(s) || s.length >= 12) score++;
    box.querySelectorAll('i').forEach(function (bar, i) {
      bar.className = i < score ? (score <= 1 ? 'low' : score <= 2 ? 'mid' : 'on') : '';
    });
  }

  function validateEmail(email) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || '').trim()); }

  async function submitAuth(ev) {
    if (ev) ev.preventDefault();
    if (authUI.busy) return;
    if (authUI.method === 'google') return googleAuth();
    var email = String(($('aEposta') && $('aEposta').value) || '').trim().toLowerCase();
    var username = String(($('aKullanici') && $('aKullanici').value) || '').trim().toLowerCase();
    var password = String(($('aSifre') && $('aSifre').value) || '');
    var password2 = String(($('aSifre2') && $('aSifre2').value) || '');
    var isUser = authUI.method === 'username';
    if (isUser) {
      if (!validUsername(username)) return msg('Kullanıcı adı 3–30 karakter olmalı; yalnızca küçük harf, rakam, _ veya - kullanabilirsin.');
      if (RESERVED.includes(username)) return msg('Bu kullanıcı adı ayrılmış. Başka bir tane seç.');
      email = emailFromUsername(username);
    } else {
      if (!validateEmail(email)) return msg('Geçerli bir e-posta adresi gir.');
    }
    if (!password) return msg('Şifreni gir.');
    if (authUI.mode === 'register') {
      if (password.length < 8) return msg('Şifre en az 8 karakter olmalı.');
      if (password !== password2) return msg('Şifreler eşleşmiyor.');
      if (!isUser && !/[a-zA-Z]/.test(password)) return msg('Şifre en az bir harf içermeli.');
    } else if (password.length < 6) {
      return msg('Şifre en az 6 karakter olmalı.');
    }
    msg('');
    busy(true, authUI.mode === 'register' ? 'Hesap oluşturuluyor…' : 'Giriş yapılıyor…');
    try {
      var cred;
      if (authUI.mode === 'register') {
        cred = await window.FB.createUserWithEmailAndPassword(email, password);
        var current = cred.user;
        var name = isUser ? username : email.split('@')[0];
        try { await current.updateProfile({ displayName: name }); } catch (e) {}
        if (!isUser) {
          try { await current.sendEmailVerification(); } catch (e) { console.warn('[Auth] Doğrulama e-postası', e && e.code); }
        }
        authHandledUid = current.uid;
        await handleSignedIn(current, { fresh: true, username: isUser ? username : '' });
        Ly.toast(isUser ? 'Hesabın hazır. Hoş geldin!' : 'Hesabın hazır. Doğrulama e-postası gönderildi.', { type: 'good', duration: 5000 });
      } else {
        cred = await window.FB.signInWithEmailAndPassword(email, password);
        authHandledUid = cred.user.uid;
        await handleSignedIn(cred.user, { fresh: false });
      }
    } catch (e) {
      console.warn('[Auth]', e && e.code, e && e.message);
      msg(authError(e, authUI.method));
    } finally {
      busy(false);
    }
  }

  async function googleAuth() {
    if (authUI.busy) return;
    if (!window.FB || !window.FB.auth) return msg(HATA_METIN['fb/yuklenemedi']);
    authUI.busy = true;
    msg('');
    try {
      var result = await window.FB.signInWithPopup(window.FB.googleProvider);
      if (result && result.user) {
        authHandledUid = result.user.uid;
        await handleSignedIn(result.user, { fresh: false });
      }
    } catch (e) {
      var code = e && e.code;
      console.warn('[Auth] Google', code, e && e.message);
      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment' || code === 'auth/web-storage-unsupported') {
        msg('Tarayıcı açılır pencereyi engelledi. Google yönlendirmesine geçiliyor…');
        try { await window.FB.signInWithRedirect(window.FB.googleProvider); return; } catch (e2) { msg(authError(e2, 'google')); }
      } else if (code === 'auth/cancelled-popup-request') {
        msg('Giriş penceresi zaten açık.');
      } else {
        msg(authError(e, 'google'));
      }
    } finally {
      authUI.busy = false;
    }
  }

  async function resetPassword(ev) {
    if (ev) ev.preventDefault();
    var email = String(($('resetEmail') && $('resetEmail').value) || '').trim().toLowerCase();
    if (!validateEmail(email)) return resetMsg('Geçerli bir e-posta adresi gir.');
    resetMsg('Gönderiliyor…');
    try {
      await window.FB.sendPasswordResetEmail(email);
      resetMsg('Sıfırlama bağlantısı gönderildi. Gelen kutunu ve spam klasörünü kontrol et.');
      Ly.toast('Şifre sıfırlama e-postası gönderildi', { type: 'good' });
    } catch (e) {
      resetMsg(authError(e, 'email'));
    }
  }

  function showReset(show) {
    var f = $('authForm'), r = $('resetForm');
    var methods = $('authMethods'), mode = $('authMode');
    if (f) f.classList.toggle('hide', show);
    if (r) r.classList.toggle('hide', !show);
    if (methods) methods.classList.toggle('hide', show);
    if (mode) mode.classList.toggle('hide', show);
    if (show) {
      var e = $('aEposta');
      var re = $('resetEmail');
      if (re && e) re.value = e.value || '';
      resetMsg('');
      setTimeout(function () { if (re) re.focus(); }, 80);
    }
  }

  function showAuthScreen() {
    Ly.closeSheet && Ly.closeSheet();
    if (Ly.closeAI) Ly.closeAI();
    var app = $('app'), auth = $('auth');
    if (app) app.classList.add('hide');
    if (auth) auth.classList.remove('hide');
    hideSplash();
    updateAuthChrome();
    setAuthMode('login');
    setAuthMethod('email');
    setTimeout(function () { var e = $('aEposta'); if (e) e.focus({ preventScroll: true }); }, 200);
  }

  function updateAuthChrome() {
    try {
      var raw = Ly.readJson(Ly.store.guest) || Ly.readJson(Ly.store.legacy);
      var p = raw && raw.profil ? raw.profil : {};
      var cd = Ly.daysBetween(Ly.today(), p.sinavTarihi || '2027-06-19');
      var days = $('authDays'); if (days) days.textContent = Math.max(0, cd);
      var target = $('authTarget'); if (target) target.textContent = 'HEDEF';
      var streak = $('authStreak');
      if (streak) {
        var st = 0;
        try {
          var old = Ly.state;
          if (!old && raw) { Ly.state = Ly.normalize(raw); st = Ly.streak(); Ly.state = old; }
          else if (old) st = Ly.streak();
        } catch (e) {}
        streak.textContent = st || '—';
      }
      var quote = $('authQuote'); if (quote && Ly.quote) { var q = Ly.quote(); quote.innerHTML = Ly.esc(q[0]); }
      var banner = $('verifyBanner');
      if (banner) {
        var u = window.FB && window.FB.auth && window.FB.auth.currentUser;
        banner.classList.toggle('show', !!(u && !u.emailVerified));
      }
    } catch (e) {}
  }

  function hideSplash() {
    var splash = $('splash');
    if (!splash || splash.classList.contains('out')) return;
    splash.classList.add('out');
    setTimeout(function () { splash.setAttribute('aria-hidden', 'true'); }, 500);
  }
  function showSplashMessage(text) {
    var el = $('splashFoot'); if (el) el.textContent = text;
  }

  function localDisplayName(user) {
    var p = Ly.state && Ly.state.profil;
    if (p && p.ad) return p.ad;
    if (user.displayName) return user.displayName;
    if (user.email && !isEmailSynthetic(user.email)) return user.email.split('@')[0];
    if (user.email) return user.email.split('@')[0];
    return 'Lyrica kullanıcısı';
  }

  async function handleSignedIn(user, opts) {
    if (!user) return;
    if (hydrating) return;
    if (authHandledUid === user.uid && Ly.booted && !Ly.guestMode() && $('app') && !$('app').classList.contains('hide')) return;
    hydrating = true;
    try {
      activeUser = user;
      window.currentUser = user;
      localStorage.removeItem(GUEST_PREF);
      localStorage.setItem(UID_KEY, user.uid);
      showSplashMessage('Verilerin hazırlanıyor…');
      var migratedGuest = copyGuestToAccount(user.uid);
      Ly.user = user;
      Ly.loadForUser(user.uid);
      Ly.user = user;
      window.currentUser = user;
      if (opts && opts.username && !Ly.state.profil.ad) Ly.state.profil.ad = opts.username;
      if (!Ly.state.profil.ad) Ly.state.profil.ad = localDisplayName(user);
      migrateLegacyExams();
      ensureRecordIdsAll();
      if (Ly.rebuildTasks) Ly.rebuildTasks({ save: false });
      Ly.save({ silent: true });
      if (migratedGuest) Ly.toast('Misafir verilerin hesabına taşındı', { type: 'good', duration: 5000 });
      if (Ly.migrateLegacyAi) { try { Ly.migrateLegacyAi(); } catch (e) {} }
      Ly.booted = true;
      showApp();
      setStatus('syncing');
      await window.LySync.start(user);
      setTimeout(migrateLegacyPhotos, 1800);
    } catch (e) {
      console.error('[Auth] Kullanıcı hazırlanamadı', e);
      Ly.toast('Veriler yüklenirken bir sorun oluştu: ' + (e.message || e), { type: 'bad', duration: 7000 });
      showApp();
    } finally {
      hydrating = false;
      hideSplash();
    }
  }

  function showApp() {
    var auth = $('auth'), app = $('app');
    if (auth) auth.classList.add('hide');
    if (app) app.classList.remove('hide');
    hideSplash();
    if (!Ly.shellReady) Ly.initShell();
    try { Ly.routeFromHash(); } catch (e) { Ly.route = 'bugun'; }
    Ly.hydrateIcons(document);
    Ly.renderPage();
    Ly.refreshShell();
    setAuthMethod('email');
    msg('');
  }

  function copyGuestToAccount(uid) {
    if (!uid || uid === 'local') return false;
    var accountKey = Ly.dataKey(uid);
    if (localStorage.getItem(accountKey)) return false;
    var guest = Ly.readJson(Ly.store.guest);
    if (!guest || !Ly.hasContent(guest)) return false;
    var claim = localStorage.getItem(Ly.store.legacyClaim);
    if (claim && claim !== 'local' && claim !== uid) return false;
    try {
      localStorage.setItem(accountKey, JSON.stringify(guest));
      localStorage.setItem(Ly.store.legacyClaim, uid);
      return true;
    } catch (e) { return false; }
  }

  function startGuest(showToast) {
    activeUser = null;
    window.currentUser = { uid: 'local', isAnonymous: true, displayName: 'Misafir' };
    localStorage.setItem(GUEST_PREF, '1');
    localStorage.setItem(UID_KEY, 'local');
    Ly.user = window.currentUser;
    Ly.loadForUser('local');
    Ly.user = window.currentUser;
    if (!Ly.state.profil.ad) Ly.state.profil.ad = '';
    migrateLegacyExams();
    if (Ly.rebuildTasks) Ly.rebuildTasks({ save: false });
    Ly.save({ silent: true });
    try { if (window.LySync) LySync.stop(); } catch (e) {}
    Ly.booted = true;
    showApp();
    setStatus('local');
    if (showToast) Ly.toast('Misafir modu · veriler yalnızca bu cihazda', { type: 'good', duration: 4500 });
  }

  function migrateLegacyExams() {
    if (!Ly.state || Ly.state.meta.legacyExamsMigrated) return;
    var haftalar = Array.isArray(Ly.state.haftalar) ? Ly.state.haftalar : [];
    if (haftalar.length) {
      var label = { turkce: 'Türkçe', sosyal: 'Sosyal Bilimler', mat: 'Matematik', fen: 'Fen Bilimleri', fizik: 'Fizik', kimya: 'Kimya', biyo: 'Biyoloji', edeb: 'Edebiyat', tar1: 'Tarih', cog1: 'Coğrafya', tar2: 'Tarih', cog2: 'Coğrafya', dil: 'İngilizce' };
      var alan = Ly.state.profil.alan || 'SAY';
      var aytTur = alan === 'EA' ? 'AYT-EA' : alan === 'SÖZ' ? 'AYT-SÖZ' : alan === 'DİL' ? 'BRANS' : 'AYT-SAY';
      haftalar.forEach(function (h) {
        if (!h || !h.hafta) return;
        [['tyt', 'TYT'], ['ayt', aytTur]].forEach(function (pair) {
          var obj = h[pair[0]];
          if (!obj || typeof obj !== 'object' || !Object.keys(obj).length) return;
          var id = 'legacy_' + h.hafta + '_' + pair[0];
          if (Ly.state.sinavlar.some(function (x) { return x.id === id; })) return;
          var dersler = {};
          Object.keys(obj).forEach(function (k) {
            var n = +obj[k];
            if (!isFinite(n)) return;
            dersler[label[k] || k] = { d: Math.max(0, n), y: 0, eski: true };
          });
          Ly.state.sinavlar.push({
            id: id, tarih: h.hafta, tur: pair[1],
            ad: (pair[1] === 'TYT' ? 'TYT' : 'AYT') + ' haftalık deneme (eski kayıt)',
            dersler: dersler, u: h.u || now(), legacy: true
          });
        });
      });
    }
    Ly.state.meta.legacyExamsMigrated = 1;
    if (Ly.state.sinavlar.length) Ly.state.sinavlar.sort(function (a, b) { return String(a.tarih).localeCompare(String(b.tarih)); });
  }

  function ensureRecordIdsAll() {
    SECTIONS.forEach(function (sec) { if (sec.kind === 'array') ensureRecordIds(sec); });
  }

  async function migrateLegacyPhotos() {
    if (!Ly.state || typeof Ly.photoStore === 'undefined') return;
    var changed = false;
    var list = (Ly.state.yanlislar || []).filter(function (y) { return y && y.fotoUrl && /^data:image\//i.test(y.fotoUrl) && !y.fotoId; }).slice(0, 40);
    for (var i = 0; i < list.length; i++) {
      var y = list[i];
      try {
        var blob = await (await fetch(y.fotoUrl)).blob();
        var file = new File([blob], 'eski-foto.jpg', { type: blob.type || 'image/jpeg' });
        var out = await Ly.saveExamPhoto(file);
        y.fotoId = out.id;
        y.fotoThumb = out.thumb;
        delete y.fotoUrl;
        changed = true;
      } catch (e) { console.warn('[Foto] Eski foto taşınamadı', e && e.message); }
    }
    if (changed) {
      Ly.save();
      if (window.LySync) LySync.pushNow();
    }
  }

  /* ---------- Hesap işlemleri ---------- */
  function promptPassword(title, message) {
    return new Promise(function (resolve) {
      Ly.openSheet({
        title: title || 'Şifreni doğrula',
        body: '<p class="field-hint">' + Ly.esc(message || 'Güvenlik için mevcut şifreni gir.') + '</p><form id="reauthForm" class="stack mt-3"><div class="field"><label class="label" for="reauthPass">Mevcut şifre</label><input id="reauthPass" type="password" autocomplete="current-password" placeholder="••••••••"></div></form>',
        foot: '<button class="btn btn-soft" type="button" data-sheet-close>Vazgeç</button><button class="btn" type="submit" form="reauthForm">Doğrula</button>',
        onOpen: function (sheet) {
          sheet._cancel = function () { resolve(''); };
          var form = sheet.querySelector('#reauthForm');
          form.addEventListener('submit', function (ev) {
            ev.preventDefault();
            var v = String((sheet.querySelector('#reauthPass') || {}).value || '');
            Ly.closeSheet();
            resolve(v);
          });
          setTimeout(function () { var i = sheet.querySelector('#reauthPass'); if (i) i.focus(); }, 100);
        }
      });
    });
  }

  async function reauth(password) {
    var user = window.FB.auth.currentUser;
    if (!user) throw { code: 'auth/no-user' };
    var provider = (user.providerData && user.providerData[0] && user.providerData[0].providerId) || '';
    if (provider === 'google.com') {
      await window.FB.reauthenticateWithPopup(window.FB.googleProvider);
      return;
    }
    if (!password) throw { code: 'auth/requires-recent-login' };
    var cred = window.FB.credential(user.email, password);
    await window.FB.reauthenticateWithCredential(cred);
  }

  async function verifyEmail() {
    if (!window.FB || !window.FB.auth.currentUser) return Ly.toast('Önce giriş yap.', { type: 'bad' });
    try {
      await window.FB.sendEmailVerification();
      Ly.toast('Doğrulama bağlantısı gönderildi. Gelen kutunu kontrol et.', { type: 'good', duration: 5000 });
    } catch (e) { Ly.toast(authError(e, 'email'), { type: 'bad' }); }
  }

  async function signOut() {
    var user = window.FB && window.FB.auth && window.FB.auth.currentUser;
    var ok = await Ly.confirm({
      title: 'Çıkış yap',
      message: 'Bu cihazdaki yerel verilerin korunur. Tekrar giriş yaptığında bulutla eşitlenir.',
      confirmText: 'Çıkış yap', cancelText: 'Vazgeç'
    });
    if (!ok) return;
    try {
      if (window.LySync) LySync.stop();
      if (window.FB && window.FB.auth) await window.FB.signOut();
    } catch (e) { console.warn('[Auth] Çıkış', e); }
    localStorage.removeItem(GUEST_PREF);
    localStorage.removeItem(UID_KEY);
    authHandledUid = '';
    activeUser = null;
    window.currentUser = null;
    showAuthScreen();
    Ly.toast('Çıkış yapıldı', { type: 'good' });
  }

  async function deleteAccountFlow() {
    var user = window.FB && window.FB.auth && window.FB.auth.currentUser;
    if (!user) return Ly.toast('Önce giriş yap.', { type: 'bad' });
    var ok = await Ly.confirm({
      title: 'Hesabı sil',
      message: 'Hesabın, bulut verilerin ve bu cihazdaki Lyrica kayıtların kalıcı olarak silinir. Bu işlem geri alınamaz.',
      detail: 'Devam etmeden önce Ayarlar → Veri bölümünden JSON yedeği indirmen önerilir.',
      confirmText: 'Hesabımı sil', danger: true
    });
    if (!ok) return;
    var provider = (user.providerData && user.providerData[0] && user.providerData[0].providerId) || '';
    try {
      if (provider !== 'google.com') {
        var pass = await promptPassword('Hesabı sil', 'Hesabını silmeden önce mevcut şifreni doğrula.');
        if (!pass) return;
        await reauth(pass);
      } else {
        await reauth('');
      }
      Ly.toast('Bulut verileri siliniyor…', { type: 'good' });
      await window.LySync.deleteCloudData(user.uid);
      try { await window.FB.deleteUser(); } catch (e) { if (e && e.code === 'auth/requires-recent-login') { await reauth(provider === 'google.com' ? '' : pass); await window.FB.deleteUser(); } else throw e; }
      try { localStorage.removeItem(Ly.dataKey(user.uid)); } catch (e) {}
      try { await Ly.photoStore.clear(); } catch (e) {}
      try { if (window.LySync) LySync.stop(); } catch (e) {}
      localStorage.removeItem(GUEST_PREF);
      localStorage.removeItem(UID_KEY);
      Ly.state = null;
      Ly.user = null;
      window.currentUser = null;
      authHandledUid = '';
      showAuthScreen();
      Ly.toast('Hesabın silindi. Yeni bir başlangıç yapabilirsin.', { type: 'good', duration: 6000 });
    } catch (e) {
      console.warn('[Hesap] Silme', e);
      if (e && e.code === 'auth/requires-recent-login') Ly.toast('Güvenlik için çıkıp tekrar giriş yap, sonra hesabı sil.', { type: 'bad', duration: 7000 });
      else Ly.toast('Hesap silinemedi: ' + (authError(e) || e.message || e), { type: 'bad', duration: 6000 });
    }
  }

  async function setUsername(username) {
    var u = String(username || '').trim().toLowerCase();
    if (!validUsername(u)) return Ly.toast('Kullanıcı adı 3–30 karakter olmalı; yalnızca küçük harf, rakam, _ veya - kullan.', { type: 'bad' });
    if (RESERVED.includes(u)) return Ly.toast('Bu kullanıcı adı ayrılmış.', { type: 'bad' });
    var user = window.FB && window.FB.auth && window.FB.auth.currentUser;
    if (!user) return Ly.toast('Önce giriş yap.', { type: 'bad' });
    try {
      if ((user.email || '').endsWith('@lyrica.local')) {
        await window.FB.updateEmail(emailFromUsername(u));
        try { await user.updateProfile({ displayName: u }); } catch (e) {}
        Ly.state.profil.ad = Ly.state.profil.ad || u;
        Ly.toast('Kullanıcı adın güncellendi: ' + u, { type: 'good' });
      } else {
        try { await user.updateProfile({ displayName: u }); } catch (e) {}
        Ly.state.profil.ad = Ly.state.profil.ad || u;
        Ly.toast('Görünen adın güncellendi. Girişte e-posta adresini kullanmaya devam et.', { type: 'good', duration: 5500 });
      }
      Ly.state.profil.u = now();
      Ly.save(); Ly.renderPage(); Ly.refreshShell();
      if (window.LySync) LySync.pushNow();
    } catch (e) {
      if (e && e.code === 'auth/email-already-in-use') Ly.toast('Bu kullanıcı adı zaten alınmış.', { type: 'bad' });
      else if (e && e.code === 'auth/requires-recent-login') Ly.toast('Güvenlik için çıkıp tekrar giriş yap, sonra kullanıcı adını değiştir.', { type: 'bad', duration: 6500 });
      else Ly.toast('Kullanıcı adı değiştirilemedi: ' + authError(e), { type: 'bad' });
    }
  }

  async function changePassword(current, next) {
    if (String(next || '').length < 8) return Ly.toast('Yeni şifre en az 8 karakter olmalı.', { type: 'bad' });
    var user = window.FB && window.FB.auth && window.FB.auth.currentUser;
    if (!user) return Ly.toast('Önce giriş yap.', { type: 'bad' });
    var provider = (user.providerData && user.providerData[0] && user.providerData[0].providerId) || '';
    if (provider === 'google.com') return Ly.toast('Google ile giriş yapıyorsun; şifreni Google hesabından yönetebilirsin.', { type: 'bad', duration: 5500 });
    try {
      if (current) await reauth(current);
      await window.FB.updatePassword(next);
      Ly.toast('Şifren güncellendi', { type: 'good' });
    } catch (e) {
      if (e && e.code === 'auth/wrong-password') Ly.toast('Mevcut şifre hatalı.', { type: 'bad' });
      else if (e && e.code === 'auth/requires-recent-login') Ly.toast('Mevcut şifreni girerek tekrar dene.', { type: 'bad' });
      else Ly.toast('Şifre değiştirilemedi: ' + authError(e), { type: 'bad' });
    }
  }

  async function changeEmail(next) {
    var email = String(next || '').trim().toLowerCase();
    if (!validateEmail(email)) return Ly.toast('Geçerli bir e-posta adresi gir.', { type: 'bad' });
    var user = window.FB && window.FB.auth && window.FB.auth.currentUser;
    if (!user) return Ly.toast('Önce giriş yap.', { type: 'bad' });
    try {
      await window.FB.updateEmail(email);
      try { await window.FB.sendEmailVerification(); } catch (e) {}
      Ly.toast('E-posta güncellendi. Yeni adresine doğrulama bağlantısı gönderildi.', { type: 'good', duration: 6000 });
      Ly.renderPage(); Ly.refreshShell();
    } catch (e) {
      if (e && e.code === 'auth/requires-recent-login') Ly.toast('Güvenlik için çıkıp tekrar giriş yap, sonra e-postayı değiştir.', { type: 'bad', duration: 6500 });
      else if (e && e.code === 'auth/email-already-in-use') Ly.toast('Bu e-posta başka bir hesapta kullanılıyor.', { type: 'bad' });
      else Ly.toast('E-posta değiştirilemedi: ' + authError(e), { type: 'bad' });
    }
  }

  /* ---------- Auth UI bağlama ---------- */
  function initAuthUi() {
    if (authUI.bound) return;
    authUI.bound = true;
    var authForm = $('authForm');
    if (authForm) authForm.addEventListener('submit', submitAuth);
    var resetForm = $('resetForm');
    if (resetForm) resetForm.addEventListener('submit', resetPassword);
    document.querySelectorAll('#authMode [data-mode]').forEach(function (b) {
      b.addEventListener('click', function () { setAuthMode(b.dataset.mode); });
    });
    document.querySelectorAll('[data-method]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.dataset.method === 'google') { authUI.method = 'google'; setAuthMethod('google'); return; }
        setAuthMethod(b.dataset.method);
      });
    });
    var gbtn = $('googleBtn');
    if (gbtn) gbtn.addEventListener('click', googleAuth);
    var guest = $('guestBtn');
    if (guest) guest.addEventListener('click', function () { startGuest(true); });
    var forgot = $('forgotBtn');
    if (forgot) forgot.addEventListener('click', function () { showReset(true); });
    var back = $('resetBack');
    if (back) back.addEventListener('click', function () { showReset(false); });
    var verify = $('verifySend');
    if (verify) verify.addEventListener('click', verifyEmail);
    var help = $('authHelp');
    if (help) help.addEventListener('click', function () {
      Ly.openSheet({
        title: 'Giriş sorunları',
        body: '<div class="stack"><p class="field-hint">Firebase Authentication ayarlarında e-posta/şifre ve Google sağlayıcılarının açık olduğundan emin ol. GitHub Pages adresini Authentication → Settings → Authorized domains listesine ekle.</p><div class="install-guide"><b>1</b><div>Google girişi açılmıyorsa tarayıcıdaki reklam/izleme engelleyicisini bu site için kapat.</div></div><div class="install-guide"><b>2</b><div>Şifreni unuttuysan e-posta ile sıfırlama bağlantısı iste. Kullanıcı adı hesaplarında e-posta adresi görünmez; bu durumda destek gerekir.</div></div><div class="install-guide"><b>3</b><div>Alan adı hatası alıyorsan Firebase yetkili alan adları listesine <b>' + Ly.esc(location.hostname) + '</b> eklenmeli.</div></div></div>',
        foot: '<button class="btn btn-soft" type="button" data-sheet-close>Kapat</button>'
      });
    });
    var eye = document.querySelectorAll('[data-eye]');
    eye.forEach(function (b) {
      b.addEventListener('click', function () {
        var input = document.getElementById(b.dataset.eye);
        if (!input) return;
        var show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        b.innerHTML = Ly.icon(show ? 'eye-off' : 'eye');
        b.setAttribute('aria-label', show ? 'Şifreyi gizle' : 'Şifreyi göster');
      });
    });
    var pass = $('aSifre');
    if (pass) pass.addEventListener('input', function () { updateStrength(pass.value); });
    var skip = $('splashSkip');
    if (skip) skip.addEventListener('click', function () {
      bootSkipped = true;
      startGuest(true);
    });
    setAuthMode('login');
  }

  /* ---------- Açılış ---------- */
  function initSplash() {
    try {
      var q = Ly.quote ? Ly.quote() : ['Beyaz önlüğe giden her gün, bugün attığın küçük adımla başlar.'];
      var quote = $('splashQuote'); if (quote) quote.textContent = q[0];
      var count = $('splashCount');
      var raw = Ly.readJson(Ly.store.guest) || Ly.readJson(Ly.store.legacy);
      var p = raw && raw.profil ? raw.profil : {};
      var cd = Math.max(0, Ly.daysBetween(Ly.today(), p.sinavTarihi || '2027-06-19'));
      if (count) count.innerHTML = Ly.icon('target', 'icon-sm') + '<b>Hedef</b> · ' + cd + ' gün';
      var foot = $('splashFoot'); if (foot) foot.textContent = 'Bağlantı kuruluyor';
      setTimeout(function () {
        var skip = $('splashSkip');
        if (skip && !Ly.booted) skip.classList.remove('hide');
      }, 2600);
    } catch (e) {}
  }

  async function boot() {
    initAuthUi();
    initSplash();
    showSplashMessage('Firebase hazırlanıyor');
    var fbReady = false;
    try {
      var fb = await Promise.race([
        window.FB && window.FB.hazir ? window.FB.hazir : Promise.resolve(null),
        new Promise(function (resolve) { setTimeout(function () { resolve(null); }, 7000); })
      ]);
      fbReady = !!fb;
    } catch (e) { fbReady = false; }

    var redirectUser = null;
    if (fbReady) {
      try {
        var redirect = await window.FB.getRedirectResult();
        if (redirect && redirect.user) redirectUser = redirect.user;
      } catch (e) {
        console.warn('[Auth] Yönlendirme sonucu', e && e.code);
        if (e && e.code !== 'auth/no-auth-event') {
          setTimeout(function () { showAuthScreen(); msg(authError(e, 'google')); }, 300);
        }
      }
    }

    if (!fbReady) {
      showSplashMessage('Çevrimdışı başlatılıyor');
      if (localStorage.getItem(GUEST_PREF)) {
        startGuest(false);
      } else {
        showAuthScreen();
        msg(HATA_METIN['fb/yuklenemedi']);
      }
      hideSplash();
      return;
    }

    if (redirectUser) authHandledUid = redirectUser.uid;

    var user = redirectUser;
    if (!user) {
      showSplashMessage('Oturum kontrol ediliyor');
      user = await new Promise(function (resolve) {
        var done = false;
        var unsub = window.FB.onAuthStateChanged(function (u) {
          if (done) return;
          done = true;
          if (typeof unsub === 'function') unsub();
          resolve(u || null);
        }, function () { if (!done) { done = true; resolve(null); } });
        setTimeout(function () { if (!done) { done = true; resolve(window.FB.auth.currentUser || null); } }, 5000);
      });
    }

    if (user) {
      await handleSignedIn(user, {});
      bindAuthListener();
      return;
    }

    if (localStorage.getItem(GUEST_PREF)) {
      showSplashMessage('Misafir verileri yükleniyor');
      startGuest(false);
      bindAuthListener();
      return;
    }

    showSplashMessage('Hazır');
    showAuthScreen();
    bindAuthListener();
    // İlk açılışta bile logo animasyonu tamamlanmadan kesmiyoruz; yapay bekleme yok.
    setTimeout(hideSplash, 450);
  }

  function onAuthStateChanged(user) {
    if (user) {
      if (hydrating) { activeUser = user; window.currentUser = user; return; }
      if (authHandledUid === user.uid && Ly.booted && !Ly.guestMode() && $('app') && !$('app').classList.contains('hide')) return;
      if (authHandledUid === user.uid && hydrating) return;
      authHandledUid = user.uid;
      handleSignedIn(user, {});
    } else {
      if (Ly.guestMode()) return;
      if (hydrating) return;
      if (sync.started) { try { LySync.stop(); } catch (e) {} }
      activeUser = null;
      window.currentUser = null;
      showAuthScreen();
    }
  }

  /* Tombstone'lar başka modüllerden de yönetilebilsin. */
  Ly.addTombstone = addTombstone;
  Ly.clearTombstone = removeTombstone;
  Ly.isTombstoned = isTombstoned;

  function bindAuthListener() {
    if (authListenerBound || !window.FB || !window.FB.auth) return;
    authListenerBound = true;
    try { window.FB.onAuthStateChanged(onAuthStateChanged); } catch (e) { console.warn('[Auth] Dinleyici bağlanamadı', e); }
  }

  window.LyAuth = {
    showAuth: function () {
      if (Ly.user && !Ly.guestMode()) return Ly.navigate('ayarlar', { tab: 'hesap' });
      showAuthScreen();
    },
    showAuthScreen: showAuthScreen,
    verifyEmail: verifyEmail,
    signOut: signOut,
    deleteAccountFlow: deleteAccountFlow,
    setUsername: setUsername,
    changePassword: changePassword,
    changeEmail: changeEmail,
    startGuest: startGuest,
    promptPassword: promptPassword,
    reauth: reauth,
    errorText: authError,
    isSynthetic: isEmailSynthetic
  };

  window.LySync = window.LySync;

  function startAppAfterBoot(user) {
    if (user) return handleSignedIn(user, {});
    if (localStorage.getItem(GUEST_PREF)) return startGuest(false);
    showAuthScreen();
  }

  window.addEventListener('fbhazir', bindAuthListener);

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { boot(); }, { once: true });
  else boot();
})();
