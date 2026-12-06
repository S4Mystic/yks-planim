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
