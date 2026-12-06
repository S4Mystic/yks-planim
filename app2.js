/* ==========================================================================
   LYRICA 4 · Program, odak, menü, arama, hızlı ekleme ve kabuk olayları.
   ========================================================================== */
'use strict';

function bindApp(view) {
  if (!view) return;
  // Ortak sayfa bağlantıları sayfa mount'larında kurulur.
}

/* ---------- Haftalık program ---------- */
Ly.programWeek = Ly.startOfWeek(Ly.today());
Ly.programOffset = function (n) {
  Ly.programWeek = Ly.addDays(Ly.programWeek, n * 7);
  Ly.navigate('program', { hafta: Ly.programWeek });
};
Ly.programItems = function (week, day) {
  if (!Ly.state.program[week]) Ly.state.program[week] = [[], [], [], [], [], [], []];
  if (!Array.isArray(Ly.state.program[week][day])) Ly.state.program[week][day] = [];
  return Ly.state.program[week][day];
};
Ly.programDone = function (id) {
  const info = (Ly.state.programTamam || {})[id];
  return !!(info && info.bitti);
};
Ly.pages.program = Object.assign({}, Ly.pages.program, {
  render(S, params) {
    if (params.hafta && /^\d{4}-\d{2}-\d{2}$/.test(params.hafta)) Ly.programWeek = Ly.startOfWeek(params.hafta);
    const week = Ly.programWeek;
    const today = Ly.today();
    const nowWeek = Ly.startOfWeek(today);
    const fark = Math.round(Ly.daysBetween(nowWeek, week) / 7);
    const label = fark === 0 ? 'Bu hafta' : fark > 0 ? fark + ' hafta sonra' : Math.abs(fark) + ' hafta önce';
    const total = [];
    for (let i = 0; i < 7; i++) total.push(...(Ly.programItems(week, i) || []).filter(x => !x.s));
    const done = total.filter(x => Ly.programDone(x.id)).length;
    return '<div class="page-head"><div><div class="page-title">Haftalık Program</div><div class="page-sub">' + Ly.esc(Ly.weekLabel(week)) + ' · ' + Ly.esc(label) + ' · ' + done + '/' + total.length + ' tamam</div></div>' +
      '<div class="actions"><button class="btn btn-soft btn-sm" type="button" data-plan-prev aria-label="Önceki hafta">' + Ly.icon('chevron-left', 'icon-sm') + '</button>' +
      '<button class="btn btn-soft btn-sm" type="button" data-plan-today>Bu hafta</button>' +
      '<button class="btn btn-soft btn-sm" type="button" data-plan-next aria-label="Sonraki hafta">' + Ly.icon('chevron-right', 'icon-sm') + '</button>' +
      '<button class="btn btn-sm" type="button" data-copy-week>' + Ly.icon('copy', 'icon-sm') + 'Önceki haftayı kopyala</button></div></div>' +
      '<div style="display:grid;grid-template-columns:repeat(7,minmax(168px,1fr));gap:10px;overflow-x:auto;padding-bottom:8px" class="program-grid">' +
        Array.from({ length: 7 }, (_, i) => {
          const ds = Ly.addDays(week, i), items = Ly.programItems(week, i).filter(x => !x.s);
          const isToday = ds === today;
          return '<section class="card" style="padding:13px;' + (isToday ? 'border-color:rgba(var(--accent-rgb),.45);background:rgba(var(--accent-rgb),.07)' : '') + '">' +
            '<div class="between" style="align-items:flex-start;margin-bottom:8px"><div><div style="font-size:13px;font-weight:800">' + GUNLER.find(g => g.k === Ly.dayOfWeek(ds)).uzun + '</div><div class="card-sub">' + Ly.fmtShort(ds) + (isToday ? ' · bugün' : '') + '</div></div>' + (isToday ? '<span class="badge">bugün</span>' : '') + '</div>' +
            '<div style="min-height:80px">' + (items.length ? items.map(it => {
              const d = Ly.programDone(it.id);
              return '<div class="program-item" data-focus="' + Ly.esc(it.id) + '"><input class="task-check" type="checkbox" data-program-toggle="' + Ly.esc(it.id) + '" ' + (d ? 'checked' : '') + ' aria-label="' + Ly.esc((d ? 'Geri al: ' : 'Tamamla: ') + it.metin) + '"><div class="pi-main" style="' + (d ? 'color:var(--muted);text-decoration:line-through' : '') + '">' + Ly.esc(it.metin) + '</div><button class="task-more" type="button" data-program-delete="' + Ly.esc(it.id) + '" data-program-day="' + i + '" aria-label="Sil">' + Ly.icon('x', 'icon-sm') + '</button></div>';
            }).join('') : '<div class="field-hint" style="padding:10px 0">Henüz madde yok.</div>') + '</div>' +
            '<form class="program-add row" data-program-form="' + i + '" style="gap:4px;margin-top:8px"><input type="text" name="text" placeholder="+ 40 soru" aria-label="' + GUNLER.find(g => g.k === Ly.dayOfWeek(ds)).uzun + ' için madde" style="min-height:38px;padding:8px;font-size:12px"><button class="icon-btn sm" type="submit" aria-label="Ekle">' + Ly.icon('plus', 'icon-sm') + '</button></form>' +
          '</section>';
        }).join('') +
      '</div>' +
      '<div class="grid grid-2 mt-4">' +
        Ly.card('Program nasıl kullanılır?', '<p class="field-hint">Haftalık plana ders, soru sayısı veya tekrar yaz. Her madde görevlere otomatik düşer. Program bir disiplin çerçevesi; esnek kalması için günlük hedefi aşırı doldurma.</p><div class="row wrap mt-3"><span class="pill">' + Ly.icon('check', 'icon-sm') + 'Tikle</span><span class="pill">' + Ly.icon('copy', 'icon-sm') + 'Kopyala</span><span class="pill">' + Ly.icon('calendar', 'icon-sm') + 'Hafta gez</span></div>') +
        Ly.card('Haftalık toplam', '<div class="row" style="justify-content:space-around;text-align:center"><div><div class="stat-num">' + total.length + '</div><div class="stat-lbl">madde</div></div><div><div class="stat-num">' + done + '</div><div class="stat-lbl">tamamlanan</div></div><div><div class="stat-num">' + (total.length ? Math.round(done / total.length * 100) : 0) + '%</div><div class="stat-lbl">tamamlanma</div></div></div><div class="bar mt-4"><i style="width:' + (total.length ? Math.round(done / total.length * 100) : 0) + '%"></i></div>') +
      '</div>';
  },
  mount(view) {
    const prev = view.querySelector('[data-plan-prev]'), next = view.querySelector('[data-plan-next]');
    if (prev) prev.addEventListener('click', () => Ly.programOffset(-1));
    if (next) next.addEventListener('click', () => Ly.programOffset(1));
    const today = view.querySelector('[data-plan-today]');
    if (today) today.addEventListener('click', () => { Ly.programWeek = Ly.startOfWeek(Ly.today()); Ly.navigate('program', { hafta: Ly.programWeek }); });
    view.querySelectorAll('[data-program-form]').forEach(form => {
      form.addEventListener('submit', ev => {
        ev.preventDefault();
        const text = String(new FormData(form).get('text') || '').trim();
        if (!text) return;
        const day = +form.dataset.programForm;
        Ly.programItems(Ly.programWeek, day).push({ id: Ly.uid(), metin: text, u: Ly.now() });
        Ly.rebuildTasks({ save: false }); Ly.save(); Ly.toast('Programa eklendi', { type: 'good' }); Ly.renderPage();
      });
    });
    view.querySelectorAll('[data-program-toggle]').forEach(cb => {
      cb.addEventListener('change', () => {
        const id = cb.dataset.programToggle, target = cb.checked;
        Ly.state.programTamam[id] = target ? { u: Ly.now(), bitti: true, g: Ly.today() } : { u: Ly.now(), bitti: false };
        Ly.rebuildTasks({ save: false }); Ly.save();
        if (target) Ly.confetti(id);
        Ly.renderPage();
      });
    });
    view.querySelectorAll('[data-program-delete]').forEach(b => {
      b.addEventListener('click', async () => {
        const id = b.dataset.programDelete, day = +b.dataset.programDay;
        const list = Ly.programItems(Ly.programWeek, day);
        const it = list.find(x => x.id === id);
        if (!it) return;
        it.s = 1; it.u = Ly.now();
        Ly.rebuildTasks({ save: true }); Ly.renderPage();
        Ly.toast('Program maddesi kaldırıldı', { undo() { it.s = 0; it.u = Ly.now(); Ly.rebuildTasks({ save: true }); Ly.renderPage(); }, type: 'bad' });
      });
    });
    const copy = view.querySelector('[data-copy-week]');
    if (copy) copy.addEventListener('click', async () => {
      const prevWeek = Ly.addDays(Ly.programWeek, -7);
      const prevItems = Array.from({ length: 7 }, (_, i) => Ly.programItems(prevWeek, i).filter(x => !x.s));
      if (!prevItems.some(a => a.length)) return Ly.toast('Önceki haftada program yok.', { type: 'bad' });
      const ok = await Ly.confirm({ title: 'Önceki haftayı kopyala', message: 'Bu haftadaki maddelerin üzerine önceki haftanın programı eklenir. Mevcut maddeler arşivlenir.', confirmText: 'Kopyala' });
      if (!ok) return;
      for (let i = 0; i < 7; i++) {
        const list = Ly.programItems(Ly.programWeek, i);
        list.filter(x => !x.s).forEach(x => { x.s = 1; x.u = Ly.now(); });
        prevItems[i].forEach(x => list.push({ id: Ly.uid(), metin: x.metin, u: Ly.now() }));
      }
      Ly.rebuildTasks({ save: true }); Ly.toast('Önceki hafta kopyalandı', { type: 'good' }); Ly.renderPage();
    });
  }
});

/* ---------- Odak / Pomodoro ---------- */
Ly.focusPref = { ders: 'Matematik', dk: 25 };
Ly.wakeLock = null;
Ly.focusAutoBusy = false;
Ly.focusElapsed = function () {
  const a = Ly.state && Ly.state.aktifSayac;
  if (!a) return 0;
  const ms = (+a.biriken || 0) + (a.devam ? Date.now() - a.devam : 0);
  return Math.max(0, Math.floor(ms / 1000));
};
Ly.focusBegin = function (ders, dakika) {
  const S = Ly.state;
  if (S.aktifSayac) return;
  S.aktifSayac = { ders: ders || Ly.focusPref.ders || 'Matematik', baslangic: Date.now(), biriken: 0, devam: Date.now(), hedef: Math.max(1, +dakika || 25) * 60, mod: 'pomodoro' };
  Ly.save();
  Ly.requestWakeLock();
  Ly.toast('Odak başladı · ' + S.aktifSayac.ders, { type: 'good' });
  if (Ly.route === 'odak') Ly.renderPage();
};
Ly.focusPause = function () {
  const a = Ly.state.aktifSayac;
  if (!a || !a.devam) return;
  a.biriken = (+a.biriken || 0) + (Date.now() - a.devam);
  a.devam = null;
  Ly.save(); Ly.releaseWakeLock();
  Ly.toast('Odak duraklatıldı');
  if (Ly.route === 'odak') Ly.renderPage();
};
Ly.focusResume = function () {
  const a = Ly.state.aktifSayac;
  if (!a || a.devam) return;
  a.devam = Date.now(); Ly.save(); Ly.requestWakeLock();
  if (Ly.route === 'odak') Ly.renderPage();
};
Ly.focusFinish = function (opts) {
  const a = Ly.state.aktifSayac;
  if (!a) return;
  const sn = Ly.focusElapsed();
  const bitis = Date.now();
  if (sn >= 1) {
    Ly.state.sureler.push({
      id: Ly.uid(), ders: a.ders || 'Diğer', baslangic: a.baslangic || (bitis - sn * 1000),
      bitis, sn, gun: Ly.today(), hedef: a.hedef || 0, u: Ly.now()
    });
  }
  Ly.state.aktifSayac = null;
  Ly.releaseWakeLock(); Ly.save();
  Ly.stopChime();
  if (!opts || opts.announce !== false) {
    Ly.toast(sn >= 60 ? 'Odak tamamlandı · ' + Ly.minutes(sn) : 'Odak kaydedildi', {
      type: 'good', duration: 5200,
      undo: sn >= 1 ? () => { const s = Ly.state.sureler[Ly.state.sureler.length - 1]; if (s) s.s = 1; Ly.save(); Ly.renderPage(); } : null
    });
    if (sn >= 60) Ly.confetti();
  }
  if (Ly.route === 'odak') Ly.renderPage();
};
Ly.focusCancel = async function () {
  const a = Ly.state.aktifSayac;
  if (!a) return;
  const sn = Ly.focusElapsed();
  if (sn > 60) {
    const ok = await Ly.confirm({ title: 'Odaktan çık', message: Ly.minutes(sn) + ' çalıştın. Bu süre kaydedilsin mi?', confirmText: 'Kaydet ve bitir', cancelText: 'Vazgeç' });
    if (!ok) return;
    Ly.focusFinish();
  } else {
    Ly.state.aktifSayac = null; Ly.releaseWakeLock(); Ly.save(); Ly.renderPage();
  }
};
Ly.requestWakeLock = async function () {
  if (!('wakeLock' in navigator) || !Ly.state || !Ly.state.aktifSayac || !Ly.state.aktifSayac.devam) return;
  try { Ly.wakeLock = await navigator.wakeLock.request('screen'); } catch (e) {}
};
Ly.releaseWakeLock = function () {
  try { if (Ly.wakeLock) Ly.wakeLock.release(); } catch (e) {}
  Ly.wakeLock = null;
};
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && Ly.state && Ly.state.aktifSayac && Ly.state.aktifSayac.devam) Ly.requestWakeLock();
});
Ly.chimeCtx = null;
Ly.playChime = function () {
  if (!Ly.state || !Ly.state.ayar.odakSesi) return;
  try {
    Ly.chimeCtx = Ly.chimeCtx || new (window.AudioContext || window.webkitAudioContext)();
    const ctx = Ly.chimeCtx;
    [523.25, 659.25, 783.99].forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      const t = ctx.currentTime + i * .16;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(.14, t + .03);
      g.gain.exponentialRampToValueAtTime(.0001, t + .55);
      o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + .6);
    });
  } catch (e) {}
};
Ly.stopChime = function () {};
Ly.focusTick = function () {
  if (!Ly.state || !Ly.state.aktifSayac) return;
  const a = Ly.state.aktifSayac;
  const elapsed = Ly.focusElapsed();
  const target = +a.hedef || 0;
  if (target > 0 && elapsed >= target && !Ly.focusAutoBusy) {
    Ly.focusAutoBusy = true;
    Ly.playChime();
    if (Ly.route === 'odak') Ly.focusFinish({ announce: true });
    else { Ly.focusFinish({ announce: true }); Ly.toast('Odak seansı tamamlandı. Harika iş!', { type: 'good' }); }
    Ly.focusAutoBusy = false;
    return;
  }
  if (Ly.route === 'odak') {
    const time = document.getElementById('focusTime');
    if (time) {
      const display = target > 0 ? Math.max(0, target - elapsed) : elapsed;
      time.textContent = Ly.clockFmt(display);
      const ring = document.getElementById('focusRing');
      if (ring) ring.style.setProperty('--p', Math.min(100, target > 0 ? elapsed / target * 100 : 0));
      const state = document.getElementById('focusState');
      if (state) state.textContent = a.devam ? 'odaklanıyorsun' : 'duraklatıldı';
    }
  }
};
Ly.startFocusLoop = function () {
  if (Ly.focusTimer) clearInterval(Ly.focusTimer);
  Ly.focusTimer = setInterval(Ly.focusTick, 1000);
  Ly.focusTick();
};
Ly.focusWeekData = function () {
  const start = Ly.startOfWeek(Ly.today());
  return Array.from({ length: 7 }, (_, i) => {
    const ds = Ly.addDays(start, i);
    const sn = (Ly.state.sureler || []).filter(s => s.gun === ds && s.s !== 1).reduce((a, s) => a + (+s.sn || 0), 0);
    return { ds, sn, min: Math.round(sn / 60) };
  });
};
Ly.focusStats = function () {
  const active = Ly.state.sureler.filter(s => s.s !== 1);
  const today = Ly.today();
  const weekStart = Ly.startOfWeek(today);
  const todaySn = active.filter(s => s.gun === today).reduce((a, s) => a + (+s.sn || 0), 0);
  const weekSn = active.filter(s => s.gun >= weekStart).reduce((a, s) => a + (+s.sn || 0), 0);
  const totalSn = active.reduce((a, s) => a + (+s.sn || 0), 0);
  return { todaySn, weekSn, totalSn, count: active.length };
};
Ly.pages.odak = Object.assign({}, Ly.pages.odak, {
  render(S) {
    const a = S.aktifSayac;
    const elapsed = Ly.focusElapsed();
    const target = a ? (+a.hedef || 0) : 0;
    const display = a ? (target > 0 ? Math.max(0, target - elapsed) : elapsed) : 0;
    const pct = a && target > 0 ? Math.min(100, elapsed / target * 100) : 0;
    const st = Ly.focusStats();
    const week = Ly.focusWeekData();
    const maxMin = Math.max(30, ...week.map(w => w.min));
    const toplam = Math.round(st.totalSn / 60);
    const badges = [
      { t: 'İlk adım', ok: st.count >= 1, icon: 'flame' },
      { t: '10 seans', ok: st.count >= 10, icon: 'star' },
      { t: '5 saat', ok: toplam >= 300, icon: 'clock' },
      { t: '25 saat', ok: toplam >= 1500, icon: 'trophy' },
      { t: '7 gün seri', ok: Ly.streak() >= 7, icon: 'flame' }
    ];
    const history = S.sureler.filter(s => s.s !== 1).slice().sort((x, y) => (y.baslangic || 0) - (x.baslangic || 0)).slice(0, 30);
    const timer = a ? (
      '<section class="card timer-card">' +
        '<div class="row" style="justify-content:center;gap:8px"><span class="badge">' + Ly.icon('volume', 'icon-sm') + Ly.esc(a.ders) + '</span>' + (target ? '<span class="pill">' + Math.round(target / 60) + ' dk hedef</span>' : '') + '</div>' +
        '<div class="timer-ring" id="focusRing" style="--p:' + pct + '"><div class="timer-inner"><div class="timer-time" id="focusTime">' + Ly.clockFmt(display) + '</div><div class="timer-state" id="focusState">' + (a.devam ? 'odaklanıyorsun' : 'duraklatıldı') + '</div><div class="timer-sub">' + (target > 0 && elapsed > target ? 'Hedef aşıldı' : 'kalan süre') + '</div></div></div>' +
        '<div class="timer-actions">' +
          (a.devam ? '<button class="btn btn-soft" type="button" data-focus-pause>' + Ly.icon('pause') + 'Duraklat</button>' : '<button class="btn" type="button" data-focus-resume>' + Ly.icon('play') + 'Devam et</button>') +
          '<button class="btn" type="button" data-focus-finish>' + Ly.icon('check') + 'Bitir</button>' +
          '<button class="btn btn-ghost btn-sm" type="button" data-focus-cancel>Vazgeç</button>' +
        '</div>' +
        '<div class="field-hint mt-3">Ekran açık kaldığında uyku engellenir. Seans bitince sesli uyarı verilir.</div>' +
      '</section>'
    ) : (
      '<section class="card timer-card">' +
        '<div class="badge">' + Ly.icon('timer', 'icon-sm') + 'Odak seansı</div>' +
        '<div class="timer-ring" style="--p:0"><div class="timer-inner"><div class="timer-time">25:00</div><div class="timer-state">hazır olduğunda</div><div class="timer-sub">hedef süre</div></div></div>' +
        '<form id="focusForm" class="stack w-full" style="max-width:360px">' +
          '<div class="field"><label class="label" for="focusLesson">Ders</label><select id="focusLesson" name="lesson">' + Ly.DERSLER.map(d => '<option ' + (d === Ly.focusPref.ders ? 'selected' : '') + '>' + Ly.esc(d) + '</option>').join('') + '</select></div>' +
          '<div class="field"><span class="label">Süre</span><div class="chips" id="focusDurations">' + [25, 40, 50, 60, 90].map(m => '<label class="chip"><input type="radio" name="dk" value="' + m + '" ' + (m === Ly.focusPref.dk ? 'checked' : '') + '><span>' + m + ' dk</span></label>').join('') + '</div></div>' +
          '<button class="btn btn-lg block" type="submit">' + Ly.icon('play') + 'Odağı başlat</button>' +
        '</form><div class="field-hint mt-3">Telefonu ters çevir, bildirimleri kapat, sadece tek işe odaklan.</div>' +
      '</section>'
    );
    return '<div class="page-head"><div><div class="page-title">Odak</div><div class="page-sub">Bugün ' + Ly.minutes(st.todaySn) + ' · bu hafta ' + Ly.minutes(st.weekSn) + ' · seri ' + Ly.streak() + ' gün</div></div>' +
      '<div class="actions"><span class="pill">' + Ly.icon('flame', 'icon-sm') + Ly.bestStreak() + ' gün en iyi</span><button class="btn btn-soft btn-sm" type="button" data-go="analiz">' + Ly.icon('chart', 'icon-sm') + 'Analiz</button></div></div>' +
      '<div class="focus-wrap">' + timer +
        '<div class="stack">' +
          '<div class="grid grid-2">' +
            '<div class="card"><div class="stat-lbl">Bugün</div><div class="stat-num mt-1">' + Ly.minutes(st.todaySn) + '</div><div class="bar mt-3"><i style="width:' + Math.min(100, Math.round(st.todaySn / 60 / (S.profil.gunlukDakikaHedef || 240) * 100)) + '%"></i></div></div>' +
            '<div class="card"><div class="stat-lbl">Bu hafta</div><div class="stat-num mt-1">' + Math.round(st.weekSn / 3600 * 10) / 10 + '<span class="text-sm muted"> saat</span></div><div class="card-sub mt-2">' + st.count + ' toplam seans</div></div>' +
          '</div>' +
          Ly.card('Son 7 gün', '<div class="bar-chart" style="height:110px">' + week.map(w => '<div class="bar-col" title="' + Ly.fmtDate(w.ds) + '"><b>' + (w.min || '') + '</b><i style="height:' + Math.max(4, Math.round(w.min / maxMin * 82)) + '%;' + (w.ds === Ly.today() ? 'background:linear-gradient(to top,var(--good),var(--accent))' : '') + '"></i><span>' + KISA_GUNLER[Ly.parseDate(w.ds).getDay()] + '</span></div>').join('') + '</div><div class="legend"><span>Dakika cinsinden odak süresi</span></div>', {}) +
          Ly.card('Rozetler', '<div class="chips">' + badges.map(b => '<span class="badge ' + (b.ok ? 'good' : 'neutral') + '" title="' + (b.ok ? 'Kazanıldı' : 'Henüz kilitli') + '">' + Ly.icon(b.icon, 'icon-sm') + Ly.esc(b.t) + '</span>').join('') + '</div>') +
        '</div>' +
      '</div>' +
      '<div class="grid grid-2 mt-4">' +
        Ly.card('Seans geçmişi', history.length ? '<div class="timer-history">' + history.map(s => '<div class="exam-row" data-focus="' + Ly.esc(s.id) + '"><div class="exam-date"><b>' + (s.sn >= 3600 ? Math.round(s.sn / 3600 * 10) / 10 : Math.round(s.sn / 60)) + '</b><span>' + (s.sn >= 3600 ? 'saat' : 'dk') + '</span></div><div class="exam-main"><div class="exam-name">' + Ly.esc(s.ders || 'Odak') + '</div><div class="exam-meta">' + Ly.fmtDate(s.gun || Ly.dateStr(new Date(s.baslangic || Date.now()))) + ' · ' + Ly.clockFmt(s.sn) + '</div></div><button class="task-more" type="button" data-delete-session="' + Ly.esc(s.id) + '" aria-label="Seansı sil">' + Ly.icon('trash', 'icon-sm') + '</button></div>').join('') + '</div>' : Ly.empty('timer', 'Henüz seans yok', 'İlk odak seansını başlat; süre otomatik kaydedilsin.'), {}) +
        Ly.card('Notlar', '<div class="stack"><div class="install-guide"><b>1</b><div><b>Tek ekran kuralı.</b> Odak sırasında başka sekme açma; dağılan dikkat geri gelmez.</div></div><div class="install-guide"><b>2</b><div><b>Kısa molalar.</b> 25/5 veya 50/10 ritmi zihni taze tutar.</div></div><div class="install-guide"><b>3</b><div><b>Uyku pazarlık değil.</b> 7 saat altı uyku, ertesi gün netlerini düşürür.</div></div></div><button class="btn btn-soft block btn-sm mt-3" type="button" data-go="saglik">' + Ly.icon('heart', 'icon-sm') + 'Uyku ve mood takibi</button>') +
      '</div>';
  },
  mount(view) {
    const form = view.querySelector('#focusForm');
    if (form) form.addEventListener('submit', ev => {
      ev.preventDefault();
      const fd = new FormData(form);
      const dk = parseInt(fd.get('dk'), 10) || 25;
      Ly.focusPref = { ders: String(fd.get('lesson') || 'Matematik'), dk };
      Ly.focusBegin(Ly.focusPref.ders, dk);
    });
    view.querySelectorAll('[data-focus-pause]').forEach(b => b.addEventListener('click', Ly.focusPause));
    view.querySelectorAll('[data-focus-resume]').forEach(b => b.addEventListener('click', Ly.focusResume));
    view.querySelectorAll('[data-focus-finish]').forEach(b => b.addEventListener('click', () => Ly.focusFinish()));
    view.querySelectorAll('[data-focus-cancel]').forEach(b => b.addEventListener('click', Ly.focusCancel));
    view.querySelectorAll('[data-delete-session]').forEach(b => b.addEventListener('click', () => {
      const s = Ly.state.sureler.find(x => x.id === b.dataset.deleteSession);
      if (!s) return;
      const old = s.s;
      s.s = 1; s.u = Ly.now(); Ly.save(); Ly.renderPage();
      Ly.toast('Seans silindi', { undo() { s.s = old || 0; Ly.save(); Ly.renderPage(); }, type: 'bad' });
    }));
  }
});

/* ---------- Menü ---------- */
Ly.pages.menu = Object.assign({}, Ly.pages.menu, {
  render(S) {
    const groups = NAV_GROUPS.filter(g => g !== 'Sistem');
    const card = (g) => '<section class="card"><div class="card-head"><div class="card-title">' + Ly.esc(g) + '</div></div><div class="stack" style="gap:1px">' +
      PAGE_DEFS.filter(p => p.group === g && p.id !== 'menü').map(p => {
        const extra = p.id === 'gorevler' ? Ly.taskToday().length + ' bugün' : p.id === 'yanlislar' ? (S.yanlislar || []).filter(e => !e.cozuldu).length + ' açık' : p.id === 'kartlar' ? (S.kartlar || []).length + ' kart' : p.id === 'kaynaklar' ? (S.kaynaklar || []).filter(k => k.s !== 1).length + ' kaynak' : p.desc;
        return '<button type="button" class="nav-item" data-go="' + p.id + '" style="min-height:56px"><span class="stat-icon" style="width:34px;height:34px;border-radius:10px">' + Ly.icon(p.icon, 'icon-sm') + '</span><span style="flex:1;min-width:0;text-align:left"><b style="display:block;font-size:13.5px">' + Ly.esc(p.title) + '</b><span class="card-sub" style="display:block;margin:0">' + Ly.esc(extra) + '</span></span>' + Ly.icon('chevron-right', 'icon-sm') + '</button>';
      }).join('') + '</div></section>';
    return '<div class="page-head"><div><div class="page-title">Menü</div><div class="page-sub">Lyrica’nın tüm çalışma alanları</div></div><div class="actions"><button class="btn btn-sm" type="button" data-open-ai="true">' + Ly.icon('sparkles', 'icon-sm') + 'Eko</button><button class="btn btn-soft btn-sm" type="button" data-go="ayarlar">' + Ly.icon('settings', 'icon-sm') + 'Ayarlar</button></div></div>' +
      '<div class="hero" style="padding:18px"><div class="between wrap"><div><div class="card-sub">Koçun yanında</div><div class="hero-title" style="font-size:30px">Bugün ne çalışıyoruz?</div><p class="hero-text mt-2">Planını, zayıf konularını ve son denemelerini bilen Eko ile 30 saniyede net bir plan çıkar.</p><button class="btn btn-sm mt-3" type="button" data-open-ai="Bugünkü çalışma planımı oluştur.">' + Ly.icon('sparkles', 'icon-sm') + 'Koçu aç</button></div><div class="row" style="gap:6px;flex-wrap:wrap"><span class="badge">' + Ly.icon('book', 'icon-sm') + 'Ders planı</span><span class="badge good">' + Ly.icon('chart', 'icon-sm') + 'Net analizi</span><span class="badge warn">' + Ly.icon('alert', 'icon-sm') + 'Hata defteri</span></div></div></div>' +
      '<div class="grid grid-2 mt-4">' + groups.map(card).join('') + '</div>' +
      '<div class="grid grid-2 mt-4">' +
        Ly.card('Hesap ve eşitleme', '<div class="health-metric"><div class="health-ico">' + Ly.icon('user') + '</div><div style="flex:1;min-width:0"><div class="health-val truncate">' + Ly.esc(Ly.user && (Ly.user.displayName || Ly.user.email) || 'Misafir kullanıcı') + '</div><div class="health-lbl">' + (Ly.guestMode() ? 'Veriler yalnızca bu cihazda' : 'Cihazlar arası eşitleme açık') + '</div></div>' + (Ly.guestMode() ? '<button class="btn btn-sm" type="button" data-auth-open>Giriş yap</button>' : '<button class="btn btn-soft btn-sm" type="button" data-go="ayarlar" data-settings-tab="hesap">Hesap</button>') + '</div><div class="health-metric"><div class="health-ico">' + Ly.icon('cloud') + '</div><div style="flex:1"><div class="health-val">' + (navigator.onLine ? 'Bağlı' : 'Çevrimdışı') + '</div><div class="health-lbl">Senkron durumu</div></div><button class="btn btn-soft btn-sm" type="button" data-go="ayarlar" data-settings-tab="veri">Veri</button></div>', {}) +
        Ly.card('Sistem', '<div class="settings-section"><button class="nav-item" type="button" data-go="ayarlar">' + Ly.icon('settings') + '<span>Ayarlar ve tercihler</span>' + Ly.icon('chevron-right', 'icon-sm') + '</button><button class="nav-item" type="button" data-open-install>' + Ly.icon('download') + '<span>Uygulamayı kur</span>' + Ly.icon('chevron-right', 'icon-sm') + '</button><button class="nav-item" type="button" data-shortcuts>' + Ly.icon('grid') + '<span>Klavye kısayolları</span>' + Ly.icon('chevron-right', 'icon-sm') + '</button><div class="field-hint mt-3">Lyrica v' + Ly.version + ' · Yerel öncelikli, çevrimdışı çalışır.</div></div>') +
      '</div>';
  },
  mount(view) {
    view.querySelectorAll('[data-shortcuts]').forEach(b => b.addEventListener('click', Ly.openShortcuts));
    view.querySelectorAll('[data-open-install]').forEach(b => b.addEventListener('click', () => window.dispatchEvent(new CustomEvent('lyrica:install-request'))));
  }
});

/* ---------- Arama ---------- */
Ly.norm = function (s) {
  return String(s || '').toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c');
};
Ly.buildSearchIndex = function () {
  const S = Ly.state, list = [];
  const add = (cat, title, sub, route, focus, icon) => list.push({ cat, title: String(title || '').slice(0, 160), sub: String(sub || '').slice(0, 180), route, focus: focus || '', icon: icon || 'search' });
  PAGE_DEFS.forEach(p => add('Bölüm', p.title, p.desc, p.id, '', p.icon));
  (S.gorevler || []).filter(g => !g.bitti || g.bitisGun >= Ly.addDays(Ly.today(), -14)).slice(0, 400).forEach(g => add('Görev', g.metin, Ly.relativeDay(g.tarih) + (g.bitti ? ' · tamamlandı' : ''), 'gorevler', g.id, 'check-circle'));
  (S.kaynaklar || []).filter(k => k.s !== 1).forEach(k => add('Kaynak', k.ad, k.ders + ' · ' + Ly.sourceProgress(k).pct + '%', 'kaynaklar', '', 'layers'));
  (S.notlar || []).forEach(n => add('Not', n.baslik || 'Not', (n.icerik || '').replace(/[#*`]/g, ''), 'notlar', n.id, 'note'));
  (S.yanlislar || []).forEach(e => add('Hata', e.konu || e.ders || 'Hata', e.soruNotu || e.not || '', 'yanlislar', e.id, 'alert'));
  (S.kartlar || []).forEach(c => add('Kart', c.on || c.soru || '', c.arka || c.cevap || '', 'kartlar', c.id, 'cards'));
  (S.sinavlar || []).forEach(e => add('Deneme', e.ad || (e.tur + ' denemesi'), e.tarih ? Ly.fmtDate(e.tarih) : '', 'analiz', e.id, 'chart'));
  (S.videoNotlari || []).forEach(v => add('Video notu', v.baslik || v.kaynak || 'Video', v.not || '', 'notlar', v.id, 'play'));
  Object.keys(S.konuTakip || {}).forEach(t => add('Konu', t.replace(/^[^:]+:/, ''), 'Konu takibi', 'konular', t, 'book-open'));
  (S.aiChats || []).forEach(c => add('Sohbet', c.title || 'Sohbet', 'Eko ile konuşma', 'ai', c.id, 'sparkles'));
  return list;
};
Ly.openSearch = function () {
  const modal = document.getElementById('searchModal');
  if (!modal) return;
  Ly.searchIndex = Ly.buildSearchIndex();
  modal.classList.remove('hide');
  const input = document.getElementById('searchInput');
  input.value = ''; input.focus();
  Ly.renderSearch('');
  document.body.style.overflow = 'hidden';
};
Ly.closeSearch = function () {
  const modal = document.getElementById('searchModal');
  if (modal) modal.classList.add('hide');
  document.body.style.overflow = '';
};
Ly.renderSearch = function (q) {
  const box = document.getElementById('searchResults');
  if (!box) return;
  const nq = Ly.norm(q);
  let list = Ly.searchIndex || [];
  if (nq) {
    const terms = nq.split(/\s+/).filter(Boolean);
    list = list.map(x => {
      const hay = Ly.norm(x.title + ' ' + x.sub + ' ' + x.cat);
      if (!terms.every(t => hay.includes(t))) return null;
      let score = 0;
      if (Ly.norm(x.title).startsWith(nq)) score += 30;
      if (Ly.norm(x.title).includes(nq)) score += 12;
      if (Ly.norm(x.cat).includes(nq)) score += 4;
      return { x, score };
    }).filter(Boolean).sort((a, b) => b.score - a.score).slice(0, 30).map(o => o.x);
  } else {
    list = list.filter(x => x.cat === 'Bölüm').slice(0, 10);
  }
  if (!list.length) { box.innerHTML = '<div class="empty" style="border:0;padding:28px 10px"><div class="empty-icon">' + Ly.icon('search', 'icon-lg') + '</div><h3>Sonuç yok</h3><p>Farklı bir kelime dene. Görev, konu, not, hata ve sohbetlerde arıyoruz.</p></div>'; return; }
  let html = '', cat = '';
  list.forEach((x, i) => {
    if (x.cat !== cat) { cat = x.cat; html += '<div class="search-group">' + Ly.esc(cat) + '</div>'; }
    html += '<button class="search-item" type="button" data-search-result="' + i + '">' + Ly.icon(x.icon, 'icon-sm') + '<span style="flex:1"><b style="display:block;font-weight:650">' + Ly.esc(x.title) + '</b>' + (x.sub ? '<span class="text-xs muted">' + Ly.esc(x.sub) + '</span>' : '') + '</span>' + (x.focus ? '<span class="kbd">git</span>' : '') + '</button>';
  });
  box.innerHTML = html;
  Ly.currentSearchResults = list;
  box.querySelectorAll('[data-search-result]').forEach(btn => btn.addEventListener('click', () => {
    const x = Ly.currentSearchResults[+btn.dataset.searchResult];
    if (!x) return;
    Ly.closeSearch();
    if (x.route === 'ai') { Ly.openAI && Ly.openAI(''); return; }
    if (x.route === 'ai') return;
    Ly.pendingFocus = x.focus || null;
    if (x.route === 'ai') return;
    if (x.route === 'kaynaklar' || x.route === 'yanlislar' || x.route === 'analiz') Ly.pendingFocus = x.focus || null;
    Ly.navigate(x.route);
  }));
};
Ly.openQuickAdd = function () {
  const q = [
    { id: 'task', icon: 'check-circle', title: 'Görev', sub: 'Bugün için yapılacak' },
    { id: 'focus', icon: 'timer', title: 'Odak seansı', sub: 'Zamanlayıcıyı başlat' },
    { id: 'source', icon: 'layers', title: 'Kaynak', sub: 'Video kampı / kitap' },
    { id: 'error', icon: 'alert', title: 'Hata', sub: 'Yanlış soru defteri' },
    { id: 'card', icon: 'cards', title: 'Kart', sub: 'Tekrar kartı' },
    { id: 'note', icon: 'note', title: 'Not', sub: 'Formül veya özet' },
    { id: 'exam', icon: 'chart', title: 'Deneme', sub: 'Netleri kaydet' },
    { id: 'ai', icon: 'sparkles', title: 'Eko', sub: 'Koçla konuş' }
  ];
  Ly.openSheet({
    title: 'Hızlı ekle',
    body: '<div class="quick-grid">' + q.map(x => '<button class="quick-action" type="button" data-quick="' + x.id + '"><span class="qi">' + Ly.icon(x.icon) + '</span><span><b>' + x.title + '</b><span>' + x.sub + '</span></span></button>').join('') + '</div><p class="field-hint mt-4">Klavye: <span class="kbd">Ctrl</span> + <span class="kbd">K</span> arama · <span class="kbd">Ctrl</span> + <span class="kbd">Shift</span> + <span class="kbd">A</span> Eko</p>',
    foot: '<button class="btn btn-soft" type="button" data-sheet-close>Kapat</button>',
    onOpen(sheet) {
      sheet.querySelectorAll('[data-quick]').forEach(b => b.addEventListener('click', () => {
        const id = b.dataset.quick;
        Ly.closeSheet();
        setTimeout(() => Ly.quickAction(id), 120);
      }));
    }
  });
};
Ly.quickAction = function (id) {
  if (id === 'task') return Ly.openTaskSheet();
  if (id === 'source') return Ly.openSourceSheet();
  if (id === 'focus') return Ly.navigate('odak');
  if (id === 'ai') return Ly.openAI && Ly.openAI('');
  if (id === 'error' && Ly.openErrorSheet) return Ly.openErrorSheet();
  if (id === 'card' && Ly.openCardSheet) return Ly.openCardSheet();
  if (id === 'note' && Ly.openNoteSheet) return Ly.openNoteSheet();
  if (id === 'exam' && Ly.openExamSheet) return Ly.openExamSheet();
  Ly.toast('Bu bölüm henüz hazır değil.', { type: 'bad' });
};
Ly.openShortcuts = function () {
  Ly.openSheet({
    title: 'Klavye kısayolları',
    body: '<div class="settings-section"><div class="setting"><div class="setting-main"><div class="setting-title">Arama</div></div><div class="setting-control"><span class="kbd">Ctrl</span><span class="kbd">K</span></div></div><div class="setting"><div class="setting-main"><div class="setting-title">Eko’yu aç</div></div><div class="setting-control"><span class="kbd">Ctrl</span><span class="kbd">Shift</span><span class="kbd">A</span></div></div><div class="setting"><div class="setting-main"><div class="setting-title">Hızlı ekle</div></div><div class="setting-control"><span class="kbd">N</span></div></div><div class="setting"><div class="setting-main"><div class="setting-title">Kapat / geri</div></div><div class="setting-control"><span class="kbd">Esc</span></div></div></div>',
    foot: '<button class="btn btn-soft" type="button" data-sheet-close>Kapat</button>'
  });
};

/* ---------- Kabuk ---------- */
Ly.initShell = function () {
  if (Ly.shellReady) return;
  Ly.shellReady = true;
  const side = document.getElementById('sideNav'), bottom = document.getElementById('bottomNavInner');
  if (side) side.innerHTML = Ly.navHtml(false);
  if (bottom) bottom.innerHTML = Ly.navHtml(true);
  Ly.hydrateIcons(document);
  document.addEventListener('click', ev => {
    const go = ev.target.closest('[data-go]');
    if (go) { ev.preventDefault(); Ly.navigate(go.dataset.go); return; }
    const rg = ev.target.closest('[data-route-go]');
    if (rg) {
      ev.preventDefault();
      const raw = rg.dataset.routeGo;
      const [p, q] = raw.split('?');
      const params = {};
      (q || '').split('&').filter(Boolean).forEach(kv => { const [k, v] = kv.split('='); params[k] = v; });
      Ly.navigate(p, params); return;
    }
    const settingsTab = ev.target.closest('[data-settings-tab]');
    if (settingsTab) { ev.preventDefault(); Ly.navigate('ayarlar', { tab: settingsTab.dataset.settingsTab }); return; }
    if (ev.target.closest('[data-new-task]')) { ev.preventDefault(); Ly.openTaskSheet(); return; }
    if (ev.target.closest('[data-new-source]')) { ev.preventDefault(); Ly.openSourceSheet(); return; }
    if (ev.target.closest('[data-quick-add]') || ev.target.closest('#fab')) { ev.preventDefault(); Ly.openQuickAdd(); return; }
    if (ev.target.closest('#searchBtn')) { ev.preventDefault(); Ly.openSearch(); return; }
    if (ev.target.closest('#searchClose')) { Ly.closeSearch(); return; }
    if (ev.target.closest('[data-open-ai]')) {
      const el = ev.target.closest('[data-open-ai]');
      const prompt = el.dataset.openAi === 'true' ? '' : el.dataset.openAi;
      if (Ly.openAI) Ly.openAI(prompt);
      return;
    }
    if (ev.target.closest('[data-start-focus]')) { Ly.navigate('odak'); return; }
    if (ev.target.closest('[data-theme]')) { Ly.theme.apply({ tema: ev.target.closest('[data-theme]').dataset.theme }); return; }
    if (ev.target.closest('[data-auth-open]')) {
      if (window.LyAuth && LyAuth.showAuth) LyAuth.showAuth();
      return;
    }
    if (ev.target.closest('[data-sheet-close]')) { Ly.closeSheet(); return; }
  });
  const theme = document.getElementById('themeBtn');
  if (theme) theme.addEventListener('click', () => {
    Ly.theme.toggle();
    const dark = document.documentElement.dataset.theme !== 'light';
    theme.innerHTML = Ly.icon(dark ? 'sun' : 'moon');
    Ly.toast(dark ? 'Koyu tema' : 'Açık tema', { duration: 1400 });
  });
  const ai = document.getElementById('aiBtn');
  if (ai) ai.addEventListener('click', () => { if (Ly.openAI) Ly.openAI(''); else document.dispatchEvent(new CustomEvent('lyrica:ai-open')); });
  const fab = document.getElementById('fab');
  if (fab) fab.addEventListener('click', Ly.openQuickAdd);
  const closeSearch = document.getElementById('searchClose');
  const searchInput = document.getElementById('searchInput');
  const searchModal = document.getElementById('searchModal');
  if (searchInput) searchInput.addEventListener('input', () => Ly.renderSearch(searchInput.value));
  if (searchModal) searchModal.addEventListener('click', ev => { if (ev.target === searchModal) Ly.closeSearch(); });
  if (searchInput) searchInput.addEventListener('keydown', ev => {
    if (ev.key === 'Enter') { const first = document.querySelector('[data-search-result]'); if (first) first.click(); }
    if (ev.key === 'Escape') Ly.closeSearch();
  });
  const overlay = document.getElementById('overlay');
  if (overlay) overlay.addEventListener('click', () => { if (Ly.sheetEl && Ly.sheetEl._cancel) Ly.sheetEl._cancel(); Ly.closeSheet(); Ly.closeLightbox(); });
  document.getElementById('sheetClose')?.addEventListener('click', () => { if (Ly.sheetEl && Ly.sheetEl._cancel) Ly.sheetEl._cancel(); Ly.closeSheet(); });
  document.getElementById('lightboxClose')?.addEventListener('click', Ly.closeLightbox);
  document.getElementById('lightbox')?.addEventListener('click', ev => { if (ev.target.id === 'lightbox') Ly.closeLightbox(); });
  window.addEventListener('hashchange', Ly.routeChanged);
  window.addEventListener('online', () => {
    document.getElementById('offlineBar')?.classList.remove('show');
    Ly.toast('Tekrar çevrimiçi · eşitleme başlıyor', { type: 'good' });
    Ly.refreshShell();
  });
  window.addEventListener('offline', () => document.getElementById('offlineBar')?.classList.add('show'));
  if (!navigator.onLine) document.getElementById('offlineBar')?.classList.add('show');
  document.addEventListener('keydown', ev => {
    const tag = (document.activeElement && document.activeElement.tagName) || '';
    const typing = /INPUT|TEXTAREA|SELECT/.test(tag) || document.activeElement?.isContentEditable;
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') { ev.preventDefault(); Ly.openSearch(); return; }
    if ((ev.ctrlKey || ev.metaKey) && ev.shiftKey && ev.key.toLowerCase() === 'a') { ev.preventDefault(); if (Ly.openAI) Ly.openAI(''); return; }
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'n' && !typing) { ev.preventDefault(); Ly.openQuickAdd(); return; }
    if (ev.key === 'Escape') {
      if (!document.getElementById('lightbox')?.classList.contains('hide')) return Ly.closeLightbox();
      if (!document.getElementById('searchModal')?.classList.contains('hide')) return Ly.closeSearch();
      if (Ly.sheetEl) { if (Ly.sheetEl._cancel) Ly.sheetEl._cancel(); Ly.closeSheet(); return; }
      if (document.getElementById('aiPanel')?.classList.contains('open')) { Ly.closeAI && Ly.closeAI(); return; }
    }
    if (ev.key === '?' && !typing) { ev.preventDefault(); Ly.openShortcuts(); }
    if (ev.key.toLowerCase() === 'n' && !typing && !ev.ctrlKey && !ev.metaKey && !ev.altKey) { ev.preventDefault(); Ly.openQuickAdd(); }
  });
  const dark = document.documentElement.dataset.theme !== 'light';
  if (theme) theme.innerHTML = Ly.icon(dark ? 'sun' : 'moon');
  Ly.theme.apply({});
  Ly.startFocusLoop();
  setInterval(() => {
    const cd = Ly.examCountdown();
    const chip = document.getElementById('countdownChip');
    if (chip) chip.querySelector('b').textContent = Math.max(0, cd);
    const sub = document.querySelector('.page-head .page-sub');
    if (sub && sub.textContent.includes('sınava')) {
      const b = sub.querySelector('b');
      if (b) b.textContent = Math.max(0, cd) + ' gün';
    }
  }, 60000);
  setInterval(() => { if (Ly.state) Ly.hydrateIcons(document); }, 4000);
};
