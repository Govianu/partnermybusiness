/* Marketplace UI shared by the public "Find" page and every dashboard.
   Partnermybusiness is the third party: listings go live when published, requests go to the seller, and when the seller
   accepts, the PMB team approves the match and collects its share. Contact details are never shared between them. */
(function () {
  const UNITS = [['slot', 'per slot'], ['hour', 'per hour'], ['day', 'per day'], ['session', 'per session'], ['event', 'per event'], ['project', 'per project'], ['month', 'per month']];
  const dialog = id => {
    let d = document.getElementById(id);
    if (!d) { d = document.createElement('dialog'); d.id = id; d.className = 'gdialog'; document.body.appendChild(d); }
    return d;
  };

  // ---------- Browse: who is offering what ----------
  const AMENITIES = ['AC', 'Parking', 'Wi-Fi', 'Washrooms', 'Power backup', 'Drinking water', 'Projector', 'Sound system', 'Stage', 'Lighting',
    'Seating', 'Kitchen', 'Changing room', 'Mirrors', 'Lift', 'Wheelchair access', 'Security', 'Housekeeping'];
  const GRADS = ['#1B3A9E,#3B5BDB', '#C2255C,#E8590C', '#0B7285,#2B8A3E', '#5F3DC4,#AE3EC9', '#D9480F,#F08C00', '#1098AD,#0CA678'];
  const grad = l => GRADS[[...String(l.title || '')].reduce((a, c) => a + c.charCodeAt(0), 0) % GRADS.length];
  const cover = l => l.photos?.length ? `<img src="${esc(l.photos[0])}" alt="" loading="lazy">`
    : `<span class="mk-ph-none" style="--g:linear-gradient(135deg,${grad(l)})">${esc(String(l.title || '?').trim()[0] || '?')}</span>`;
  function card(l, { canRequest = true } = {}) {
    const facts = [l.area, l.capacity && `Up to ${l.capacity} people`].filter(Boolean);
    const am = l.amenities || [];
    return `<article class="mk-card" data-open="${esc(l.id)}" tabindex="0">
      <div class="mk-photo">${cover(l)}
        <span class="mk-kind">${l.kind === 'space' ? 'Space' : 'Professional'}</span>
        ${l.photos?.length > 1 ? `<span class="mk-nph">${l.photos.length} photos</span>` : ''}</div>
      <div class="mk-body">
        <h3>${esc(l.title)}</h3>
        <p class="mk-seller">${esc(l.seller)}${facts.length ? ` · ${facts.map(esc).join(' · ')}` : ''}</p>
        ${l.availability ? `<p class="mk-hours">${esc(l.availability)}</p>` : ''}
        ${am.length ? `<ul class="mk-am">${am.slice(0, 4).map(a => `<li>${esc(a)}</li>`).join('')}${am.length > 4 ? `<li>+${am.length - 4}</li>` : ''}</ul>` : ''}
        <div class="mk-foot"><strong>${esc(l.priceText)}${l.youReceive && !canRequest ? `<span class="mk-get">You receive ${inr(l.youReceive)}</span>` : ''}</strong>
          ${canRequest ? `<button class="btn small" type="button" data-request="${esc(l.id)}">Book</button>` : ''}</div>
      </div>
    </article>`;
  }

  // ---------- One space: photos as slides, hours, amenities, price ----------
  function openDetail(l, user, { canRequest = true } = {}) {
    if (!l) return;
    const d = dialog('mkDetail');
    d.classList.add('mk-detail-dlg');
    const ph = l.photos || [];
    let i = 0;
    d.innerHTML = `<div class="mk-detail">
      <div class="mk-gal">${ph.length ? `<img class="mk-gal-img" src="${esc(ph[0])}" alt="${esc(l.title)}">` : cover(l)}
        ${ph.length > 1 ? '<button type="button" class="mk-gal-nav prev" aria-label="Previous photo">‹</button><button type="button" class="mk-gal-nav next" aria-label="Next photo">›</button><span class="mk-gal-n"></span>' : ''}
        <button type="button" class="mk-x" data-close aria-label="Close">×</button></div>
      ${ph.length > 1 ? `<div class="mk-thumbs">${ph.map((p, n) => `<button type="button" data-ph="${n}"><img src="${esc(p)}" alt="" loading="lazy"></button>`).join('')}</div>` : ''}
      <div class="mk-detail-in">
        <h2>${esc(l.title)}</h2>
        <p class="mk-seller">${esc(l.seller)}${l.area ? ` · ${esc(l.area)}` : ''}</p>
        <dl class="mk-dl">
          <div><dt>Price</dt><dd>${esc(l.priceText)}</dd></div>
          ${l.availability ? `<div><dt>Free</dt><dd>${esc(l.availability)}</dd></div>` : ''}
          ${l.capacity ? `<div><dt>Fits</dt><dd>Up to ${l.capacity} people</dd></div>` : ''}
        </dl>
        ${l.description ? `<p class="mk-detail-desc">${esc(l.description)}</p>` : ''}
        ${(l.amenities || []).length ? `<h3>Amenities</h3><ul class="mk-am big">${l.amenities.map(a => `<li>${esc(a)}</li>`).join('')}</ul>` : ''}
        <p class="mk-note">You book through PMB: the owner never sees your number, and our team confirms everything with them.</p>
        ${canRequest ? '<div class="gdialog-actions"><button type="button" class="btn ghost" data-close>Close</button><button type="button" class="btn" data-book>Book this space</button></div>' : ''}
      </div></div>`;
    const show = n => {
      if (!ph.length) return;
      i = (n + ph.length) % ph.length;
      d.querySelector('.mk-gal-img').src = ph[i];
      const c = d.querySelector('.mk-gal-n'); if (c) c.textContent = `${i + 1} / ${ph.length}`;
      d.querySelectorAll('[data-ph]').forEach(b => b.classList.toggle('on', Number(b.dataset.ph) === i));
    };
    show(0);
    d.onclick = e => {
      if (e.target === d || e.target.closest('[data-close]')) return d.close();
      if (e.target.closest('.prev')) return show(i - 1);
      if (e.target.closest('.next')) return show(i + 1);
      const t = e.target.closest('[data-ph]'); if (t) return show(Number(t.dataset.ph));
      if (e.target.closest('[data-book]')) { d.close(); openRequest(l, user); }
    };
    d.onkeydown = e => { if (e.key === 'ArrowLeft') show(i - 1); if (e.key === 'ArrowRight') show(i + 1); };
    d.showModal();
  }

  function renderBrowse(el, { user = null, ownId = null } = {}) {
    el.innerHTML = `
      <form class="mk-search" role="search">
        <div class="mk-tabs" role="group" aria-label="What are you looking for">
          <button type="button" data-kind="" aria-pressed="true">Everything</button>
          <button type="button" data-kind="space" aria-pressed="false">Spaces</button>
          <button type="button" data-kind="service" aria-pressed="false">Professionals</button>
        </div>
        <div class="mk-fields">
          <label><span class="sr-only">Search</span><input name="q" placeholder="Banquet hall, private chef, yoga studio…"></label>
          <label><span class="sr-only">Area</span><input name="area" placeholder="Area, e.g. Sadashivnagar"></label>
          <label><span class="sr-only">People</span><input name="people" type="number" min="1" placeholder="People"></label>
          <button class="btn" type="submit">Search</button>
        </div>
      </form>
      <p class="meta mk-count" role="status"></p>
      <div class="mk-grid"></div>
      <div class="mk-concierge">
        <div><h3>Can’t find what you need?</h3><p class="meta">Tell us what you’re looking for. Our team finds the right space or professional and gets back to you.</p></div>
        <button class="btn" type="button" data-concierge>Find it for me</button>
      </div>`;
    let kind = '', items = [];
    const form = el.querySelector('form');
    async function load() {
      const p = new URLSearchParams({ kind, q: form.q.value, area: form.area.value, people: form.people.value });
      const grid = el.querySelector('.mk-grid');
      grid.innerHTML = '<p class="meta">Loading…</p>';
      try { items = (await api('/market/listings?' + p)).listings; }
      catch (e) { grid.innerHTML = `<p class="error-box">${esc(e.message)}</p>`; return; }
      const shown = ownId ? items.map(l => ({ ...l, own: false })) : items;
      el.querySelector('.mk-count').textContent = `${shown.length} ${shown.length === 1 ? 'listing' : 'listings'}`;
      grid.innerHTML = shown.length ? shown.map(l => card(l)).join('')
        : `<div class="empty"><strong>Nothing matches yet</strong>Try a different search, or press “Find it for me” and our team will look for you.</div>`;
    }
    form.addEventListener('submit', e => { e.preventDefault(); load(); });
    el.addEventListener('click', e => {
      const k = e.target.closest('[data-kind]');
      if (k) { kind = k.dataset.kind; el.querySelectorAll('[data-kind]').forEach(b => b.setAttribute('aria-pressed', String(b === k))); load(); }
      const r = e.target.closest('[data-request]');
      if (r) return openRequest(items.find(l => l.id === r.dataset.request), user);
      if (e.target.closest('[data-concierge]')) return openConcierge(user);
      const o = e.target.closest('[data-open]');
      if (o) openDetail(items.find(l => l.id === o.dataset.open), user);
    });
    el.addEventListener('keydown', e => { const o = e.target.closest?.('[data-open]'); if (o && e.key === 'Enter' && e.target === o) openDetail(items.find(l => l.id === o.dataset.open), user); });
    load();
    return { reload: load };
  }

  // ---------- Request to book: logged in, CTA signed and KYC done first (the server checks too) ----------
  async function openRequest(l, user, onDone) {
    if (!l) return;
    if (!user) {
      if (window.SeekFlow) return window.SeekFlow.request({ need: l.title, area: l.area || '' });
      location.href = '/login?next=' + encodeURIComponent(location.pathname + location.search); return;
    }
    const d = dialog('mkRequest');
    let ready = { ready: true };
    try { ready = await api('/market/ready'); } catch { /* the server checks again on send */ }
    if (!ready.ready) {
      const cta = ready.code === 'CTA_REQUIRED';
      d.innerHTML = `<div class="gdialog-body"><h2>${cta ? 'One step first: sign your CTA' : 'One step first: your KYC'}</h2>
        <p>${esc(ready.error)}</p>
        <p class="meta">Every booking goes through PMB. Both you and the space owner sign the CTA and complete KYC before a booking, so everyone is covered.</p>
        <div class="gdialog-actions"><button type="button" class="btn ghost" data-close>Later</button>
          <a class="btn" href="${esc(cta ? ready.ctaUrl || '/buyer#cta' : ready.profileUrl || '/buyer#profile')}">${cta ? 'Sign my CTA' : 'Complete KYC'}</a></div></div>`;
      d.onclick = e => { if (e.target.closest('[data-close]')) d.close(); };
      return d.showModal();
    }
    d.innerHTML = `<form method="dialog" class="gdialog-body" novalidate>
      <h2>Book this space</h2>
      <p class="meta"><strong>${esc(l.title)}</strong>, ${esc(l.seller)}. ${esc(l.priceText)}</p>
      <p class="mk-note">Your request goes to the owner. When they accept, our team confirms the booking and coordinates everything. Your contact details are never shared with the owner.</p>
      <div class="field"><label for="rqPurpose">What is it for?</label><input id="rqPurpose" maxlength="160" placeholder="${l.kind === 'space' ? 'Product launch for 60 guests' : 'Birthday dinner for 12'}"></div>
      <div class="row">
        <div class="field"><label for="rqDate">Date</label><input id="rqDate" type="date"></div>
        <div class="field"><label for="rqPeople">People</label><input id="rqPeople" type="number" min="1"></div>
      </div>
      <div class="field"><label for="rqBudget">Budget in ₹ <span class="hint">(optional)</span></label><input id="rqBudget" type="number" min="0"></div>
      <div class="field"><label for="rqMsg">Anything else <span class="hint">(optional)</span></label><textarea id="rqMsg" maxlength="1500"></textarea></div>
      <p class="error-box" role="alert"></p>
      <div class="gdialog-actions"><button type="button" class="btn ghost" data-close>Cancel</button><button type="button" class="btn" data-send>Send request</button></div>
    </form>`;
    const v = id => d.querySelector('#' + id)?.value.trim();
    d.onclick = async e => {
      if (e.target.closest('[data-close]')) return d.close();
      const send = e.target.closest('[data-send]');
      if (!send) return;
      const err = d.querySelector('.error-box'); err.textContent = '';
      const body = { listingId: l.id, purpose: v('rqPurpose'), date: v('rqDate'), people: v('rqPeople'), budget: v('rqBudget'), message: v('rqMsg') };
      send.disabled = true;
      try {
        const r = await api('/market/requests', { method: 'POST', body });
        d.querySelector('.gdialog-body').innerHTML = `<h2>Request sent</h2>
          <p>It’s with the owner now. When they accept, our team confirms the booking and coordinates everything. We’ve emailed you a confirmation.</p>
          <p class="meta">You can follow it in your dashboard under My bookings.</p>
          <div class="gdialog-actions"><button type="button" class="btn" data-close>Done</button></div>`;
        onDone && onDone();
        document.dispatchEvent(new CustomEvent('market:requested'));
      } catch (ex) {
        err.innerHTML = esc(ex.message) + (ex.code === 'CTA_REQUIRED' ? ` <a href="${esc(ex.ctaUrl || '/buyer#cta')}">Sign my CTA</a>` : ex.code === 'KYC_REQUIRED' ? ` <a href="/${esc(user.role)}#profile">Complete KYC</a>` : '');
        send.disabled = false;
      }
    };
    d.showModal();
  }

  // ---------- "Find it for me": our team matches by hand ----------
  function openConcierge(user) {
    const d = dialog('mkConcierge');
    d.innerHTML = `<form method="dialog" class="gdialog-body" novalidate>
      <h2>Find it for me</h2>
      <p class="meta">Tell us what you need. Our team will find the right space or professional and get back to you.</p>
      <div class="field"><label for="cnWhat">What are you looking for?</label><input id="cnWhat" maxlength="160" placeholder="Rooftop for 30 people, a baker for 200 cupcakes…"></div>
      <div class="row">
        <div class="field"><label for="cnArea">Area</label><input id="cnArea" maxlength="120"></div>
        <div class="field"><label for="cnDate">When</label><input id="cnDate" type="date"></div>
      </div>
      <div class="row">
        <div class="field"><label for="cnPeople">People</label><input id="cnPeople" type="number" min="1"></div>
        <div class="field"><label for="cnBudget">Budget in ₹</label><input id="cnBudget" type="number" min="0"></div>
      </div>
      <div class="field"><label for="cnDetails">Details <span class="hint">(optional)</span></label><textarea id="cnDetails" maxlength="1500"></textarea></div>
      ${user ? '' : `<div class="row">
        <div class="field"><label for="cnName">Your name</label><input id="cnName" autocomplete="name"></div>
        <div class="field"><label for="cnEmail">Email</label><input id="cnEmail" type="email" autocomplete="email"></div></div>
        <div class="field"><label for="cnPhone">Phone <span class="hint">(optional)</span></label><input id="cnPhone" type="tel"></div>`}
      <p class="error-box" role="alert"></p>
      <div class="gdialog-actions"><button type="button" class="btn ghost" data-close>Cancel</button><button type="button" class="btn" data-send>Send to the team</button></div>
    </form>`;
    const v = id => d.querySelector('#' + id)?.value.trim();
    d.onclick = async e => {
      if (e.target.closest('[data-close]')) return d.close();
      const send = e.target.closest('[data-send]');
      if (!send) return;
      send.disabled = true;
      try {
        await api('/market/concierge', { method: 'POST', body: { what: v('cnWhat'), area: v('cnArea'), date: v('cnDate'), people: v('cnPeople'), budget: v('cnBudget'), details: v('cnDetails'), name: v('cnName'), email: v('cnEmail'), phone: v('cnPhone') } });
        d.close(); toast('Sent. Our team will get back to you.');
      } catch (ex) { d.querySelector('.error-box').textContent = ex.message; send.disabled = false; }
    };
    d.showModal();
  }

  // ---------- Buyer: my requests ----------
  const STEPS = ['Sent to seller', 'Seller accepted', 'Approved by PMB', 'Matched'];
  const stepOf = s => ({ pending_review: 1, requested: 1, pending_approval: 2, awaiting_payment: 3, matched: 4, accepted: 4, completed: 4, declined: 2, cancelled: 0 }[s] ?? 1);
  const shareHtml = s => s ? `<div class="contact-box"><strong>One step left:</strong> ${s.booking ? `pay the booking amount of ${inr(s.amount)} to confirm.` : `pay the Partnermybusiness share of ${inr(s.amount)} to confirm the match.`}${s.payUrl ? ` <a class="btn small" href="${esc(s.payUrl)}" target="_blank" rel="noopener">Pay ${inr(s.amount)}</a>` : ' Your PMB manager will send the payment details.'}</div>` : '';
  async function renderMyRequests(el) {
    el.innerHTML = '<p class="meta">Loading…</p>';
    let rows;
    try { rows = (await api('/market/my/requests')).requests; } catch (e) { el.innerHTML = `<p class="error-box">${esc(e.message)}</p>`; return; }
    el.innerHTML = rows.length ? `<div class="list">${rows.map(r => {
      const n = stepOf(r.status), bad = r.status === 'declined' || r.status === 'cancelled';
      return `<div class="item">
        <div class="item-top"><span class="item-title">${esc(r.listing?.title || r.what)}</span><span class="pill ${bad ? 'declined' : ['accepted', 'matched'].includes(r.status) ? 'accepted' : 'pending'}">${esc(r.statusLabel)}</span></div>
        <div class="meta">${esc(r.what)}${r.date ? `, ${fmtDate(r.date)}` : ''}${r.people ? `, ${r.people} people` : ''}${r.listing ? `. ${esc(r.listing.seller)}` : ''}</div>
        ${r.status === 'cancelled' ? '' : `<ol class="mk-steps">${STEPS.map((s, i) => `<li class="${i < n ? (bad && i === n - 1 ? 'bad' : 'done') : ''}">${esc(i === 1 && r.status === 'declined' ? 'Not available' : s)}</li>`).join('')}</ol>`}
        ${r.note ? `<p class="item-body"><strong>From our team:</strong> ${esc(r.note)}</p>` : ''}
        ${r.status === 'pending_approval' ? '<p class="item-body meta">The seller accepted. Our team is approving the match now.</p>' : ''}
        ${r.status === 'awaiting_payment' && !r.share ? '<p class="item-body meta">Approved by our team. The match is confirmed as soon as the PMB share is received.</p>' : ''}
        ${shareHtml(r.share)}
        ${r.status === 'matched' ? '<div class="contact-box"><strong>It’s a match.</strong> Your PMB manager coordinates everything with the seller for you. Reply to any of our emails or call +91 80 4013 8141.</div>' : ''}
        ${r.status === 'accepted' ? '<p class="item-body meta">Your PMB manager will contact you to confirm the details and payment.</p>' : ''}
        ${r.canCancel ? `<button class="btn ghost small" type="button" data-cancel-req="${esc(r.id)}">Cancel request</button>` : ''}
      </div>`; }).join('')}</div>`
      : '<div class="list"><div class="empty"><strong>No requests yet</strong>Find a space or professional and send a request. You’ll be able to follow it here.</div></div>';
    el.onclick = async e => {
      const b = e.target.closest('[data-cancel-req]');
      if (!b) return;
      if (!confirm('Cancel this request?')) return;
      try { await api(`/market/my/requests/${b.dataset.cancelReq}/cancel`, { method: 'POST' }); toast('Request cancelled'); renderMyRequests(el); }
      catch (ex) { toast(ex.message, true); }
    };
  }

  // ---------- Seller: my listings ----------
  const LISTING_STATUS = { pending_review: ['Being checked by PMB', 'pending'], live: ['Live', 'approved'], paused: ['Paused', 'pending'], rejected: ['Taken down by PMB: edit to republish', 'declined'] };
  async function renderMyListings(el, { role, suggestions = [], area = '' }) {
    const isSpace = role === 'business';
    el.innerHTML = '<p class="meta">Loading…</p>';
    let rows;
    try { rows = (await api('/market/my/listings')).listings; } catch (e) { el.innerHTML = `<p class="error-box">${esc(e.message)}</p>`; return; }
    el.innerHTML = `<div class="section-title"><h2>${isSpace ? 'Your spaces and free slots' : 'What you offer'}</h2>
        <button class="btn" type="button" data-new-listing>${isSpace ? 'Add a space' : 'Add a service'}</button></div>
      <p class="meta" style="margin-top:-.4rem">Whatever you add is published for space seekers straight away, so make it look good: real photos, your price, the hours it's free and the amenities. Seekers never see your phone or email; every booking goes through PMB.</p>
      ${rows.length ? `<div class="mk-grid">${rows.map(l => {
        const [label, cls] = LISTING_STATUS[l.status] || [l.status, 'pending'];
        return `<div class="mk-own">${card(l, { canRequest: false })}
          <div class="mk-own-bar"><span class="pill ${cls}">${label}</span>
            <span class="mk-own-actions">
              <button class="btn ghost small" type="button" data-edit-listing="${esc(l.id)}">Edit</button>
              <button class="btn ghost small" type="button" data-photos-listing="${esc(l.id)}">Photos (${(l.photos || []).length})</button>
              ${l.status === 'live' ? `<button class="btn ghost small" type="button" data-listing-action="pause" data-id="${esc(l.id)}">Pause</button>` : ''}
              ${l.status === 'paused' ? `<button class="btn ghost small" type="button" data-listing-action="resume" data-id="${esc(l.id)}">Resume</button>` : ''}
              <button class="btn ghost small" type="button" data-listing-action="remove" data-id="${esc(l.id)}">Remove</button>
            </span></div>
          ${l.reviewNote ? `<p class="mk-review">From our team: ${esc(l.reviewNote)}</p>` : ''}</div>`; }).join('')}</div>`
        : `<div class="list"><div class="empty"><strong>${isSpace ? 'No spaces listed yet' : 'No services listed yet'}</strong>${isSpace ? 'List a hall, kitchen, room or quiet hours so event managers, companies and professionals can book them.' : 'List what you offer, with a price, so businesses and buyers can book you.'}</div></div>`}`;
    el.onclick = async e => {
      if (e.target.closest('[data-new-listing]')) return openListingForm({ isSpace, suggestions, area, onSaved: () => renderMyListings(el, { role, suggestions, area }) });
      const ph = e.target.closest('[data-photos-listing]');
      if (ph) return openPhotos(rows.find(x => x.id === ph.dataset.photosListing), () => renderMyListings(el, { role, suggestions, area }));
      const ed = e.target.closest('[data-edit-listing]');
      if (ed) return openListingForm({ isSpace, suggestions, area, listing: rows.find(x => x.id === ed.dataset.editListing), onSaved: () => renderMyListings(el, { role, suggestions, area }) });
      const act = e.target.closest('[data-listing-action]');
      if (act) {
        if (act.dataset.listingAction === 'remove' && !confirm('Remove this listing?')) return;
        try { await api(`/market/my/listings/${act.dataset.id}`, { method: 'PATCH', body: { action: act.dataset.listingAction } }); renderMyListings(el, { role, suggestions, area }); }
        catch (ex) { toast(ex.message, true); }
      }
    };
  }

  function openListingForm({ isSpace, suggestions, area, listing, onSaved }) {
    const d = dialog('mkListing');
    const l = listing || {};
    d.innerHTML = `<form method="dialog" class="gdialog-body" novalidate>
      <h2>${listing ? 'Edit listing' : isSpace ? 'Add a space or free slot' : 'Add a service'}</h2>
      ${!listing && suggestions.length ? `<p class="meta">Ideas for you:</p><div class="pick" style="margin:.4rem 0 1rem">${suggestions.slice(0, 6).map(s => `<button type="button" class="pick-chip" data-fill="${esc(s)}">${esc(s)}</button>`).join('')}</div>` : ''}
      <div class="field"><label for="lsTitle">Title</label><input id="lsTitle" maxlength="100" value="${esc(l.title || '')}" placeholder="${isSpace ? 'Banquet hall, weekday mornings' : 'Private chef for house parties'}"></div>
      <div class="field"><label for="lsDesc">Description</label><textarea id="lsDesc" maxlength="1500" placeholder="${isSpace ? 'Size, facilities, what’s included' : 'What you do, what’s included, your experience'}">${esc(l.description || '')}</textarea></div>
      <div class="row">
        <div class="field"><label for="lsPrice">Your price in ₹ <span class="hint">(0 = on request)</span></label><input id="lsPrice" type="number" min="0" value="${l.price ?? ''}"><span class="hint" id="lsGet"></span></div>
        <div class="field"><label for="lsUnit">Charged</label><select id="lsUnit">${UNITS.map(([v, t]) => `<option value="${v}" ${l.priceUnit === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      </div>
      <div class="row">
        <div class="field"><label for="lsAvail">Days and hours it’s free</label><input id="lsAvail" maxlength="200" value="${esc(l.availability || '')}" placeholder="Mon–Fri 6–9 AM, weekends all day"></div>
        ${isSpace ? `<div class="field"><label for="lsCap">How many people it fits</label><input id="lsCap" type="number" min="1" value="${l.capacity ?? ''}"></div>` : `<div class="field"><label for="lsArea">Area you cover</label><input id="lsArea" maxlength="120" value="${esc(l.area || area)}"></div>`}
      </div>
      ${isSpace ? `<div class="field"><label for="lsArea">Area</label><input id="lsArea" maxlength="120" value="${esc(l.area || area)}"></div>` : ''}
      ${isSpace ? `<div class="field"><label>Amenities <span class="hint">(tap all that apply)</span></label><div class="pick mk-am-pick">${AMENITIES.map(a => `<button type="button" class="pick-chip" aria-pressed="${(l.amenities || []).includes(a)}" data-am="${esc(a)}">${esc(a)}</button>`).join('')}</div></div>` : ''}
      <div class="field"><label for="lsTags">Keywords <span class="hint">(comma separated, helps buyers find you)</span></label><input id="lsTags" maxlength="300" value="${esc((l.tags || []).join(', '))}"></div>
      <p class="error-box" role="alert"></p>
      <div class="gdialog-actions"><button type="button" class="btn ghost" data-close>Cancel</button><button type="button" class="btn" data-save>${listing ? 'Save and publish' : isSpace ? 'Next: add photos' : 'Publish'}</button></div>
    </form>`;
    const v = id => d.querySelector('#' + id)?.value.trim();
    const get = () => { const n = Number(v('lsPrice')); d.querySelector('#lsGet').textContent = n > 0 ? `PMB's fee is 25% of your price: you receive ${inr(Math.round(n * 0.75))}.` : 'PMB’s fee is 25% of your price.'; };
    get(); d.querySelector('#lsPrice').addEventListener('input', get);
    d.onclick = async e => {
      const f = e.target.closest('[data-fill]');
      if (f) { d.querySelector('#lsTitle').value = f.dataset.fill; d.querySelector('#lsTitle').focus(); return; }
      const am = e.target.closest('[data-am]');
      if (am) { am.setAttribute('aria-pressed', String(am.getAttribute('aria-pressed') !== 'true')); return; }
      if (e.target.closest('[data-close]')) return d.close();
      const save = e.target.closest('[data-save]');
      if (!save) return;
      save.disabled = true;
      const body = { title: v('lsTitle'), description: v('lsDesc'), price: v('lsPrice'), priceUnit: v('lsUnit'), availability: v('lsAvail'), area: v('lsArea'), capacity: isSpace ? v('lsCap') : '', tags: v('lsTags'),
        amenities: [...d.querySelectorAll('[data-am][aria-pressed="true"]')].map(b => b.dataset.am) };
      try {
        const r = await api(listing ? `/market/my/listings/${listing.id}` : '/market/my/listings', { method: listing ? 'PATCH' : 'POST', body });
        d.close(); onSaved && onSaved();
        if (!listing && isSpace) openPhotos(r.listing, onSaved, true);
        else toast('Published. Space seekers can see it now.');
      } catch (ex) { d.querySelector('.error-box').textContent = ex.message; save.disabled = false; }
    };
    d.showModal();
  }

  // ---------- Seller: photos of a listed space (first one is the cover) ----------
  function openPhotos(listing, onChange, fresh = false) {
    if (!listing) return;
    const d = dialog('mkPhotos');
    let l = listing;
    const draw = (msg = '') => {
      const ph = l.photos || [];
      d.innerHTML = `<div class="gdialog-body">
        <h2>${fresh ? 'Published. Now add photos' : 'Photos'}: ${esc(l.title)}</h2>
        <div class="mk-tips"><strong>Photos sell the space.</strong> Shoot in daylight with the lights on, hold the phone sideways, stand in a corner to get the whole room, and tidy up first. Add 4 to 10 photos; the first one is the cover.</div>
        <div class="mk-ph-grid">${ph.map((p, n) => `<figure class="${n ? '' : 'is-cover'}"><img src="${esc(p)}" alt="">
            <figcaption>${n ? `<button type="button" class="btn ghost small" data-cover="${esc(p.split('/').pop())}">Make cover</button>` : '<span class="pill approved">Cover</span>'}
            <button type="button" class="btn ghost small" data-del="${esc(p.split('/').pop())}">Remove</button></figcaption></figure>`).join('')}
          ${ph.length < 10 ? '<label class="mk-ph-add"><input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden><span>+ Add photos</span></label>' : ''}</div>
        <p class="meta" role="status">${esc(msg)}</p>
        <div class="gdialog-actions"><button type="button" class="btn" data-close>Done</button></div></div>`;
    };
    draw();
    const after = r => { l = r.listing; onChange && onChange(); };
    d.onchange = async e => {
      const files = [...(e.target.files || [])].slice(0, 10 - (l.photos || []).length);
      for (const [n, file] of files.entries()) {
        draw(`Uploading ${n + 1} of ${files.length}…`);
        const fd = new FormData(); fd.append('file', file, file.name);
        try { after(await api(`/market/my/listings/${l.id}/photos`, { method: 'POST', body: fd })); }
        catch (ex) { draw(ex.message); return; }
      }
      draw(files.length ? 'Added. Space seekers see them now.' : '');
    };
    d.onclick = async e => {
      if (e.target.closest('[data-close]')) { d.close(); if (fresh) toast('Published. Space seekers can see it now.'); return; }
      const c = e.target.closest('[data-cover]'), x = e.target.closest('[data-del]');
      try {
        if (c) { after(await api(`/market/my/listings/${l.id}/photos/${c.dataset.cover}/cover`, { method: 'POST' })); draw(); }
        if (x && confirm('Remove this photo?')) { after(await api(`/market/my/listings/${l.id}/photos/${x.dataset.del}`, { method: 'DELETE' })); draw(); }
      } catch (ex) { draw(ex.message); }
    };
    if (!d.open) d.showModal();
  }

  // ---------- Seller: requests from buyers (professionals; businesses use Booking requests) ----------
  async function renderIncoming(el, { onChange } = {}) {
    el.innerHTML = '<p class="meta">Loading…</p>';
    let rows;
    try { rows = (await api('/market/my/incoming')).requests; } catch (e) { el.innerHTML = `<p class="error-box">${esc(e.message)}</p>`; return; }
    el.innerHTML = rows.length ? `<div class="list">${rows.map(r => `<div class="item">
        <div class="item-top"><span class="item-title">${esc(r.what)}</span><span class="pill ${['accepted', 'matched'].includes(r.status) ? 'accepted' : ['declined', 'cancelled'].includes(r.status) ? 'declined' : 'requested'}">${esc(r.statusLabel)}</span></div>
        <div class="meta">${esc(r.listingTitle)}. From ${esc(r.from)}${r.date ? `, ${fmtDate(r.date)}` : ''}${r.people ? `, ${r.people} people` : ''}${r.budget ? `, ${r.youReceive ? 'your price' : 'budget'} ${inr(r.budget)}` : ''}${r.youReceive ? `, you receive ${inr(r.youReceive)}` : ''}</div>
        ${r.message ? `<p class="item-body">${esc(r.message)}</p>` : ''}
        ${r.status === 'requested' ? `<label class="check" style="margin-top:.6rem"><input type="checkbox" data-agree-req="${esc(r.id)}"> I agree to do this under the PMB partner terms.</label>
          <div class="accept-row"><button class="btn" type="button" data-accept-req="${esc(r.id)}">Accept</button><button class="btn warn small" type="button" data-decline-req="${esc(r.id)}">Decline</button></div>` : ''}
        ${r.status === 'accepted' ? '<p class="item-body meta">Your PMB manager will connect you with the buyer.</p>' : ''}
        ${r.status === 'pending_approval' ? '<p class="item-body meta">You accepted: it’s a match. Our team is approving it now.</p>' : ''}
        ${r.status === 'awaiting_payment' && !r.share ? '<p class="item-body meta">Approved by our team. The match is confirmed as soon as the PMB share is received.</p>' : ''}
        ${r.note ? `<p class="item-body"><strong>From our team:</strong> ${esc(r.note)}</p>` : ''}
        ${shareHtml(r.share)}
        ${r.status === 'matched' ? '<div class="contact-box"><strong>It’s a match.</strong> Your PMB manager coordinates everything with the buyer for you. Reply to any of our emails or call +91 80 4013 8141.</div>' : ''}
      </div>`).join('')}</div>`
      : '<div class="list"><div class="empty"><strong>No requests yet</strong>Requests from buyers appear here as soon as they’re sent.</div></div>';
    el.onclick = async e => {
      const a = e.target.closest('[data-accept-req]'), dcl = e.target.closest('[data-decline-req]');
      if (!a && !dcl) return;
      const id = (a || dcl).dataset.acceptReq || (a || dcl).dataset.declineReq;
      if (a && !el.querySelector(`[data-agree-req="${id}"]`).checked) { toast('Tick the agreement to accept', true); return; }
      try {
        await api(`/market/my/incoming/${id}/${a ? 'accept' : 'decline'}`, { method: 'POST', body: { agreementAccepted: Boolean(a) } });
        toast(a ? 'Accepted. Our team will approve the match and connect you.' : 'Declined'); renderIncoming(el, { onChange }); onChange && onChange();
      } catch (ex) { toast(ex.message, true); }
    };
    return rows;
  }

  window.Market = { renderBrowse, openRequest, openDetail, openConcierge, renderMyRequests, renderMyListings, renderIncoming, card, AMENITIES };
})();
