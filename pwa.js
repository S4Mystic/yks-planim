/* ==========================================================================
   LYRICA 4 · PWA
   Service worker kaydı, güncelleme bildirimi, kurulum akışı ve çevrimdışı
   durum göstergesi. Uygulama verisiyle ilgilenmez; yalnızca kabuğu yönetir.
   ========================================================================== */
(function () {
'use strict';

if (!window.Ly) return;
var Ly = window.Ly;

var LS_DISMISS = 'lyrica_install_dismissed_v4';
var LS_INSTALLED = 'lyrica_installed_v4';
var SW_URL = './sw.js';
var CHECK_EVERY = 30 * 60 * 1000;
var CHECK_AFTER = 5 * 60 * 1000;

var P = {
  reg: null,
  deferred: null,
  refreshing: false,
  hadController: false,
  lastCheck: 0,
  installTimer: 0,
  iosTimer: 0
};

function $(id) { return document.getElementById(id); }
function standalone() {
  try {
    return window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches ||
      window.navigator.standalone === true;
  } catch (e) { return false; }
}
function readNum(k) { try { return +localStorage.getItem(k) || 0; } catch (e) { return 0; } }
function write(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
function canInstallBanner() {
  if (standalone()) return false;
  if (readNum(LS_INSTALLED)) return false;
  var dismissed = readNum(LS_DISMISS);
  return !dismissed || Date.now() - dismissed > 21 * 24 * 3600 * 1000;
}
function platform() {
  var ua = navigator.userAgent || '';
  var iOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var android = /Android/i.test(ua);
  var firefox = /Firefox|FxiOS/i.test(ua);
  return { iOS: iOS, android: android, firefox: firefox, chrome: /Chrome|CriOS|Edg\//i.test(ua) };
}
function icon(name, cls) { return Ly.icon ? Ly.icon(name, cls || '') : ''; }

/* ---------- Kurulum ---------- */
function hideInstall() {
  var b = $('installBanner');
  if (b) b.classList.add('hide');
}
function showInstall() {
  if (!canInstallBanner()) return;
  var b = $('installBanner');
  if (!b) return;
  b.classList.remove('hide');
}
function dismissInstall() {
  hideInstall();
  write(LS_DISMISS, String(Date.now()));
}
function openInstallGuide() {
  var pf = platform();
  var steps;
  if (pf.iOS) {
    steps = [
      ['1', 'Safari ile aç', 'Bu sayfayı iPhone veya iPad’de Safari’de aç.'],
      ['2', 'Paylaş düğmesine dokun', 'Alt çubuktaki <b>Paylaş</b> simgesine dokun.'],
      ['3', 'Ana Ekrana Ekle', 'Listeden <b>Ana Ekrana Ekle</b>’yi seç, ardından <b>Ekle</b>’ye dokun.'],
      ['4', 'Lyrica hazır', 'Uygulama tam ekran açılır ve çevrimdışı çalışır.']
    ];
  } else if (pf.android) {
    steps = [
      ['1', 'Chrome menüsünü aç', 'Sağ üstteki üç noktaya dokun.'],
      ['2', 'Uygulamayı yükle', '<b>Uygulamayı yükle</b> veya <b>Ana ekrana ekle</b>’yi seç.'],
      ['3', 'Onayla', 'Lyrica ana ekranına eklenir; bildirim ve çevrimdışı destek açılır.']
    ];
  } else {
    steps = [
      ['1', 'Adres çubuğundaki simgeye bak', 'Chrome veya Edge’de adres çubuğunun sağındaki yükle simgesine tıkla.'],
      ['2', 'Kur', 'Açılan pencerede <b>Yükle</b>’yi seç.'],
      ['3', 'Pencere olarak aç', 'Lyrica ayrı bir uygulama penceresinde ve çevrimdışı çalışır.']
    ];
  }
  Ly.openSheet ? Ly.openSheet({
    title: 'Lyrica’yı kur',
    body: '<div class="install-guides">' + steps.map(function (s) {
      return '<div class="install-guide"><b>' + s[0] + '</b><div><strong>' + s[1] + '</strong><div class="muted">' + s[2] + '</div></div></div>';
    }).join('') + '</div><div class="field-hint mt-3">Kurulum ücretsizdir; uygulama mağazası gerekmez. Gizli sekmede kurulum bazı tarayıcılarda kapalıdır.</div>',
    foot: '<button class="btn" type="button" data-sheet-close>Anladım</button>'
  }) : Ly.toast('Tarayıcı menüsünden “Uygulamayı yükle”yi seç.', { duration: 6000 });
}
function promptInstall() {
  if (standalone()) {
    Ly.toast('Lyrica zaten kurulu görünüyor.', { type: 'good', duration: 2500 });
    return;
  }
  if (P.deferred) {
    var ev = P.deferred;
    P.deferred = null;
    hideInstall();
    try {
      ev.prompt();
      ev.userChoice.then(function (res) {
        if (res && res.outcome === 'accepted') {
          write(LS_INSTALLED, '1');
          Ly.toast('Lyrica kuruluyor…', { type: 'good' });
        } else {
          write(LS_DISMISS, String(Date.now()));
        }
      });
    } catch (e) {
      openInstallGuide();
    }
    return;
  }
  openInstallGuide();
}

/* ---------- Güncelleme ---------- */
function showUpdate() {
  var b = $('updateBanner');
  if (b) b.classList.add('show');
}
function hideUpdate() {
  var b = $('updateBanner');
  if (b) b.classList.remove('show');
}
function activateUpdate() {
  if (P.refreshing) return;
  var waiting = P.reg && P.reg.waiting;
  if (!waiting) {
    window.location.reload();
    return;
  }
  P.refreshing = true;
  var btn = $('updateNow');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Yenileniyor…';
  }
  try { waiting.postMessage({ type: 'SKIP_WAITING' }); } catch (e) {}
  setTimeout(function () {
    if (!P.refreshing) return;
    window.location.reload();
  }, 4000);
}
function watchWorker(worker) {
  if (!worker) return;
  worker.addEventListener('statechange', function () {
    if (worker.state === 'installed') {
      if (P.hadController) showUpdate();
      else if (navigator.serviceWorker.controller) showUpdate();
    }
  });
}
function checkUpdate(force) {
  if (!P.reg || !navigator.onLine) return;
  var t = Date.now();
  if (!force && t - P.lastCheck < CHECK_AFTER) return;
  P.lastCheck = t;
  try {
    P.reg.update().catch(function () {});
  } catch (e) {}
}
function register() {
  if (!('serviceWorker' in navigator)) return;
  if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') return;

  P.hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register(SW_URL, { scope: './', updateViaCache: 'none' })
    .then(function (reg) {
      P.reg = reg;
      if (reg.waiting && (P.hadController || navigator.serviceWorker.controller)) showUpdate();
      watchWorker(reg.installing);
      reg.addEventListener('updatefound', function () { watchWorker(reg.installing); });
      navigator.serviceWorker.addEventListener('message', function (ev) {
        var d = ev.data || {};
        if (d.type === 'LYRICA_UPDATED' || d.type === 'LYRICA_ACTIVATED') {
          if (P.hadController) showUpdate();
        }
        if (d.type === 'LYRICA_PONG') { /* canlılık kontrolü */ }
      });
      setTimeout(function () { checkUpdate(true); }, 12000);
      setInterval(function () { checkUpdate(false); }, CHECK_EVERY);
    })
    .catch(function (e) {
      console.warn('[PWA] Service worker kaydedilemedi:', e);
    });

  navigator.serviceWorker.addEventListener('controllerchange', function () {
    if (!P.refreshing) return;
    P.refreshing = false;
    window.location.reload();
  });
}

/* ---------- Çevrimdışı ve kurulum olayları ---------- */
function bind() {
  var offline = $('offlineBar');
  function refreshOnline() {
    if (offline) offline.classList.toggle('show', !navigator.onLine);
    if (!navigator.onLine) hideUpdate();
  }
  refreshOnline();
  window.addEventListener('online', refreshOnline);
  window.addEventListener('offline', refreshOnline);

  var updateBtn = $('updateNow');
  if (updateBtn) updateBtn.addEventListener('click', activateUpdate);

  var installBtn = $('installNow');
  if (installBtn) installBtn.addEventListener('click', promptInstall);
  var dismiss = $('installDismiss');
  if (dismiss) dismiss.addEventListener('click', dismissInstall);

  window.addEventListener('beforeinstallprompt', function (ev) {
    ev.preventDefault();
    P.deferred = ev;
    if (!canInstallBanner()) return;
    clearTimeout(P.installTimer);
    P.installTimer = setTimeout(showInstall, 4500);
  });
  window.addEventListener('appinstalled', function () {
    P.deferred = null;
    write(LS_INSTALLED, '1');
    hideInstall();
    Ly.toast('Lyrica kuruldu. Ana ekranından açabilirsin.', { type: 'good', duration: 4500 });
  });

  window.addEventListener('lyrica:install-request', function () {
    if (P.deferred) promptInstall();
    else openInstallGuide();
  });

  if (document.visibilityState) {
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) checkUpdate(false);
    });
  }
  window.addEventListener('online', function () { checkUpdate(true); });

  var pf = platform();
  if (pf.iOS && !standalone() && canInstallBanner()) {
    P.iosTimer = setTimeout(showInstall, 7000);
  }
}

/* ---------- İlk açılış ---------- */
function init() {
  bind();
  register();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();

/* Test / hata ayıklama için */
window.LyPWA = {
  check: function () { checkUpdate(true); },
  install: promptInstall,
  update: activateUpdate,
  registration: function () { return P.reg; },
  isStandalone: standalone
};

})();
