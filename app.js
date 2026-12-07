/* ==========================================================================
   LYRICA 4 · Uygulama
   Yönlendirme, kabuk, günlük panel, görevler, kaynaklar, program, odak.
   ========================================================================== */
(function () {
'use strict';

const PAGE_DEFS = [
  { id: 'bugun', title: 'Bugün', group: 'Çalışma', icon: 'home', mobile: true, desc: 'Günlük özetin' },
  { id: 'gorevler', title: 'Görevler', group: 'Çalışma', icon: 'check-circle', mobile: true, desc: 'Yapılacaklar ve plan' },
  { id: 'kaynaklar', title: 'Kaynaklar', group: 'Çalışma', icon: 'layers', desc: 'Video kampları ve kitaplar' },
  { id: 'program', title: 'Haftalık Program', group: 'Çalışma', icon: 'calendar', desc: 'Haftalık ders programı' },
  { id: 'kronometre', title: 'Kronometre', group: 'Çalışma', icon: 'timer', mobile: true, desc: 'Zamanlayıcı ve çalışma kaydı' },
  { id: 'analiz', title: 'Deneme Analizi', group: 'Analiz', icon: 'chart', mobile: true, desc: 'Netler, grafikler, zayıf konular' },
  { id: 'konular', title: 'Konu Takibi', group: 'Analiz', icon: 'book-open', desc: 'Müfredat ve konu durumu' },
  { id: 'yanlislar', title: 'Hata Defteri', group: 'Analiz', icon: 'alert', desc: 'Yanlış sorular ve çözüm takibi' },
  { id: 'kartlar', title: 'Kartlar', group: 'Analiz', icon: 'cards', desc: 'Aralıklı tekrar kartları' },
  { id: 'notlar', title: 'Notlar', group: 'Üretim', icon: 'note', desc: 'Not ve formül kartları' },
  { id: 'takvim', title: 'Takvim', group: 'Üretim', icon: 'calendar-days', desc: 'Sınavlar ve önemli tarihler' },
  { id: 'saglik', title: 'Sağlık', group: 'Sistem', icon: 'heart', desc: 'Uyku, mood ve tükenmişlik' },
  { id: 'hedef', title: 'Hedefim', group: 'Sistem', icon: 'target', desc: 'Hedef ve ilerleme' },
  { id: 'menü', title: 'Menü', group: 'Sistem', icon: 'grid', mobile: true, desc: 'Tüm bölümler' },
  { id: 'ayarlar', title: 'Ayarlar', group: 'Sistem', icon: 'settings', desc: 'Her şeyi özelleştir' }
];

const NAV_GROUPS = ['Çalışma', 'Analiz', 'Üretim', 'Sistem'];
const MOBILE_IDS = ['bugun', 'gorevler', 'kronometre', 'analiz', 'menü'];
Ly.PAGE_DEFS = PAGE_DEFS;

Ly.registerPage = function (page) {
  if (!page || !page.id) return;
  Ly.pages[page.id] = Object.assign({}, Ly.pages[page.id] || {}, page);
};
PAGE_DEFS.forEach(p => Ly.registerPage(p));

Ly.getPage = function (id) {
  return Ly.pages[id] || Ly.pages.bugun;
};
Ly.navHtml = function (mobile) {
  if (mobile) {
    return MOBILE_IDS.map(id => {
      const p = PAGE_DEFS.find(x => x.id === id);
      if (!p) return '';
      return '<button class="bn-item" type="button" data-go="' + p.id + '" aria-label="' + Ly.esc(p.title) + '">' + Ly.icon(p.icon) + '<span>' + Ly.esc(p.title === 'Haftalık Program' ? 'Program' : p.title) + '</span></button>';
    }).join('');
  }
  return NAV_GROUPS.map(g => {
    const items = PAGE_DEFS.filter(p => p.group === g);
    if (!items.length) return '';
    return '<div class="nav-group">' + Ly.esc(g) + '</div>' + items.map(p =>
      '<button class="nav-item" type="button" data-go="' + p.id + '">' + Ly.icon(p.icon) + '<span>' + Ly.esc(p.title) + '</span></button>'
    ).join('');
  }).join('');
};
Ly.markNav = function () {
  document.querySelectorAll('[data-go]').forEach(el => {
    const active = el.dataset.go === Ly.route;
    el.classList.toggle('active', active);
    if (active) el.setAttribute('aria-current', 'page'); else el.removeAttribute('aria-current');
  });
};

Ly.parseHash = function () {
  const h = (location.hash || '').replace(/^#\/?/, '');
  const [path, qs] = h.split('?');
  const parts = (path || 'bugun').split('/').filter(Boolean);
  const params = {};
  (qs || '').split('&').filter(Boolean).forEach(kv => {
    const [k, v] = kv.split('=');
    try { params[decodeURIComponent(k)] = decodeURIComponent((v || '').replace(/\+/g, ' ')); } catch (e) { params[k] = v; }
  });
  return { page: parts[0] || 'bugun', sub: parts[1] || '', params };
};
Ly.navigate = function (id, params, opts) {
  const p = Ly.pages[id] ? id : 'bugun';
  const query = new URLSearchParams(params || {}).toString();
  const hash = '#/' + p + (query ? '?' + query : '');
  const target = (opts && opts.sub) ? hash + '/' + opts.sub : hash;
  if (location.hash === target) { Ly.renderPage(); return; }
  location.hash = target;
};
Ly.routeFromHash = function () {
  const r = Ly.parseHash();
  Ly.route = Ly.pages[r.page] ? r.page : 'bugun';
  Ly.sub = r.sub;
  Ly.params = r.params;
};
Ly.renderPage = function () {
  if (!Ly.state) return;
  if (Ly.params && Ly.params.eko === '1' && !Ly._ekoAutoOpened) {
    Ly._ekoAutoOpened = true;
    setTimeout(function () { if (Ly.openAI) Ly.openAI(''); }, 350);
  }
  const view = document.getElementById('view');
  if (!view) return;
  const page = Ly.getPage(Ly.route);
  Ly.setTop(page.group || '', page.title);
  let html = '';
  try {
    html = typeof page.render === 'function' ? page.render(Ly.state, Ly.params, Ly.sub) : '<div class="card">Sayfa yakında.</div>';
  } catch (err) {
    console.error('[Sayfa]', Ly.route, err);
    html = Ly.empty('alert', 'Bu bölüm açılamadı', 'Beklenmeyen bir hata oluştu. Sayfayı yenileyip tekrar dene.') +
      '<div class="diag mt-4">' + Ly.esc(err.message || String(err)) + '</div>';
  }
  view.classList.remove('page-anim');
  view.innerHTML = html;
  void view.offsetWidth;
  view.classList.add('page-anim');
  Ly.hydrateIcons(view);
  Ly.markNav();
  if (typeof page.mount === 'function') {
    try { page.mount(view, Ly); } catch (err) { console.error('[Sayfa mount]', Ly.route, err); }
  }
  if (Ly.pendingFocus) {
    const found = view.querySelector('[data-focus="' + CSS.escape(String(Ly.pendingFocus)) + '"]');
    if (found) {
      found.scrollIntoView({ block: 'center', behavior: 'smooth' });
      found.style.outline = '2px solid var(--accent)';
      found.style.outlineOffset = '3px';
      setTimeout(() => { found.style.outline = ''; }, 2200);
    }
    Ly.pendingFocus = null;
  }
  Ly.refreshShell();
};
Ly.routeChanged = function () {
  Ly.routeFromHash();
  Ly.renderPage();
  window.scrollTo({ top: 0, behavior: 'instant' in document.documentElement.style ? 'instant' : 'auto' });
};
Ly.go = function (id) {
  if (!Ly.pages[id]) return;
  Ly.navigate(id);
};

/* ---------- Paylaşılan görev satırı ---------- */
Ly.taskRow = function (g, opts) {
  const o = opts || {};
  const linkHtml = (g.linkler || []).filter(l => Ly.safeUrl(l.url)).map(l =>
    '<a class="task-link" href="' + Ly.esc(Ly.safeUrl(l.url)) + '" target="_blank" rel="noopener noreferrer">' + Ly.icon('play', 'icon-sm') + (l.no ? l.no + '. video' : 'Aç') + '</a>'
  ).join('');
  const overdue = !g.bitti && g.tarih < Ly.today();
  const badge = g.tur === 'kaynak' ? Ly.badge('Kaynak', 'neutral') : g.tur === 'program' ? Ly.badge('Program', 'neutral') : overdue ? Ly.badge('Gecikti', 'warn') : '';
  return '<div class="task ' + (g.bitti ? 'done' : '') + '" data-focus="' + Ly.esc(g.id) + '" data-task-row="' + Ly.esc(g.id) + '">' +
    '<input class="task-check" type="checkbox" data-task-toggle="' + Ly.esc(g.id) + '" ' + (g.bitti ? 'checked' : '') + ' aria-label="' + Ly.esc((g.bitti ? 'Geri al: ' : 'Tamamla: ') + (g.metin || '')) + '">' +
    '<div class="task-main"><div class="task-title">' + Ly.esc(g.metin || '') + '</div>' +
    '<div class="task-meta">' + badge +
    (o.showDate ? '<span>' + Ly.esc(Ly.relativeDay(g.tarih)) + '</span>' : '') +
    (g.bitisGun ? '<span>' + Ly.icon('check', 'icon-sm') + ' ' + Ly.esc(Ly.relativeDay(g.bitisGun)) + '</span>' : '') +
    '</div>' + (linkHtml ? '<div class="task-links">' + linkHtml + '</div>' : '') + '</div>' +
    '<div class="task-actions">' +
    (g.tur === 'elle' ? '<button class="task-more" type="button" data-task-edit="' + Ly.esc(g.id) + '" aria-label="Görevi düzenle">' + Ly.icon('edit', 'icon-sm') + '</button>' +
      '<button class="task-more" type="button" data-task-delete="' + Ly.esc(g.id) + '" aria-label="Görevi sil">' + Ly.icon('trash', 'icon-sm') + '</button>' : '') +
    '</div></div>';
};
Ly.manualTask = function (id) { return Ly.state.elleGorevler[id]; };
Ly.openTaskSheet = function (existing) {
  const g = existing || null;
  const editId = g && g.id;
  const dersOpt = ['Diğer'].concat(Ly.DERSLER).map(d => '<option value="' + Ly.esc(d) + '" ' + (g && (g.metin || '').startsWith(d + ':') ? 'selected' : '') + '>' + Ly.esc(d) + '</option>').join('');
  Ly.openSheet({
    title: editId ? 'Görevi düzenle' : 'Yeni görev',
    body: '<form id="manualTaskForm" class="stack">' +
      '<div class="field"><label class="label" for="mtText">Ne yapacaksın?</label><textarea id="mtText" name="text" placeholder="Örn: Türev fasikülü 40 soru" maxlength="300" required>' + Ly.esc(g ? (g.metin || '').replace(/^[^:]{1,20}: /, '') : '') + '</textarea></div>' +
      '<div class="grid grid-2">' +
      '<div class="field"><label class="label" for="mtDate">Tarih</label><input id="mtDate" name="date" type="date" value="' + Ly.esc(g && g.tarih || Ly.today()) + '" required></div>' +
      '<div class="field"><label class="label" for="mtLesson">Ders</label><select id="mtLesson" name="lesson">' + dersOpt + '</select></div></div>' +
      '<div class="field"><label class="label" for="mtLink">Bağlantı <span class="muted">(isteğe bağlı)</span></label><input id="mtLink" name="link" type="url" inputmode="url" placeholder="https://…" value="' + Ly.esc(g && (g.linkler && g.linkler[0] && g.linkler[0].url) || '') + '"></div>' +
      '<p class="field-hint">Görevler tarihine göre plana eklenir; gecikenler “Geciken” sekmesinde bekler.</p>' +
      '</form>',
    foot: '<button class="btn btn-soft" type="button" data-sheet-close>Vazgeç</button><button class="btn" type="submit" form="manualTaskForm">' + (editId ? 'Kaydet' : 'Görevi ekle') + '</button>',
    onOpen(sheet) {
      sheet.querySelector('#manualTaskForm').addEventListener('submit', ev => {
        ev.preventDefault();
        const fd = new FormData(ev.target);
        const metinHam = String(fd.get('text') || '').trim();
        if (!metinHam) return;
        const ders = String(fd.get('lesson') || 'Diğer');
        const baslik = ders === 'Diğer' ? metinHam : ders + ': ' + metinHam;
        const link = Ly.safeUrl(fd.get('link'));
        const date = String(fd.get('date') || Ly.today());
        const id = editId || Ly.uid();
        const current = Ly.state.elleGorevler[id] || {};
        Ly.state.elleGorevler[id] = Object.assign({}, current, {
          id, tarih: date, metin: baslik, kaynakId: null, videoNos: [],
          linkler: link ? [{ no: 0, url: link }] : [], tur: 'elle', bitti: !!current.bitti,
          bitisGun: current.bitisGun || null, u: Ly.now()
        });
        Ly.rebuildTasks({ save: false });
        Ly.save();
        Ly.closeSheet();
        Ly.toast(editId ? 'Görev güncellendi' : 'Görev eklendi', { type: 'good' });
        Ly.renderPage();
      });
    }
  });
};
Ly.deleteManualTask = async function (id) {
  const g = Ly.state.elleGorevler[id];
  if (!g) return;
  const ok = await Ly.confirm({ title: 'Görevi sil', message: 'Bu görev silinecek. Geri alabilirsin.', confirmText: 'Sil', danger: true });
  if (!ok) return;
  const backup = Ly.clone(g);
  delete Ly.state.elleGorevler[id];
  if (Ly.addTombstone) Ly.addTombstone(id);
  Ly.rebuildTasks({ save: false }); Ly.save(); Ly.renderPage();
  Ly.toast('Görev silindi', { undo() {
    if (Ly.clearTombstone) Ly.clearTombstone(id);
    backup.u = Ly.now();
    Ly.state.elleGorevler[id] = backup;
    Ly.rebuildTasks({ save: true });
    Ly.renderPage();
    if (window.LySync && LySync.pushNow) LySync.pushNow();
  }, type: 'bad' });
};
Ly.postponeTask = function (id, days) {
  const g = Ly.state.elleGorevler[id];
  if (!g) return;
  g.tarih = Ly.addDays(g.tarih || Ly.today(), days);
  g.u = Ly.now();
  Ly.rebuildTasks({ save: false }); Ly.save(); Ly.renderPage();
  Ly.toast('Görev ' + Ly.relativeDay(g.tarih) + ' olarak planlandı', { type: 'good' });
};
Ly.routineState = function () {
  const bg = Ly.today();
  return (Ly.state.ayar.rutinler || []).map(name => {
    const rec = (Ly.state.rutinler || []).find(r => r.tarih === bg && r.rutin === name);
    return { name, done: !!(rec && (rec.s === 1 || rec.s === true)), rec };
  });
};
Ly.toggleRoutine = function (name) {
  const bg = Ly.today();
  let rec = (Ly.state.rutinler || []).find(r => r.tarih === bg && r.rutin === name);
  if (!rec) {
    rec = { id: bg + '_' + name, tarih: bg, rutin: name, s: 1, u: Ly.now() };
    Ly.state.rutinler.push(rec);
  } else { rec.s = rec.s === 1 ? 0 : 1; rec.u = Ly.now(); }
  Ly.save(); Ly.renderPage();
};
Ly.bindTaskEvents = function (root) {
  if (!root || root._lyTaskBound) return;
  root._lyTaskBound = true;
  root.addEventListener('change', async ev => {
    const cb = ev.target.closest('[data-task-toggle]');
    if (!cb) return;
    const id = cb.dataset.taskToggle;
    const g = (Ly.state.gorevler || []).find(x => x.id === id);
    if (!g) return;
    const wasDone = g.bitti;
    Ly.toggleTask(id, { render: false });
    const row = root.querySelector('[data-task-row="' + CSS.escape(id) + '"]');
    if (row) row.classList.toggle('done', !wasDone);
    Ly.toast(wasDone ? 'Görev geri alındı' : 'Görev tamamlandı · harika!', {
      type: 'good',
      undo() { Ly.toggleTask(id, { render: true }); }
    });
    Ly.renderPage();
  });
  root.addEventListener('click', ev => {
    const edit = ev.target.closest('[data-task-edit]');
    if (edit) { const g = Ly.manualTask(edit.dataset.taskEdit); if (g) Ly.openTaskSheet(g); return; }
    const del = ev.target.closest('[data-task-delete]');
    if (del) { Ly.deleteManualTask(del.dataset.taskDelete); return; }
  });
};

/* ---------- Sayfa: Bugün ---------- */
Ly.pages.bugun = Object.assign({}, Ly.pages.bugun, {
  render(S) {
    const today = Ly.today();
    const tasks = Ly.taskToday();
    const pending = tasks.filter(g => !g.bitti), done = tasks.filter(g => g.bitti);
    const overdue = Ly.taskOverdue();
    const routines = Ly.routineState();
    const routinesDone = routines.filter(r => r.done).length;
    const stats = Ly.todayTasks();
    const minutes = Ly.todayMinutes();
    const targetMin = S.profil.gunlukDakikaHedef || 240;
    const q = Ly.quote();
    const cd = Ly.examCountdown();
    const tomorrow = Ly.addDays(today, 1);
    const upcoming = (S.gorevler || []).filter(g => g.tarih > today && g.tarih <= Ly.addDays(today, 6) && !g.bitti);
    const week = [];
    for (let i = 0; i < 7; i++) {
      const ds = Ly.addDays(Ly.startOfWeek(today), i);
      const list = (S.gorevler || []).filter(g => g.tarih === ds);
      week.push({ ds, total: list.length, done: list.filter(g => g.bitti).length, isToday: ds === today });
    }
    const maxWeek = Math.max(1, ...week.map(w => w.total));
    const aktifKaynaklar = (S.kaynaklar || []).filter(k => k.s !== 1).slice(0, 3);
    const firstTime = !S.kaynaklar.length && !tasks.length;
    const dateLine = Ly.fmtDay(today) + ' · ' + new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    return '<div class="page-head"><div><div class="page-title">' + Ly.esc(Ly.greeting()) + '</div><div class="page-sub">' + Ly.esc(dateLine) + ' · sınava <b class="text-warn">' + Math.max(0, cd) + ' gün</b></div></div>' +
      '<div class="actions"><button class="btn btn-soft btn-sm" type="button" data-open-ai="true">' + Ly.icon('sparkles', 'icon-sm') + 'Ecoli AI’ya sor</button><button class="btn btn-sm" type="button" data-quick-add>' + Ly.icon('plus', 'icon-sm') + 'Hızlı ekle</button></div></div>' +
      '<div class="hero">' +
        '<div class="between wrap" style="align-items:flex-start">' +
          '<div style="flex:1;min-width:230px"><span class="badge">' + Ly.icon('target', 'icon-sm') + ' 2027 · Hedefim</span>' +
          '<div class="hero-title">' + (firstTime ? 'İlk adımı bugün at.' : 'Bugünü kazan.') + '</div>' +
          '<p class="hero-text mt-2">' + Ly.esc(q[0]) + '</p>' +
          '<div class="hero-actions"><button class="btn" type="button" data-start-focus>' + Ly.icon('timer') + 'Kronometre</button><button class="btn btn-soft" type="button" data-go="gorevler">' + Ly.icon('list') + 'Günün planı</button></div></div>' +
          '<div class="row" style="gap:18px;flex-wrap:wrap;justify-content:center">' +
            Ly.ring(stats.pct, stats.pct + '%', 'günlük plan') +
            '<div class="stack" style="gap:12px;min-width:120px">' +
              '<div><div class="stat-num">' + (cd >= 0 ? cd : 0) + '<span class="text-sm muted" style="font-weight:600"> gün</span></div><div class="stat-lbl">sınava kaldı</div></div>' +
              '<div><div class="stat-num">' + Ly.streak() + '<span class="text-sm muted" style="font-weight:600"> gün</span></div><div class="stat-lbl">çalışma serisi</div></div>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="hero-meta">' + Ly.pill('clock', minutes + ' dk bugün') + Ly.pill('check-circle', stats.done + '/' + stats.total + ' görev') + Ly.pill('flame', routinesDone + '/' + routines.length + ' rutin') + '<!-- meta --></div>' +
      '</div>' +
      '<div class="grid grid-4 mt-4">' +
        '<div class="card"><div class="stat"><div class="stat-icon">' + Ly.icon('timer') + '</div><div><div class="stat-num">' + minutes + '<span class="text-sm muted"> dk</span></div><div class="stat-lbl">kronometre süresi</div></div></div><div class="bar mt-3"><i style="width:' + Math.min(100, Math.round(minutes / targetMin * 100)) + '%"></i></div></div>' +
        '<div class="card"><div class="stat"><div class="stat-icon">' + Ly.icon('check-circle') + '</div><div><div class="stat-num">' + stats.done + '<span class="text-sm muted"> / ' + stats.total + '</span></div><div class="stat-lbl">görev</div></div></div><div class="bar mt-3"><i style="width:' + stats.pct + '%"></i></div></div>' +
        '<div class="card"><div class="stat"><div class="stat-icon">' + Ly.icon('flame') + '</div><div><div class="stat-num">' + Ly.streak() + '<span class="text-sm muted"> gün</span></div><div class="stat-lbl">güncel seri</div></div></div><div class="card-sub mt-3">En iyi: ' + Ly.bestStreak() + ' gün</div></div>' +
        '<div class="card"><div class="stat"><div class="stat-icon">' + Ly.icon('sparkles') + '</div><div><div class="stat-num">' + Ly.sourceProgress(S.kaynaklar[0] || { toplamVideo: 0 }).pct + '<span class="text-sm muted">%</span></div><div class="stat-lbl">ilk kaynak</div></div></div><div class="card-sub mt-3">' + (aktifKaynaklar[0] ? Ly.esc(aktifKaynaklar[0].ad) : 'Kaynak ekle') + '</div></div>' +
      '</div>' +
      '<div class="grid mt-4" style="grid-template-columns:minmax(0,1.55fr) minmax(0,1fr)">' +
        '<div class="stack">' +
          Ly.card('Bugünün planı', (pending.length || done.length || overdue.length) ?
            (overdue.length ? '<div class="badge warn mb-2">' + Ly.icon('alert', 'icon-sm') + overdue.length + ' geciken görev</div>' : '') +
              '<div>' + overdue.concat(pending).slice(0, 12).map(g => Ly.taskRow(g, { showDate: g.tarih !== today })).join('') + '</div>' +
              (done.length ? '<div class="divider"></div><div class="smallcaps mb-2">Tamamlananlar</div>' + done.slice(0, 5).map(g => Ly.taskRow(g)).join('') : '') +
              (tasks.length > 12 + 5 ? '<button class="link-btn mt-2" data-go="gorevler">Tümünü gör</button>' : '')
            : Ly.empty('check-circle', 'Bugünün planı boş', 'Kaynak ekleyerek otomatik plan oluştur ya da elle bir görev yaz.', '<button class="btn btn-sm" type="button" data-new-task>Görev ekle</button> <button class="btn btn-soft btn-sm" type="button" data-new-source>Kaynak ekle</button>'), {
            right: '<button class="card-link" type="button" data-new-task>+ Görev</button>'
          }) +
          Ly.card('Günlük rutinler', '<div class="chips">' + routines.map(r =>
            '<button class="chip" type="button" data-routine="' + Ly.esc(r.name) + '" aria-pressed="' + r.done + '"><span style="' + (r.done ? 'border-color:rgba(var(--good-rgb),.4);background:rgba(var(--good-rgb),.12);color:var(--good)' : '') + '">' + Ly.icon(r.done ? 'check' : 'plus', 'icon-sm') + Ly.esc(r.name) + '</span></button>'
          ).join('') + '</div><div class="field-hint mt-3">Küçük rutinler, büyük netleri getirir. Her gün 20 paragraf + 20 problem gibi.</div>', {
            right: '<button class="card-link" type="button" data-settings-tab="calisma">Düzenle</button>'
          }) +
          Ly.card('Bu hafta', '<div class="bar-chart">' + week.map(w =>
            '<div class="bar-col" title="' + Ly.fmtDate(w.ds) + ': ' + w.done + '/' + w.total + '"><b>' + (w.done || '') + '</b><i style="height:' + Math.max(4, Math.round((w.total || 0) / maxWeek * 85)) + '%;' + (w.isToday ? 'opacity:1;background:linear-gradient(to top,var(--good),var(--accent))' : '') + '"></i><span>' + KISA_GUNLER[Ly.parseDate(w.ds).getDay()] + '</span></div>'
          ).join('') + '</div><div class="legend"><span><i style="background:var(--accent)"></i>Planlanan görev</span><span><i style="background:var(--good)"></i>Bugün</span></div>', {
            right: '<button class="card-link" type="button" data-go="program">Program</button>'
          }) +
        '</div>' +
        '<div class="stack">' +
          Ly.card('Hedefim', '<div class="target-hero"><div style="flex:1"><div class="target-uni">' + Ly.esc(S.profil.universite || 'Hedefini belirle') + '</div><div class="text-sm muted mt-1">' + Ly.esc(S.profil.bolum || 'Bölüm') + '</div></div>' + Ly.icon('trophy', 'icon-lg') + '</div>' +
            '<div class="mt-4"><div class="between text-xs muted"><span>Hedef sıralama</span><b class="text-good">' + Ly.esc(S.profil.hedefSiralama || '—') + '</b></div><div class="between text-xs muted mt-2"><span>TYT hedefi</span><b>' + Ly.esc(S.profil.tytHedef || '—') + ' net</b></div><div class="between text-xs muted mt-2"><span>AYT hedefi</span><b>' + Ly.esc(S.profil.aytHedef || '—') + ' net</b></div></div>' +
            '<button class="btn btn-soft block btn-sm mt-4" type="button" data-go="hedef">Hedefi düzenle ' + Ly.icon('arrow-right', 'icon-sm') + '</button>', { right: '<span class="badge good">2027</span>' }) +
          Ly.card('Ecoli AI · koçun', '<div class="row" style="align-items:flex-start"><div class="stat-icon" style="background:rgba(var(--accent-rgb),.14)">' + Ly.icon('sparkles') + '</div><div style="flex:1;min-width:0"><div class="text-sm" style="font-weight:700">Bugün neye odaklanmalıyım?</div><div class="field-hint mt-1">Planını, netlerini ve hatalarını bilen koçunla konuş. ' + Ly.esc(q[1]) + '</div></div></div><button class="btn block btn-sm mt-3" type="button" data-open-ai="Bugünkü planımı ve zayıf konularımı analiz et; bana bugün için 3 net, uygulanabilir adım ver.">' + Ly.icon('sparkles', 'icon-sm') + 'Koçla konuş</button>', {}) +
          Ly.card('Kaynaklar', aktifKaynaklar.length ? aktifKaynaklar.map(k => {
            const p = Ly.sourceProgress(k);
            return '<button class="source-top w-full" type="button" data-go="kaynaklar" style="text-align:left;background:none"><div style="flex:1;min-width:0"><div class="source-title">' + Ly.esc(k.ad) + '</div><div class="source-sub">' + Ly.esc(k.ders) + ' · ' + p.done + '/' + p.total + ' video</div></div><span class="badge">' + p.pct + '%</span></button><div class="bar mt-2 mb-3"><i style="width:' + p.pct + '%"></i></div>';
          }).join('') : '<div class="field-hint">Henüz kaynak yok. İlk video kampını ekleyerek otomatik plan oluştur.</div><button class="btn btn-sm block mt-3" type="button" data-new-source>Kaynak ekle</button>', { right: aktifKaynaklar.length ? '<button class="card-link" type="button" data-new-source>+ Ekle</button>' : '' }) +
        '</div>' +
      '</div>' +
      (firstTime ? '<div class="mt-4">' + Ly.card('Başlangıç için 3 adım', '<div class="install-guide"><b>1</b><div><b>Hedefini yaz.</b> Sınav tarihi ve hedef üniversiten planın temposunu belirler.</div><button class="link-btn" data-go="hedef">Ayarla</button></div><div class="install-guide"><b>2</b><div><b>Bir kaynak ekle.</b> Kampın kaldığın yerden otomatik planlanır.</div><button class="link-btn" data-new-source>Ekle</button></div><div class="install-guide"><b>3</b><div><b>Bugünü tamamla.</b> İlk görevini tikle, seriyi başlat.</div><button class="link-btn" data-new-task>Görev</button></div>') + '</div>' : '') +
      '';
  },
  mount(view) {
    bindApp(view);
    Ly.bindTaskEvents(view);
    view.querySelectorAll('[data-routine]').forEach(btn => btn.addEventListener('click', () => Ly.toggleRoutine(btn.dataset.routine)));
  }
});

/* ---------- Sayfa: Görevler ---------- */
Ly.pages.gorevler = Object.assign({}, Ly.pages.gorevler, {
  render(S, params, sub) {
    const tab = sub || params.tab || 'bugun';
    const today = Ly.today();
    const all = S.gorevler || [];
    let list = [];
    if (tab === 'geciken') list = all.filter(g => !g.bitti && g.tarih < today).sort((a, b) => (a.tarih || '').localeCompare(b.tarih || ''));
    else if (tab === 'yaklasan') list = all.filter(g => !g.bitti && g.tarih > today).sort((a, b) => a.tarih.localeCompare(b.tarih)).slice(0, 80);
    else if (tab === 'tamamlanan') list = all.filter(g => g.bitti).sort((a, b) => (b.bitisGun || '').localeCompare(a.bitisGun || '')).slice(0, 80);
    else list = Ly.taskToday().slice().sort((a, b) => Number(a.bitti) - Number(b.bitti));
    const counts = {
      bugun: Ly.taskToday().length,
      geciken: all.filter(g => !g.bitti && g.tarih < today).length,
      yaklasan: all.filter(g => !g.bitti && g.tarih > today).length,
      tamamlanan: all.filter(g => g.bitti).length
    };
    const tabs = [['bugun', 'Bugün'], ['geciken', 'Geciken'], ['yaklasan', 'Yaklaşan'], ['tamamlanan', 'Tamamlanan']];
    return '<div class="page-head"><div><div class="page-title">Görevler</div><div class="page-sub">' + counts.bugun + ' bugün · ' + counts.geciken + ' geciken · ' + counts.yaklasan + ' yaklaşan</div></div>' +
      '<div class="actions"><button class="btn btn-soft btn-sm" type="button" data-go="program">' + Ly.icon('calendar', 'icon-sm') + 'Program</button><button class="btn btn-sm" type="button" data-new-task>' + Ly.icon('plus', 'icon-sm') + 'Yeni görev</button></div></div>' +
      '<div class="tabs" role="tablist">' + tabs.map(([id, label]) =>
        '<button type="button" role="tab" class="' + (tab === id ? 'active' : '') + '" data-go="gorevler" data-route-query="tab=' + id + '">' + Ly.esc(label) + (counts[id] ? ' · ' + counts[id] : '') + '</button>'
      ).join('') + '</div>' +
      '<div class="card mt-4">' +
        (list.length ? '<div>' + list.map(g => Ly.taskRow(g, { showDate: tab !== 'bugun' })).join('') + '</div>' :
          Ly.empty(tab === 'tamamlanan' ? 'check-circle' : 'list', tab === 'tamamlanan' ? 'Henüz tamamlanan yok' : 'Bu listede görev yok', tab === 'geciken' ? 'Geciken görev yok, harika gidiyorsun.' : 'Yeni bir görev ekle veya kaynak planından otomatik gelsin.', '<button class="btn btn-sm" type="button" data-new-task>Görev ekle</button>')) +
      '</div>' +
      '<div class="grid grid-2 mt-4">' +
        Ly.card('Günlük rutinler', '<div class="chips">' + Ly.routineState().map(r => '<button class="chip" type="button" data-routine="' + Ly.esc(r.name) + '"><span style="' + (r.done ? 'color:var(--good);border-color:rgba(var(--good-rgb),.35)' : '') + '">' + Ly.icon(r.done ? 'check' : 'plus', 'icon-sm') + Ly.esc(r.name) + '</span></button>').join('') + '</div>') +
        Ly.card('Akıllı plan', '<p class="field-hint">Kaynak eklediğinde videolar çalışma günlerine bölünür. Geciken görevler bir sonraki boş güne taşınır; elle görevler gecikenlerde kalır.</p><div class="row wrap mt-3"><button class="btn btn-sm" type="button" data-new-source>Kaynak ekle</button><button class="btn btn-soft btn-sm" type="button" data-plan-rebuild>Planı yenile</button></div>') +
      '</div>';
  },
  mount(view) {
    bindApp(view); Ly.bindTaskEvents(view);
    view.querySelectorAll('[data-routine]').forEach(btn => btn.addEventListener('click', () => Ly.toggleRoutine(btn.dataset.routine)));
    const rb = view.querySelector('[data-plan-rebuild]');
    if (rb) rb.addEventListener('click', () => { Ly.rebuildTasks({ save: true }); Ly.toast('Plan yeniden oluşturuldu', { type: 'good' }); Ly.renderPage(); });
  }
});

/* ---------- Kaynak formu ---------- */
Ly.openSourceSheet = function (existing) {
  const k = existing || null;
  const isEdit = !!(k && k.id);
  const days = GUNLER.map(g => '<label class="chip"><input type="checkbox" name="days" value="' + g.k + '" ' + ((k ? k.gunler : [1, 2, 3, 4, 5]).includes(g.k) ? 'checked' : '') + '><span>' + g.kisa + '</span></label>').join('');
  const videoLines = k && Array.isArray(k.videolar) ? k.videolar.map(v => (v.baslik || '') + (v.link ? ' | ' + v.link : '')).join('\n') : '';
  const currentDone = k ? Ly.sourceProgress(k).done : 0;
  Ly.openSheet({
    title: isEdit ? 'Kaynağı düzenle' : 'Yeni kaynak',
    wide: true,
    body: '<form id="sourceForm" class="stack">' +
      '<div class="grid grid-2"><div class="field"><label class="label" for="ksName">Kaynak adı</label><input id="ksName" name="name" required maxlength="100" placeholder="Örn. TYT Matematik Kampı" value="' + Ly.esc(k && k.ad || '') + '"></div>' +
      '<div class="field"><label class="label" for="ksLesson">Ders</label><select id="ksLesson" name="lesson">' + Ly.DERSLER.map(d => '<option ' + (k && k.ders === d ? 'selected' : '') + '>' + Ly.esc(d) + '</option>').join('') + '</select></div></div>' +
      '<div class="grid grid-2"><div class="field"><label class="label" for="ksTotal">Toplam video</label><input id="ksTotal" name="total" type="number" min="1" max="5000" inputmode="numeric" value="' + Ly.esc(k && k.toplamVideo || '') + '" placeholder="120"></div>' +
      '<div class="field"><label class="label" for="ksDaily">Günde kaç video</label><input id="ksDaily" name="daily" type="number" min="1" max="12" inputmode="numeric" value="' + Ly.esc(k && k.gunlukVideo || 2) + '"></div></div>' +
      '<div class="grid grid-2"><div class="field"><label class="label" for="ksStart">Başlangıç tarihi</label><input id="ksStart" name="start" type="date" value="' + Ly.esc(k && k.baslangic || Ly.today()) + '"></div>' +
      '<div class="field"><label class="label" for="ksPosition">Kaldığın video <span class="muted">(ilk N tamam)</span></label><input id="ksPosition" name="position" type="number" min="0" max="5000" inputmode="numeric" value="' + (isEdit ? currentDone : 0) + '" placeholder="0"></div></div>' +
      '<div class="field"><span class="label">Çalışılacak günler</span><div class="chips" id="ksDays">' + days + '</div></div>' +
      '<div class="field"><label class="label" for="ksLink">Kurs / oynatma listesi bağlantısı <span class="muted">(isteğe bağlı)</span></label><input id="ksLink" name="link" type="url" placeholder="https://youtube.com/playlist?list=…" value="' + Ly.esc(k && k.link || '') + '"></div>' +
      '<div class="field"><label class="label" for="ksVideos">Video listesi <span class="muted">(isteğe bağlı, her satır bir video)</span></label><textarea id="ksVideos" name="videos" rows="5" placeholder="1. Limit | https://youtu.be/…\n2. Süreklilik | https://youtu.be/…">' + Ly.esc(videoLines) + '</textarea><div class="field-hint">Başlık ve linki “|” ile ayır. Liste doldurursan toplam video otomatik hesaplanır.</div></div>' +
      '<p class="field-hint">' + (isEdit ? '“Kaldığın video” değerine kadar olan videolar tamamlandı sayılır.' : 'Kampın ortasından başlıyorsan kaldığın videoyu yaz; önceki videolar tamamlanmış sayılır ve plan kalanlardan devam eder.') + '</p>' +
      '</form>',
    foot: '<button class="btn btn-soft" type="button" data-sheet-close>Vazgeç</button><button class="btn" type="submit" form="sourceForm">' + (isEdit ? 'Kaydet' : 'Kaynağı ekle') + '</button>',
    onOpen(sheet) {
      sheet.querySelector('#sourceForm').addEventListener('submit', ev => {
        ev.preventDefault();
        const f = ev.target, fd = new FormData(f);
        const name = String(fd.get('name') || '').trim();
        if (!name) return Ly.toast('Kaynak adını yaz.', { type: 'bad' });
        const lines = String(fd.get('videos') || '').split('\n').map(s => s.trim()).filter(Boolean);
        const videos = lines.map(x => {
          const url = x.match(/https?:\/\/\S+/);
          return { baslik: url ? x.replace(url[0], '').replace(/\|/g, '').trim() : x.replace(/\|/g, '').trim(), link: url ? url[0] : '' };
        });
        const total = videos.length || parseInt(fd.get('total'), 10) || 1;
        const daily = Math.max(1, parseInt(fd.get('daily'), 10) || 1);
        const daysSel = [...f.querySelectorAll('input[name=days]:checked')].map(x => +x.value);
        const start = String(fd.get('start') || Ly.today());
        if (!daysSel.length) return Ly.toast('En az bir çalışma günü seç.', { type: 'bad' });
        const pos = Math.max(0, Math.min(total, parseInt(fd.get('position'), 10) || 0));
        const id = isEdit ? k.id : Ly.uid();
        const old = isEdit ? k : {};
        const source = Object.assign({}, old, {
          id, ders: String(fd.get('lesson') || 'Diğer'), ad: name,
          link: Ly.safeUrl(fd.get('link')), toplamVideo: total, gunlukVideo: daily,
          baslangic: start, gunler: daysSel, videolar: videos,
          u: Ly.now(), s: 0
        });
        if (isEdit) {
          const idx = Ly.state.kaynaklar.findIndex(x => x.id === id);
          if (idx >= 0) Ly.state.kaynaklar[idx] = source;
        } else Ly.state.kaynaklar.push(source);
        if (!Ly.state.kaynakTamam[id]) Ly.state.kaynakTamam[id] = {};
        for (let n = 1; n <= total; n++) {
          if (n <= pos) {
            if (!Ly.state.kaynakTamam[id][n] || !Ly.state.kaynakTamam[id][n].bitti) Ly.state.kaynakTamam[id][n] = { u: Ly.now(), bitti: true, g: start < Ly.today() ? start : Ly.today() };
          } else if (isEdit && Ly.state.kaynakTamam[id][n] && Ly.state.kaynakTamam[id][n].bitti && pos === 0 && currentDone === 0) {
            delete Ly.state.kaynakTamam[id][n];
          }
        }
        if (isEdit) {
          for (let n = total + 1; n <= Math.max(total + 20, (old.toplamVideo || 0)); n++) delete Ly.state.kaynakTamam[id][n];
        }
        Ly.rebuildTasks({ save: false }); Ly.save(); Ly.closeSheet();
        Ly.toast(isEdit ? 'Kaynak güncellendi' : 'Kaynak eklendi ve planlandı', { type: 'good' });
        Ly.renderPage();
        if (!isEdit) setTimeout(() => Ly.navigate('kaynaklar'), 100);
      });
    }
  });
};
Ly.nextVideo = function (k) {
  const done = Ly.sourceDoneSet(k);
  for (let n = 1; n <= k.toplamVideo; n++) if (!done.has(n)) return n;
  return 0;
};
Ly.completeNextVideo = function (id) {
  const k = Ly.state.kaynaklar.find(x => x.id === id);
  if (!k) return;
  const n = Ly.nextVideo(k);
  if (!n) return Ly.toast('Tüm videolar tamamlanmış.', { type: 'good' });
  if (!Ly.state.kaynakTamam[id]) Ly.state.kaynakTamam[id] = {};
  Ly.state.kaynakTamam[id][n] = { u: Ly.now(), bitti: true, g: Ly.today() };
  Ly.rebuildTasks({ save: false }); Ly.save();
  Ly.toast(n + '. video tamamlandı · ' + k.ad, { type: 'good', undo() { delete Ly.state.kaynakTamam[id][n]; Ly.rebuildTasks({ save: true }); Ly.renderPage(); } });
  Ly.renderPage();
};
Ly.archiveSource = async function (id) {
  const idx = Ly.state.kaynaklar.findIndex(x => x.id === id);
  if (idx < 0) return;
  const k = Ly.state.kaynaklar[idx];
  const ok = await Ly.confirm({ title: 'Kaynağı arşivle', message: '“' + k.ad + '” planından kaldırılacak. İlerleme kaydın silinmez; istediğinde tekrar ekleyebilirsin.', confirmText: 'Arşivle', danger: true });
  if (!ok) return;
  k.s = 1; k.u = Ly.now(); Ly.rebuildTasks({ save: true }); Ly.renderPage();
  Ly.toast('Kaynak arşivlendi', { undo() { k.s = 0; Ly.rebuildTasks({ save: true }); Ly.renderPage(); } });
};

/* ---------- Sayfa: Kaynaklar ---------- */
Ly.pages.kaynaklar = Object.assign({}, Ly.pages.kaynaklar, {
  render(S, params) {
    const list = (S.kaynaklar || []).filter(k => k.s !== 1);
    const gorunum = params.view === 'arsiv' ? 'arsiv' : 'aktif';
    const archived = (S.kaynaklar || []).filter(k => k.s === 1);
    const arr = gorunum === 'arsiv' ? archived : list;
    return '<div class="page-head"><div><div class="page-title">Kaynaklar</div><div class="page-sub">Video kampları, kitaplar ve bitirme temposu</div></div>' +
      '<div class="actions"><div class="segmented" style="margin:0;grid-template-columns:1fr 1fr"><button type="button" class="' + (gorunum === 'aktif' ? 'active' : '') + '" data-go="kaynaklar">Aktif</button><button type="button" class="' + (gorunum === 'arsiv' ? 'active' : '') + '" data-route-go="kaynaklar?view=arsiv">Arşiv</button></div><button class="btn btn-sm" type="button" data-new-source>' + Ly.icon('plus', 'icon-sm') + 'Kaynak ekle</button></div></div>' +
      (arr.length ? '<div class="grid grid-2">' + arr.map(k => {
        const p = Ly.sourceProgress(k);
        const next = Ly.nextVideo(k);
        const days = GUNLER.filter(g => (k.gunler || []).includes(g.k)).map(g => g.kisa).join(' · ');
        const nextTask = (S.gorevler || []).find(g => g.kaynakId === k.id && !g.bitti);
        return Ly.card('', '<div class="source-top"><div style="flex:1;min-width:0"><div class="source-title">' + Ly.esc(k.ad) + '</div><div class="source-sub">' + Ly.esc(k.ders) + (k.link ? ' · <a href="' + Ly.esc(Ly.safeUrl(k.link)) + '" target="_blank" rel="noopener">kurs linki ' + Ly.icon('external', 'icon-sm') + '</a>' : '') + '</div></div>' + Ly.badge(p.pct + '%', p.pct >= 100 ? 'good' : '') + '</div>' +
          '<div class="source-metrics"><div class="source-metric"><b>' + p.done + '<span class="muted text-sm"> / ' + p.total + '</span></b><span>video</span></div><div class="source-metric"><b>' + (k.gunlukVideo || 1) + '</b><span>günlük</span></div><div class="source-metric"><b>' + (next || '✓') + '</b><span>sıradaki</span></div><div class="source-metric"><b style="font-size:12px">' + Ly.esc(nextTask ? Ly.relativeDay(nextTask.tarih) : 'Bitti') + '</b><span>plan</span></div></div>' +
          '<div class="bar mt-3"><i style="width:' + p.pct + '%"></i></div>' +
          '<div class="source-sub mt-3">' + Ly.icon('calendar', 'icon-sm') + ' ' + Ly.esc(days) + ' · ' + Ly.esc(Ly.fmtShort(k.baslangic || Ly.today())) + ' başlangıç</div>' +
          '<div class="source-actions">' +
            (gorunum === 'arsiv' ? '<button class="btn btn-soft btn-sm" type="button" data-restore-source="' + Ly.esc(k.id) + '">' + Ly.icon('rotate', 'icon-sm') + 'Geri al</button>' :
              (p.done < p.total ? '<button class="btn btn-sm" type="button" data-next-video="' + Ly.esc(k.id) + '">' + Ly.icon('play', 'icon-sm') + 'Sonraki videoyu bitir</button>' : '<span class="badge good">' + Ly.icon('check', 'icon-sm') + 'Tamamlandı</span>') +
              '<button class="btn btn-soft btn-sm" type="button" data-edit-source="' + Ly.esc(k.id) + '">' + Ly.icon('edit', 'icon-sm') + 'Düzenle</button>' +
              '<button class="btn btn-ghost btn-sm" type="button" data-archive-source="' + Ly.esc(k.id) + '">' + Ly.icon('trash', 'icon-sm') + 'Arşivle</button>') +
          '</div>', { cls: 'source-card' });
      }).join('') + '</div>' : Ly.empty('layers', gorunum === 'arsiv' ? 'Arşiv boş' : 'Henüz kaynak yok', gorunum === 'arsiv' ? 'Arşivlediğin kaynaklar burada görünür.' : 'Bir video kampı eklediğinde videolar çalışma günlerine otomatik bölünür. Kaldığın yerden devam edebilirsin.', '<button class="btn btn-sm" type="button" data-new-source>İlk kaynağı ekle</button>')) +
      '<div class="grid grid-2 mt-4">' + Ly.card('Nasıl çalışır?', '<p class="field-hint">• Kaynak eklerken kaldığın videoyu gir; önceki videolar tamamlanmış sayılır.<br>• Her çalışma gününe günlük video kotası kadar görev düşer.<br>• “Sonraki videoyu bitir” ile hızlı ilerleyebilirsin.<br>• Bitirmediğin görevler kaybolmaz; plan yenilenirken sıradaki boş güne taşınır.</p>') +
      Ly.card('Tempo önerisi', '<div class="health-metric"><div class="health-ico">' + Ly.icon('target') + '</div><div><div class="health-val">' + (S.profil.gunlukVideoHedef || 2) + ' video</div><div class="health-lbl">günlük genel video hedefi</div></div></div><div class="health-metric"><div class="health-ico">' + Ly.icon('clock') + '</div><div><div class="health-val">' + Math.round((S.profil.gunlukDakikaHedef || 240) / 60) + ' saat</div><div class="health-lbl">günlük odak hedefi</div></div></div><p class="field-hint mt-3">Tempo, tükenmişlik değil istikrar üzerine kurulu. Hedefi tutturamadığın gün planı silmek yerine 1 video ile devam et.</p>') + '</div>';
  },
  mount(view) {
    bindApp(view);
    view.querySelectorAll('[data-next-video]').forEach(b => b.addEventListener('click', () => Ly.completeNextVideo(b.dataset.nextVideo)));
    view.querySelectorAll('[data-edit-source]').forEach(b => b.addEventListener('click', () => { const k = Ly.state.kaynaklar.find(x => x.id === b.dataset.editSource); if (k) Ly.openSourceSheet(k); }));
    view.querySelectorAll('[data-archive-source]').forEach(b => b.addEventListener('click', () => Ly.archiveSource(b.dataset.archiveSource)));
    view.querySelectorAll('[data-restore-source]').forEach(b => b.addEventListener('click', () => { const k = Ly.state.kaynaklar.find(x => x.id === b.dataset.restoreSource); if (k) { k.s = 0; k.u = Ly.now(); Ly.rebuildTasks({ save: true }); Ly.toast('Kaynak geri yüklendi', { type: 'good' }); Ly.renderPage(); } }));
  }
});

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
Ly.focusPref = { ders: 'Matematik' };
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
  Ly.toast('Kronometre başladı · ' + S.aktifSayac.ders, { type: 'good' });
  if (Ly.route === 'kronometre') Ly.renderPage();
};
Ly.focusPause = function () {
  const a = Ly.state.aktifSayac;
  if (!a || !a.devam) return;
  a.biriken = (+a.biriken || 0) + (Date.now() - a.devam);
  a.devam = null;
  Ly.save(); Ly.releaseWakeLock();
  Ly.toast('Kronometre duraklatıldı');
  if (Ly.route === 'kronometre') Ly.renderPage();
};
Ly.focusResume = function () {
  const a = Ly.state.aktifSayac;
  if (!a || a.devam) return;
  a.devam = Date.now(); Ly.save(); Ly.requestWakeLock();
  if (Ly.route === 'kronometre') Ly.renderPage();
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
    Ly.toast(sn >= 60 ? 'Kronometre tamamlandı · ' + Ly.minutes(sn) : 'Kronometre kaydedildi', {
      type: 'good', duration: 5200,
      undo: sn >= 1 ? () => { const s = Ly.state.sureler[Ly.state.sureler.length - 1]; if (s) s.s = 1; Ly.save(); Ly.renderPage(); } : null
    });
    if (sn >= 60) Ly.confetti();
  }
  if (Ly.route === 'kronometre') Ly.renderPage();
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
    if (Ly.route === 'kronometre') Ly.focusFinish({ announce: true });
    else { Ly.focusFinish({ announce: true }); Ly.toast('Odak seansı tamamlandı. Harika iş!', { type: 'good' }); }
    Ly.focusAutoBusy = false;
    return;
  }
  if (Ly.route === 'kronometre') {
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
Ly.pages.kronometre = Object.assign({}, Ly.pages.kronometre, {
  render(S) {
    const a = S.aktifSayac;
    const elapsed = a ? Ly.focusElapsed() : 0;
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
    const dersSecim = Ly.DERSLER.map(d => '<option>' + Ly.esc(d) + '</option>').join('');
    const timer = a ? (
      '<section class="card timer-card">' +
        '<div class="row" style="justify-content:center;gap:8px"><span class="badge">' + Ly.icon('volume', 'icon-sm') + Ly.esc(a.ders) + '</span><span class="pill">' + Ly.minutes(elapsed) + ' çalışıldı</span></div>' +
        '<div class="timer-ring" style="--p:0"><div class="timer-inner"><div class="timer-time" id="focusTime">' + Ly.clockFmt(elapsed) + '</div><div class="timer-state" id="focusState">' + (a.devam ? 'çalışıyor' : 'duraklatıldı') + '</div><div class="timer-sub">Kronometre çalışıyor</div></div></div>' +
        '<div class="timer-actions">' +
          (a.devam ? '<button class="btn btn-soft" type="button" data-focus-pause>' + Ly.icon('pause') + 'Duraklat</button>' : '<button class="btn" type="button" data-focus-resume>' + Ly.icon('play') + 'Devam et</button>') +
          '<button class="btn" type="button" data-focus-finish>' + Ly.icon('check') + 'Bitir</button>' +
          '<button class="btn btn-ghost btn-sm" type="button" data-focus-cancel>Vazgeç</button>' +
        '</div>' +
        '<div class="field-hint mt-3">Ekran açık tutulur; seans bitince süre otomatik kaydedilir.</div>' +
      '</section>'
    ) : (
      '<section class="card timer-card">' +
        '<div class="badge">' + Ly.icon('timer', 'icon-sm') + 'Kronometre</div>' +
        '<form id="focusForm" class="stack w-full" style="max-width:360px">' +
          '<div class="field"><label class="label" for="focusLesson">Ders</label><select id="focusLesson" name="lesson">' + dersSecim + '</select></div>' +
          '<button class="btn btn-lg block" type="submit">' + Ly.icon('play') + 'Başlat</button>' +
        '</form>' +
      '</section>'
    );
    const badgesHtml = '<div class="chips">' + badges.map(b => '<span class="badge ' + (b.ok ? 'good' : 'neutral') + '" title="' + (b.ok ? 'Kazanıldı' : 'Henüz kilitli') + '">' + Ly.icon(b.icon, 'icon-sm') + Ly.esc(b.t) + '</span>').join('') + '</div>';
    const weekHtml = '<div class="bar-chart" style="height:110px">' + week.map(w => '<div class="bar-col" title="' + Ly.fmtDate(w.ds) + '"><b>' + (w.min || '') + '</b><i style="height:' + Math.max(4, Math.round(w.min / maxMin * 82)) + '%;' + (w.ds === Ly.today() ? 'background:linear-gradient(to top,var(--good),var(--accent))' : '') + '"></i><span>' + KISA_GUNLER[Ly.parseDate(w.ds).getDay()] + '</span></div>').join('') + '</div>';
    const historyCard = Ly.card('Seans geçmişi', history.length ? '<div class="timer-history">' + history.map(s => '<div class="exam-row" data-focus="' + Ly.esc(s.id) + '"><div class="exam-date"><b>' + Ly.minutes(s.sn) + '</b><span>' + (s.sn >= 3600 ? 'saat' : 'dk') + '</span></div><div class="exam-main"><div class="exam-name">' + Ly.esc(s.ders || 'Ders') + '</div><div class="exam-meta">' + Ly.fmtDate(s.gun || Ly.dateStr(new Date(s.baslangic || Date.now()))) + ' · ' + Ly.clockFmt(s.sn) + '</div></div><button class="task-more" type="button" data-delete-session="' + Ly.esc(s.id) + '" aria-label="Seansı sil">' + Ly.icon('trash', 'icon-sm') + '</button></div>').join('') + '</div>' : Ly.empty('timer', 'Henüz seans yok', 'İlk kronometre seansını başlat; süre otomatik kaydedilsin.'), {});
    const notlarCard = Ly.card('İpuçları', '<div class="stack"><div class="install-guide"><b>1</b><div><b>Tek ekran kuralı.</b> Kronometre çalışırken başka sekme açma; dağılan dikkat geri gelmez.</div></div><div class="install-guide"><b>2</b><div><b>Kısa molalar.</b> 25/5 veya 50/10 ritmi zihni taze tutar.</div></div><div class="install-guide"><b>3</b><div><b>Uyku önemlidir.</b> 7 saat altı uyku, ertesi gün verimini düşürür.</div></div></div><button class="btn btn-soft block btn-sm mt-3" type="button" data-go="saglik">' + Ly.icon('heart', 'icon-sm') + 'Uyku ve mood takibi</button>');
    return '<div class="page-head"><div><div class="page-title">Kronometre</div><div class="page-sub">Bugün ' + Ly.minutes(st.todaySn) + ' · bu hafta ' + Ly.minutes(st.weekSn) + ' · seri ' + Ly.streak() + ' gün</div></div>' +
      '<div class="actions"><span class="pill">' + Ly.icon('flame', 'icon-sm') + Ly.bestStreak() + ' gün en iyi</span><button class="btn btn-soft btn-sm" type="button" data-go="analiz">' + Ly.icon('chart', 'icon-sm') + 'Analiz</button></div></div>' +
      '<div class="focus-wrap">' + timer +
        '<div class="stack">' +
          '<div class="grid grid-2">' +
            '<div class="card"><div class="stat-lbl">Bugün</div><div class="stat-num mt-1">' + Ly.minutes(st.todaySn) + '</div></div>' +
            '<div class="card"><div class="stat-lbl">Bu hafta</div><div class="stat-num mt-1">' + Ly.minutes(st.weekSn) + '</div><div class="card-sub mt-2">' + st.count + ' toplam seans</div></div>' +
          '</div>' +
          Ly.card('Son 7 gün', weekHtml + '<div class="legend"><span>Kronometre süresi</span></div>', {}) +
          Ly.card('Rozetler', badgesHtml) +
        '</div>' +
      '</div>' +
      '<div class="grid grid-2 mt-4">' + historyCard + notlarCard + '</div>';
  },
  mount(view) {
    if (window._lyKronometreTick) clearInterval(window._lyKronometreTick);
    const form = view.querySelector('#focusForm');
    if (form) form.addEventListener('submit', ev => {
      ev.preventDefault();
      const fd = new FormData(form);
      const ders = String(fd.get('lesson') || 'Matematik');
      Ly.focusPref = { ders };
      Ly.focusBegin(ders);
    });
    const tickTock = () => {
      const a = Ly.state && Ly.state.aktifSayac;
      const t = document.getElementById('focusTime');
      const s = document.getElementById('focusState');
      if (a && t) { t.textContent = Ly.clockFmt(Ly.focusElapsed()); if (s) s.textContent = a.devam ? 'çalışıyor' : 'duraklatıldı'; }
    };
    tickTock();
    window._lyKronometreTick = setInterval(tickTock, 1000);
    view.querySelectorAll('[data-focus-pause]').forEach(b => b.addEventListener('click', Ly.focusPause));
    view.querySelectorAll('[data-focus-resume]').forEach(b => b.addEventListener('click', Ly.focusResume));
    view.querySelectorAll('[data-focus-finish]').forEach(b => b.addEventListener('click', () => Ly.focusFinish()));
    view.querySelectorAll('[data-focus-cancel]').forEach(b => b.addEventListener('click', Ly.focusCancel));
    view.querySelectorAll('[data-delete-session]').forEach(b => b.addEventListener('click', () => {
      const s = Ly.state.sureler.find(x => x.id === b.dataset.deleteSession);
      if (!s) return;
      const old = s.s;
      s.s = 1; s.u = Ly.now(); Ly.save(); Ly.renderPage();
      Ly.toast('Seans silindi', { undo() { s.s = old || 0; s.u = Ly.now(); Ly.save(); Ly.renderPage(); if (window.LySync && LySync.pushNow) LySync.pushNow(); }, type: 'bad' });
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
    return '<div class="page-head"><div><div class="page-title">Menü</div><div class="page-sub">Lyrica’nın tüm çalışma alanları</div></div><div class="actions"><button class="btn btn-sm" type="button" data-open-ai="true">' + Ly.icon('sparkles', 'icon-sm') + 'Ecoli AI</button><button class="btn btn-soft btn-sm" type="button" data-go="ayarlar">' + Ly.icon('settings', 'icon-sm') + 'Ayarlar</button></div></div>' +
      '<div class="hero" style="padding:18px"><div class="between wrap"><div><div class="card-sub">Koçun yanında</div><div class="hero-title" style="font-size:30px">Bugün ne çalışıyoruz?</div><p class="hero-text mt-2">Planını, zayıf konularını ve son denemelerini bilen Ecoli AI ile 30 saniyede net bir plan çıkar.</p><button class="btn btn-sm mt-3" type="button" data-open-ai="Bugünkü çalışma planımı oluştur.">' + Ly.icon('sparkles', 'icon-sm') + 'Koçu aç</button></div><div class="row" style="gap:6px;flex-wrap:wrap"><span class="badge">' + Ly.icon('book', 'icon-sm') + 'Ders planı</span><span class="badge good">' + Ly.icon('chart', 'icon-sm') + 'Net analizi</span><span class="badge warn">' + Ly.icon('alert', 'icon-sm') + 'Hata defteri</span></div></div></div>' +
      '<div class="grid grid-2 mt-4">' + groups.map(card).join('') + '</div>' +
      '<div class="grid grid-2 mt-4">' +
        Ly.card('Hesap ve eşitleme', '<div class="health-metric"><div class="health-ico">' + Ly.icon('user') + '</div><div style="flex:1;min-width:0"><div class="health-val truncate">' + Ly.esc(Ly.user && (Ly.user.displayName || Ly.user.email) || 'Misafir kullanıcı') + '</div><div class="health-lbl">' + (Ly.guestMode() ? 'Veriler yalnızca bu cihazda' : 'Cihazlar arası eşitleme açık') + '</div></div>' + (Ly.guestMode() ? '<button class="btn btn-sm" type="button" data-auth-open>Giriş yap</button>' : '<button class="btn btn-soft btn-sm" type="button" data-go="ayarlar" data-settings-tab="hesap">Hesap</button>') + '</div><div class="health-metric"><div class="health-ico">' + Ly.icon('cloud') + '</div><div style="flex:1"><div class="health-val">' + (navigator.onLine ? 'Bağlı' : 'Çevrimdışı') + '</div><div class="health-lbl">Senkron durumu</div></div><button class="btn btn-soft btn-sm" type="button" data-go="ayarlar" data-settings-tab="veri">Veri</button></div>', {}) +
        Ly.card('Sistem', '<div class="settings-section"><button class="nav-item" type="button" data-go="ayarlar">' + Ly.icon('settings') + '<span>Ayarlar ve tercihler</span>' + Ly.icon('chevron-right', 'icon-sm') + '</button><button class="nav-item" type="button" data-open-install>' + Ly.icon('download') + '<span>Uygulamayı kur</span>' + Ly.icon('chevron-right', 'icon-sm') + '</button><div class="field-hint mt-3">Lyrica v' + Ly.version + ' · Yerel öncelikli, çevrimdışı çalışır.</div></div>') +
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
  (S.aiChats || []).forEach(c => add('Sohbet', c.baslik || 'Sohbet', 'Ecoli AI ile konuşma', 'ai', c.id, 'sparkles'));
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
    if (x.route === 'ai') { Ly.openAI && Ly.openAI('', x.focus); return; }
    Ly.pendingFocus = x.focus || null;
    if (x.route === 'kaynaklar' || x.route === 'yanlislar' || x.route === 'analiz') Ly.pendingFocus = x.focus || null;
    Ly.navigate(x.route);
  }));
};
Ly.openQuickAdd = function () {
  const q = [
    { id: 'task', icon: 'check-circle', title: 'Görev', sub: 'Bugün için yapılacak' },
    { id: 'focus', icon: 'timer', title: 'Kronometre', sub: 'Zamanlayıcıyı başlat' },
    { id: 'source', icon: 'layers', title: 'Kaynak', sub: 'Video kampı / kitap' },
    { id: 'error', icon: 'alert', title: 'Hata', sub: 'Yanlış soru defteri' },
    { id: 'card', icon: 'cards', title: 'Kart', sub: 'Tekrar kartı' },
    { id: 'note', icon: 'note', title: 'Not', sub: 'Formül veya özet' },
    { id: 'exam', icon: 'chart', title: 'Deneme', sub: 'Netleri kaydet' },
    { id: 'ai', icon: 'sparkles', title: 'Ecoli AI', sub: 'Koçla konuş' }
  ];
  Ly.openSheet({
    title: 'Hızlı ekle',
    body: '<div class="quick-grid">' + q.map(x => '<button class="quick-action" type="button" data-quick="' + x.id + '"><span class="qi">' + Ly.icon(x.icon) + '</span><span><b>' + x.title + '</b><span>' + x.sub + '</span></span></button>').join('') + '</div>',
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
  if (id === 'focus') return Ly.navigate('kronometre');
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
    body: '<div class="settings-section"><div class="setting"><div class="setting-main"><div class="setting-title">Arama</div></div><div class="setting-control"><span class="kbd">Ctrl</span><span class="kbd">K</span></div></div><div class="setting"><div class="setting-main"><div class="setting-title">Ecoli AI’yu aç</div></div><div class="setting-control"><span class="kbd">Ctrl</span><span class="kbd">Shift</span><span class="kbd">A</span></div></div><div class="setting"><div class="setting-main"><div class="setting-title">Hızlı ekle</div></div><div class="setting-control"><span class="kbd">N</span></div></div><div class="setting"><div class="setting-main"><div class="setting-title">Kapat / geri</div></div><div class="setting-control"><span class="kbd">Esc</span></div></div></div>',
    foot: '<button class="btn btn-soft" type="button" data-sheet-close>Kapat</button>'
  });
};

Ly.renderMobileMenu = function () {
  const list = document.getElementById('mobileMenuList');
  if (!list) return;
  list.innerHTML = PAGE_DEFS.filter(p => p.id !== 'menü').map(p =>
    '<button class="menu-item" type="button" data-go="' + p.id + '"><span class="menu-icon">' + Ly.icon(p.icon) + '</span><span class="menu-label">' + Ly.esc(p.title) + '</span>' + Ly.icon('chevron-right', 'icon-sm') + '</button>'
  ).join('');
};

/* ---------- Kabuk ---------- */
Ly.initShell = function () {
  if (Ly.shellReady) return;
  Ly.shellReady = true;
  const side = document.getElementById('sideNav'), bottom = document.getElementById('bottomNavInner');
  if (side) side.innerHTML = Ly.navHtml(false);
  if (bottom) bottom.innerHTML = Ly.navHtml(true);
  Ly.hydrateIcons(document);
  Ly.renderMobileMenu();
  document.addEventListener('click', ev => {
    const go = ev.target.closest('[data-go]');
    if (go) { ev.preventDefault(); closeMobileMenu(); Ly.navigate(go.dataset.go); return; }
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
    if (ev.target.closest('[data-start-focus]')) { Ly.navigate('kronometre'); return; }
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
  const sideSettings = document.getElementById('sideSettings');
  if (sideSettings) sideSettings.addEventListener('click', () => { closeMobileMenu(); Ly.navigate('ayarlar'); });
  const menuBtn = document.getElementById('menuBtn');
  const mobileMenu = document.getElementById('mobileMenu');
  const menuClose = document.getElementById('menuCloseBtn');
  const closeMobileMenu = () => { if (mobileMenu) mobileMenu.classList.add('hide'); };
  if (menuBtn) menuBtn.addEventListener('click', () => { if (mobileMenu) mobileMenu.classList.remove('hide'); });
  if (menuClose) menuClose.addEventListener('click', closeMobileMenu);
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

})();