/* Space seekers in the buyer dashboard: "Spaces for you" (what our team shortlisted, as slides), "What I want"
   (their words and sample pictures) and "My bookings". Data comes from /api/seeker (routes/seeker.js). */
(function () {
  let data = null;
  const load = async (fresh) => (data = fresh || !data ? await api('/seeker') : data);
  const $ = id => document.getElementById(id);

  // ---------- slides ----------
  // One space per slide: big picture with arrows and dots for its pictures, the details beside it, and
  // "Book this" / "Not for me". Arrow keys move between pictures; "Present" opens it full screen.
  function slides(el, items, { onChange } = {}) {
    let i = 0, ph = 0;
    const draw = () => {
      const it = items[i];
      const pics = it.photos.length ? it.photos : [null];
      ph = Math.min(ph, pics.length - 1);
      el.innerHTML = `<div class="sk-deck" tabindex="0" aria-roledescription="slides" aria-label="Spaces picked for you">
        <div class="sk-stage">
          ${pics[ph] ? `<img src="${esc(pics[ph])}" alt="${esc(it.title)}, picture ${ph + 1} of ${pics.length}">` : '<div class="sk-nopic" aria-hidden="true">🏛️</div>'}
          ${pics.length > 1 ? `<button class="sk-arrow prev" type="button" data-ph="-1" aria-label="Previous picture">‹</button><button class="sk-arrow next" type="button" data-ph="1" aria-label="Next picture">›</button>
            <div class="sk-dots">${pics.map((_, k) => `<button type="button" data-dot="${k}" aria-label="Picture ${k + 1}" ${k === ph ? 'aria-current="true"' : ''}></button>`).join('')}</div>` : ''}
          <span class="sk-counter">Space ${i + 1} of ${items.length}</span>
          <button class="sk-present" type="button" data-present aria-label="Show full screen">⛶ Present</button>
        </div>
        <div class="sk-info">
          <span class="pill ${it.status === 'confirmed' ? 'approved' : it.status === 'book' ? 'pending' : it.status === 'pass' ? 'rejected' : 'info'}">${esc(it.statusText)}</span>
          <h2>${esc(it.title)}</h2>
          <ul class="sk-facts">${[['📍', it.area], ['📐', it.size], ['💰', it.price]].filter(x => x[1]).map(([ic, v]) => `<li><span aria-hidden="true">${ic}</span> ${esc(v)}</li>`).join('')}</ul>
          ${it.notes ? `<p class="sk-notes">${esc(it.notes)}</p>` : ''}
          ${it.status === 'shared' || it.status === 'pass' ? `<form class="sk-book" novalidate>
              <label for="skWhen">When do you need it?</label><input id="skWhen" name="when" maxlength="200" placeholder="e.g. Sat 20 Dec, 6–10 PM, or Mon–Fri 6–8 AM">
              <label for="skNote">Anything else? <span class="hint">(optional)</span></label><textarea id="skNote" name="note" rows="2" maxlength="1000" placeholder="Number of people, setup, questions…"></textarea>
              <p class="error-box" role="alert"></p>
              <div class="sk-actions"><button class="btn" type="submit">Book this</button>${it.status === 'shared' ? '<button class="btn ghost" type="button" data-pass>Not for me</button>' : ''}</div>
            </form>`
          : it.status === 'book' ? `<p class="meta">You asked to book this${it.respondedAt ? ' on ' + fmtDate(it.respondedAt) : ''}. Our team is confirming with the owner and will call you.</p>`
          : `<p class="meta">Booked${it.confirmedAt ? ' on ' + fmtDate(it.confirmedAt) : ''}. Your PMB manager shares the details and payment.</p>`}
          <div class="sk-nav"><button class="btn ghost small" type="button" data-go="-1" ${i ? '' : 'disabled'}>← Previous space</button>
            <button class="btn ghost small" type="button" data-go="1" ${i < items.length - 1 ? '' : 'disabled'}>Next space →</button></div>
        </div>
      </div>
      <div class="sk-strip" role="list">${items.map((x, k) => `<button type="button" role="listitem" data-jump="${k}" class="${k === i ? 'on' : ''}">
        ${x.photos[0] ? `<img src="${esc(x.photos[0])}" alt="" loading="lazy">` : '<span aria-hidden="true">🏛️</span>'}<span>${esc(x.title)}</span></button>`).join('')}</div>`;
    };
    el.onclick = async e => {
      const t = e.target.closest('button');
      if (!t) return;
      if (t.dataset.ph) { const n = Math.max(1, items[i].photos.length); ph = (ph + Number(t.dataset.ph) + n) % n; draw(); }
      else if (t.dataset.dot) { ph = Number(t.dataset.dot); draw(); }
      else if (t.dataset.go) { i = Math.max(0, Math.min(items.length - 1, i + Number(t.dataset.go))); ph = 0; draw(); }
      else if (t.dataset.jump) { i = Number(t.dataset.jump); ph = 0; draw(); }
      else if ('present' in t.dataset) { const d = el.querySelector('.sk-deck'); document.fullscreenElement ? document.exitFullscreen() : d.requestFullscreen?.(); }
      else if ('pass' in t.dataset) await respond('pass', {});
      el.querySelector('.sk-deck')?.focus({ preventScroll: true });
    };
    el.onkeydown = e => {
      if (e.target.closest('input, textarea')) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const n = Math.max(1, items[i].photos.length), d = e.key === 'ArrowRight' ? 1 : -1;
        if (n > 1 && !e.shiftKey) ph = (ph + d + n) % n; else { i = Math.max(0, Math.min(items.length - 1, i + d)); ph = 0; }
        draw(); el.querySelector('.sk-deck')?.focus({ preventScroll: true }); e.preventDefault();
      }
    };
    el.onsubmit = async e => {
      e.preventDefault();
      const f = e.target;
      await respond('book', { when: f.when.value, note: f.note.value }, f);
    };
    async function respond(action, body, form) {
      const btn = form?.querySelector('[type=submit]');
      if (btn) btn.disabled = true;
      try {
        const r = await api(`/seeker/shortlist/${encodeURIComponent(items[i].id)}/respond`, { method: 'POST', body: { action, ...body } });
        items[i] = r.item;
        toast(action === 'book' ? 'Booking requested. Our team will confirm with the owner and call you.' : 'Noted. We’ll keep looking for you.');
        onChange && onChange();
        draw();
      } catch (ex) { if (form) { form.querySelector('.error-box').textContent = ex.message; btn.disabled = false; } else toast(ex.message, true); }
    }
    draw();
  }

  // ---------- Spaces for you ----------
  async function renderSpaces() {
    const el = $('spacesBox');
    try {
      const d = await load(true);
      badge(d);
      if (!d.ctaSigned) {
        el.innerHTML = `<div class="sk-hero">
          <div><h2>${d.waiting ? `${d.waiting} space${d.waiting === 1 ? ' is' : 's are'} waiting for you` : 'One step and we start sending you spaces'}</h2>
            <p>Sign your CTA (two minutes: book and pay through PMB, keep the pictures private). As soon as you sign, you see the pictures of every space our team picks for you, right here as slides, and on WhatsApp.</p>
            <a class="btn" href="#cta">Sign my CTA</a></div>
          <ol class="sk-steps"><li class="done">Tell us what you need</li><li>Sign your CTA</li><li>See the spaces as slides</li><li>Book the one you like</li></ol></div>
          ${wantNudge(d)}`;
        return;
      }
      const live = d.shortlist.filter(x => x.status !== 'pass').concat(d.shortlist.filter(x => x.status === 'pass'));
      if (!live.length) {
        el.innerHTML = `<div class="sk-hero"><div><h2>Our team is picking spaces for you</h2>
          <p>You’ll see them here as slides, with pictures, usually within two working days, and we’ll message you on WhatsApp. Meanwhile, add a few sample pictures of what you like so we pick better.</p>
          <a class="btn" href="#want">Add sample pictures</a> <button class="btn ghost" type="button" data-find-for-me>Find it for me</button></div>
          <ol class="sk-steps"><li class="done">Tell us what you need</li><li class="done">Sign your CTA</li><li>See the spaces as slides</li><li>Book the one you like</li></ol></div>`;
        el.querySelector('[data-find-for-me]').onclick = () => window.Market && Market.openConcierge(window.__buyer);
        return;
      }
      slides(el, live, { onChange: () => { load(true).then(badge); } });
    } catch (e) { el.innerHTML = `<p class="error-box">${esc(e.message)}</p>`; }
  }
  const wantNudge = d => d.samples.length ? '' : `<div class="sk-nudge"><span aria-hidden="true">🖼️</span><div><strong>Show us what you like</strong>
    <p class="meta">Add a few sample pictures of the kind of space you want, and we’ll pick closer matches.</p></div><a class="btn ghost small" href="#want">Add pictures</a></div>`;
  function badge(d) {
    const b = $('spacesBadge');
    const n = d.ctaSigned ? d.shortlist.filter(x => x.status === 'shared').length : d.waiting;
    if (b) { b.hidden = !n; b.textContent = n; }
  }

  // ---------- What I want ----------
  async function renderWant() {
    const el = $('wantBox');
    try {
      const d = await load(true);
      const n = d.need || {};
      const facts = [['For', n.for], ['Area', n.area], ['When', n.when], ['People', n.people], ['Budget', n.budget]].filter(x => x[1]);
      el.innerHTML = `<div class="sk-want">
        <div class="panel">
          <h3>Your request</h3>
          ${facts.length ? `<table class="cta-sheet"><tbody>${facts.map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table>` : '<p class="meta">Not filled yet.</p>'}
          <form id="wishForm" novalidate><label for="wish">In your words: what would the perfect space be like?</label>
            <textarea id="wish" rows="4" maxlength="1500" placeholder="e.g. A bright hall with wooden flooring and mirrors, AC, parking for 10 cars, near Jayanagar metro">${esc(n.wish || '')}</textarea>
            <button class="btn small" type="submit">Save</button></form>
        </div>
        <div class="panel">
          <h3>Sample pictures <span class="meta">(${d.samples.length}/8)</span></h3>
          <p class="meta">Pictures of spaces you like (from Instagram, Google or your phone). Only you and our team see them.</p>
          <div class="sk-samples">${d.samples.map(s => `<figure><img src="${esc(s.url)}" alt="${esc(s.title)}" loading="lazy"><figcaption>${esc(s.title)}</figcaption>
            <button type="button" class="sk-x" data-del="${esc(s.id)}" aria-label="Remove ${esc(s.title)}">×</button></figure>`).join('')}
            ${d.samples.length < 8 ? `<label class="sk-add"><input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden id="sampleFiles"><span aria-hidden="true">＋</span>Add pictures</label>` : ''}</div>
          <p class="meta" id="sampleMsg" role="status"></p>
        </div></div>`;
      $('wishForm').onsubmit = async e => {
        e.preventDefault();
        try { await api('/seeker/wish', { method: 'PATCH', body: { wish: $('wish').value } }); toast('Saved. Our team will see it.'); } catch (ex) { toast(ex.message, true); }
      };
      el.querySelectorAll('[data-del]').forEach(b => (b.onclick = async () => {
        try { await api('/seeker/samples/' + encodeURIComponent(b.dataset.del), { method: 'DELETE' }); renderWant(); } catch (ex) { toast(ex.message, true); }
      }));
      const files = $('sampleFiles');
      if (files) files.onchange = async () => {
        const list = [...files.files].slice(0, 8 - d.samples.length);
        for (const [k, f] of list.entries()) {
          $('sampleMsg').textContent = `Uploading ${k + 1} of ${list.length}…`;
          const fd = new FormData(); fd.append('file', f); fd.append('title', f.name.replace(/\.[^.]+$/, '').slice(0, 60) || 'Sample picture');
          try { await api('/seeker/samples', { method: 'POST', body: fd }); } catch (ex) { toast(ex.message, true); break; }
        }
        renderWant();
      };
    } catch (e) { el.innerHTML = `<p class="error-box">${esc(e.message)}</p>`; }
  }

  // ---------- My bookings ----------
  async function renderBookings() {
    const el = $('myBookingsBox');
    try {
      const d = await load(true);
      const mine = d.shortlist.filter(x => x.status === 'book' || x.status === 'confirmed');
      el.innerHTML = mine.length ? `<div class="sk-bookings">${mine.map(it => `<article class="sk-bk">
          ${it.photos[0] ? `<img src="${esc(it.photos[0])}" alt="" loading="lazy">` : '<span class="sk-bk-pic" aria-hidden="true">🏛️</span>'}
          <div><h3>${esc(it.title)}</h3><p class="meta">${esc([it.area, it.price].filter(Boolean).join(' · '))}</p>
            <ol class="mk-steps"><li class="done">Requested</li><li class="${it.status === 'confirmed' ? 'done' : ''}">Team confirming with the owner</li><li class="${it.status === 'confirmed' ? 'done' : ''}">Booked</li><li class="${it.status === 'confirmed' ? 'done' : ''}">Details & payment</li></ol>
            ${it.reply ? `<p class="meta">Your note: ${esc(it.reply)}</p>` : ''}</div></article>`).join('')}</div>`
        : `<div class="empty"><strong>No bookings yet</strong>${d.ctaSigned ? 'Open <a href="#spaces">Spaces for you</a> and press “Book this” on a space you like.' : 'Sign <a href="#cta">your CTA</a> to see the spaces our team picks for you.'}</div>`;
    } catch (e) { el.innerHTML = `<p class="error-box">${esc(e.message)}</p>`; }
  }

  window.Seeker = { renderSpaces, renderWant, renderBookings, refresh: () => load(true).then(badge).catch(() => {}) };
})();
