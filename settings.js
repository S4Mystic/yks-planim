/* ==========================================================================
   LYRICA 4 · Ayarlar
   Profil, çalışma düzeni, görünüm, Eko, veri, hesap ve hakkında.
   ========================================================================== */
(function () {
'use strict';

Ly.settingsTabs = [
  { id: 'profil', title: 'Profil', icon: 'user' },
  { id: 'calisma', title: 'Çalışma', icon: 'timer' },
  { id: 'gorunum', title: 'Görünüm', icon: 'sun' },
  { id: 'eko', title: 'Eko', icon: 'sparkles' },
  { id: 'veri', title: 'Veri', icon: 'database' },
  { id: 'hesap', title: 'Hesap', icon: 'shield' },
  { id: 'hakkinda', title: 'Hakkında', icon: 'info' }
];
Ly.accentList = [
  { id: 'aurora', name: 'Aurora', color: '#7c9cff' },
  { id: 'mint', name: 'Mint', color: '#4fd1b0' },
  { id: 'amber', name: 'Amber', color: '#ffbf69' },
  { id: 'rose', name: 'Rose', color: '#ff8fab' },
  { id: 'ice', name: 'Ice', color: '#7dd3fc' }
];
Ly.settingsTab = 'profil';
Ly.localBytes = function () {
  let n = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      n += (k.length + (localStorage.getItem(k) || '').length) * 2;
    }
  } catch (e) {}
  return n;
};
Ly.fmtBytes = function (n) {
  if (!n || n < 0) return '0 KB';
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return (n / 1024).toFixed(1).replace('.', ',') + ' KB';
  if (n < 1024 * 1024 * 1024) return (n / 1024 / 1024).toFixed(1).replace('.', ',') + ' MB';
  return (n / 1024 / 1024 / 1024).toFixed(1).replace('.', ',') + ' GB';
};
Ly.download = function (name, text, mime) {
  try {
    const blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1200);
  } catch (e) { Ly.toast('İndirme başlatılamadı.', { type: 'bad' }); }
};
Ly.exportJSON = function () {
  if (!Ly.state) return;
  const payload = {
    uygulama: 'Lyrica',
    surum: Ly.version,
    tarih: new Date().toISOString(),
    hesap: Ly.guestMode() ? 'misafir' : (Ly.user.email || Ly.user.uid),
    veri: Ly.state
  };
  Ly.download('lyrica-yedek-' + Ly.today() + '.json', JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
  Ly.toast('JSON yedeği indirildi', { type: 'good' });
};
Ly.csvCell = function (v) {
  let s = v == null ? '' : String(v);
  s = s.replace(/\r?\n/g, ' ').replace(/"/g, '""');
  return '"' + s + '"';
};
Ly.exportCSV = function () {
  const S = Ly.state;
  const rows = [['tur', 'tarih', 'ders', 'baslik', 'detay', 'durum']];
  (S.gorevler || []).filter(g => g.tur !== 'kaynak').forEach(g => rows.push(['gorev', g.tarih, '', g.metin, '', g.bitti ? 'tamam' : 'bekliyor']));
  (S.sinavlar || []).forEach(e => rows.push(['deneme', e.tarih, Ly.examTypeLabel(e.tur), e.ad, Object.entries(e.dersler || {}).map(([d, v]) => d + ' ' + v.d + 'D/' + v.y + 'Y').join(' | '), Ly.examNet(e).net + ' net']));
  (S.yanlislar || []).forEach(e => rows.push(['hata', e.tarih, e.ders, e.konu || 'Hata', e.soruNotu || '', e.cozuldu ? 'cozuldu' : 'acik']));
  (S.notlar || []).forEach(n => rows.push(['not', Ly.dateStr(new Date(n.olusturma || n.u || Date.now())), n.ders, n.baslik, n.icerik, (n.etiketler || []).join(', ')]));
  (S.videoNotlari || []).forEach(v => rows.push(['video', v.tarih || '', v.ders, v.baslik, v.not || '', v.zaman || '']));
  (S.sureler || []).filter(s => s.s !== 1).forEach(s => rows.push(['odak', s.gun, s.ders, Ly.minutes(s.sn), '', s.sn + ' sn']));
  (S.saglik || []).forEach(h => rows.push(['saglik', h.tarih, '', 'uyku ' + (h.uyku || 0) + ' sa', 'mood ' + (h.mood || '') + '/5 · stres ' + (h.stres || '') + '/5', h.not || '']));
  const csv = '\ufeff' + rows.map(r => r.map(Ly.csvCell).join(';')).join('\r\n');
  Ly.download('lyrica-disi-aktarim-' + Ly.today() + '.csv', csv, 'text/csv;charset=utf-8');
  Ly.toast('CSV dışa aktarması indirildi', { type: 'good' });
};
Ly.mergeArray = function (local, incoming, key) {
  const map = new Map();
  (local || []).forEach(x => { if (x) map.set(x[key || 'id'] || x.hafta || String(x), x); });
  (incoming || []).forEach(x => {
    if (!x) return;
    const k = x[key || 'id'] || x.hafta || String(x);
    const y = map.get(k);
    if (!y || (+x.u || 0) >= (+y.u || 0)) { if (x.s) map.delete(k); else map.set(k, x); }
  });
  return [...map.values()].filter(x => x && x.s !== 1);
};
Ly.mergeState = function (current, incoming) {
  const base = Ly.normalize(Ly.clone(current), Ly.user && Ly.user.uid);
  const inc = Ly.normalize(Ly.clone(incoming), Ly.user && Ly.user.uid);
  base.profil = Object.assign({}, base.profil, inc.profil || {});
  base.ayar = Object.assign({}, base.ayar, inc.ayar || {});
  ['kaynaklar', 'sureler', 'haftalar', 'yanlislar', 'rutinler', 'sinavlar', 'kartlar', 'notlar', 'takvim', 'saglik', 'videoNotlari', 'hedefler', 'aiMemory', 'aiChats', 'cop'].forEach(k => {
    base[k] = Ly.mergeArray(base[k], inc[k], k === 'rutinler' ? 'id' : k === 'aiChats' || k === 'aiMemory' ? 'id' : 'id');
  });
  base.elleGorevler = Object.assign({}, base.elleGorevler, inc.elleGorevler || {});
  base.program = Object.assign({}, base.program, inc.program || {});
  base.kaynakTamam = Object.assign({}, base.kaynakTamam, inc.kaynakTamam || {});
  base.programTamam = Object.assign({}, base.programTamam, inc.programTamam || {});
  base.konuTakip = Object.assign({}, base.konuTakip, inc.konuTakip || {});
  base.kacan = Object.assign({}, base.kacan, inc.kacan || {});
  base.konuTakipU = Math.max(+base.konuTakipU || 0, +inc.konuTakipU || 0);
  base.meta = Object.assign({}, base.meta, inc.meta || {});
  return base;
};
Ly.importJSON = function (file) {
  if (!file) return;
  if (file.size > 12 * 1024 * 1024) return Ly.toast('Dosya çok büyük (en fazla 12 MB).', { type: 'bad' });
  const reader = new FileReader();
  reader.onload = async () => {
    let parsed;
    try { parsed = JSON.parse(String(reader.result || '')); } catch (e) { return Ly.toast('Dosya geçerli bir JSON değil.', { type: 'bad' }); }
    const incoming = parsed && parsed.veri ? parsed.veri : parsed;
    if (!incoming || typeof incoming !== 'object' || (!incoming.profil && !incoming.kaynaklar && !incoming.gorevler && !incoming.notlar)) {
      return Ly.toast('Bu dosya bir Lyrica yedeği gibi görünmüyor.', { type: 'bad' });
    }
    const ok = await Ly.confirm({
      title: 'Yedeği içe aktar',
      message: 'Yedek, mevcut verilerinle birleştirilecek. Aynı kayıt varsa daha yeni tarihli olan korunur. Hiçbir veri sessizce silinmez.',
      confirmText: 'Birleştir', cancelText: 'Vazgeç'
    });
    if (!ok) return;
    const once = Ly.clone(Ly.state);
    try {
      const merged = Ly.mergeState(Ly.state, incoming);
      Ly.state = merged;
      Ly.rebuildTasks({ save: false });
      Ly.save();
      if (window.LySync && LySync.pushNow) LySync.pushNow();
      Ly.toast('Yedek birleştirildi · ' + (incoming.kaynaklar ? incoming.kaynaklar.length : 0) + ' kaynak kontrol edildi', { type: 'good', duration: 5000 });
      Ly.renderPage(); Ly.refreshShell();
    } catch (e) {
      Ly.state = once;
      Ly.toast('İçe aktarma tamamlanamadı; eski veriler korundu.', { type: 'bad' });
    }
  };
  reader.onerror = () => Ly.toast('Dosya okunamadı.', { type: 'bad' });
  reader.readAsText(file, 'utf-8');
};
Ly.storageInfo = async function () {
  const out = { local: Ly.localBytes(), quota: 0, usage: 0, photos: 0, photoBytes: 0, persisted: false };
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const est = await navigator.storage.estimate();
      out.quota = est.quota || 0; out.usage = est.usage || 0;
    }
    if (navigator.storage && navigator.storage.persisted) out.persisted = await navigator.storage.persisted();
  } catch (e) {}
  try {
    if (Ly.photoStore && Ly.photoStore.usage) { const u = await Ly.photoStore.usage(); out.photos = u.count || 0; out.photoBytes = u.bytes || 0; }
  } catch (e) {}
  return out;
};
Ly.settingRow = function (title, desc, control) {
  return '<div class="setting"><div class="setting-main"><div class="setting-title">' + Ly.esc(title) + '</div>' + (desc ? '<div class="setting-desc">' + Ly.esc(desc) + '</div>' : '') + '</div><div class="setting-control">' + control + '</div></div>';
};
Ly.cardHead = function (title, sub, right) {
  return '<div class="card-head"><div><div class="card-title">' + Ly.esc(title) + '</div>' + (sub ? '<div class="card-sub">' + Ly.esc(sub) + '</div>' : '') + '</div>' + (right || '') + '</div>';
};
Ly.authName = function () {
  const u = Ly.user || {};
  return u.displayName || (u.email && u.email.indexOf('@lyrica.local') < 0 ? u.email.split('@')[0] : '') || Ly.state.profil.ad || 'Lyrica kullanıcısı';
};
Ly.authEmail = function () {
  const u = Ly.user || {};
  return u.email || '';
};
Ly.settingsDiag = function () {
  const standalone = (matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  return [
    'Lyrica sürüm: ' + Ly.version,
    'Adres: ' + location.href,
    'Tarayıcı: ' + navigator.userAgent,
    'Platform: ' + (navigator.userAgentData ? navigator.userAgentData.platform : navigator.platform),
    'Ekran: ' + screen.width + '×' + screen.height + ' · DPR ' + (devicePixelRatio || 1),
    'Dil: ' + navigator.language,
    'Çevrimiçi: ' + (navigator.onLine ? 'evet' : 'hayır'),
    'PWA: ' + (standalone ? 'evet' : 'hayır'),
    'Service Worker: ' + ('serviceWorker' in navigator ? 'destekli' : 'yok'),
    'Firebase: ' + (window.FB && window.FB.auth ? 'hazır' : 'yüklenemedi'),
    'Hesap: ' + (Ly.guestMode() ? 'misafir' : (Ly.authEmail() || Ly.user.uid.slice(0, 8) + '…')),
    'Yerel depo: ' + Ly.fmtBytes(Ly.localBytes()),
    'Dosya: ' + location.pathname
  ].join('\n');
};
Ly.purgeLocal = async function () {
  const ok = await Ly.confirm({ title: 'Yerel verileri sıfırla', message: 'Bu cihazdaki Lyrica verileri silinir. Bulut verilerine dokunulmaz; hesabına tekrar giriş yaptığında buluttan geri gelir. Devam etmek için onayla.', confirmText: 'Yerel verileri sil', danger: true });
  if (!ok) return;
  const key = Ly.dataKey(Ly.user && Ly.user.uid);
  try { localStorage.removeItem(key); } catch (e) {}
  try { await Ly.photoStore.clear(); } catch (e) {}
  Ly.toast('Yerel veriler temizlendi. Yeniden yükleniyor…', { type: 'good' });
  setTimeout(() => location.reload(), 800);
};
Ly.pages.ayarlar = Object.assign({}, Ly.pages.ayarlar, {
  render(S, params) {
    const tab = Ly.settingsTabs.some(t => t.id === params.tab) ? params.tab : 'profil';
    Ly.settingsTab = tab;
    const nav = '<nav class="settings-nav" aria-label="Ayarlar bölümleri">' + Ly.settingsTabs.map(t =>
      '<button type="button" class="' + (t.id === tab ? 'active' : '') + '" data-settings-tab="' + t.id + '" aria-current="' + (t.id === tab ? 'page' : 'false') + '">' + Ly.icon(t.icon, 'icon-sm') + '<span>' + Ly.esc(t.title) + '</span></button>'
    ).join('') + '</nav>';
    return '<div class="page-head"><div><div class="page-title">Ayarlar</div><div class="page-sub">Lyrica’yı kendi çalışma düzenine göre ayarla</div></div><div class="actions"><span class="pill">' + Ly.icon('shield', 'icon-sm') + 'v' + Ly.version + '</span></div></div>' +
      '<div class="settings-layout mt-2">' + nav + '<div>' + Ly.settingsPanel(tab) + '</div></div>';
  },
  mount(view) {
    Ly.bindSettings(view);
  }
});
Ly.settingsPanel = function (tab) {
  if (tab === 'calisma') return Ly.settingsStudy();
  if (tab === 'gorunum') return Ly.settingsLook();
  if (tab === 'eko') return Ly.settingsEko();
  if (tab === 'veri') return Ly.settingsData();
  if (tab === 'hesap') return Ly.settingsAccount();
  if (tab === 'hakkinda') return Ly.settingsAbout();
  return Ly.settingsProfile();
};
Ly.settingsProfile = function () {
  const S = Ly.state, p = S.profil;
  const u = Ly.user || {};
  const email = Ly.authEmail();
  return '<div class="settings-section">' +
    '<section class="card"><div class="between wrap"><div class="row"><div class="avatar" style="width:52px;height:52px;border-radius:16px;font-size:22px">' + Ly.esc((Ly.authName() || 'L').charAt(0).toUpperCase()) + '</div><div><div style="font-size:17px;font-weight:800">' + Ly.esc(Ly.authName()) + '</div><div class="card-sub">' + (Ly.guestMode() ? 'Misafir · yalnızca bu cihaz' : Ly.esc(email || 'Hesabına bağlı')) + '</div></div></div>' + (Ly.guestMode() ? '<button class="btn btn-sm" type="button" data-auth-open>' + Ly.icon('user', 'icon-sm') + 'Giriş yap</button>' : '<span class="badge good">' + Ly.icon('cloud', 'icon-sm') + 'Eşitleme açık</span>') + '</div></section>' +
    '<form id="profileForm"><section class="card">' + Ly.cardHead('Profil', 'İsmin ve hedefin plan dilini kişiselleştirir.') +
      '<div class="grid grid-2"><div class="field"><label class="label" for="ayName">Adın</label><input id="ayName" name="name" maxlength="60" value="' + Ly.esc(p.ad || '') + '" placeholder="Adın"></div>' +
      '<div class="field"><label class="label" for="ayField">Alanın</label><select id="ayField" name="alan">' + ['SAY', 'EA', 'SÖZ', 'DİL'].map(a => '<option ' + (p.alan === a ? 'selected' : '') + '>' + a + '</option>').join('') + '</select></div></div>' +
      '<div class="grid grid-2"><div class="field"><label class="label" for="ayUni">Hedef üniversite</label><input id="ayUni" name="uni" maxlength="90" value="' + Ly.esc(p.universite || '') + '" placeholder="Hacettepe Üniversitesi"></div><div class="field"><label class="label" for="ayDept">Hedef bölüm</label><input id="ayDept" name="dept" maxlength="90" value="' + Ly.esc(p.bolum || 'Tıp Fakültesi') + '"></div></div>' +
      '<div class="grid grid-3"><div class="field"><label class="label" for="ayExam">YKS tarihi</label><input id="ayExam" name="exam" type="date" value="' + Ly.esc(p.sinavTarihi || '2027-06-19') + '"></div><div class="field"><label class="label" for="ayRank">Hedef sıralama</label><input id="ayRank" name="rank" maxlength="20" value="' + Ly.esc(p.hedefSiralama || '') + '" placeholder="5.000"></div><div class="field"><label class="label" for="ayMotto">Motto</label><input id="ayMotto" name="motto" maxlength="160" value="' + Ly.esc(p.motto || '') + '" placeholder="Beyaz önlük için."></div></div>' +
      '<button class="btn" type="submit">' + Ly.icon('check') + 'Profili kaydet</button></section></form>' +
    '<div class="grid grid-2">' +
      Ly.card('Sınav hedefleri', '<form id="goalMiniForm" class="stack"><div class="grid grid-2"><div class="field"><label class="label" for="ayTyt">TYT net hedefi</label><input id="ayTyt" name="tyt" type="number" min="0" max="120" step="0.5" value="' + Ly.esc(p.tytHedef || '') + '"></div><div class="field"><label class="label" for="ayAyt">AYT net hedefi</label><input id="ayAyt" name="ayt" type="number" min="0" max="120" step="0.5" value="' + Ly.esc(p.aytHedef || '') + '"></div></div><div class="grid grid-2"><div class="field"><label class="label" for="ayVideo">Günlük video</label><input id="ayVideo" name="video" type="number" min="1" max="20" value="' + Ly.esc(p.gunlukVideoHedef || 2) + '"></div><div class="field"><label class="label" for="ayMinute">Günlük dakika</label><input id="ayMinute" name="minute" type="number" min="0" max="900" step="15" value="' + Ly.esc(p.gunlukDakikaHedef || 240) + '"></div></div><button class="btn btn-soft" type="submit">Hedefleri kaydet</button></form>', {}) +
      Ly.card('Bugünkü durum', '<div class="health-metric"><div class="health-ico">' + Ly.icon('flame') + '</div><div><div class="health-val">' + Ly.streak() + ' gün</div><div class="health-lbl">çalışma serisi</div></div></div><div class="health-metric"><div class="health-ico">' + Ly.icon('target') + '</div><div><div class="health-val">' + Math.max(0, Ly.examCountdown()) + ' gün</div><div class="health-lbl">sınava kaldı</div></div></div><div class="health-metric"><div class="health-ico">' + Ly.icon('timer') + '</div><div><div class="health-val">' + Ly.minutes(Ly.todayMinutes() * 60) + '</div><div class="health-lbl">bugünkü odak</div></div></div><button class="btn btn-ghost btn-sm mt-3" type="button" data-go="hedef">Hedef sayfasını aç ' + Ly.icon('arrow-right', 'icon-sm') + '</button>', {}) +
    '</div></div>';
};
Ly.settingsStudy = function () {
  const a = Ly.state.ayar;
  const rutin = a.rutinler || [];
  return '<div class="settings-section">' +
    '<section class="card">' + Ly.cardHead('Günlük rutinler', 'Her gün otomatik takip edilen küçük alışkanlıklar.') +
      '<div class="chips" id="routineChips">' + rutin.map((r, i) => '<span class="chip" style="cursor:default"><span>' + Ly.esc(r) + '</span><button type="button" class="input-action" style="position:static;width:26px;height:26px;transform:none" data-remove-routine="' + i + '" aria-label="' + Ly.esc(r) + ' rutinini kaldır">' + Ly.icon('x', 'icon-sm') + '</button></span>').join('') + '</div>' +
      '<form id="routineForm" class="row mt-3"><input id="routineInput" maxlength="40" placeholder="Yeni rutin: 20 paragraf…" aria-label="Yeni rutin"><button class="btn btn-soft btn-sm" type="submit">' + Ly.icon('plus', 'icon-sm') + 'Ekle</button></form></section>' +
    '<form id="studyForm"><section class="card">' + Ly.cardHead('Plan ve tempo', 'Lyrica’nın görevleri hangi sınırlar içinde planlayacağını belirle.') +
      '<div class="grid grid-2"><div class="field"><label class="label" for="ayStart">Gün başlangıcı</label><input id="ayStart" name="start" type="time" value="' + Ly.esc(a.gunBaslangic || '08:00') + '"></div><div class="field"><label class="label" for="ayEnd">Gün bitişi</label><input id="ayEnd" name="end" type="time" value="' + Ly.esc(a.gunBitis || '23:00') + '"></div></div>' +
      '<div class="grid grid-2"><div class="field"><label class="label" for="ayHorizon">Plan ufku (gün)</label><input id="ayHorizon" name="horizon" type="number" min="7" max="60" value="' + (+a.planHorizon || 14) + '"><div class="field-hint">Kaynak videolarının kaç günlük plana bölüneceği.</div></div><div class="field"><label class="label" for="ayPomodoro">Odak süresi (dk)</label><select id="ayPomodoro" name="pomodoro">' + [15, 25, 40, 50, 60].map(n => '<option ' + ((+a.pomodoro || 25) === n ? 'selected' : '') + '>' + n + '</option>').join('') + '</select></div></div>' +
      '<div class="setting">' + Ly.settingRow('Otomatik plan', 'Kaynak videoları ve program maddeleri görevlere otomatik dönüşsün.', '<label class="switch"><input type="checkbox" name="autoplan" ' + (a.otomatikPlan !== false ? 'checked' : '') + '><i></i></label>') + '</div>' +
      Ly.settingRow('Hafta sonu çalış', 'Cumartesi ve pazar da plana dahil edilsin.', '<label class="switch"><input type="checkbox" name="weekend" ' + (a.haftaSonuCalis !== false ? 'checked' : '') + '><i></i></label>') +
      '<div class="grid grid-3"><div class="field"><label class="label" for="ayDailyVideo">Günlük video hedefi</label><input id="ayDailyVideo" name="dailyvideo" type="number" min="1" max="20" value="' + (+Ly.state.profil.gunlukVideoHedef || 2) + '"></div><div class="field"><label class="label" for="ayDailyQuestion">Günlük soru hedefi</label><input id="ayDailyQuestion" name="dailyquestion" type="number" min="0" max="1000" value="' + (+Ly.state.profil.gunlukSoruHedef || 120) + '"></div><div class="field"><label class="label" for="ayDailyMinute">Günlük dakika</label><input id="ayDailyMinute" name="dailyminute" type="number" min="0" max="960" step="15" value="' + (+Ly.state.profil.gunlukDakikaHedef || 240) + '"></div></div>' +
      '<button class="btn" type="submit">' + Ly.icon('check') + 'Çalışma ayarlarını kaydet</button></section></form>' +
    '<section class="card">' + Ly.cardHead('Ses ve odak', 'Odak seansı bittiğinde nazik bir zil çalsın.') +
      Ly.settingRow('Odak bitiş sesi', 'Seans hedefine ulaşınca üç notalı yumuşak bir uyarı.', '<label class="switch"><input type="checkbox" data-toggle-setting="odakSesi" ' + (a.odakSesi !== false ? 'checked' : '') + '><i></i></label>') +
      Ly.settingRow('Nefes molası hatırlatması', 'Uzun seanslarda kısa nefes molası önerilsin.', '<label class="switch"><input type="checkbox" data-toggle-setting="nefes" ' + (a.nefes !== false ? 'checked' : '') + '><i></i></label>') +
      '<div class="setting">' + Ly.settingRow('Planı yenile', 'Kaynak videoları ve program maddelerinden görevleri yeniden oluştur. Mevcut tamamlananlar korunur.', '<button class="btn btn-soft btn-sm" type="button" data-rebuild-plan>' + Ly.icon('refresh', 'icon-sm') + 'Yenile</button>') + '</div></section>' +
    '<section class="card">' + Ly.cardHead('Günlük hedef özeti', 'Bugünün planı ve odak durumu.') +
      '<div class="progress-grid">' + (() => { const st = Ly.todayTasks(); const min = Ly.todayMinutes(); return '<div class="progress-mini"><div class="top"><span>Görev</span><b>' + st.done + '/' + st.total + '</b></div>' + Ly.bar(st.pct) + '</div><div class="progress-mini"><div class="top"><span>Odak</span><b>' + min + ' dk</b></div>' + Ly.bar(Math.min(100, Math.round(min / (+Ly.state.profil.gunlukDakikaHedef || 240) * 100))) + '</div>'; })() + '</div></section>' +
    '</div>';
};
Ly.settingsLook = function () {
  const ui = Ly.theme.read();
  return '<div class="settings-section">' +
    '<section class="card">' + Ly.cardHead('Tema', 'Sistem temasını takip et veya sabitle.') +
      '<div class="segmented" style="margin-top:0">' + [['sistem', 'Sistem', 'monitor'], ['light', 'Açık', 'sun'], ['dark', 'Koyu', 'moon']].map(x => '<button type="button" class="' + (ui.tema === x[0] ? 'active' : '') + '" data-set-theme="' + x[0] + '">' + Ly.icon(x[2], 'icon-sm') + x[1] + '</button>').join('') + '</div>' +
      '<p class="field-hint mt-3">Koyu tema gece çalışmalarında göz yorgunluğunu azaltır; açık tema gündüz daha yüksek kontrast verir.</p></section>' +
    '<section class="card">' + Ly.cardHead('Vurgu rengi', 'Motivasyonunu yükselten tonu seç.') +
      '<div class="accent-grid">' + Ly.accentList.map(a => '<button type="button" class="accent-swatch ' + (ui.vurgu === a.id ? 'active' : '') + '" data-set-accent="' + a.id + '" aria-label="' + Ly.esc(a.name) + ' vurgu rengi" aria-pressed="' + (ui.vurgu === a.id) + '"><i style="background:' + a.color + '"></i><span>' + Ly.esc(a.name) + '</span></button>').join('') + '</div></section>' +
    '<section class="card">' + Ly.cardHead('Yazı boyutu', 'Ekranına ve göz konforuna göre ayarla.') +
      '<div class="segmented" style="margin-top:0">' + [['small', 'Küçük'], ['normal', 'Normal'], ['large', 'Büyük']].map(x => '<button type="button" class="' + ((ui.yazi || 'normal') === x[0] ? 'active' : '') + '" data-set-font="' + x[0] + '">' + x[1] + '</button>').join('') + '</div></section>' +
    '<section class="card">' + Ly.cardHead('Hareket', 'Animasyonlar ve geçişler.') +
      Ly.settingRow('Hareketli arayüz', 'Konfeti, geçiş ve yumuşak animasyonlar. Kapalıyken daha sakin ve hızlıdır.', '<label class="switch"><input type="checkbox" id="motionToggle" ' + (ui.hareket !== false ? 'checked' : '') + '><i></i></label>') +
      '<p class="field-hint mt-3">İşletim sisteminde “hareketi azalt” açıksa Lyrica bunu otomatik uygular.</p></section>' +
    '<section class="card">' + Ly.cardHead('Önizleme', 'Seçimlerin anında uygulanır ve bu cihazda saklanır.') +
      '<div class="row wrap"><span class="badge">' + Ly.icon('sparkles', 'icon-sm') + 'Eko</span><span class="badge good">' + Ly.icon('check', 'icon-sm') + 'Görev</span><span class="badge warn">' + Ly.icon('flame', 'icon-sm') + 'Seri</span><button class="btn btn-sm" type="button" data-go="bugun">Bugünü gör</button></div></section>' +
    '</div>';
};
Ly.settingsEko = function () {
  if (typeof Ly.aiSettingsHtml === 'function') return Ly.aiSettingsHtml();
  return '<div class="settings-section"><section class="card"><div class="field-hint">Eko ayarları yükleniyor… Sayfayı yenile.</div></section></div>';
};
Ly.settingsData = function () {
  const S = Ly.state;
  const trash = (S.cop || []).slice().sort((a, b) => (b.ts || 0) - (a.ts || 0));
  return '<div class="settings-section">' +
    '<section class="card">' + Ly.cardHead('Depolama', 'Cihazındaki yerel veri ve fotoğraf kullanımı.') +
      '<div id="storageBox"><div class="field-hint">Hesaplanıyor…</div></div><button class="btn btn-soft btn-sm mt-3" type="button" data-storage-refresh>' + Ly.icon('refresh', 'icon-sm') + 'Yenile</button></section>' +
    '<section class="card">' + Ly.cardHead('Yedekleme', 'Verilerini dışa aktar; yeni cihazda geri yükle.') +
      '<div class="row wrap"><button class="btn btn-sm" type="button" data-export-json>' + Ly.icon('download', 'icon-sm') + 'JSON indir</button><button class="btn btn-soft btn-sm" type="button" data-export-csv>' + Ly.icon('download', 'icon-sm') + 'CSV indir</button><label class="btn btn-soft btn-sm" style="cursor:pointer">' + Ly.icon('upload', 'icon-sm') + 'JSON içe aktar<input type="file" id="importFile" accept="application/json,.json" hidden></label></div>' +
      '<p class="field-hint mt-3">JSON tam yedektir; CSV Excel’de açılır ve okunabilir özet içerir. İçe aktarma mevcut verilerinle birleştirir.</p></section>' +
    '<section class="card">' + Ly.cardHead('Eşitleme', 'Hesabına bağlı cihazlar arasındaki durum.') +
      '<div id="syncDetail"><div class="field-hint">Senkron durumu yükleniyor…</div></div>' +
      '<div class="row wrap mt-3"><button class="btn btn-soft btn-sm" type="button" data-sync-now>' + Ly.icon('cloud', 'icon-sm') + 'Şimdi eşitle</button>' + (Ly.guestMode() ? '<button class="btn btn-sm" type="button" data-auth-open>Giriş yap</button>' : '') + '</div></section>' +
    '<section class="card">' + Ly.cardHead('Çöp kutusu · 30 gün', 'Silinen kayıtlar burada bekler; istediğinde geri al.') +
      (trash.length ? '<div class="mt-3">' + trash.slice(0, 20).map(t => '<div class="task"><div class="stat-icon" style="width:34px;height:34px">' + Ly.icon(t.tur === 'sinav' ? 'chart' : t.tur === 'yanlis' ? 'alert' : t.tur === 'not' ? 'note' : t.tur === 'kart' ? 'cards' : 'trash', 'icon-sm') + '</div><div class="task-main"><div class="task-title">' + Ly.esc(t.etiket || t.tur) + '</div><div class="task-meta"><span>' + Ly.esc(Ly.timeAgo(t.ts)) + '</span><span>' + Ly.esc(t.tur) + '</span></div></div><div class="task-actions"><button class="task-more" type="button" data-restore-trash="' + Ly.esc(t.id) + '" aria-label="Geri yükle">' + Ly.icon('rotate', 'icon-sm') + '</button><button class="task-more" type="button" data-purge-trash="' + Ly.esc(t.id) + '" aria-label="Kalıcı sil">' + Ly.icon('trash', 'icon-sm') + '</button></div></div>').join('') + '</div>' : '<div class="empty" style="padding:18px"><div class="empty-icon">' + Ly.icon('trash', 'lg') + '</div><h3>Çöp kutusu boş</h3><p>Silinen deneme, hata, not ve kartlar 30 gün burada saklanır.</p></div>') +
      (trash.length ? '<button class="btn btn-ghost btn-sm mt-3" type="button" data-clean-trash>Süresi dolanları temizle</button>' : '') + '</section>' +
    '<section class="card danger-zone">' + Ly.cardHead('Tehlikeli alan', 'Bu işlemler geri alınamaz.') +
      '<div class="setting">' + Ly.settingRow('Yerel verileri sıfırla', 'Yalnızca bu cihazdaki Lyrica verileri silinir. Bulut verilerin korunur.', '<button class="btn btn-danger btn-sm" type="button" data-purge-local>Sil</button>') + '</div></section>' +
    '</div>';
};
Ly.settingsAccount = function () {
  const u = Ly.user || {};
  if (Ly.guestMode()) {
    return '<div class="settings-section"><section class="card"><div class="empty" style="border:0;background:none"><div class="empty-icon">' + Ly.icon('user', 'lg') + '</div><h3>Misafir modundasın</h3><p>Verilerin yalnızca bu cihazda saklanıyor. Hesap açarsan telefon ve bilgisayar arasında otomatik eşitlenir; cihaz değişse bile kaybolmaz.</p><div class="row wrap" style="justify-content:center"><button class="btn" type="button" data-auth-open>Giriş yap / hesap oluştur</button><button class="btn btn-soft" type="button" data-export-json>Önce yedek indir</button></div></div></section>' +
      '<section class="card">' + Ly.cardHead('Neden hesap?', '') + '<div class="install-guide"><b>1</b><div>Cihaz değişince veriler kaybolmaz.</div></div><div class="install-guide"><b>2</b><div>Telefon ve bilgisayarda aynı plan, aynı netler.</div></div><div class="install-guide"><b>3</b><div>Yedek ve hesap silme kontrolü sende kalır.</div></div></section></div>';
  }
  const verified = !!u.emailVerified;
  const isUserMail = u.email && u.email.indexOf('@lyrica.local') < 0;
  return '<div class="settings-section">' +
    '<section class="card"><div class="between wrap"><div class="row"><div class="avatar" style="width:52px;height:52px;border-radius:16px;font-size:22px">' + Ly.esc((Ly.authName() || 'L').charAt(0).toUpperCase()) + '</div><div><div style="font-size:17px;font-weight:800">' + Ly.esc(Ly.authName()) + '</div><div class="card-sub">' + Ly.esc(u.email || 'Hesap') + '</div></div></div><span class="badge ' + (verified ? 'good' : 'warn') + '">' + (verified ? 'doğrulandı' : 'doğrulanmadı') + '</span></div>' +
      '<div class="row wrap mt-3">' + (isUserMail && !verified ? '<button class="btn btn-soft btn-sm" type="button" data-verify-send>' + Ly.icon('mail', 'icon-sm') + 'Doğrulama e-postası gönder</button>' : '') + '<button class="btn btn-soft btn-sm" type="button" data-sync-now>' + Ly.icon('refresh', 'icon-sm') + 'Şimdi eşitle</button></div></section>' +
    '<section class="card">' + Ly.cardHead('Kullanıcı adı', 'Kullanıcı adı Lyrica içinde ayrı bir giriş yöntemidir.') +
      '<form id="usernameForm" class="row wrap align-end"><div class="field" style="flex:1;min-width:200px"><label class="label" for="setUsername">Kullanıcı adı</label><input id="setUsername" name="username" maxlength="30" placeholder="berk_42" autocapitalize="none" spellcheck="false"><div class="field-hint">3–30 karakter · harf, rakam, _ veya -. Kullanıcı adı hesabını e-posta adresin olmadan da açar.</div></div><button class="btn btn-soft" type="submit">Ayarla</button></form></section>' +
    '<section class="card">' + Ly.cardHead('Güvenlik', 'Hesabını korumak için güçlü ve özgün bir şifre kullan.') +
      '<form id="passwordForm" class="stack"><div class="grid grid-2"><div class="field"><label class="label" for="curPass">Mevcut şifre</label><input id="curPass" name="current" type="password" autocomplete="current-password" placeholder="••••••••"></div><div class="field"><label class="label" for="newPass">Yeni şifre</label><input id="newPass" name="password" type="password" autocomplete="new-password" placeholder="En az 8 karakter"></div></div><button class="btn btn-soft" type="submit">' + Ly.icon('lock', 'icon-sm') + 'Şifreyi değiştir</button></form>' +
      '<div class="divider"></div><form id="emailForm" class="stack"><div class="field"><label class="label" for="newEmail">Yeni e-posta</label><input id="newEmail" name="email" type="email" inputmode="email" autocomplete="email" placeholder="yeni@ornek.com"></div><button class="btn btn-soft" type="submit">' + Ly.icon('mail', 'icon-sm') + 'E-postayı değiştir</button></form>' +
      '<div class="field-hint mt-3">E-posta değişiminde doğrulama bağlantısı gönderilir. Doğrulanana kadar eski adresin geçerli kalır.</div></section>' +
    '<section class="card">' + Ly.cardHead('Oturum', '') +
      Ly.settingRow('Çıkış yap', 'Yerel verilerin bu cihazda kalır; tekrar girişte eşitlenir.', '<button class="btn btn-soft btn-sm" type="button" data-sign-out>Çıkış</button>') +
      '<div class="setting">' + Ly.settingRow('Hesabı sil', 'Hesabın ve buluttaki verilerin kalıcı olarak silinir. Önce yedek indirmen önerilir.', '<button class="btn btn-danger btn-sm" type="button" data-delete-account>Hesabı sil</button>') + '</div></section>' +
    '</div>';
};
Ly.settingsAbout = function () {
  const S = Ly.state;
  return '<div class="settings-section">' +
    '<section class="card"><div class="brand" style="padding:0"><div class="logo-mark">L</div><div><div class="brand-name">Lyrica</div><div class="brand-tag">YKS 2027 · Tıp hedefi</div></div></div>' +
      '<p class="field-hint mt-4">Plan, odak, deneme analizi, hata defteri ve yapay zekâ koçunu tek yerde toplayan kişisel çalışma alanı. Yerel öncelikli çalışır; internet yokken de görevlerini tikleyebilirsin.</p>' +
      '<div class="row wrap mt-3"><span class="badge">v' + Ly.version + '</span><span class="badge neutral">' + (Ly.guestMode() ? 'misafir' : 'hesap') + '</span><span class="badge good">' + (navigator.onLine ? 'çevrimiçi' : 'çevrimdışı') + '</span></div></section>' +
    '<div class="grid grid-2">' +
      Ly.card('Uygulama', '<div class="settings-section"><button class="nav-item" type="button" data-install-open>' + Ly.icon('download') + '<span>Lyrica’yı kur</span>' + Ly.icon('chevron-right', 'icon-sm') + '</button><button class="nav-item" type="button" data-check-update>' + Ly.icon('refresh') + '<span>Sürümü kontrol et</span>' + Ly.icon('chevron-right', 'icon-sm') + '</button><button class="nav-item" type="button" data-open-shortcuts>' + Ly.icon('grid') + '<span>Klavye kısayolları</span>' + Ly.icon('chevron-right', 'icon-sm') + '</button></div>', {}) +
      Ly.card('Yardım ve gizlilik', '<div class="settings-section"><button class="nav-item" type="button" data-open-privacy>' + Ly.icon('shield') + '<span>Veri ve gizlilik</span>' + Ly.icon('chevron-right', 'icon-sm') + '</button><button class="nav-item" type="button" data-copy-diag>' + Ly.icon('copy') + '<span>Tanılama bilgisini kopyala</span>' + Ly.icon('chevron-right', 'icon-sm') + '</button><button class="nav-item" type="button" data-export-json>' + Ly.icon('download') + '<span>Yedeğimi indir</span>' + Ly.icon('chevron-right', 'icon-sm') + '</button></div>', {}) +
    '</div>' +
    '<section class="card"><div class="card-title">Sürüm notu</div><p class="field-hint mt-2">Lyrica 4; yeni veri modeli, çevrimdışı öncelikli senkron, aralıklı tekrar, odak sayacı, hata fotoğrafları ve Eko koçuyla baştan yazıldı. Eski Lyrica verilerin ilk girişte otomatik taşınır.</p><div class="diag mt-3">' + Ly.esc(Ly.settingsDiag()) + '</div></section>' +
    '<section class="card"><div class="card-title">Küçük bir not</div><p class="field-hint mt-2">Lyrica tıbbi teşhis koymaz, sınav garantisi vermez. Sağlığınla ilgili zorlandığında güvendiğin bir yetişkine ve bir sağlık profesyoneline başvur. Hedefin büyük; bugünün adımı yeterli.</p></section>' +
    '</div>';
};
Ly.bindSettings = function (view) {
  const S = Ly.state;
  if (!S) return;
  const flash = (msg) => { if (msg) Ly.toast(msg, { type: 'good' }); };
  view.querySelector('#profileForm')?.addEventListener('submit', ev => {
    ev.preventDefault();
    const fd = new FormData(ev.target);
    Object.assign(S.profil, {
      ad: String(fd.get('name') || '').trim(), alan: String(fd.get('alan') || 'SAY'),
      universite: String(fd.get('uni') || '').trim(), bolum: String(fd.get('dept') || 'Tıp Fakültesi').trim(),
      sinavTarihi: String(fd.get('exam') || '2027-06-19'), hedefSiralama: String(fd.get('rank') || '').trim(),
      motto: String(fd.get('motto') || '').trim(), u: Ly.now()
    });
    Ly.save(); Ly.refreshShell(); Ly.renderPage(); flash('Profil kaydedildi');
  });
  view.querySelector('#goalMiniForm')?.addEventListener('submit', ev => {
    ev.preventDefault();
    const fd = new FormData(ev.target);
    Object.assign(S.profil, {
      tytHedef: String(fd.get('tyt') || ''), aytHedef: String(fd.get('ayt') || ''),
      gunlukVideoHedef: Math.max(1, parseInt(fd.get('video'), 10) || 2),
      gunlukDakikaHedef: Math.max(0, parseInt(fd.get('minute'), 10) || 240), u: Ly.now()
    });
    Ly.save(); Ly.renderPage(); flash('Hedefler kaydedildi');
  });
  view.querySelector('#routineForm')?.addEventListener('submit', ev => {
    ev.preventDefault();
    const input = view.querySelector('#routineInput');
    const val = String(input.value || '').trim();
    if (!val) return;
    if ((S.ayar.rutinler || []).some(r => r.toLocaleLowerCase('tr-TR') === val.toLocaleLowerCase('tr-TR'))) return Ly.toast('Bu rutin zaten var.', { type: 'bad' });
    S.ayar.rutinler.push(val); S.ayar.u = Ly.now(); Ly.save(); Ly.renderPage(); flash('Rutin eklendi');
  });
  view.querySelectorAll('[data-remove-routine]').forEach(b => b.addEventListener('click', () => {
    S.ayar.rutinler.splice(+b.dataset.removeRoutine, 1); S.ayar.u = Ly.now(); Ly.save(); Ly.renderPage();
  }));
  view.querySelector('#studyForm')?.addEventListener('submit', ev => {
    ev.preventDefault();
    const fd = new FormData(ev.target);
    Object.assign(S.ayar, {
      gunBaslangic: String(fd.get('start') || '08:00'), gunBitis: String(fd.get('end') || '23:00'),
      planHorizon: Math.max(7, Math.min(60, parseInt(fd.get('horizon'), 10) || 14)),
      pomodoro: parseInt(fd.get('pomodoro'), 10) || 25,
      otomatikPlan: fd.get('autoplan') === 'on', haftaSonuCalis: fd.get('weekend') === 'on', u: Ly.now()
    });
    Object.assign(S.profil, {
      gunlukVideoHedef: Math.max(1, parseInt(fd.get('dailyvideo'), 10) || 2),
      gunlukSoruHedef: Math.max(0, parseInt(fd.get('dailyquestion'), 10) || 120),
      gunlukDakikaHedef: Math.max(0, parseInt(fd.get('dailyminute'), 10) || 240), u: Ly.now()
    });
    Ly.rebuildTasks({ save: false }); Ly.save(); Ly.renderPage(); flash('Çalışma ayarları kaydedildi');
  });
  view.querySelectorAll('[data-toggle-setting]').forEach(cb => cb.addEventListener('change', () => {
    S.ayar[cb.dataset.toggleSetting] = cb.checked; S.ayar.u = Ly.now(); Ly.save();
    flash(cb.checked ? 'Açıldı' : 'Kapatıldı');
  }));
  view.querySelector('[data-rebuild-plan]')?.addEventListener('click', () => {
    Ly.rebuildTasks({ save: true }); Ly.toast('Plan yenilendi', { type: 'good' }); Ly.renderPage();
  });
  view.querySelectorAll('[data-set-theme]').forEach(b => b.addEventListener('click', () => { Ly.theme.apply({ tema: b.dataset.setTheme }); Ly.renderPage(); }));
  view.querySelectorAll('[data-set-accent]').forEach(b => b.addEventListener('click', () => { Ly.theme.apply({ vurgu: b.dataset.setAccent }); Ly.renderPage(); }));
  view.querySelectorAll('[data-set-font]').forEach(b => b.addEventListener('click', () => { Ly.theme.apply({ yazi: b.dataset.setFont }); Ly.renderPage(); }));
  view.querySelector('#motionToggle')?.addEventListener('change', ev => { Ly.theme.apply({ hareket: ev.target.checked }); flash(ev.target.checked ? 'Hareket açık' : 'Hareket kapalı'); });
  view.querySelectorAll('[data-storage-refresh]').forEach(b => b.addEventListener('click', () => Ly.paintStorage(view)));
  Ly.paintStorage(view);
  Ly.paintSyncDetail(view);
  view.querySelectorAll('[data-export-json]').forEach(b => b.addEventListener('click', Ly.exportJSON));
  view.querySelectorAll('[data-export-csv]').forEach(b => b.addEventListener('click', Ly.exportCSV));
  view.querySelector('#importFile')?.addEventListener('change', ev => { const f = ev.target.files && ev.target.files[0]; Ly.importJSON(f); ev.target.value = ''; });
  view.querySelector('[data-sync-now]')?.addEventListener('click', () => { if (Ly.guestMode()) return Ly.toast('Eşitleme için önce giriş yap.', { type: 'bad' }); if (window.LySync && LySync.pushNow) { LySync.pushNow(); Ly.toast('Eşitleme başlatıldı', { type: 'good' }); } else Ly.toast('Eşitleme servisi hazır değil.', { type: 'bad' }); });
  view.querySelector('[data-purge-local]')?.addEventListener('click', Ly.purgeLocal);
  view.querySelectorAll('[data-restore-trash]').forEach(b => b.addEventListener('click', () => Ly.restoreTrash(b.dataset.restoreTrash)));
  view.querySelectorAll('[data-purge-trash]').forEach(b => b.addEventListener('click', () => Ly.purgeTrash(b.dataset.purgeTrash)));
  view.querySelector('[data-clean-trash]')?.addEventListener('click', Ly.cleanTrash);
  view.querySelector('[data-verify-send]')?.addEventListener('click', () => LyAuth.verifyEmail());
  view.querySelector('[data-sign-out]')?.addEventListener('click', () => LyAuth.signOut());
  view.querySelector('[data-delete-account]')?.addEventListener('click', () => LyAuth.deleteAccountFlow());
  view.querySelector('#usernameForm')?.addEventListener('submit', ev => { ev.preventDefault(); LyAuth.setUsername(String(new FormData(ev.target).get('username') || '')); });
  view.querySelector('#passwordForm')?.addEventListener('submit', ev => { ev.preventDefault(); const fd = new FormData(ev.target); LyAuth.changePassword(String(fd.get('current') || ''), String(fd.get('password') || '')); });
  view.querySelector('#emailForm')?.addEventListener('submit', ev => { ev.preventDefault(); LyAuth.changeEmail(String(new FormData(ev.target).get('email') || '')); });
  view.querySelector('[data-install-open]')?.addEventListener('click', () => window.dispatchEvent(new CustomEvent('lyrica:install-request')));
  view.querySelector('[data-check-update]')?.addEventListener('click', () => { if (window.LyPWA && LyPWA.checkUpdate) LyPWA.checkUpdate(); else Ly.toast('Güncelleme kontrolü bu tarayıcıda desteklenmiyor.'); });
  view.querySelector('[data-open-shortcuts]')?.addEventListener('click', Ly.openShortcuts);
  view.querySelector('[data-copy-diag]')?.addEventListener('click', async () => { try { await navigator.clipboard.writeText(Ly.settingsDiag()); Ly.toast('Tanılama bilgisi kopyalandı', { type: 'good' }); } catch (e) { Ly.toast('Kopyalama izni yok; metni seçip kopyala.', { type: 'bad' }); } });
  view.querySelector('[data-open-privacy]')?.addEventListener('click', () => Ly.openSheet({ title: 'Veri ve gizlilik', body: '<div class="stack"><p class="field-hint">Lyrica yerel öncelikli çalışır: görevlerin, notların ve odak kayıtların önce bu cihazda saklanır, hesabın varsa Firebase üzerinde yalnızca sana açık biçimde eşitlenir.</p><div class="install-guide"><b>1</b><div>Fotoğrafların tam boyutu buluta gitmez; yalnızca küçük önizleme eşitlenir. Tam fotoğraf cihazda IndexedDB’de kalır.</div></div><div class="install-guide"><b>2</b><div>Yapay zekâ API anahtarın cihazda saklanır ve veri modeline yazılmaz. Ortak kullanılan bir cihazda anahtarı kullanma; herkese açık sitede proxy tercih et.</div></div><div class="install-guide"><b>3</b><div>Hesabını ve bulut verilerini Ayarlar → Hesap üzerinden silebilirsin. Silmeden önce JSON yedeği indir.</div></div><p class="field-hint">Lyrica eğitim koçudur; tıbbi teşhis veya profesyonel sağlık hizmeti yerine geçmez.</p></div>', foot: '<button class="btn btn-soft" type="button" data-sheet-close>Kapat</button>' }));
  if (Ly.bindAISettings) Ly.bindAISettings(view);
};
Ly.paintStorage = async function (view) {
  const box = view && view.querySelector('#storageBox');
  if (!box) return;
  box.innerHTML = '<div class="field-hint">Hesaplanıyor…</div>';
  const st = await Ly.storageInfo();
  const used = st.usage || st.local;
  const quota = st.quota || 0;
  const pct = quota ? Math.min(100, Math.round(used / quota * 100)) : 0;
  box.innerHTML =
    '<div class="storage-line"><span>Yerel veri</span><b>' + Ly.fmtBytes(st.local) + '</b><div class="bar"><i style="width:' + (quota ? Math.min(100, st.local / quota * 100) : 0) + '%"></i></div></div>' +
    '<div class="storage-line"><span>Fotoğraf arşivi</span><b>' + st.photos + ' adet · ' + Ly.fmtBytes(st.photoBytes) + '</b></div>' +
    '<div class="storage-line"><span>Tarayıcı kotası</span><b>' + (quota ? Ly.fmtBytes(used) + ' / ' + Ly.fmtBytes(quota) : 'bilinmiyor') + '</b><div class="bar"><i style="width:' + pct + '%"></i></div></div>' +
    '<div class="storage-line"><span>Kalıcı depolama</span><b>' + (st.persisted ? 'açık' : 'tarayıcıya bağlı') + '</b></div>' +
    '<p class="field-hint mt-2">Fotoğraflar cihazda saklanır; eşitlemede yalnızca küçük önizlemeleri gider. Yer açmak için eski hata fotoğraflarını silebilirsin.</p>';
};
Ly.paintSyncDetail = function (view) {
  const box = view && view.querySelector('#syncDetail');
  if (!box) return;
  if (Ly.guestMode()) {
    box.innerHTML = '<div class="badge neutral">' + Ly.icon('cloud-off', 'icon-sm') + 'Misafir mod · yalnızca bu cihaz</div><p class="field-hint mt-2">Giriş yaptığında verilerin hesabına bağlanır ve cihazlar arasında eşitlenir.</p>';
    return;
  }
  const s = window.LySync ? LySync.status() : null;
  if (!s) { box.innerHTML = '<div class="field-hint">Senkron servisi hazır değil. Sayfayı yenilemeyi dene.</div>'; return; }
  box.innerHTML = '<div class="badge ' + (s.kind === 'ok' ? 'good' : s.kind === 'warn' ? 'warn' : s.kind === 'bad' ? 'bad' : 'neutral') + '">' + Ly.icon('cloud', 'icon-sm') + Ly.esc(s.text) + '</div>' +
    '<div class="health-metric mt-3"><div class="health-ico">' + Ly.icon('clock') + '</div><div style="flex:1"><div class="health-val">' + Ly.esc(s.last || 'Henüz eşitlenmedi') + '</div><div class="health-lbl">son eşitleme</div></div><b class="text-sm">' + (s.pending || 0) + ' bekleyen</b></div>' +
    '<p class="field-hint mt-2">' + (s.error ? 'Hata: ' + Ly.esc(s.error) : 'Çevrimdışıyken yaptığın değişiklikler kuyruğa alınır; bağlanınca otomatik gönderilir.') + '</p>';
};

})();