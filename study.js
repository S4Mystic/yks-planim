/* ==========================================================================
   LYRICA 4 · Analiz
   Grafikler, denemeler, konu ağacı ve hata defteri.
   ========================================================================== */
(function () {
'use strict';

/* ---------- Grafik ---------- */
Ly.cssVar = function (name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
};
Ly.drawLine = function (canvas, labels, series, opts) {
  if (!canvas) return;
  const o = opts || {};
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const rect = canvas.parentElement.getBoundingClientRect();
  const W = Math.max(280, rect.width || 600), H = Math.max(160, rect.height || 220);
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const pad = { l: 38, r: 12, t: 18, b: 30 };
  const usableW = W - pad.l - pad.r, usableH = H - pad.t - pad.b;
  const active = series.map(s => ({
    color: s.color || Ly.cssVar('--accent') || '#7c9cff',
    label: s.label || '', values: (s.values || []).map(v => v == null ? null : +v)
  }));
  let all = active.flatMap(s => s.values).filter(v => v != null && isFinite(v));
  if (!all.length) all = [0];
  let max = Math.max(...all, o.minMax || 0), min = Math.min(...all, 0);
  if (max === min) max = min + 10;
  if (o.percent) { max = 100; min = 0; }
  else {
    const range = max - min;
    max += range * .15;
    if (o.zeroBase !== false) min = 0;
    else min -= range * .1;
  }
  ctx.font = '10px Manrope, system-ui, sans-serif';
  ctx.strokeStyle = Ly.cssVar('--line') || 'rgba(255,255,255,.08)';
  ctx.fillStyle = Ly.cssVar('--muted') || '#8a93a8';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = pad.t + usableH - usableH * i / 4;
    ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(W - pad.r, y); ctx.stroke();
    const val = min + (max - min) * i / 4;
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.fillText(o.percent ? Math.round(val) + '%' : (Math.abs(val) >= 100 ? Math.round(val) : Math.round(val * 10) / 10), pad.l - 7, y);
  }
  const n = Math.max(labels.length, 1);
  const stepX = n > 1 ? usableW / (n - 1) : 0;
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  const labelEvery = Math.ceil(n / (W < 420 ? 4 : 7));
  labels.forEach((lab, i) => {
    if (i % labelEvery !== 0 && i !== n - 1) return;
    const x = pad.l + (n > 1 ? stepX * i : usableW / 2);
    ctx.fillText(String(lab).slice(0, 9), x, H - pad.b + 11);
  });
  active.forEach((s, si) => {
    const pts = s.values.map((v, i) => v == null ? null : ({ x: pad.l + (n > 1 ? stepX * i : usableW / 2), y: pad.t + usableH - (v - min) / (max - min) * usableH }));
    if (o.fill && si === 0) {
      const grad = ctx.createLinearGradient(0, pad.t, 0, H - pad.b);
      grad.addColorStop(0, s.color + '55'); grad.addColorStop(1, s.color + '00');
      ctx.fillStyle = grad; ctx.beginPath();
      let started = false;
      pts.forEach(p => { if (!p) return; if (!started) { ctx.moveTo(p.x, pad.t + usableH); ctx.lineTo(p.x, p.y); started = true; } else ctx.lineTo(p.x, p.y); });
      if (started) { const last = [...pts].reverse().find(Boolean); ctx.lineTo(last.x, pad.t + usableH); ctx.closePath(); ctx.fill(); }
    }
    ctx.strokeStyle = s.color; ctx.lineWidth = 2.4; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath(); let started = false;
    pts.forEach(p => { if (!p) { started = false; return; } if (!started) { ctx.moveTo(p.x, p.y); started = true; } else ctx.lineTo(p.x, p.y); });
    ctx.stroke();
    pts.forEach(p => { if (!p) return; ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fillStyle = s.color; ctx.fill(); ctx.strokeStyle = Ly.cssVar('--bg') || '#07090f'; ctx.lineWidth = 2; ctx.stroke(); });
  });
  if (active.length > 1) {
    let lx = pad.l;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.font = '9.5px Manrope, system-ui, sans-serif';
    active.forEach(s => {
      ctx.fillStyle = s.color; ctx.beginPath(); ctx.arc(lx + 4, pad.t - 7, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = Ly.cssVar('--muted') || '#8a93a8'; ctx.fillText(s.label, lx + 12, pad.t - 7);
      lx += 22 + ctx.measureText(s.label).width;
    });
  }
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', o.ariaLabel || 'Grafik');
};
Ly.drawBars = function (canvas, labels, series, opts) {
  if (!canvas) return;
  const o = opts || {}, dpr = Math.min(2, devicePixelRatio || 1);
  const rect = canvas.parentElement.getBoundingClientRect();
  const W = Math.max(260, rect.width || 500), H = Math.max(140, rect.height || 200);
  canvas.width = W * dpr; canvas.height = H * dpr; canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  const ctx = canvas.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
  const pad = { l: 32, r: 10, t: 14, b: 26 }, uw = W - pad.l - pad.r, uh = H - pad.t - pad.b;
  const colors = o.colors || [Ly.cssVar('--accent') || '#7c9cff', Ly.cssVar('--good') || '#5ee3b0'];
  const vals = series[0] || [];
  const max = Math.max(1, ...vals);
  const n = labels.length, slot = uw / Math.max(1, n), bw = Math.min(o.barWidth || 26, slot * .58);
  ctx.font = '10px Manrope, system-ui, sans-serif';
  ctx.strokeStyle = Ly.cssVar('--line') || 'rgba(255,255,255,.08)';
  ctx.fillStyle = Ly.cssVar('--muted') || '#8a93a8';
  for (let i = 0; i <= 3; i++) {
    const y = pad.t + uh - uh * i / 3;
    ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(W - pad.r, y); ctx.stroke();
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText(Math.round(max * i / 3), pad.l - 6, y);
  }
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  labels.forEach((lab, i) => {
    const x = pad.l + slot * i + slot / 2;
    const v = +vals[i] || 0;
    const h = v / max * uh;
    const grad = ctx.createLinearGradient(0, pad.t + uh - h, 0, pad.t + uh);
    grad.addColorStop(0, colors[0]); grad.addColorStop(1, colors[0] + '55');
    ctx.fillStyle = o.highlight === i ? colors[1] : grad;
    const r = Math.min(6, bw / 2);
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - bw / 2, pad.t + uh - h, bw, h, [r, r, 2, 2]) : ctx.rect(x - bw / 2, pad.t + uh - h, bw, h); ctx.fill();
    ctx.fillStyle = Ly.cssVar('--muted') || '#8a93a8'; ctx.fillText(String(lab).slice(0, 8), x, H - pad.b + 8);
  });
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', o.ariaLabel || 'Çubuk grafik');
};
Ly.toTrash = function (tur, etiket, data) {
  if (!Ly.state) return;
  const item = { id: Ly.uid(), tur, etiket: String(etiket || ''), veri: Ly.clone(data), ts: Date.now() };
  Ly.state.cop.push(item);
  if (data && data.id && Ly.addTombstone) Ly.addTombstone(data.id);
  const limit = Date.now() - 30 * 86400000;
  Ly.state.cop = Ly.state.cop.filter(x => (x.ts || 0) > limit).slice(-300);
  return item;
};
Ly.restoreTrash = function (id) {
  const i = Ly.state.cop.findIndex(x => x.id === id);
  if (i < 0) return;
  const t = Ly.state.cop[i];
  const map = { sinav: 'sinavlar', yanlis: 'yanlislar', kart: 'kartlar', not: 'notlar', video: 'videoNotlari', etkinlik: 'takvim', saglik: 'saglik', sohbet: 'aiChats', gorev: null };
  if (t.tur === 'gorev') {
    if (t.veri && t.veri.id) { Ly.state.elleGorevler[t.veri.id] = t.veri; Ly.rebuildTasks({ save: false }); }
  } else if (map[t.tur] && t.veri) {
    Ly.state[map[t.tur]].push(t.veri);
  }
  if (t.veri && t.veri.id) {
    // Geri yüklenen kayıt, eski silme kaydı yüzünden tekrar gizlenmesin.
    if (Ly.clearTombstone) Ly.clearTombstone(t.veri.id);
    t.veri.u = Ly.now();
  }
  Ly.state.cop.splice(i, 1);
  Ly.save(); Ly.renderPage();
  if (window.LySync && LySync.pushNow) LySync.pushNow();
  if (t.tur === 'sohbet' && typeof Ly.aiOnRemoteChange === 'function') Ly.aiOnRemoteChange();
  Ly.toast('Geri yüklendi', { type: 'good' });
};
Ly.purgeTrash = function (id) {
  Ly.state.cop = Ly.state.cop.filter(x => x.id !== id);
  Ly.save(); Ly.renderPage();
};
Ly.cleanTrash = function () {
  const limit = Date.now() - 30 * 86400000;
  const before = Ly.state.cop.length;
  Ly.state.cop = Ly.state.cop.filter(x => (x.ts || 0) > limit);
  Ly.save();
  Ly.toast((before - Ly.state.cop.length) + ' eski kayıt temizlendi');
};

/* ---------- Denemeler ---------- */
const TYT_DERSLER = ['Türkçe', 'Matematik', 'Geometri', 'Fizik', 'Kimya', 'Biyoloji', 'Tarih', 'Coğrafya', 'Felsefe', 'Din Kültürü'];
const AYT_SAY = ['Matematik', 'Geometri', 'Fizik', 'Kimya', 'Biyoloji'];
const AYT_EA = ['Matematik', 'Geometri', 'Edebiyat', 'Tarih', 'Coğrafya'];
const AYT_SOZ = ['Edebiyat', 'Tarih', 'Coğrafya', 'Felsefe', 'Din Kültürü'];
Ly.examSubjects = function (tur) {
  if (tur === 'TYT') return TYT_DERSLER;
  if (tur === 'AYT-SAY') return AYT_SAY;
  if (tur === 'AYT-EA') return AYT_EA;
  if (tur === 'AYT-SÖZ') return AYT_SOZ;
  return ['Matematik', 'Geometri', 'Fizik', 'Kimya', 'Biyoloji', 'Türkçe', 'Edebiyat', 'Tarih', 'Coğrafya', 'Felsefe'];
};
Ly.examTypeLabel = function (t) { return ({ 'TYT': 'TYT', 'AYT-SAY': 'AYT Sayısal', 'AYT-EA': 'AYT Eşit Ağırlık', 'AYT-SÖZ': 'AYT Sözel', 'BRANS': 'Branş' })[t] || t || 'Deneme'; };
Ly.examNet = function (e) {
  const dersler = e && e.dersler || {};
  let net = 0, dogru = 0, yanlis = 0;
  Object.values(dersler).forEach(v => {
    const d = +v.d || 0, y = +v.y || 0;
    dogru += d; yanlis += y; net += d - y / 4;
  });
  return { net: Math.round(net * 100) / 100, dogru, yanlis };
};
Ly.examTotalByType = function (tur) {
  return (Ly.state.sinavlar || []).filter(e => e.tur === tur || (tur === 'TYT' && e.tur === 'TYT') || (tur === 'AYT' && String(e.tur).startsWith('AYT'))).sort((a, b) => (a.tarih || '').localeCompare(b.tarih || ''));
};
Ly.latestExam = function (tur) {
  const list = Ly.state.sinavlar.filter(e => !tur || e.tur === tur || (tur === 'AYT' && String(e.tur).startsWith('AYT'))).sort((a, b) => (a.tarih || '').localeCompare(b.tarih || ''));
  return list[list.length - 1] || null;
};
Ly.openExamSheet = function (existing) {
  const e = existing || null;
  const tur = e && e.tur || 'TYT';
  const date = e && e.tarih || Ly.today();
  const name = e && e.ad || '';
  const allowed = Ly.examSubjects(tur);
  const rows = Ly.DERSLER.map(d => {
    const v = (e && e.dersler && e.dersler[d]) || {};
    return '<div class="subject-row" data-subject-row="' + Ly.esc(d) + '" style="' + (allowed.includes(d) ? '' : 'display:none') + '"><span class="sub-name">' + Ly.esc(d) + '</span><input type="number" min="0" max="100" inputmode="numeric" placeholder="D" aria-label="' + Ly.esc(d) + ' doğru" data-exam-d="' + Ly.esc(d) + '" value="' + Ly.esc(v.d || '') + '"><input type="number" min="0" max="100" inputmode="numeric" placeholder="Y" aria-label="' + Ly.esc(d) + ' yanlış" data-exam-y="' + Ly.esc(d) + '" value="' + Ly.esc(v.y || '') + '"><span class="text-xs muted">net</span><b class="text-sm" data-exam-net="' + Ly.esc(d) + '">—</b></div>';
  }).join('');
  Ly.openSheet({
    title: e ? 'Denemeyi düzenle' : 'Yeni deneme',
    wide: true,
    body: '<form id="examForm" class="stack">' +
      '<div class="grid grid-2"><div class="field"><label class="label" for="exDate">Tarih</label><input id="exDate" name="date" type="date" value="' + Ly.esc(date) + '" required></div>' +
      '<div class="field"><label class="label" for="exType">Sınav türü</label><select id="exType" name="type">' + [['TYT', 'TYT'], ['AYT-SAY', 'AYT Sayısal'], ['AYT-EA', 'AYT Eşit Ağırlık'], ['AYT-SÖZ', 'AYT Sözel'], ['BRANS', 'Branş denemesi']].map(x => '<option value="' + x[0] + '" ' + (x[0] === tur ? 'selected' : '') + '>' + x[1] + '</option>').join('') + '</select></div></div>' +
      '<div class="field"><label class="label" for="exName">Deneme adı</label><input id="exName" name="name" maxlength="90" placeholder="Örn. 3D Türkiye Geneli 4" value="' + Ly.esc(name) + '"></div>' +
      '<div class="card flush"><div class="between"><div><div class="card-title">Ders sonuçları</div><div class="card-sub">Doğru ve yanlış sayılarını gir. 4 yanlış 1 doğruyu götürür.</div></div><div class="badge" id="examNetPreview">0 net</div></div>' +
      '<div class="mt-3" style="display:grid;grid-template-columns:1fr 54px 54px 34px 38px;gap:4px;font-size:9px;color:var(--muted);text-transform:uppercase"><span>Ders</span><span>Doğru</span><span>Yanlış</span><span></span><span style="text-align:right">Net</span></div>' +
      rows + '</div>' +
      '<p class="field-hint">Boş bırakılan dersler 0 sayılır. Kaydettiğin denemeler analiz grafiğine ve zayıf konu önerilerine yansır.</p>' +
      '</form>',
    foot: '<button class="btn btn-soft" type="button" data-sheet-close>Vazgeç</button><button class="btn" type="submit" form="examForm">' + (e ? 'Kaydet' : 'Denemeyi ekle') + '</button>',
    onOpen(sheet) {
      const form = sheet.querySelector('#examForm');
      const recalc = () => {
        const selected = form.querySelector('#exType').value;
        const allow = Ly.examSubjects(selected);
        let total = 0;
        form.querySelectorAll('[data-subject-row]').forEach(row => {
          const d = row.dataset.subjectRow;
          row.style.display = allow.includes(d) ? '' : 'none';
          const dog = +row.querySelector('[data-exam-d]').value || 0;
          const yan = +row.querySelector('[data-exam-y]').value || 0;
          const net = dog - yan / 4;
          row.querySelector('[data-exam-net]').textContent = (Math.round(net * 100) / 100).toFixed(2).replace('.', ',');
          if (allow.includes(d)) total += net;
        });
        form.querySelector('#examNetPreview').textContent = (Math.round(total * 100) / 100).toFixed(2).replace('.', ',') + ' net';
      };
      form.querySelector('#exType').addEventListener('change', recalc);
      form.querySelectorAll('input[type=number]').forEach(i => i.addEventListener('input', recalc));
      recalc();
      form.addEventListener('submit', ev => {
        ev.preventDefault();
        const fd = new FormData(form);
        const selected = String(fd.get('type') || 'TYT');
        const allowedNow = Ly.examSubjects(selected);
        const dersler = {};
        form.querySelectorAll('[data-subject-row]').forEach(row => {
          const d = row.dataset.subjectRow;
          if (!allowedNow.includes(d)) return;
          const dog = Math.max(0, parseInt(row.querySelector('[data-exam-d]').value, 10) || 0);
          const yan = Math.max(0, parseInt(row.querySelector('[data-exam-y]').value, 10) || 0);
          if (dog || yan) dersler[d] = { d: dog, y: yan };
        });
        if (!Object.keys(dersler).length) return Ly.toast('En az bir dersin doğru/yanlış sayısını gir.', { type: 'bad' });
        const item = Object.assign({}, e || {}, {
          id: e && e.id || Ly.uid(), tarih: String(fd.get('date') || Ly.today()), tur: selected,
          ad: String(fd.get('name') || '').trim() || Ly.examTypeLabel(selected) + ' denemesi',
          dersler, u: Ly.now()
        });
        if (e) { const i = Ly.state.sinavlar.findIndex(x => x.id === e.id); if (i >= 0) Ly.state.sinavlar[i] = item; }
        else Ly.state.sinavlar.push(item);
        Ly.save(); Ly.closeSheet(); Ly.toast(e ? 'Deneme güncellendi' : 'Deneme kaydedildi', { type: 'good' }); Ly.renderPage();
      });
    }
  });
};
Ly.deleteExam = async function (id) {
  const i = Ly.state.sinavlar.findIndex(x => x.id === id);
  if (i < 0) return;
  const e = Ly.state.sinavlar[i];
  const ok = await Ly.confirm({ title: 'Denemeyi sil', message: '“' + e.ad + '” silinecek. 30 gün boyunca çöpten geri alabilirsin.', confirmText: 'Sil', danger: true });
  if (!ok) return;
  Ly.toTrash('sinav', e.ad, e);
  Ly.state.sinavlar.splice(i, 1); Ly.save();
  Ly.toast('Deneme çöp kutusuna taşındı', { undo() { Ly.restoreTrash(Ly.state.cop[Ly.state.cop.length - 1].id); }, type: 'bad' });
  Ly.renderPage();
};
Ly.subjectAverages = function (type) {
  const list = Ly.state.sinavlar.filter(e => !type || e.tur === type || (type === 'AYT' && String(e.tur).startsWith('AYT'))).slice().sort((a, b) => (a.tarih || '').localeCompare(b.tarih || '')).slice(-5);
  const map = {};
  list.forEach(e => Object.entries(e.dersler || {}).forEach(([d, v]) => {
    if (!map[d]) map[d] = { d: 0, y: 0, n: 0, net: 0 };
    map[d].d += +v.d || 0; map[d].y += +v.y || 0; map[d].n++; map[d].net += (+v.d || 0) - (+v.y || 0) / 4;
  }));
  return Object.entries(map).map(([ders, x]) => ({ ders, ...x, avg: x.n ? Math.round(x.net / x.n * 100) / 100 : 0 })).sort((a, b) => b.avg - a.avg);
};
Ly.weakTopics = function () {
  const out = [];
  const subjectScores = {};
  Ly.subjectAverages('TYT').concat(Ly.subjectAverages('AYT')).forEach(s => {
    if (!subjectScores[s.ders] || s.avg < subjectScores[s.ders]) subjectScores[s.ders] = s.avg;
  });
  const errs = {};
  (Ly.state.yanlislar || []).filter(e => !e.cozuldu).forEach(e => {
    const key = (e.ders || 'Diğer') + ' · ' + (e.konu || 'Genel');
    errs[key] = (errs[key] || 0) + 1;
  });
  Object.entries(errs).sort((a, b) => b[1] - a[1]).slice(0, 5).forEach(([k, n]) => out.push({ label: k, reason: n + ' açık hata', kind: 'hata', score: n * 3 }));
  Object.entries(Ly.state.konuTakip || {}).forEach(([key, v]) => {
    if (v === 1 || v === 0) {
      const parts = key.split('|');
      if (parts.length === 3) out.push({ label: parts[1] + ' · ' + parts[2], reason: v === 1 ? 'konu bitti, tekrar yok' : 'çalışılmadı', kind: 'konu', score: v === 1 ? 1 : 2 });
    }
  });
  const seen = new Set();
  return out.filter(x => { if (seen.has(x.label)) return false; seen.add(x.label); return true; }).sort((a, b) => b.score - a.score).slice(0, 8);
};
Ly.pages.analiz = Object.assign({}, Ly.pages.analiz, {
  render(S, params) {
    const type = params.tur || 'TYT';
    const filtered = S.sinavlar.filter(e => type === 'AYT' ? String(e.tur).startsWith('AYT') : e.tur === type).sort((a, b) => (a.tarih || '').localeCompare(b.tarih || ''));
    const latest = filtered[filtered.length - 1] || null;
    const net = latest ? Ly.examNet(latest) : { net: 0 };
    const prev = filtered[filtered.length - 2] ? Ly.examNet(filtered[filtered.length - 2]).net : null;
    const diff = prev != null ? Math.round((net.net - prev) * 100) / 100 : null;
    const target = type === 'TYT' ? +S.profil.tytHedef || 0 : +S.profil.aytHedef || 0;
    const avg = filtered.length ? Math.round(filtered.reduce((a, e) => a + Ly.examNet(e).net, 0) / filtered.length * 100) / 100 : 0;
    const best = filtered.length ? Math.max(...filtered.map(e => Ly.examNet(e).net)) : 0;
    const subjects = Ly.subjectAverages(type);
    const weak = Ly.weakTopics();
    const last10 = filtered.slice(-10);
    return '<div class="page-head"><div><div class="page-title">Deneme Analizi</div><div class="page-sub">' + filtered.length + ' deneme · ortalama ' + avg + ' net · en iyi ' + best + '</div></div>' +
      '<div class="actions"><button class="btn btn-soft btn-sm" type="button" data-weekly-report>' + Ly.icon('sparkles', 'icon-sm') + 'Haftalık koç raporu</button><button class="btn btn-sm" type="button" data-new-exam>' + Ly.icon('plus', 'icon-sm') + 'Deneme ekle</button></div></div>' +
      '<div class="tabs"><button class="' + (type === 'TYT' ? 'active' : '') + '" type="button" data-route-go="analiz?tur=TYT">TYT</button><button class="' + (type === 'AYT' ? 'active' : '') + '" type="button" data-route-go="analiz?tur=AYT">AYT</button><button class="' + (type === 'Tümü' ? 'active' : '') + '" type="button" data-route-go="analiz?tur=Tümü">Tümü</button></div>' +
      '<div class="grid grid-4 mt-4">' +
        '<div class="card"><div class="stat-lbl">Son ' + (type === 'AYT' ? 'AYT' : type) + ' neti</div><div class="stat-num mt-1">' + (latest ? net.net : '—') + '</div>' + (diff != null ? '<div class="text-xs mt-2 ' + (diff >= 0 ? 'text-good' : 'text-bad') + '">' + (diff >= 0 ? '▲ +' : '▼ ') + diff + ' net</div>' : '<div class="card-sub mt-2">ilk deneme</div>') + '</div>' +
        '<div class="card"><div class="stat-lbl">Hedef</div><div class="stat-num mt-1">' + (target || '—') + '</div><div class="card-sub mt-2">' + (target ? (target - (latest ? net.net : 0) > 0 ? (Math.round((target - net.net) * 100) / 100) + ' net kaldı' : 'hedefin üstündesin') : 'hedef belirle') + '</div><div class="bar mt-3"><i style="width:' + (target ? Math.min(100, Math.round((latest ? net.net : 0) / target * 100)) : 0) + '%"></i></div></div>' +
        '<div class="card"><div class="stat-lbl">En iyi</div><div class="stat-num mt-1">' + best + '</div><div class="card-sub mt-2">son ' + filtered.length + ' deneme</div></div>' +
        '<div class="card"><div class="stat-lbl">Doğru / yanlış</div><div class="stat-num mt-1">' + (latest ? Ly.examNet(latest).dogru + '<span class="text-sm muted"> / ' + Ly.examNet(latest).yanlis + '</span>' : '—') + '</div><div class="card-sub mt-2">son deneme</div></div>' +
      '</div>' +
      '<div class="grid mt-4" style="grid-template-columns:minmax(0,1.5fr) minmax(0,1fr)">' +
        Ly.card('Net gelişimi', last10.length ? '<div class="chart-wrap"><canvas id="examChart"></canvas></div><div class="legend"><span><i style="background:var(--accent)"></i>Net</span><span>Son ' + last10.length + ' deneme</span></div>' : Ly.empty('chart', 'Grafik için deneme yok', 'İlk denemeni ekle; net gelişimini burada takip et.', '<button class="btn btn-sm" type="button" data-new-exam>Deneme ekle</button>'), { right: latest ? '<span class="badge">' + Ly.esc(latest.ad) + '</span>' : '' }) +
        Ly.card('Ders ortalamaları', subjects.length ? '<div class="table-wrap"><table><thead><tr><th>Ders</th><th class="table-num">Doğru</th><th class="table-num">Yanlış</th><th class="table-num">Net ort.</th></tr></thead><tbody>' + subjects.map(s => '<tr><td>' + Ly.esc(s.ders) + '</td><td class="table-num">' + s.d + '</td><td class="table-num">' + s.y + '</td><td class="table-num"><b class="' + (s.avg >= 10 ? 'text-good' : s.avg < 5 ? 'text-bad' : '') + '">' + s.avg + '</b></td></tr>').join('') + '</tbody></table></div><div class="field-hint mt-2">Son 5 denemenin ortalaması.</div>' : '<div class="field-hint">Ders bazında veri henüz yok.</div>') +
      '</div>' +
      '<div class="grid grid-2 mt-4">' +
        Ly.card('Denemeler', filtered.length ? '<div>' + filtered.slice().reverse().map(e => {
          const en = Ly.examNet(e);
          const ok = e.tur === 'TYT' ? +S.profil.tytHedef : +S.profil.aytHedef;
          return '<div class="exam-row" data-focus="' + Ly.esc(e.id) + '"><div class="exam-date" style="width:auto;min-width:48px;padding:4px"><b>' + Ly.esc(e.tarih.slice(8, 10)) + '</b><span>' + Ly.esc(AY_ADLARI[+e.tarih.slice(5, 7) - 1].slice(0, 3)) + '</span></div><button class="exam-main" type="button" data-edit-exam="' + Ly.esc(e.id) + '" style="background:none;text-align:left"><div class="exam-name">' + Ly.esc(e.ad) + '</div><div class="exam-meta">' + Ly.esc(Ly.examTypeLabel(e.tur)) + ' · ' + en.dogru + 'D ' + en.yanlis + 'Y' + (ok ? ' · hedef ' + ok : '') + '</div></button><div class="exam-net"><b class="' + (en.net >= ok && ok ? 'text-good' : '') + '">' + en.net + '</b><span>net</span></div><button class="task-more" type="button" data-delete-exam="' + Ly.esc(e.id) + '" aria-label="Denemeyi sil">' + Ly.icon('trash', 'icon-sm') + '</button></div>';
        }).join('') + '</div>' : Ly.empty('chart', 'Henüz deneme yok', 'Netlerini düzenli kaydet; zayıf dersler ve gelişim görünür olsun.', '<button class="btn btn-sm" type="button" data-new-exam>İlk denemeyi ekle</button>')) +
        Ly.card('Zayıf noktalar', weak.length ? '<div class="stack" style="gap:8px">' + weak.slice(0, 6).map(w => '<div class="health-metric"><div class="health-ico" style="background:rgba(var(--bad-rgb),.1);color:var(--bad)">' + Ly.icon(w.kind === 'hata' ? 'alert' : 'book-open', 'icon-sm') + '</div><div style="flex:1;min-width:0"><div class="text-sm" style="font-weight:700">' + Ly.esc(w.label) + '</div><div class="health-lbl">' + Ly.esc(w.reason) + '</div></div><button class="btn btn-ghost btn-sm" type="button" data-open-ai="' + Ly.esc(w.label + ' konusunu bana kısa ve net anlat; 5 dakikalık tekrar planı ver.') + '">Çalış</button></div>').join('') + '</div>' : '<div class="field-hint">Hata ve konu takibi ekledikçe burada kişisel öneriler oluşur.</div><button class="btn btn-soft btn-sm mt-3" type="button" data-go="yanlislar">Hata defterine git</button>') +
      '</div>';
  },
  mount(view) {
    const canvas = view.querySelector('#examChart');
    if (canvas) {
      const type = Ly.params.tur || 'TYT';
      const list = Ly.state.sinavlar.filter(e => type === 'Tümü' || (type === 'AYT' ? String(e.tur).startsWith('AYT') : e.tur === type)).sort((a, b) => (a.tarih || '').localeCompare(b.tarih || '')).slice(-10);
      requestAnimationFrame(() => Ly.drawLine(canvas, list.map(e => e.tarih.slice(5).replace('-', '/')), [{ label: 'Net', values: list.map(e => Ly.examNet(e).net) }], { fill: true, minMax: 10, ariaLabel: 'Deneme net gelişim grafiği' }));
      const redraw = () => Ly.drawLine(canvas, list.map(e => e.tarih.slice(5).replace('-', '/')), [{ label: 'Net', values: list.map(e => Ly.examNet(e).net) }], { fill: true, minMax: 10, ariaLabel: 'Deneme net gelişim grafiği' });
      let t; window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(redraw, 180); });
    }
    view.querySelectorAll('[data-new-exam]').forEach(b => b.addEventListener('click', () => Ly.openExamSheet()));
    view.querySelectorAll('[data-edit-exam]').forEach(b => b.addEventListener('click', () => { const e = Ly.state.sinavlar.find(x => x.id === b.dataset.editExam); if (e) Ly.openExamSheet(e); }));
    view.querySelectorAll('[data-delete-exam]').forEach(b => b.addEventListener('click', () => Ly.deleteExam(b.dataset.deleteExam)));
    view.querySelectorAll('[data-weekly-report]').forEach(b => b.addEventListener('click', () => {
      if (Ly.openAI) Ly.openAI('Son 7 günümün haftalık koç raporunu çıkar. Netlerim, tamamladığım görevler, odak sürem, uyku/mood durumum ve açık hatalarımı birlikte değerlendir. 3 güçlü yön, 3 gelişim alanı ve gelecek hafta için madde madde plan ver.');
    }));
  }
});

/* ---------- Konu takibi ---------- */
const MUF = [
  ['TYT', 'Türkçe', 'Sözcükte Anlam|Cümlede Anlam|Paragraf|Ses Bilgisi|Yazım Kuralları|Noktalama İşaretleri|Sözcük Türleri|Fiiller|Cümlenin Ögeleri'],
  ['TYT', 'Matematik', 'Temel Kavramlar|Sayı Basamakları|EBOB-EKOK|Rasyonel Sayılar|Basit Eşitsizlikler|Mutlak Değer|Üslü Sayılar|Köklü Sayılar|Çarpanlara Ayırma|Problemler|Kümeler|Fonksiyonlar|Olasılık'],
  ['TYT', 'Geometri', 'Doğruda Açılar|Üçgende Açılar|Özel Üçgenler|Üçgende Alan ve Benzerlik|Dörtgenler|Çember ve Daire|Analitik Geometri|Katı Cisimler'],
  ['TYT', 'Fizik', 'Madde ve Özellikleri|Hareket ve Kuvvet|İş-Güç-Enerji|Isı ve Sıcaklık|Basınç|Kaldırma Kuvveti|Elektrik|Manyetizma|Dalgalar|Optik'],
  ['TYT', 'Kimya', 'Kimya Bilimi|Atom ve Periyodik Sistem|Kimyasal Türler|Maddenin Halleri|Mol Kavramı|Kimyasal Hesaplamalar|Karışımlar|Asitler-Bazlar-Tuzlar'],
  ['TYT', 'Biyoloji', 'Canlıların Ortak Özellikleri|Temel Bileşenler|Hücre|Madde Geçişleri|Sınıflandırma|Bölünmeler|Kalıtım|Ekoloji'],
  ['AYT', 'Matematik', 'Polinomlar|İkinci Dereceden Denklemler|Karmaşık Sayılar|Parabol|Logaritma|Diziler|Trigonometri|Limit|Türev|İntegral'],
  ['AYT', 'Fizik', 'Bağıl Hareket|Newton Yasaları|Momentum|Denge|Elektrik Alan|Manyetizma|Çembersel Hareket|Basit Harmonik|Modern Fizik'],
  ['AYT', 'Kimya', 'Modern Atom Teorisi|Gazlar|Sıvı Çözeltiler|Entalpi|Hız|Denge|Asit-Baz Dengesi|Elektrokimya|Organik Kimya'],
  ['AYT', 'Biyoloji', 'Sinir Sistemi|Endokrin|Duyu Organları|Destek-Hareket|Sindirim|Dolaşım|Solunum|Üreme|Genden Proteine|Fotosentez|Solunum']
].map(m => ({ tur: m[0], ders: m[1], konular: m[2].split('|') }));
Ly.muf = MUF;
Ly.konuKey = function (m, k) { return m.tur + '|' + m.ders + '|' + k; };
Ly.konuDurum = function (key) { return +(Ly.state.konuTakip[key] || 0); };
Ly.konuSay = function (m) {
  const s = [0, 0, 0];
  m.konular.forEach(k => s[Ly.konuDurum(Ly.konuKey(m, k))]++);
  return s;
};
Ly.konuPct = function (m) {
  const s = Ly.konuSay(m);
  return m.konular.length ? Math.round((s[2] + s[1] * .5) / m.konular.length * 100) : 0;
};
Ly.konuOverall = function (tur) {
  const list = MUF.filter(m => !tur || m.tur === tur);
  let p = 0, n = 0;
  list.forEach(m => { const s = Ly.konuSay(m); p += s[2] + s[1] * .5; n += m.konular.length; });
  return n ? Math.round(p / n * 100) : 0;
};
Ly.pages.konular = Object.assign({}, Ly.pages.konular, {
  render(S, params) {
    const tur = params.tur === 'AYT' ? 'AYT' : 'TYT';
    const list = MUF.filter(m => m.tur === tur);
    const overall = Ly.konuOverall(tur);
    const all = MUF.flatMap(m => m.konular);
    const bitti = MUF.flatMap(m => m.konular.map(k => Ly.konuDurum(Ly.konuKey(m, k)))).filter(x => x === 1).length;
    const tamam = MUF.flatMap(m => m.konular.map(k => Ly.konuDurum(Ly.konuKey(m, k)))).filter(x => x === 2).length;
    return '<div class="page-head"><div><div class="page-title">Konu Takibi</div><div class="page-sub">' + all.length + ' konu · ' + bitti + ' bitti · ' + tamam + ' tekrar tamam</div></div><div class="actions"><button class="btn btn-soft btn-sm" type="button" data-open-ai="Konu takip durumuma göre bu hafta hangi konulara öncelik vermeliyim?">' + Ly.icon('sparkles', 'icon-sm') + 'Koça sor</button></div></div>' +
      '<div class="tabs"><button class="' + (tur === 'TYT' ? 'active' : '') + '" type="button" data-route-go="konular?tur=TYT">TYT</button><button class="' + (tur === 'AYT' ? 'active' : '') + '" type="button" data-route-go="konular?tur=AYT">AYT</button></div>' +
      '<div class="card mt-4"><div class="between wrap"><div><div class="card-sub">' + tur + ' genel ilerleme</div><div class="stat-num mt-1" id="konuOverall">%' + overall + '</div></div>' + Ly.ring(overall, '%' + overall, 'tamamlandı', 108) + '<div class="row wrap" style="gap:14px"><span class="badge neutral">0 · Çalışılmadı</span><span class="badge warn">1 · Konu bitti</span><span class="badge good">2 · Tekrar + soru</span></div></div><div class="bar mt-4"><i id="konuOverallBar" style="width:' + overall + '%"></i></div><p class="field-hint mt-3">Bir konuya tıklayarak durumunu değiştir: çalışılmadı → konu bitti → tekrar/soru tamam. Amaç her konuyu en az 2. seviyeye taşımak.</p></div>' +
      '<div class="grid mt-4" style="grid-template-columns:repeat(auto-fit,minmax(280px,1fr))">' + list.map((m, idx) => {
        const s = Ly.konuSay(m), pct = Ly.konuPct(m);
        return '<details class="card topic-group" ' + (idx < 3 ? 'open' : '') + ' data-konu-group="' + Ly.esc(m.ders) + '"><summary class="topic-head" style="cursor:pointer;list-style:none"><div style="flex:1"><div class="topic-name">' + Ly.esc(m.ders) + '</div><div class="card-sub">' + s[0] + ' çalışılmadı · ' + s[1] + ' bitti · ' + s[2] + ' tamam</div></div><div style="display:flex;align-items:center;gap:8px"><div class="topic-progress"><i data-konu-bar style="width:' + pct + '%"></i></div><b class="text-sm" data-konu-pct>%' + pct + '</b>' + Ly.icon('chevron-down', 'icon-sm') + '</div></summary><div class="mt-2">' + m.konular.map(k => {
          const key = Ly.konuKey(m, k), d = Ly.konuDurum(key);
          return '<div class="topic-row" data-focus="' + Ly.esc(key) + '"><span class="topic-row-name">' + Ly.esc(k) + '</span><button class="status-btn s' + d + '" type="button" data-konu="' + Ly.esc(key) + '" data-konu-group="' + Ly.esc(m.ders) + '">' + ['Çalışılmadı', 'Konu bitti', 'Tekrar ✓'][d] + '</button></div>';
        }).join('') + '</div></details>';
      }).join('') + '</div>' +
      '<div class="grid grid-2 mt-4">' + Ly.card('Zayıf konular', '<p class="field-hint">Henüz 2. seviyeye gelmemiş konulara çalış. Konu bitti diye işaretlemek yeterli değil; soru ve tekrarla pekiştir.</p><div class="mt-3">' + (() => {
        const weak = [];
        MUF.forEach(m => m.konular.forEach(k => { const d = Ly.konuDurum(Ly.konuKey(m, k)); if (d < 2) weak.push({ m, k, d }); }));
        return '<div class="chips">' + weak.slice(0, 12).map(w => '<span class="pill">' + Ly.esc(w.m.ders) + ' · ' + Ly.esc(w.k) + '</span>').join('') + (weak.length > 12 ? '<span class="pill">+' + (weak.length - 12) + ' konu</span>' : '') + '</div>';
      })() + '</div>') +
      Ly.card('Çalışma önerisi', '<div class="stack" style="gap:8px"><div class="install-guide"><b>1</b><div>Her gün 1 konu ilerlet; yeni konuya geçmeden önceki konunun 10 sorusunu çöz.</div></div><div class="install-guide"><b>2</b><div>Konu bitti işaretlediğin dersi 3 gün sonra tekrar et.</div></div><div class="install-guide"><b>3</b><div>Hata defterindeki aynı konu başlıklarını haftalık gözden geçir.</div></div></div>') + '</div>';
  },
  mount(view) {
    const refresh = () => {
      const overall = Ly.konuOverall(Ly.params.tur === 'AYT' ? 'AYT' : 'TYT');
      const o = view.querySelector('#konuOverall'), b = view.querySelector('#konuOverallBar');
      if (o) o.textContent = '%' + overall;
      if (b) b.style.width = overall + '%';
    };
    view.querySelectorAll('[data-konu]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.konu;
        const n = ((+Ly.state.konuTakip[key] || 0) + 1) % 3;
        if (n) Ly.state.konuTakip[key] = n; else delete Ly.state.konuTakip[key];
        Ly.state.konuTakipU = Ly.now();
        btn.className = 'status-btn s' + n;
        btn.textContent = ['Çalışılmadı', 'Konu bitti', 'Tekrar ✓'][n];
        const group = btn.closest('[data-konu-group]');
        if (group) {
          const ders = group.dataset.konuGroup;
          const m = MUF.find(x => x.ders === ders && x.tur === (Ly.params.tur === 'AYT' ? 'AYT' : 'TYT'));
          if (m) {
            const p = Ly.konuPct(m), s = Ly.konuSay(m);
            group.querySelector('[data-konu-bar]').style.width = p + '%';
            group.querySelector('[data-konu-pct]').textContent = '%' + p;
            const sub = group.querySelector('.card-sub');
            if (sub) sub.textContent = s[0] + ' çalışılmadı · ' + s[1] + ' bitti · ' + s[2] + ' tamam';
          }
        }
        refresh(); Ly.save();
      });
    });
  }
});

/* ---------- Hata defteri ---------- */
Ly.imgSrc = function (s) {
  if (!s) return '';
  if (/^data:image\//i.test(s)) return s;
  return Ly.safeUrl(s);
};
Ly.openErrorSheet = function (existing) {
  const e = existing || null;
  let picked = e ? { id: e.fotoId || '', thumb: e.fotoThumb || '', legacy: e.fotoUrl || '' } : null;
  let saving = false;
  Ly.openSheet({
    title: e ? 'Hatayı düzenle' : 'Yeni hata',
    body: '<form id="errorForm" class="stack">' +
      '<div class="grid grid-2"><div class="field"><label class="label" for="erLesson">Ders</label><select id="erLesson" name="lesson">' + Ly.DERSLER.map(d => '<option ' + (e && e.ders === d ? 'selected' : '') + '>' + Ly.esc(d) + '</option>').join('') + '</select></div>' +
      '<div class="field"><label class="label" for="erTopic">Konu</label><input id="erTopic" name="topic" maxlength="90" placeholder="Örn. Türev" value="' + Ly.esc(e && e.konu || '') + '"></div></div>' +
      '<div class="field"><label class="label" for="erNote">Ne yanlış gitti? / çözüm notu</label><textarea id="erNote" name="note" maxlength="1200" placeholder="Hatanın sebebi, doğru çözüm yolu, dikkat edilecek nokta…" required>' + Ly.esc(e && e.soruNotu || '') + '</textarea></div>' +
      '<div class="field"><span class="label">Fotoğraf <span class="muted">(isteğe bağlı)</span></span><input id="erPhoto" type="file" accept="image/*" capture="environment" class="input" style="padding:9px"><div class="field-hint">Fotoğraf 1600 px sınırında sıkıştırılır, cihazda saklanır; eşitlemede yalnızca küçük önizleme gider.</div><div id="erPreview"></div></div>' +
      '<div class="setting"><div class="setting-main"><div class="setting-title">Çözüldü</div><div class="setting-desc">Bu hatayı tekrar çözdün mü?</div></div><div class="setting-control"><label class="switch"><input type="checkbox" id="erSolved" ' + (e && e.cozuldu ? 'checked' : '') + '><i></i></label></div></div>' +
      '</form>',
    foot: '<button class="btn btn-soft" type="button" data-sheet-close>Vazgeç</button><button class="btn" type="submit" form="errorForm" id="erSave">' + (e ? 'Kaydet' : 'Hata ekle') + '</button>',
    onOpen(sheet) {
      const preview = sheet.querySelector('#erPreview');
      const drawPreview = src => {
        if (!src) { preview.innerHTML = ''; return; }
        preview.innerHTML = '<img class="preview-img" src="' + Ly.esc(src) + '" alt="Hata fotoğrafı önizleme">';
      };
      if (picked) drawPreview(picked.thumb || picked.legacy);
      sheet.querySelector('#erPhoto').addEventListener('change', async ev => {
        const file = ev.target.files && ev.target.files[0];
        if (!file) return;
        preview.innerHTML = '<div class="field-hint mt-2">Fotoğraf hazırlanıyor…</div>';
        try {
          const out = await Ly.saveExamPhoto(file);
          picked = { id: out.id, thumb: out.thumb, legacy: '' };
          drawPreview(out.thumb);
        } catch (err) { preview.innerHTML = ''; Ly.toast(err.message || 'Fotoğraf yüklenemedi', { type: 'bad' }); }
      });
      sheet.querySelector('#errorForm').addEventListener('submit', ev => {
        ev.preventDefault();
        if (saving) return;
        const fd = new FormData(ev.target);
        const note = String(fd.get('note') || '').trim();
        if (!note) return Ly.toast('Çözüm notunu yaz.', { type: 'bad' });
        saving = true;
        const item = Object.assign({}, e || {}, {
          id: e && e.id || Ly.uid(), tarih: e && e.tarih || Ly.today(), ders: String(fd.get('lesson') || 'Diğer'),
          konu: String(fd.get('topic') || '').trim(), soruNotu: note,
          cozuldu: sheet.querySelector('#erSolved').checked, u: Ly.now(),
          fotoId: picked && picked.id || '', fotoThumb: picked && picked.thumb || '',
          fotoUrl: picked && picked.legacy || (picked && !picked.id ? picked.thumb : '')
        });
        if (e) { const i = Ly.state.yanlislar.findIndex(x => x.id === e.id); if (i >= 0) Ly.state.yanlislar[i] = item; }
        else Ly.state.yanlislar.push(item);
        Ly.save(); Ly.closeSheet(); Ly.toast(e ? 'Hata güncellendi' : 'Hata defterine eklendi', { type: 'good' }); Ly.renderPage();
      });
    }
  });
};
Ly.deleteError = async function (id) {
  const i = Ly.state.yanlislar.findIndex(x => x.id === id);
  if (i < 0) return;
  const e = Ly.state.yanlislar[i];
  const ok = await Ly.confirm({ title: 'Hatayı sil', message: 'Bu kayıt çöp kutusuna taşınacak. 30 gün içinde geri alabilirsin.', confirmText: 'Sil', danger: true });
  if (!ok) return;
  Ly.toTrash('yanlis', (e.ders || '') + ' · ' + (e.konu || e.soruNotu || ''), e);
  Ly.state.yanlislar.splice(i, 1); Ly.save();
  Ly.toast('Hata çöp kutusuna taşındı', { undo() { const t = Ly.state.cop[Ly.state.cop.length - 1]; if (t) Ly.restoreTrash(t.id); }, type: 'bad' });
  Ly.renderPage();
};
Ly.pages.yanlislar = Object.assign({}, Ly.pages.yanlislar, {
  render(S, params) {
    const durum = params.durum === 'cozulen' ? 'cozulen' : 'acik';
    const all = (S.yanlislar || []).filter(e => e.s !== 1);
    const acik = all.filter(e => !e.cozuldu), cozulen = all.filter(e => e.cozuldu);
    const list = (durum === 'acik' ? acik : cozulen).slice().sort((a, b) => (b.u || 0) - (a.u || 0));
    const bySubject = {};
    acik.forEach(e => bySubject[e.ders || 'Diğer'] = (bySubject[e.ders || 'Diğer'] || 0) + 1);
    return '<div class="page-head"><div><div class="page-title">Hata Defteri</div><div class="page-sub">' + acik.length + ' açık hata · ' + cozulen.length + ' çözülen</div></div><div class="actions"><button class="btn btn-sm" type="button" data-new-error>' + Ly.icon('plus', 'icon-sm') + 'Hata ekle</button></div></div>' +
      '<div class="tabs"><button class="' + (durum === 'acik' ? 'active' : '') + '" type="button" data-route-go="yanlislar?durum=acik">Açık · ' + acik.length + '</button><button class="' + (durum === 'cozulen' ? 'active' : '') + '" type="button" data-route-go="yanlislar?durum=cozulen">Çözülen · ' + cozulen.length + '</button></div>' +
      '<div class="grid grid-4 mt-4">' +
        '<div class="card"><div class="stat-lbl">Açık hata</div><div class="stat-num mt-1">' + acik.length + '</div><div class="card-sub mt-2">çözülmeyi bekliyor</div></div>' +
        '<div class="card"><div class="stat-lbl">Bu hafta</div><div class="stat-num mt-1">' + all.filter(e => (e.tarih || '') >= Ly.startOfWeek(Ly.today())).length + '</div><div class="card-sub mt-2">eklenen kayıt</div></div>' +
        '<div class="card"><div class="stat-lbl">Çözüm oranı</div><div class="stat-num mt-1">' + (all.length ? Math.round(cozulen.length / all.length * 100) : 0) + '<span class="text-sm muted">%</span></div><div class="bar mt-3"><i style="width:' + (all.length ? Math.round(cozulen.length / all.length * 100) : 0) + '%"></i></div></div>' +
        '<div class="card"><div class="stat-lbl">En çok hata</div><div class="stat-num mt-1" style="font-size:17px">' + Ly.esc(Object.entries(bySubject).sort((a, b) => b[1] - a[1])[0]?.[0] || '—') + '</div><div class="card-sub mt-2">ders bazında</div></div>' +
      '</div>' +
      (list.length ? '<div class="grid grid-2 mt-4">' + list.map(e => {
        const pic = e.fotoThumb || e.fotoUrl;
        return '<article class="card error-card" data-focus="' + Ly.esc(e.id) + '">' +
          '<div class="between"><div><span class="badge ' + (e.cozuldu ? 'good' : 'warn') + '">' + (e.cozuldu ? 'çözüldü' : 'açık') + '</span></div><span class="text-xs muted">' + Ly.esc(Ly.fmtShort(e.tarih)) + '</span></div>' +
          '<div class="source-title mt-3">' + Ly.esc(e.ders || 'Ders') + ' · ' + Ly.esc(e.konu || 'Genel') + '</div>' +
          '<p class="note-preview" style="margin-top:6px;white-space:pre-wrap;display:block">' + Ly.esc(e.soruNotu || '') + '</p>' +
          (pic ? '<img class="error-thumb" src="' + Ly.esc(Ly.imgSrc(pic)) + '" alt="' + Ly.esc((e.ders || '') + ' ' + (e.konu || '') + ' fotoğrafı') + '" loading="lazy" data-error-photo="' + Ly.esc(e.id) + '">' : '') +
          '<div class="error-meta">' + (e.kaynak ? '<span class="tag">' + Ly.esc(e.kaynak) + '</span>' : '') + '<span class="tag">' + Ly.esc(Ly.relativeDay(e.tarih)) + '</span></div>' +
          '<div class="source-actions">' +
            '<button class="btn btn-soft btn-sm" type="button" data-toggle-error="' + Ly.esc(e.id) + '">' + Ly.icon(e.cozuldu ? 'rotate' : 'check', 'icon-sm') + (e.cozuldu ? 'Tekrar aç' : 'Çözüldü') + '</button>' +
            '<button class="btn btn-ghost btn-sm" type="button" data-edit-error="' + Ly.esc(e.id) + '">' + Ly.icon('edit', 'icon-sm') + 'Düzenle</button>' +
            '<button class="btn btn-ghost btn-sm" type="button" data-open-ai="' + Ly.esc('Şu hatamı pedagojik olarak analiz et: ' + (e.ders || '') + ' / ' + (e.konu || '') + '. Notum: ' + (e.soruNotu || '') + '. Benzer 3 soru tipi ve 10 dakikalık çalışma önerisi ver.') + '">' + Ly.icon('sparkles', 'icon-sm') + 'Eko</button>' +
            '<button class="btn btn-ghost btn-sm" type="button" data-delete-error="' + Ly.esc(e.id) + '" aria-label="Sil">' + Ly.icon('trash', 'icon-sm') + '</button>' +
          '</div></article>';
      }).join('') + '</div>' : Ly.empty('alert', durum === 'acik' ? 'Açık hata yok' : 'Çözülen kayıt yok', durum === 'acik' ? 'Yanlış soruları kaydetmek, aynı hatayı tekrar yapma ihtimalini ciddi biçimde azaltır. Fotoğrafla hızlıca ekle.' : 'Çözdüğün hatalar burada arşivlenir.', '<button class="btn btn-sm" type="button" data-new-error>Hata ekle</button>')) +
      '<div class="grid grid-2 mt-4">' + Ly.card('Hata defteri ritüeli', '<div class="install-guide"><b>1</b><div>Her denemeden sonra yanlışlarını aynı gün fotoğrafla ekle.</div></div><div class="install-guide"><b>2</b><div>Hatanın nedenini yaz: bilgi eksikliği mi, dikkatsizlik mi, yanlış okuma mı?</div></div><div class="install-guide"><b>3</b><div>48 saat sonra tekrar çöz; çözünce “çözüldü” işaretle.</div></div>') +
      Ly.card('Zayıf konularla bağlantı', '<p class="field-hint">Aynı derste biriken hatalar, zayıf konu önerilerine yansır. Haftalık koç raporunda bu kayıtlar birlikte değerlendirilir.</p><div class="row wrap mt-3">' + Object.entries(bySubject).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([d, n]) => '<span class="pill">' + Ly.esc(d) + ' · ' + n + '</span>').join('') + '</div>') + '</div>';
  },
  mount(view) {
    view.querySelectorAll('[data-new-error]').forEach(b => b.addEventListener('click', () => Ly.openErrorSheet()));
    view.querySelectorAll('[data-edit-error]').forEach(b => b.addEventListener('click', () => { const e = Ly.state.yanlislar.find(x => x.id === b.dataset.editError); if (e) Ly.openErrorSheet(e); }));
    view.querySelectorAll('[data-delete-error]').forEach(b => b.addEventListener('click', () => Ly.deleteError(b.dataset.deleteError)));
    view.querySelectorAll('[data-toggle-error]').forEach(b => b.addEventListener('click', () => {
      const e = Ly.state.yanlislar.find(x => x.id === b.dataset.toggleError);
      if (!e) return;
      e.cozuldu = !e.cozuldu; e.u = Ly.now(); Ly.save();
      if (e.cozuldu) Ly.confetti(e.id);
      Ly.renderPage();
    }));
    view.querySelectorAll('[data-error-photo]').forEach(img => {
      img.addEventListener('click', async () => {
        const e = Ly.state.yanlislar.find(x => x.id === img.dataset.errorPhoto);
        if (!e) return;
        const src = await Ly.photoSrc(e.fotoId, e.fotoThumb || e.fotoUrl);
        if (src) Ly.openLightbox(src, e.konu || 'Hata fotoğrafı');
      });
    });
  }
});

/* ==========================================================================
   LYRICA 4 · Üretim ve yaşam
   Kartlar, notlar, video notları, takvim, sağlık ve hedef paneli.
   ========================================================================== */
'use strict';

/* ---------- Ortak zengin metin ---------- */
Ly.escapeMd = Ly.esc;
Ly.renderRich = function (text) {
  const raw = String(text == null ? '' : text);
  if (!raw) return '';
  const parts = raw.split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\))/g);
  return parts.map(seg => {
    if (!seg) return '';
    try {
      const isBlock = /^\$\$[\s\S]+\$\$$/.test(seg) || /^\\\[/.test(seg);
      let math = seg;
      if (seg.startsWith('$$')) math = seg.slice(2, -2);
      else if (seg.startsWith('$')) math = seg.slice(1, -1);
      else if (seg.startsWith('\\[')) math = seg.slice(2, -2);
      else if (seg.startsWith('\\(')) math = seg.slice(2, -2);
      if (window.katex) return katex.renderToString(math, { displayMode: isBlock, throwOnError: false, trust: false, strict: false, output: 'html' });
      return '<code>' + Ly.esc(math) + '</code>';
    } catch (err) {
      return '<code>' + Ly.esc(seg) + '</code>';
    }
  }).map(seg => {
    if (/\$|\\\(|\\\[/.test(seg) && /katex/.test(seg)) return seg;
    let s = Ly.esc(seg);
    s = s.replace(/```([\s\S]*?)```/g, (_, code) => '<pre><code>' + code.replace(/^\n+|\n+$/g, '') + '</code></pre>');
    s = s.replace(/^### (.+)$/gm, '<h3>$1</h3>').replace(/^## (.+)$/gm, '<h2>$1</h2>').replace(/^# (.+)$/gm, '<h1>$1</h1>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<i>$2</i>');
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    s = s.replace(/^\s*[-*] (.+)$/gm, '<li>$1</li>').replace(/(<li>[\s\S]*?<\/li>)/g, '<ul>$1</ul>');
    s = s.replace(/^\s*&gt; (.+)$/gm, '<blockquote>$1</blockquote>');
    s = s.replace(/\n/g, '<br>');
    return s;
  }).join('');
};
Ly.snippet = function (text, n) {
  const plain = String(text || '').replace(/```[\s\S]*?```/g, '').replace(/[#*_`>$]/g, '').replace(/\s+/g, ' ').trim();
  return plain.length > (n || 140) ? plain.slice(0, n || 140) + '…' : plain;
};

/* ---------- Aralıklı tekrar kartları ---------- */
Ly.cardsDue = function () {
  const now = Date.now();
  return (Ly.state.kartlar || []).filter(c => c.s !== 1 && (!c.sonrakiTs || c.sonrakiTs <= now)).sort((a, b) => (a.sonrakiTs || 0) - (b.sonrakiTs || 0) || (a.kutu || 1) - (b.kutu || 1));
};
Ly.cardInterval = [0, 1, 3, 7, 16, 35];
Ly.openCardSheet = function (existing) {
  const c = existing || null;
  Ly.openSheet({
    title: c ? 'Kartı düzenle' : 'Yeni kart',
    body: '<form id="cardForm" class="stack">' +
      '<div class="field"><label class="label" for="cdLesson">Ders</label><select id="cdLesson" name="lesson">' + Ly.DERSLER.map(d => '<option ' + (c && c.ders === d ? 'selected' : '') + '>' + Ly.esc(d) + '</option>').join('') + '</select></div>' +
      '<div class="field"><label class="label" for="cdFront">Ön yüz — soru / kavram</label><textarea id="cdFront" name="front" required maxlength="800" placeholder="Örn. Türevin tanımı nedir?">' + Ly.esc(c && c.on || '') + '</textarea></div>' +
      '<div class="field"><label class="label" for="cdBack">Arka yüz — cevap</label><textarea id="cdBack" name="back" required maxlength="1600" placeholder="Cevap, formül veya kısa açıklama…">' + Ly.esc(c && c.arka || '') + '</textarea><div class="field-hint">Formül için $…$ veya $$…$$ kullanabilirsin.</div></div>' +
      '<div class="field"><label class="label" for="cdBox">Başlangıç kutusu <span class="muted">(1 kolay, 5 zor)</span></label><select id="cdBox" name="box">' + [1, 2, 3, 4, 5].map(n => '<option ' + (c && c.kutu === n ? 'selected' : '') + '>' + n + '</option>').join('') + '</select></div>' +
      '</form>',
    foot: '<button class="btn btn-soft" type="button" data-sheet-close>Vazgeç</button><button class="btn" type="submit" form="cardForm">' + (c ? 'Kaydet' : 'Kart ekle') + '</button>',
    onOpen(sheet) {
      sheet.querySelector('#cardForm').addEventListener('submit', ev => {
        ev.preventDefault();
        const fd = new FormData(ev.target);
        const on = String(fd.get('front') || '').trim(), arka = String(fd.get('back') || '').trim();
        if (!on || !arka) return Ly.toast('Ön ve arka yüzü doldur.', { type: 'bad' });
        const item = Object.assign({}, c || {}, {
          id: c && c.id || Ly.uid(), ders: String(fd.get('lesson') || 'Diğer'), on, arka,
          kutu: Math.max(1, Math.min(5, parseInt(fd.get('box'), 10) || 1)),
          sonraki: c && c.sonraki || Ly.today(), sonrakiTs: c && c.sonrakiTs || 0,
          dogru: c && c.dogru || 0, yanlis: c && c.yanlis || 0, u: Ly.now()
        });
        if (c) { const i = Ly.state.kartlar.findIndex(x => x.id === c.id); if (i >= 0) Ly.state.kartlar[i] = item; }
        else Ly.state.kartlar.push(item);
        Ly.save(); Ly.closeSheet(); Ly.toast(c ? 'Kart güncellendi' : 'Kart eklendi', { type: 'good' }); Ly.renderPage();
      });
    }
  });
};
Ly.gradeCard = function (id, grade) {
  const c = Ly.state.kartlar.find(x => x.id === id);
  if (!c) return;
  c.kutu = Math.max(1, Math.min(5, +c.kutu || 1));
  let days;
  if (grade === 'again') { c.kutu = 1; days = 0; c.yanlis = (+c.yanlis || 0) + 1; }
  else if (grade === 'hard') { days = Math.max(1, Math.round(Ly.cardInterval[c.kutu] * .7)); c.yanlis = (+c.yanlis || 0) + 1; }
  else if (grade === 'easy') { c.kutu = Math.min(5, c.kutu + 2); days = Ly.cardInterval[c.kutu]; c.dogru = (+c.dogru || 0) + 1; }
  else { c.kutu = Math.min(5, c.kutu + 1); days = Ly.cardInterval[c.kutu]; c.dogru = (+c.dogru || 0) + 1; }
  const next = new Date();
  if (days === 0) next.setMinutes(next.getMinutes() + 10); else next.setDate(next.getDate() + days);
  c.sonraki = Ly.dateStr(next); c.sonrakiTs = next.getTime(); c.son = Date.now(); c.u = Ly.now();
  Ly.save();
  const due = Ly.cardsDue().length;
  Ly.toast(grade === 'again' ? '10 dakika sonra tekrar' : days + ' gün sonra tekrar' + (due ? ' · ' + due + ' kart kaldı' : ' · bugünlük bitti'), { type: grade === 'again' ? '' : 'good' });
  Ly.renderPage();
};
Ly.deleteCard = async function (id) {
  const i = Ly.state.kartlar.findIndex(x => x.id === id);
  if (i < 0) return;
  const c = Ly.state.kartlar[i];
  const ok = await Ly.confirm({ title: 'Kartı sil', message: 'Kart çöp kutusuna taşınacak. 30 gün içinde geri alabilirsin.', confirmText: 'Sil', danger: true });
  if (!ok) return;
  Ly.toTrash('kart', c.on, c); Ly.state.kartlar.splice(i, 1); Ly.save();
  Ly.toast('Kart çöp kutusuna taşındı', { undo() { const t = Ly.state.cop[Ly.state.cop.length - 1]; if (t) Ly.restoreTrash(t.id); }, type: 'bad' });
  Ly.renderPage();
};
Ly.pages.kartlar = Object.assign({}, Ly.pages.kartlar, {
  render(S, params) {
    const due = Ly.cardsDue();
    const all = S.kartlar.filter(c => c.s !== 1);
    const current = due[0] || null;
    const mode = params.mod === 'tum' ? 'tum' : 'tekrar';
    const mastered = all.filter(c => (+c.kutu || 1) >= 4).length;
    const todayNew = all.filter(c => c.u && Ly.dateStr(new Date(c.u)) === Ly.today()).length;
    const cardHtml = current ? '<div class="flash-wrap"><div class="flashcard" id="flashcard" data-card-id="' + Ly.esc(current.id) + '" role="button" tabindex="0" aria-label="Kartı çevir"><div class="flash-inner"><div class="flash-face"><div class="badge">' + Ly.esc(current.ders) + '</div><div class="mt-4" style="font-size:19px">' + Ly.renderRich(current.on) + '</div><div class="flash-hint">çevirmek için dokun</div></div><div class="flash-face back"><div class="smallcaps">cevap</div><div class="mt-3">' + Ly.renderRich(current.arka) + '</div></div></div></div>' +
      '<div class="flash-actions hide" id="flashGrades"><button class="btn btn-soft btn-sm" type="button" data-grade-card="again">Tekrar</button><button class="btn btn-soft btn-sm" type="button" data-grade-card="hard">Zor</button><button class="btn btn-sm" type="button" data-grade-card="good">İyi</button><button class="btn btn-soft btn-sm" type="button" data-grade-card="easy">Kolay</button></div><div class="field-hint mt-4">Kartı çevirdikten sonra hatırlama durumuna göre bir seçenek seç.</div></div>' :
      Ly.empty('cards', 'Tekrar tamamlandı', all.length ? 'Bugünlük tekrar edilecek kart kalmadı. Yarın yeni kartlar seni bekliyor.' : 'İlk kartını oluştur; kısa tekrarlarla bilgi kalıcı olsun.', all.length ? '<button class="btn btn-sm" type="button" data-go="kartlar" data-route-go="kartlar?mod=tum">Tüm kartlar</button>' : '<button class="btn btn-sm" type="button" data-new-card>Kart ekle</button>');
    return '<div class="page-head"><div><div class="page-title">Kartlar</div><div class="page-sub">' + due.length + ' tekrar bekliyor · ' + all.length + ' kart · ' + mastered + ' olgun</div></div><div class="actions"><button class="btn btn-soft btn-sm" type="button" data-go="kartlar" data-route-go="kartlar?mod=tum">Tümü</button><button class="btn btn-sm" type="button" data-new-card>' + Ly.icon('plus', 'icon-sm') + 'Kart ekle</button></div></div>' +
      '<div class="grid grid-3 mt-2">' +
        '<div class="card"><div class="stat-lbl">Bugün tekrar</div><div class="stat-num mt-1">' + due.length + '</div><div class="card-sub mt-2">kart bekliyor</div></div>' +
        '<div class="card"><div class="stat-lbl">Bugün eklenen</div><div class="stat-num mt-1">' + todayNew + '</div><div class="card-sub mt-2">yeni kart</div></div>' +
        '<div class="card"><div class="stat-lbl">Olgun kart</div><div class="stat-num mt-1">' + mastered + '<span class="text-sm muted"> / ' + all.length + '</span></div><div class="bar mt-3"><i style="width:' + (all.length ? Math.round(mastered / all.length * 100) : 0) + '%"></i></div></div>' +
      '</div>' +
      (mode === 'tum' ? '<div class="card mt-4"><div class="between"><div><div class="card-title">Tüm kartlar</div><div class="card-sub">Tekrar zamanı gelenler önce görünür.</div></div><button class="btn btn-soft btn-sm" type="button" data-go="kartlar">Tekrar modu</button></div><div class="mt-3">' + (all.length ? all.slice().sort((a, b) => (a.sonraki || '').localeCompare(b.sonraki || '')).map(c => {
        const isDue = !c.sonrakiTs || c.sonrakiTs <= Date.now();
        return '<div class="task" data-focus="' + Ly.esc(c.id) + '"><div class="stat-icon" style="width:36px;height:36px">' + Ly.icon('cards', 'icon-sm') + '</div><div class="task-main"><div class="task-title">' + Ly.esc(c.on) + '</div><div class="task-meta"><span>' + Ly.esc(c.ders) + '</span><span>Kutu ' + (+c.kutu || 1) + '/5</span><span class="' + (isDue ? 'text-warn' : 'text-good') + '">' + (isDue ? 'tekrar zamanı' : 'sonraki ' + Ly.fmtShort(c.sonraki)) + '</span></div></div><div class="task-actions"><button class="task-more" type="button" data-edit-card="' + Ly.esc(c.id) + '" aria-label="Düzenle">' + Ly.icon('edit', 'icon-sm') + '</button><button class="task-more" type="button" data-delete-card="' + Ly.esc(c.id) + '" aria-label="Sil">' + Ly.icon('trash', 'icon-sm') + '</button></div></div>';
      }).join('') : Ly.empty('cards', 'Henüz kart yok', 'Ders çalışırken karşılaştığın kilit bilgileri karta dönüştür.')) + '</div>' :
        '<div class="mt-4">' + Ly.card('Günün tekrarı', cardHtml, { sub: current ? 'Kart ' + (+current.kutu || 1) + '/5 · ' + current.ders : 'Tekrar planı' }) + '</div>') +
      '<div class="grid grid-2 mt-4">' + Ly.card('Aralıklı tekrar nedir?', '<p class="field-hint">Beyin, tekrar aralıkları uzadıkça bilgiyi daha kalıcı saklar. Bir kartı hatırlayınca sonraki tekrar 1 → 3 → 7 → 16 gün ileri gider. Hatırlayamazsan kart başa döner.</p><div class="row wrap mt-3"><span class="badge neutral">Tekrar · 10 dk</span><span class="badge warn">Zor · 1 gün</span><span class="badge good">İyi · kademeli</span></div>') +
      Ly.card('Kart üretme ipucu', '<div class="install-guide"><b>1</b><div>Bir kartta tek bir bilgi olsun.</div></div><div class="install-guide"><b>2</b><div>Kendi cümlelerinle yaz; kopyala-yapıştır kalıcı olmaz.</div></div><div class="install-guide"><b>3</b><div>Formül kartlarında $…$ ile matematik yaz.</div></div>') + '</div>';
  },
  mount(view) {
    const card = view.querySelector('#flashcard');
    if (card) {
      const flip = () => {
        card.classList.toggle('flipped');
        const g = view.querySelector('#flashGrades');
        if (g) g.classList.toggle('hide', !card.classList.contains('flipped'));
      };
      card.addEventListener('click', flip);
      card.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); flip(); } });
      view.querySelectorAll('[data-grade-card]').forEach(b => b.addEventListener('click', ev => { ev.stopPropagation(); Ly.gradeCard(card.dataset.cardId, b.dataset.gradeCard); }));
    }
    view.querySelectorAll('[data-new-card]').forEach(b => b.addEventListener('click', () => Ly.openCardSheet()));
    view.querySelectorAll('[data-edit-card]').forEach(b => b.addEventListener('click', () => { const c = Ly.state.kartlar.find(x => x.id === b.dataset.editCard); if (c) Ly.openCardSheet(c); }));
    view.querySelectorAll('[data-delete-card]').forEach(b => b.addEventListener('click', () => Ly.deleteCard(b.dataset.deleteCard)));
  }
});

/* ---------- Notlar ve video notları ---------- */
Ly.openNoteSheet = function (existing) {
  const n = existing || null;
  Ly.openSheet({
    title: n ? 'Notu düzenle' : 'Yeni not',
    wide: true,
    body: '<form id="noteForm" class="stack">' +
      '<div class="field"><label class="label" for="ntTitle">Başlık</label><input id="ntTitle" name="title" required maxlength="140" placeholder="Örn. Türev kuralları" value="' + Ly.esc(n && n.baslik || '') + '"></div>' +
      '<div class="grid grid-2"><div class="field"><label class="label" for="ntLesson">Ders</label><select id="ntLesson" name="lesson">' + Ly.DERSLER.map(d => '<option ' + (n && n.ders === d ? 'selected' : '') + '>' + Ly.esc(d) + '</option>').join('') + '</select></div><div class="field"><label class="label" for="ntType">Tür</label><select id="ntType" name="type"><option value="not" ' + (n && n.tur === 'not' ? 'selected' : '') + '>Not</option><option value="formul" ' + (n && n.tur === 'formul' ? 'selected' : '') + '>Formül kartı</option></select></div></div>' +
      '<div class="field"><label class="label" for="ntContent">İçerik</label><textarea id="ntContent" name="content" required rows="10" maxlength="12000" placeholder="Markdown ve $…$ matematik desteği var.">' + Ly.esc(n && n.icerik || '') + '</textarea><div class="field-hint">## Başlık, **kalın**, - madde, $x^2$ gibi ifadeler desteklenir.</div></div>' +
      '<div class="field"><label class="label" for="ntTags">Etiketler <span class="muted">(virgülle)</span></label><input id="ntTags" name="tags" maxlength="160" placeholder="türev, formül, tekrar" value="' + Ly.esc(n && (n.etiketler || []).join(', ') || '') + '"></div>' +
      '<label class="switch"><input type="checkbox" id="ntPinned" ' + (n && n.pinned ? 'checked' : '') + '><i></i>Üste sabitle</label>' +
      '</form>',
    foot: '<button class="btn btn-soft" type="button" data-sheet-close>Vazgeç</button><button class="btn" type="submit" form="noteForm">' + (n ? 'Kaydet' : 'Not ekle') + '</button>',
    onOpen(sheet) {
      sheet.querySelector('#noteForm').addEventListener('submit', ev => {
        ev.preventDefault();
        const fd = new FormData(ev.target);
        const title = String(fd.get('title') || '').trim(), content = String(fd.get('content') || '').trim();
        if (!title || !content) return Ly.toast('Başlık ve içeriği doldur.', { type: 'bad' });
        const item = Object.assign({}, n || {}, {
          id: n && n.id || Ly.uid(), baslik: title, icerik: content, ders: String(fd.get('lesson') || 'Diğer'),
          tur: String(fd.get('type') || 'not'), etiketler: String(fd.get('tags') || '').split(',').map(x => x.trim()).filter(Boolean).slice(0, 10),
          pinned: sheet.querySelector('#ntPinned').checked, olusturma: n && n.olusturma || Date.now(), u: Ly.now()
        });
        if (n) { const i = Ly.state.notlar.findIndex(x => x.id === n.id); if (i >= 0) Ly.state.notlar[i] = item; }
        else Ly.state.notlar.push(item);
        Ly.save(); Ly.closeSheet(); Ly.toast(n ? 'Not güncellendi' : 'Not eklendi', { type: 'good' }); Ly.renderPage();
      });
    }
  });
};
Ly.openNote = function (id) {
  const n = Ly.state.notlar.find(x => x.id === id);
  if (!n) return;
  Ly.openSheet({
    title: n.baslik,
    wide: true,
    body: '<div class="row wrap" style="gap:5px"><span class="badge">' + Ly.esc(n.ders || 'Diğer') + '</span>' + (n.tur === 'formul' ? '<span class="badge warn">formül</span>' : '') + (n.pinned ? '<span class="badge good">sabit</span>' : '') + '<span class="text-xs muted" style="margin-left:auto">' + Ly.timeAgo(n.u) + '</span></div>' +
      '<div class="mt-4" style="font-size:14px;line-height:1.65;color:var(--text-2)">' + Ly.renderRich(n.icerik) + '</div>' +
      (n.etiketler && n.etiketler.length ? '<div class="row wrap mt-4">' + n.etiketler.map(t => '<span class="tag">#' + Ly.esc(t) + '</span>').join('') + '</div>' : ''),
    foot: '<button class="btn btn-ghost" type="button" data-toggle-pin="' + Ly.esc(n.id) + '">' + Ly.icon('pin', 'icon-sm') + (n.pinned ? 'Sabitlemeyi kaldır' : 'Sabitle') + '</button><button class="btn btn-soft" type="button" data-edit-note="' + Ly.esc(n.id) + '">Düzenle</button><button class="btn btn-danger" type="button" data-delete-note="' + Ly.esc(n.id) + '">' + Ly.icon('trash', 'icon-sm') + 'Sil</button>',
    onOpen(sheet) {
      sheet.querySelector('[data-edit-note]')?.addEventListener('click', () => { Ly.closeSheet(); setTimeout(() => Ly.openNoteSheet(n), 120); });
      sheet.querySelector('[data-delete-note]')?.addEventListener('click', () => { Ly.closeSheet(); setTimeout(() => Ly.deleteNote(n.id), 120); });
      sheet.querySelector('[data-toggle-pin]')?.addEventListener('click', () => { n.pinned = !n.pinned; n.u = Ly.now(); Ly.save(); Ly.closeSheet(); Ly.renderPage(); });
    }
  });
};
Ly.deleteNote = async function (id) {
  const i = Ly.state.notlar.findIndex(x => x.id === id);
  if (i < 0) return;
  const n = Ly.state.notlar[i];
  const ok = await Ly.confirm({ title: 'Notu sil', message: 'Not çöp kutusuna taşınacak. 30 gün içinde geri alabilirsin.', confirmText: 'Sil', danger: true });
  if (!ok) return;
  Ly.toTrash('not', n.baslik, n); Ly.state.notlar.splice(i, 1); Ly.save();
  Ly.toast('Not çöp kutusuna taşındı', { undo() { const t = Ly.state.cop[Ly.state.cop.length - 1]; if (t) Ly.restoreTrash(t.id); }, type: 'bad' });
  Ly.renderPage();
};
Ly.videoAt = function (url, sec) {
  const u = Ly.safeUrl(url);
  if (!u) return '';
  try {
    const x = new URL(u);
    if (x.hostname.includes('youtu')) {
      if (sec > 0) { x.searchParams.set('t', sec + 's'); }
    }
    return x.href;
  } catch (e) { return u; }
};
Ly.parseTimestamp = function (value) {
  if (!value) return 0;
  if (/^\d+$/.test(String(value))) return +value;
  const parts = String(value).split(':').map(Number);
  if (parts.some(isNaN)) return 0;
  return parts.reduce((a, b) => a * 60 + b, 0);
};
Ly.openVideoNoteSheet = function (existing) {
  const v = existing || null;
  Ly.openSheet({
    title: v ? 'Video notunu düzenle' : 'Video notu',
    body: '<form id="videoNoteForm" class="stack">' +
      '<div class="field"><label class="label" for="vnTitle">Başlık / video</label><input id="vnTitle" name="title" required maxlength="140" placeholder="Örn. Türev 3. ders" value="' + Ly.esc(v && v.baslik || '') + '"></div>' +
      '<div class="field"><label class="label" for="vnUrl">YouTube linki</label><input id="vnUrl" name="url" type="url" inputmode="url" required placeholder="https://youtu.be/…" value="' + Ly.esc(v && v.url || '') + '"></div>' +
      '<div class="grid grid-2"><div class="field"><label class="label" for="vnTime">Kaldığın yer <span class="muted">(dd:ss)</span></label><input id="vnTime" name="time" placeholder="12:35" value="' + Ly.esc(v && v.zaman || '') + '"></div><div class="field"><label class="label" for="vnLesson">Ders</label><select id="vnLesson" name="lesson">' + Ly.DERSLER.map(d => '<option ' + (v && v.ders === d ? 'selected' : '') + '>' + Ly.esc(d) + '</option>').join('') + '</select></div></div>' +
      '<div class="field"><label class="label" for="vnNote">Not</label><textarea id="vnNote" name="note" rows="4" maxlength="2000" placeholder="Önemli nokta, çözülen örnek…">' + Ly.esc(v && v.not || '') + '</textarea></div>' +
      '<label class="switch"><input type="checkbox" id="vnWatched" ' + (v && v.izlendi ? 'checked' : '') + '><i></i>İzledim</label>' +
      '</form>',
    foot: '<button class="btn btn-soft" type="button" data-sheet-close>Vazgeç</button><button class="btn" type="submit" form="videoNoteForm">' + (v ? 'Kaydet' : 'Ekle') + '</button>',
    onOpen(sheet) {
      sheet.querySelector('#videoNoteForm').addEventListener('submit', ev => {
        ev.preventDefault();
        const fd = new FormData(ev.target);
        const url = Ly.safeUrl(fd.get('url'));
        if (!url) return Ly.toast('Geçerli bir YouTube linki gir.', { type: 'bad' });
        const item = Object.assign({}, v || {}, {
          id: v && v.id || Ly.uid(), baslik: String(fd.get('title') || '').trim(), url,
          ders: String(fd.get('lesson') || 'Diğer'), zaman: String(fd.get('time') || '').trim(),
          saniye: Ly.parseTimestamp(fd.get('time')), not: String(fd.get('note') || '').trim(),
          izlendi: sheet.querySelector('#vnWatched').checked, u: Ly.now()
        });
        if (v) { const i = Ly.state.videoNotlari.findIndex(x => x.id === v.id); if (i >= 0) Ly.state.videoNotlari[i] = item; }
        else Ly.state.videoNotlari.push(item);
        Ly.save(); Ly.closeSheet(); Ly.toast(v ? 'Video notu güncellendi' : 'Video notu eklendi', { type: 'good' }); Ly.renderPage();
      });
    }
  });
};
Ly.deleteVideoNote = async function (id) {
  const i = Ly.state.videoNotlari.findIndex(x => x.id === id);
  if (i < 0) return;
  const v = Ly.state.videoNotlari[i];
  Ly.toTrash('video', v.baslik, v); Ly.state.videoNotlari.splice(i, 1); Ly.save();
  Ly.toast('Video notu çöp kutusuna taşındı', { undo() { const t = Ly.state.cop[Ly.state.cop.length - 1]; if (t) Ly.restoreTrash(t.id); }, type: 'bad' });
  Ly.renderPage();
};
Ly.pages.notlar = Object.assign({}, Ly.pages.notlar, {
  render(S, params) {
    const tur = ['not', 'formul', 'video'].includes(params.tur) ? params.tur : 'hepsi';
    const q = String(params.q || '');
    let notes = S.notlar.filter(n => n.s !== 1);
    if (tur === 'not' || tur === 'formul') notes = notes.filter(n => (n.tur || 'not') === tur);
    if (tur === 'video') notes = [];
    if (q) notes = notes.filter(n => Ly.norm((n.baslik || '') + ' ' + (n.icerik || '') + ' ' + (n.etiketler || []).join(' ')).includes(Ly.norm(q)));
    notes.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.u || 0) - (a.u || 0));
    const videos = (S.videoNotlari || []).filter(v => !q || Ly.norm((v.baslik || '') + ' ' + (v.not || '')).includes(Ly.norm(q))).sort((a, b) => (b.u || 0) - (a.u || 0));
    const showVideos = tur === 'video';
    return '<div class="page-head"><div><div class="page-title">Notlar</div><div class="page-sub">' + S.notlar.length + ' not · ' + S.videoNotlari.length + ' video notu</div></div><div class="actions"><button class="btn btn-soft btn-sm" type="button" data-new-video-note>' + Ly.icon('play', 'icon-sm') + 'Video notu</button><button class="btn btn-sm" type="button" data-new-note>' + Ly.icon('plus', 'icon-sm') + 'Yeni not</button></div></div>' +
      '<div class="tabs">' + [['hepsi', 'Tümü'], ['not', 'Notlar'], ['formul', 'Formüller'], ['video', 'Videolar']].map(x => '<button type="button" class="' + (tur === x[0] ? 'active' : '') + '" data-route-go="notlar?tur=' + x[0] + (q ? '&q=' + encodeURIComponent(q) : '') + '">' + x[1] + '</button>').join('') + '</div>' +
      '<form class="row mt-3" id="noteSearchForm" style="max-width:420px"><input type="search" id="noteSearch" placeholder="Notlarda ara…" value="' + Ly.esc(q) + '" class="input" style="min-height:42px"><button class="icon-btn" type="submit" aria-label="Ara">' + Ly.icon('search', 'icon-sm') + '</button></form>' +
      (showVideos ? (videos.length ? '<div class="grid grid-2 mt-4">' + videos.map(v => '<article class="card" data-focus="' + Ly.esc(v.id) + '"><div class="between"><span class="badge ' + (v.izlendi ? 'good' : '') + '">' + (v.izlendi ? 'izlendi' : 'devam ediyor') + '</span><span class="text-xs muted">' + Ly.esc(v.ders || '') + '</span></div><div class="source-title mt-3">' + Ly.esc(v.baslik) + '</div><div class="source-sub">' + (v.saniye ? '⏱ ' + Ly.esc(v.zaman || Ly.clockFmt(v.saniye)) + ' · ' : '') + Ly.esc(Ly.relativeDay(Ly.dateStr(new Date(v.u || Date.now())))) + '</div>' + (v.not ? '<p class="note-preview" style="display:block;white-space:pre-wrap">' + Ly.esc(v.not) + '</p>' : '') + '<div class="source-actions"><a class="btn btn-soft btn-sm" href="' + Ly.esc(Ly.videoAt(v.url, v.saniye)) + '" target="_blank" rel="noopener noreferrer">' + Ly.icon('play', 'icon-sm') + 'İzle</a><button class="btn btn-ghost btn-sm" type="button" data-edit-video="' + Ly.esc(v.id) + '">' + Ly.icon('edit', 'icon-sm') + 'Düzenle</button><button class="btn btn-ghost btn-sm" type="button" data-delete-video="' + Ly.esc(v.id) + '">' + Ly.icon('trash', 'icon-sm') + '</button></div></article>').join('') + '</div>' : Ly.empty('play', 'Video notu yok', 'İzlediğin dersin kaldığın dakikasını ve önemli notları kaydet; sonra tek tıkla kaldığın yerden devam et.', '<button class="btn btn-sm" type="button" data-new-video-note>Video notu ekle</button>')) : (notes.length ? '<div class="grid grid-3 mt-4">' + notes.map(n => '<article class="card note-card" data-focus="' + Ly.esc(n.id) + '" data-note-open="' + Ly.esc(n.id) + '"><div class="between"><span class="badge ' + (n.tur === 'formul' ? 'warn' : '') + '">' + (n.tur === 'formul' ? 'formül' : 'not') + '</span>' + (n.pinned ? '<span class="accent-text">' + Ly.icon('pin', 'icon-sm') + '</span>' : '<span class="text-xs muted">' + Ly.timeAgo(n.u) + '</span>') + '</div><div class="note-title mt-3">' + Ly.esc(n.baslik) + '</div><div class="note-preview">' + Ly.esc(Ly.snippet(n.icerik, 150)) + '</div><div class="error-meta"><span class="tag">' + Ly.esc(n.ders || 'Diğer') + '</span>' + (n.etiketler || []).slice(0, 2).map(t => '<span class="tag">#' + Ly.esc(t) + '</span>').join('') + '</div></article>').join('') + '</div>' : Ly.empty('note', q ? 'Sonuç bulunamadı' : 'Henüz not yok', q ? 'Farklı bir kelimeyle ara.' : 'Ders notlarını, formülleri ve tekrar maddelerini buraya kaydet.', '<button class="btn btn-sm" type="button" data-new-note>İlk notu ekle</button>'))) +
      '<div class="grid grid-2 mt-4">' + Ly.card('Not disiplini', '<div class="install-guide"><b>1</b><div>Her notun tek bir amacı olsun: tekrar etmek, formül ezberlemek veya yanlışı anlamak.</div></div><div class="install-guide"><b>2</b><div>Uzun kopya notlar yerine kendi cümlelerinle kısa özet yaz.</div></div><div class="install-guide"><b>3</b><div>Haftada bir notları gözden geçir; işe yaramayanı sil.</div></div>') + Ly.card('Formül desteği', '<p class="field-hint">Notlarda ve kartlarda LaTeX matematik desteği var. Örnek: <span class="mono">$\\int_0^1 x^2 dx$</span> veya <span class="mono">$$e^{i\\pi}+1=0$$</span></p><div class="mt-3" style="font-size:17px">' + (window.katex ? katex.renderToString('\\int_0^1 x^2\\,dx = \\frac{1}{3}', { throwOnError: false }) : '<span class="mono">∫₀¹ x² dx = 1/3</span>') + '</div>') + '</div>';
  },
  mount(view) {
    view.querySelectorAll('[data-new-note]').forEach(b => b.addEventListener('click', () => Ly.openNoteSheet()));
    view.querySelectorAll('[data-new-video-note]').forEach(b => b.addEventListener('click', () => Ly.openVideoNoteSheet()));
    view.querySelectorAll('[data-note-open]').forEach(el => el.addEventListener('click', () => Ly.openNote(el.dataset.noteOpen)));
    view.querySelectorAll('[data-edit-video]').forEach(b => b.addEventListener('click', () => { const v = Ly.state.videoNotlari.find(x => x.id === b.dataset.editVideo); if (v) Ly.openVideoNoteSheet(v); }));
    view.querySelectorAll('[data-delete-video]').forEach(b => b.addEventListener('click', () => Ly.deleteVideoNote(b.dataset.deleteVideo)));
    const form = view.querySelector('#noteSearchForm');
    if (form) form.addEventListener('submit', ev => {
      ev.preventDefault();
      const q = view.querySelector('#noteSearch').value.trim();
      Ly.navigate('notlar', { tur: Ly.params.tur || 'hepsi', q });
    });
  }
});

/* ---------- Takvim ---------- */
Ly.eventTypes = { ders: 'Ders', deneme: 'Deneme', sinav: 'Sınav', osym: 'ÖSYM', diger: 'Diğer' };
Ly.openEventSheet = function (existing, date) {
  const e = existing || null;
  const d = e && e.tarih || date || Ly.today();
  Ly.openSheet({
    title: e ? 'Etkinliği düzenle' : 'Yeni etkinlik',
    body: '<form id="eventForm" class="stack">' +
      '<div class="field"><label class="label" for="evTitle">Başlık</label><input id="evTitle" name="title" required maxlength="130" placeholder="Örn. TYT denemesi" value="' + Ly.esc(e && e.baslik || '') + '"></div>' +
      '<div class="grid grid-2"><div class="field"><label class="label" for="evDate">Tarih</label><input id="evDate" name="date" type="date" value="' + Ly.esc(d) + '" required></div><div class="field"><label class="label" for="evTime">Saat</label><input id="evTime" name="time" type="time" value="' + Ly.esc(e && e.saat || '') + '"></div></div>' +
      '<div class="field"><label class="label" for="evType">Tür</label><select id="evType" name="type">' + Object.entries(Ly.eventTypes).map(([k, v]) => '<option value="' + k + '" ' + (e && e.tur === k ? 'selected' : '') + '>' + v + '</option>').join('') + '</select></div>' +
      '<div class="field"><label class="label" for="evNote">Not <span class="muted">(isteğe bağlı)</span></label><textarea id="evNote" name="note" maxlength="1000" rows="3">' + Ly.esc(e && e.not || '') + '</textarea></div>' +
      '</form>',
    foot: '<button class="btn btn-soft" type="button" data-sheet-close>Vazgeç</button><button class="btn" type="submit" form="eventForm">' + (e ? 'Kaydet' : 'Ekle') + '</button>',
    onOpen(sheet) {
      sheet.querySelector('#eventForm').addEventListener('submit', ev => {
        ev.preventDefault();
        const fd = new FormData(ev.target);
        const item = Object.assign({}, e || {}, {
          id: e && e.id || Ly.uid(), baslik: String(fd.get('title') || '').trim(), tarih: String(fd.get('date') || d),
          saat: String(fd.get('time') || ''), tur: String(fd.get('type') || 'diger'), not: String(fd.get('note') || '').trim(), u: Ly.now()
        });
        if (e) { const i = Ly.state.takvim.findIndex(x => x.id === e.id); if (i >= 0) Ly.state.takvim[i] = item; }
        else Ly.state.takvim.push(item);
        Ly.save(); Ly.closeSheet(); Ly.toast(e ? 'Etkinlik güncellendi' : 'Takvime eklendi', { type: 'good' }); Ly.renderPage();
      });
    }
  });
};
Ly.deleteEvent = async function (id) {
  const i = Ly.state.takvim.findIndex(x => x.id === id);
  if (i < 0) return;
  const e = Ly.state.takvim[i];
  const ok = await Ly.confirm({ title: 'Etkinliği sil', message: 'Etkinlik çöp kutusuna taşınacak.', confirmText: 'Sil', danger: true });
  if (!ok) return;
  Ly.toTrash('etkinlik', e.baslik, e); Ly.state.takvim.splice(i, 1); Ly.save();
  Ly.toast('Etkinlik çöp kutusuna taşındı', { undo() { const t = Ly.state.cop[Ly.state.cop.length - 1]; if (t) Ly.restoreTrash(t.id); }, type: 'bad' });
  Ly.renderPage();
};
Ly.calendarData = function (month) {
  const first = Ly.parseDate(month + '-01');
  const start = Ly.startOfWeek(Ly.dateStr(first));
  const startOffset = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < 42; i++) {
    const ds = Ly.addDays(start, i);
    cells.push({ ds, inMonth: i >= startOffset && i < startOffset + daysInMonth });
  }
  return { first, start, cells };
};
Ly.eventsOn = function (ds) {
  const evs = [];
  (Ly.state.takvim || []).forEach(e => { if (e.tarih === ds) evs.push({ ...e, kaynak: 'etkinlik' }); });
  (Ly.state.sinavlar || []).forEach(e => { if (e.tarih === ds) evs.push({ id: e.id, baslik: e.ad, tur: 'deneme', kaynak: 'sinav', saat: '' }); });
  const tasks = (Ly.state.gorevler || []).filter(g => g.tarih === ds);
  return { evs, tasks };
};
Ly.pages.takvim = Object.assign({}, Ly.pages.takvim, {
  render(S, params) {
    const today = Ly.today();
    const active = params.ay || Ly.today().slice(0, 7);
    const month = /^\d{4}-\d{2}$/.test(active) ? active : Ly.today().slice(0, 7);
    const selected = params.gun && /^\d{4}-\d{2}-\d{2}$/.test(params.gun) ? params.gun : (month === Ly.today().slice(0, 7) ? today : month + '-01');
    const cal = Ly.calendarData(month);
    const monthLabel = cal.first.toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' });
    const sel = Ly.eventsOn(selected);
    const osym = S.profil.sinavTarihi;
    return '<div class="page-head"><div><div class="page-title">Takvim</div><div class="page-sub">' + Ly.esc(Ly.fmtDay(today)) + ' · sınava ' + Math.max(0, Ly.examCountdown()) + ' gün</div></div><div class="actions"><button class="btn btn-soft btn-sm" type="button" data-cal-today>Bugün</button><button class="btn btn-sm" type="button" data-new-event>' + Ly.icon('plus', 'icon-sm') + 'Etkinlik</button></div></div>' +
      '<div class="grid mt-2" style="grid-template-columns:minmax(0,1.4fr) minmax(280px,.8fr)">' +
        '<section class="card"><div class="cal-head"><button class="icon-btn sm" type="button" data-cal-prev aria-label="Önceki ay">' + Ly.icon('chevron-left', 'icon-sm') + '</button><div class="cal-month">' + Ly.esc(monthLabel) + '</div><button class="icon-btn sm" type="button" data-cal-next aria-label="Sonraki ay">' + Ly.icon('chevron-right', 'icon-sm') + '</button></div>' +
          '<div class="cal-grid">' + ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'].map(d => '<div class="cal-dow">' + d + '</div>').join('') + cal.cells.map(c => {
            const ev = Ly.eventsOn(c.ds);
            const has = ev.evs.length || ev.tasks.length;
            const isToday = c.ds === today, isSel = c.ds === selected;
            return '<button type="button" class="cal-day ' + (!c.inMonth ? 'empty-day' : '') + ' ' + (isToday ? 'today' : '') + ' ' + (isSel ? 'selected' : '') + ' ' + (has ? 'has-event' : '') + '" data-cal-day="' + c.ds + '" aria-label="' + Ly.esc(Ly.fmtDate(c.ds) + (has ? ', ' + ((ev.evs.length || 0) + (ev.tasks.length || 0)) + ' kayıt' : '')) + '">' + Ly.parseDate(c.ds).getDate() + '</button>';
          }).join('') + '</div>' +
          '<div class="legend mt-3"><span><i style="background:var(--accent)"></i>Etkinlik/deneme</span><span><i style="background:var(--good)"></i>Bugün</span><span class="text-xs">Seçmek için güne dokun</span></div>' +
        '</section>' +
        '<div class="stack">' +
          '<section class="card"><div class="between"><div><div class="card-title">' + Ly.esc(Ly.fmtDate(selected, { weekday: 'long' })) + '</div><div class="card-sub">' + sel.evs.length + ' etkinlik · ' + sel.tasks.length + ' görev</div></div><button class="icon-btn sm" type="button" data-event-date="' + Ly.esc(selected) + '" aria-label="Etkinlik ekle">' + Ly.icon('plus', 'icon-sm') + '</button></div>' +
            (osym === selected ? '<div class="badge good mt-3">' + Ly.icon('target', 'icon-sm') + ' YKS hedef tarihi</div>' : '') +
            '<div class="mt-3">' + (sel.evs.length ? sel.evs.map(e => '<div class="agenda-item event-' + Ly.esc(e.tur || 'diger') + '"><span class="agenda-dot"></span><div style="flex:1;min-width:0"><div class="text-sm" style="font-weight:700">' + Ly.esc(e.baslik) + '</div><div class="exam-meta">' + Ly.esc((Ly.eventTypes[e.tur] || 'Etkinlik')) + (e.saat ? ' · ' + Ly.esc(e.saat) : '') + (e.not ? ' · ' + Ly.esc(e.not) : '') + '</div></div><button class="task-more" type="button" data-delete-event="' + Ly.esc(e.id) + '" aria-label="Sil">' + Ly.icon('trash', 'icon-sm') + '</button></div>').join('') : '<div class="field-hint">Bu gün için etkinlik yok.</div>') +
            '<div class="divider"></div><div class="smallcaps mb-2">Görevler</div>' + (sel.tasks.length ? sel.tasks.map(g => '<div class="agenda-item"><span class="agenda-dot" style="background:' + (g.bitti ? 'var(--good)' : 'var(--muted)') + '"></span><div style="flex:1"><div class="text-sm">' + Ly.esc(g.metin) + '</div><div class="exam-meta">' + (g.bitti ? 'tamamlandı' : 'planlı') + '</div></div></div>').join('') : '<div class="field-hint">Görev yok.</div>') +
            '<button class="btn btn-soft btn-sm block mt-3" type="button" data-event-date="' + Ly.esc(selected) + '">' + Ly.icon('plus', 'icon-sm') + 'Etkinlik ekle</button>' +
          '</section>' +
          Ly.card('Yaklaşanlar', (() => {
            const list = [];
            (S.takvim || []).forEach(e => { if (e.tarih >= today) list.push({ tarih: e.tarih, baslik: e.baslik, tur: e.tur }); });
            (S.sinavlar || []).forEach(e => { if (e.tarih >= today) list.push({ tarih: e.tarih, baslik: e.ad, tur: 'deneme' }); });
            if (osym >= today) list.push({ tarih: osym, baslik: 'YKS 2027 hedefi', tur: 'osym' });
            list.sort((a, b) => a.tarih.localeCompare(b.tarih));
            return list.length ? '<div>' + list.slice(0, 6).map(e => '<button class="agenda-item w-full" type="button" data-cal-jump="' + Ly.esc(e.tarih) + '" style="text-align:left;background:none"><span class="agenda-dot"></span><div style="flex:1"><div class="text-sm" style="font-weight:650">' + Ly.esc(e.baslik) + '</div><div class="exam-meta">' + Ly.esc(Ly.relativeDay(e.tarih)) + ' · ' + Ly.esc(Ly.eventTypes[e.tur] || '') + '</div></div>' + Ly.icon('chevron-right', 'icon-sm') + '</button>').join('') + '</div>' : '<div class="field-hint">Yaklaşan etkinlik yok.</div>';
          })()) +
        '</div>' +
      '</div>';
  },
  mount(view) {
    const chg = (month, day) => {
      const params = { ay: month };
      if (day) params.gun = day;
      Ly.navigate('takvim', params);
    };
    const move = n => {
      const d = Ly.parseDate((Ly.params.ay || Ly.today().slice(0, 7)) + '-01');
      d.setMonth(d.getMonth() + n);
      chg(Ly.dateStr(d).slice(0, 7));
    };
    view.querySelector('[data-cal-prev]')?.addEventListener('click', () => move(-1));
    view.querySelector('[data-cal-next]')?.addEventListener('click', () => move(1));
    view.querySelector('[data-cal-today]')?.addEventListener('click', () => chg(Ly.today().slice(0, 7), Ly.today()));
    view.querySelectorAll('[data-cal-day]').forEach(b => b.addEventListener('click', () => chg(b.dataset.calDay.slice(0, 7), b.dataset.calDay)));
    view.querySelectorAll('[data-cal-jump]').forEach(b => b.addEventListener('click', () => chg(b.dataset.calJump.slice(0, 7), b.dataset.calJump)));
    view.querySelectorAll('[data-new-event]').forEach(b => b.addEventListener('click', () => Ly.openEventSheet(null, Ly.params.gun || Ly.today())));
    view.querySelectorAll('[data-event-date]').forEach(b => b.addEventListener('click', () => Ly.openEventSheet(null, b.dataset.eventDate)));
    view.querySelectorAll('[data-delete-event]').forEach(b => b.addEventListener('click', () => Ly.deleteEvent(b.dataset.deleteEvent)));
  }
});

/* ---------- Sağlık ---------- */
Ly.healthRecord = function (tarih) {
  return (Ly.state.saglik || []).find(x => x.tarih === tarih) || null;
};
Ly.healthAvg = function (days) {
  const recs = [];
  for (let i = 0; i < days; i++) { const r = Ly.healthRecord(Ly.addDays(Ly.today(), -i)); if (r) recs.push(r); }
  const avg = k => recs.length ? recs.reduce((a, r) => a + (+r[k] || 0), 0) / recs.length : 0;
  return { count: recs.length, sleep: Math.round(avg('uyku') * 10) / 10, mood: Math.round(avg('mood') * 10) / 10, stress: Math.round(avg('stres') * 10) / 10, energy: Math.round(avg('enerji') * 10) / 10, study: Ly.todayMinutes() };
};
Ly.saveHealth = function (data) {
  const rec = Object.assign({ tarih: Ly.today(), u: Ly.now() }, data);
  const i = Ly.state.saglik.findIndex(x => x.tarih === rec.tarih);
  if (i >= 0) Ly.state.saglik[i] = Object.assign({}, Ly.state.saglik[i], rec); else Ly.state.saglik.push(rec);
  Ly.save(); Ly.toast('Sağlık kaydı kaydedildi', { type: 'good' }); Ly.renderPage();
};
Ly.moodList = [{ v: 1, e: '😞', l: 'zor' }, { v: 2, e: '😕', l: 'düşük' }, { v: 3, e: '😐', l: 'normal' }, { v: 4, e: '🙂', l: 'iyi' }, { v: 5, e: '😄', l: 'harika' }];
Ly.burnout = function () {
  const a = Ly.healthAvg(7);
  let score = 0, reasons = [];
  if (a.sleep && a.sleep < 6.5) { score += 2; reasons.push('uyku ' + a.sleep + ' sa'); }
  if (a.sleep && a.sleep < 5.5) { score += 1; reasons.push('ciddi uyku açığı'); }
  if (a.stress >= 4) { score += 2; reasons.push('yüksek stres'); }
  if (a.mood && a.mood <= 2) { score += 2; reasons.push('düşük ruh hâli'); }
  if (a.energy && a.energy <= 2) { score += 1; reasons.push('düşük enerji'); }
  if (Ly.todayMinutes() >= 600) { score += 1; reasons.push('aşırı uzun çalışma'); }
  return { score, reasons, avg: a, level: score >= 5 ? 'yüksek' : score >= 3 ? 'orta' : 'düşük' };
};
Ly.pages.saglik = Object.assign({}, Ly.pages.saglik, {
  render(S) {
    const rec = Ly.healthRecord(Ly.today()) || {};
    const b = Ly.burnout();
    const history = Array.from({ length: 7 }, (_, i) => { const ds = Ly.addDays(Ly.today(), -i); return { ds, r: Ly.healthRecord(ds) }; });
    const last14 = Array.from({ length: 14 }, (_, i) => { const ds = Ly.addDays(Ly.today(), -13 + i); return { ...(Ly.healthRecord(ds) || { uyku: 0, mood: 0, stres: 0 }), ds }; });
    const moodRow = Ly.moodList.map(m => '<button class="mood-btn ' + ((+rec.mood || 0) === m.v ? 'active' : '') + '" type="button" data-mood="' + m.v + '" aria-label="Ruh hâli: ' + m.l + '" aria-pressed="' + ((+rec.mood || 0) === m.v) + '">' + m.e + '</button>').join('');
    return '<div class="page-head"><div><div class="page-title">Sağlık</div><div class="page-sub">Uyku, enerji ve ruh hâli netlerinin görünmez temeli</div></div><div class="actions"><span class="pill">' + Ly.icon('heart', 'icon-sm') + (Ly.healthAvg(7).count || 0) + '/7 gün kayıt</span></div></div>' +
      '<div class="grid mt-2" style="grid-template-columns:minmax(0,1.15fr) minmax(0,.85fr)">' +
        '<div class="stack">' +
          Ly.card('Bugün nasılsın?', '<form id="healthForm" class="stack">' +
            '<div class="field"><span class="label">Ruh hâli</span><div class="mood-row" id="moodRow">' + moodRow + '</div><input type="hidden" name="mood" id="moodValue" value="' + (rec.mood || 3) + '"></div>' +
            '<div class="grid grid-2"><div class="field"><label class="label" for="sleep">Uyku <span class="muted">(saat)</span></label><input id="sleep" name="sleep" type="number" min="0" max="14" step="0.5" inputmode="decimal" value="' + (rec.uyku || '') + '" placeholder="7.5"></div><div class="field"><label class="label" for="sport">Hareket <span class="muted">(dk)</span></label><input id="sport" name="sport" type="number" min="0" max="240" inputmode="numeric" value="' + (rec.spor || '') + '" placeholder="20"></div></div>' +
            '<div class="field"><label class="label" for="stress">Stres <span class="muted">(1 düşük – 5 yüksek)</span></label><input id="stress" name="stress" type="range" min="1" max="5" value="' + (rec.stres || 3) + '"><div class="between text-xs muted"><span>sakin</span><b id="stressOut">' + (rec.stres || 3) + '/5</b><span>gergin</span></div></div>' +
            '<div class="field"><label class="label" for="energy">Enerji <span class="muted">(1 düşük – 5 yüksek)</span></label><input id="energy" name="energy" type="range" min="1" max="5" value="' + (rec.enerji || 3) + '"></div>' +
            '<div class="field"><label class="label" for="healthNote">Kısa not <span class="muted">(isteğe bağlı)</span></label><textarea id="healthNote" name="note" rows="2" maxlength="500" placeholder="Bugün nasıl geçti?">' + Ly.esc(rec.not || '') + '</textarea></div>' +
            '<button class="btn block" type="submit">' + Ly.icon('check') + 'Bugünü kaydet</button>' +
          '</form>') +
          Ly.card('Son 14 gün uyku', '<div class="chart-wrap" style="height:190px"><canvas id="sleepChart"></canvas></div><div class="legend"><span>Uyku saati · bugün sağdaki</span></div>', {}) +
        '</div>' +
        '<div class="stack">' +
          Ly.card('Haftalık denge', '<div class="health-metric"><div class="health-ico">' + Ly.icon('moon') + '</div><div style="flex:1"><div class="health-val">' + (Ly.healthAvg(7).sleep || '—') + ' saat</div><div class="health-lbl">ortalama uyku</div></div><span class="badge ' + ((Ly.healthAvg(7).sleep || 0) >= 7 ? 'good' : 'warn') + '">' + ((Ly.healthAvg(7).sleep || 0) >= 7 ? 'iyi' : 'hedef 7+') + '</span></div><div class="health-metric"><div class="health-ico">' + Ly.icon('heart') + '</div><div style="flex:1"><div class="health-val">' + (Ly.healthAvg(7).mood || '—') + ' / 5</div><div class="health-lbl">ortalama ruh hâli</div></div></div><div class="health-metric"><div class="health-ico">' + Ly.icon('alert') + '</div><div style="flex:1"><div class="health-val">' + (Ly.healthAvg(7).stress || '—') + ' / 5</div><div class="health-lbl">ortalama stres</div></div></div>' + (b.score >= 3 ? '<div class="burnout">' + Ly.icon('alert', 'icon-sm') + '<div><b>Tükenmişlik riski: ' + b.level + '</b><br>' + Ly.esc(b.reasons.join(', ') || 'Dinlenmeyi ihmal etme.') + '. Bugün 20 dakika yürüyüş ve erken uyku planla. Gerekirse bir yetişkinden destek iste.</div></div>' : '<div class="field-hint mt-3">Şu an denge iyi görünüyor. Bu ritmi koru; 7 saat uyku ve kısa molalar netlerini korur.</div>') +
            '<button class="btn btn-soft block btn-sm mt-3" type="button" data-open-ai="Uyku, stres, enerji ve çalışma sürelerimi değerlendir; tükenmişliği önlemek için bu hafta uygulayabileceğim 5 somut öneri ver.">' + Ly.icon('sparkles', 'icon-sm') + 'Koça danış</button>') +
          Ly.card('Son 7 gün', history.map(h => '<div class="health-metric"><div class="health-ico" style="width:32px;height:32px">' + (h.r ? Ly.esc(Ly.moodList[Math.max(0, Math.min(4, Math.round(h.r.mood || 3) - 1))].e) : '·') + '</div><div style="flex:1"><div class="text-sm">' + Ly.esc(Ly.relativeDay(h.ds)) + '</div><div class="health-lbl">' + (h.r ? (h.r.uyku || '—') + ' sa · stres ' + (h.r.stres || '—') + '/5' : 'kayıt yok') + '</div></div>' + (h.r ? '<span class="badge ' + ((h.r.uyku || 0) >= 7 ? 'good' : 'warn') + '">' + (h.r.spor ? h.r.spor + ' dk' : '') + '</span>' : '') + '</div>').join(''), {}) +
          Ly.card('Küçük hatırlatma', '<p class="field-hint">Bu ekran tıbbi teşhis koymaz. Uzun süren uykusuzluk, umutsuzluk veya panik hâlinde güvendiğin bir yetişkine ve bir sağlık profesyoneline başvur. Uyku ve düzenli hareket, en az bir deneme kadar değerlidir.</p>') +
        '</div>' +
      '</div>';
  },
  mount(view) {
    const mood = view.querySelector('#moodValue');
    view.querySelectorAll('[data-mood]').forEach(b => b.addEventListener('click', () => {
      if (mood) mood.value = b.dataset.mood;
      view.querySelectorAll('[data-mood]').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
    }));
    const stress = view.querySelector('#stress'), out = view.querySelector('#stressOut');
    if (stress && out) stress.addEventListener('input', () => out.textContent = stress.value + '/5');
    const form = view.querySelector('#healthForm');
    if (form) form.addEventListener('submit', ev => {
      ev.preventDefault();
      const fd = new FormData(form);
      Ly.saveHealth({
        uyku: parseFloat(fd.get('sleep')) || 0, mood: parseInt(fd.get('mood'), 10) || 3,
        stres: parseInt(fd.get('stress'), 10) || 3, enerji: parseInt(fd.get('energy'), 10) || 3,
        spor: parseInt(fd.get('sport'), 10) || 0, not: String(fd.get('note') || '').trim()
      });
    });
    const canvas = view.querySelector('#sleepChart');
    if (canvas) {
      const data = [];
      for (let i = 13; i >= 0; i--) { const ds = Ly.addDays(Ly.today(), -i); const r = Ly.healthRecord(ds); data.push({ ds, v: r ? +r.uyku || 0 : 0 }); }
      requestAnimationFrame(() => Ly.drawBars(canvas, data.map(d => Ly.fmtShort(d.ds)), [data.map(d => d.v)], { highlight: 13, ariaLabel: 'Son 14 gün uyku grafiği' }));
    }
  }
});

/* ---------- Hedef ---------- */
Ly.pages.hedef = Object.assign({}, Ly.pages.hedef, {
  render(S) {
    const p = S.profil;
    const cd = Ly.examCountdown();
    const sources = S.kaynaklar.filter(k => k.s !== 1);
    const kalanVideo = sources.reduce((a, k) => a + Math.max(0, (k.toplamVideo || 0) - Ly.sourceProgress(k).done), 0);
    const kalanGun = Math.max(1, cd);
    const gerekli = Math.ceil(kalanVideo / kalanGun * 10) / 10;
    const topics = MUF.map(m => ({ m, pct: Ly.konuPct(m) }));
    const konuPct = Ly.konuOverall('TYT') && Ly.konuOverall('AYT') ? Math.round((Ly.konuOverall('TYT') + Ly.konuOverall('AYT')) / 2) : Ly.konuOverall('TYT');
    const tyt = Ly.latestExam('TYT'), ayt = Ly.latestExam('AYT');
    const tytNet = tyt ? Ly.examNet(tyt).net : 0, aytNet = ayt ? Ly.examNet(ayt).net : 0;
    return '<div class="page-head"><div><div class="page-title">Hedefim</div><div class="page-sub">2027 YKS · tıp hedefi · ' + Math.max(0, cd) + ' gün</div></div><div class="actions"><button class="btn btn-soft btn-sm" type="button" data-open-ai="Hedefim ve mevcut durumuma göre 2027 YKS için gerçekçi bir yol haritası çıkar.">' + Ly.icon('sparkles', 'icon-sm') + 'Yol haritası</button></div></div>' +
      '<section class="hero"><div class="between wrap" style="align-items:flex-start"><div style="flex:1;min-width:230px"><span class="badge">' + Ly.icon('target', 'icon-sm') + ' Hedefin</span><div class="hero-title">' + Ly.esc(p.universite || 'Tıp Fakültesi') + '</div><p class="hero-text mt-2">' + Ly.esc(p.bolum || 'Tıp Fakültesi') + (p.hedefSiralama ? ' · ilk ' + Ly.esc(p.hedefSiralama) : '') + '</p><div class="hero-meta">' + Ly.pill('calendar', Ly.fmtDate(p.sinavTarihi)) + Ly.pill('flame', Ly.streak() + ' gün seri') + Ly.pill('layers', kalanVideo + ' video kaldı') + '</div></div>' + Ly.ring(Math.min(100, konuPct), '%' + konuPct, 'konu ilerlemesi', 124) + '</div></section>' +
      '<div class="grid grid-4 mt-4">' +
        '<div class="card"><div class="stat-lbl">Sınava kalan</div><div class="stat-num mt-1">' + Math.max(0, cd) + '<span class="text-sm muted"> gün</span></div><div class="card-sub mt-2">' + Ly.esc(Ly.fmtDate(p.sinavTarihi)) + '</div></div>' +
        '<div class="card"><div class="stat-lbl">Günlük video gereksinimi</div><div class="stat-num mt-1">' + gerekli + '</div><div class="card-sub mt-2">mevcut hedef ' + (p.gunlukVideoHedef || 2) + '</div></div>' +
        '<div class="card"><div class="stat-lbl">TYT son net</div><div class="stat-num mt-1">' + tytNet + (p.tytHedef ? '<span class="text-sm muted"> / ' + Ly.esc(p.tytHedef) + '</span>' : '') + '</div><div class="bar mt-3"><i style="width:' + (p.tytHedef ? Math.min(100, tytNet / p.tytHedef * 100) : 0) + '%"></i></div></div>' +
        '<div class="card"><div class="stat-lbl">AYT son net</div><div class="stat-num mt-1">' + aytNet + (p.aytHedef ? '<span class="text-sm muted"> / ' + Ly.esc(p.aytHedef) + '</span>' : '') + '</div><div class="bar mt-3"><i style="width:' + (p.aytHedef ? Math.min(100, aytNet / p.aytHedef * 100) : 0) + '%"></i></div></div>' +
      '</div>' +
      '<div class="grid mt-4" style="grid-template-columns:minmax(0,1.25fr) minmax(0,.75fr)">' +
        Ly.card('Hedef bilgileri', '<form id="targetForm" class="stack">' +
          '<div class="grid grid-2"><div class="field"><label class="label" for="prName">Adın</label><input id="prName" name="name" maxlength="60" value="' + Ly.esc(p.ad || '') + '" placeholder="Adın"></div><div class="field"><label class="label" for="prField">Alanın</label><select id="prField" name="alan">' + ['SAY', 'EA', 'SÖZ', 'DİL'].map(a => '<option ' + (p.alan === a ? 'selected' : '') + '>' + a + '</option>').join('') + '</select></div></div>' +
          '<div class="grid grid-2"><div class="field"><label class="label" for="prUni">Hedef üniversite</label><input id="prUni" name="uni" maxlength="90" value="' + Ly.esc(p.universite || '') + '" placeholder="Hacettepe Üniversitesi"></div><div class="field"><label class="label" for="prDept">Hedef bölüm</label><input id="prDept" name="dept" maxlength="90" value="' + Ly.esc(p.bolum || 'Tıp Fakültesi') + '"></div></div>' +
          '<div class="grid grid-2"><div class="field"><label class="label" for="prRank">Hedef sıralama</label><input id="prRank" name="rank" maxlength="20" value="' + Ly.esc(p.hedefSiralama || '') + '" placeholder="5.000"></div><div class="field"><label class="label" for="prExam">YKS tarihi</label><input id="prExam" name="exam" type="date" value="' + Ly.esc(p.sinavTarihi || '2027-06-19') + '"></div></div>' +
          '<div class="grid grid-2"><div class="field"><label class="label" for="prTyt">TYT net hedefi</label><input id="prTyt" name="tyt" type="number" min="0" max="120" step="0.5" value="' + Ly.esc(p.tytHedef || '') + '" placeholder="95"></div><div class="field"><label class="label" for="prAyt">AYT net hedefi</label><input id="prAyt" name="ayt" type="number" min="0" max="120" step="0.5" value="' + Ly.esc(p.aytHedef || '') + '" placeholder="70"></div></div>' +
          '<div class="grid grid-3"><div class="field"><label class="label" for="prVideo">Günlük video</label><input id="prVideo" name="video" type="number" min="1" max="20" value="' + Ly.esc(p.gunlukVideoHedef || 2) + '"></div><div class="field"><label class="label" for="prQuestion">Günlük soru</label><input id="prQuestion" name="question" type="number" min="0" max="1000" value="' + Ly.esc(p.gunlukSoruHedef || 120) + '"></div><div class="field"><label class="label" for="prMinute">Günlük dakika</label><input id="prMinute" name="minute" type="number" min="0" max="960" step="15" value="' + Ly.esc(p.gunlukDakikaHedef || 240) + '"></div></div>' +
          '<div class="field"><label class="label" for="prMotto">Kendi motivasyon cümlen</label><input id="prMotto" name="motto" maxlength="160" value="' + Ly.esc(p.motto || '') + '" placeholder="Beyaz önlük için bugün de çalışıyorum."></div>' +
          '<button class="btn" type="submit">' + Ly.icon('check') + 'Hedefleri kaydet</button></form>', {}) +
        '<div class="stack">' +
          Ly.card('Tempo kontrolü', '<div class="progress-mini"><div class="top"><span>Video planı</span><b>' + (kalanVideo ? gerekli + '/gün' : '✓') + '</b></div><div class="bar"><i style="width:' + (p.gunlukVideoHedef ? Math.min(100, gerekli / p.gunlukVideoHedef * 100) : 0) + '%"></i></div></div><div class="progress-mini mt-3"><div class="top"><span>Konu ilerlemesi</span><b>%' + konuPct + '</b></div><div class="bar"><i style="width:' + konuPct + '%"></i></div></div><p class="field-hint mt-3">' + (gerekli > (p.gunlukVideoHedef || 2) ? 'Kalan video sayısı günlük hedefinin üstünde. Hafta sonu 1-2 ek video veya hedefi gerçekçi güncelle.' : 'Tempo hedefinle uyumlu görünüyor. İstikrar hızın önünde.') + '</p>') +
          Ly.card('Ders ilerlemesi', topics.map(t => '<div class="progress-mini" style="margin-bottom:10px"><div class="top"><span>' + Ly.esc(t.m.ders) + '</span><b>%' + t.pct + '</b></div><div class="bar"><i style="width:' + t.pct + '%"></i></div></div>').join('')) +
          Ly.card('Tıp hedefi notu', '<p class="field-hint">Hedefini her gün görmek motivasyonu artırır ama panik yaratabilir. Odaklanman gereken şey yarının 1 neti; 2 yıl sonraki sonuç değil.</p><button class="btn btn-soft btn-sm block mt-3" type="button" data-go="analiz">Netlerimi gör</button>') +
        '</div>' +
      '</div>';
  },
  mount(view) {
    const form = view.querySelector('#targetForm');
    if (form) form.addEventListener('submit', ev => {
      ev.preventDefault();
      const fd = new FormData(form);
      Object.assign(Ly.state.profil, {
        ad: String(fd.get('name') || '').trim(), alan: String(fd.get('alan') || 'SAY'),
        universite: String(fd.get('uni') || '').trim(), bolum: String(fd.get('dept') || 'Tıp Fakültesi').trim(),
        hedefSiralama: String(fd.get('rank') || '').trim(), sinavTarihi: String(fd.get('exam') || '2027-06-19'),
        tytHedef: String(fd.get('tyt') || ''), aytHedef: String(fd.get('ayt') || ''),
        gunlukVideoHedef: Math.max(1, parseInt(fd.get('video'), 10) || 2),
        gunlukSoruHedef: Math.max(0, parseInt(fd.get('question'), 10) || 120),
        gunlukDakikaHedef: Math.max(0, parseInt(fd.get('minute'), 10) || 240),
        motto: String(fd.get('motto') || '').trim(), u: Ly.now()
      });
      Ly.save(); Ly.refreshShell(); Ly.toast('Hedefler güncellendi', { type: 'good' }); Ly.renderPage();
    });
  }
});

})();