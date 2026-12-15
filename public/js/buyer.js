// Buyer dashboard: event managers, companies and individuals who book spaces and professionals.
(async function () {
  const user = await guard('buyer');
  if (!user) return;
  window.__buyer = user;
  const TYPES = { event_manager: 'Event manager', company: 'Company', individual: 'Individual' };
  const type = TYPES[user.buyer?.type] || 'Buyer';
  fillWho(user, user.name);
  document.getElementById('whoHandle').textContent = user.buyer?.company ? `${type}, ${user.buyer.company}` : type;
  document.getElementById('hello').textContent = `Hello, ${firstNameOf(user.name)}`;

  // Always-on call to action: sign the CTA first (then the team shares pictures of spaces), then "Find it for me"
  let cta = null;
  const drawBar = () => {
    const unsigned = cta && !cta.accepted;
    document.getElementById('ctaBar').innerHTML = `<div class="ctabar" style="--accent:#1B3A9E;--accent-soft:#E6EBFA">
    <div class="ctabar-who"><span class="ctabar-icon" aria-hidden="true">🔎</span>
      <span><strong>${esc(user.buyer?.company || user.name)}</strong><small>${unsigned ? 'Sign your CTA and see pictures of the spaces we pick for you' : esc(type)}</small></span></div>
    <div class="ctabar-actions">
      <a class="btn ghost" href="#requests">My bookings</a>
      ${unsigned ? '<a class="btn ctabar-main" href="#cta">Sign my CTA</a>' : '<button class="btn ctabar-main" type="button" data-find-for-me>Find it for me</button>'}
    </div></div>`;
  };
  drawBar();
  api('/seeker-cta').then(r => { cta = r.full; drawBar(); }).catch(() => {});
  Seeker.refresh();   // the badge on Spaces for you

  // My CTA: short seeker terms, one "I agree" box and a typed name (utils/ctaSeeker.js)
  function drawCta(el, f) {
    const a = f.accepted;
    el.innerHTML = `<div class="cta-status">${a
        ? `<span class="pill approved">Signed</span> <span class="meta">Signed by ${esc(a.name)} on ${fmtDate(a.at)}. You’ll see the spaces our team picks for you in <a href="#spaces">Spaces for you</a>, as slides. A copy was emailed to you.</span>`
        : `<span class="pill pending">Not signed yet</span> <span class="meta">Read the terms, then sign at the bottom. As soon as you sign, we share pictures of the spaces. ${esc(f.version)}.</span>`}</div>
      <div class="cta-full">
        <h3>Your summary</h3>
        <table class="cta-sheet"><tbody>${f.dealSheet.map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table>
        <h3>Terms</h3>
        <div class="cta-sections">${f.sections.map((s, i) => `<details ${i === 0 ? 'open' : ''}><summary>${esc(s.title)}</summary>
          <ul>${s.points.map(p => `<li>${esc(p)}</li>`).join('')}</ul></details>`).join('')}</div>
        ${a ? '' : `<form class="cta-accept" novalidate>
          <h3>Sign your CTA</h3>
          <p class="meta">By signing, you agree that:</p>
          <ul class="cta-points">${f.consents.filter(c => c.required).map(c => `<li>${esc(c.label)}</li>`).join('')}</ul>
          <label class="cta-check cta-agree"><input type="checkbox" name="agreeAll"> <span><strong>I have read the terms above and I agree to all of it.</strong></span></label>
          ${f.consents.filter(c => !c.required).map(c => `<label class="cta-check"><input type="checkbox" data-optional="${c.id}"> <span>${esc(c.label.replace(/^Optional: /, ''))}</span></label>`).join('')}
          <div class="row">
            <div class="field"><label for="ctaName">Type your full name to sign</label><input id="ctaName" name="signName" autocomplete="name" maxlength="120"></div>
            <div class="field"><label for="ctaRole">Your role <span class="hint">e.g. Owner, Event manager, Teacher</span></label><input id="ctaRole" name="designation" maxlength="80"></div>
          </div>
          <p class="error-box" role="alert"></p>
          <button class="btn" type="submit" disabled>Sign and see the spaces</button>
          <p class="meta">We record your name, the time, your device and IP address, and the exact version you signed, and email you a copy.</p>
        </form>`}
      </div>`;
    const form = el.querySelector('.cta-accept');
    if (!form) return;
    const btn = form.querySelector('button[type=submit]');
    const sync = () => { btn.disabled = !form.agreeAll.checked || form.signName.value.trim().length < 3; };
    form.addEventListener('input', sync); form.addEventListener('change', sync);
    form.addEventListener('submit', async e => {
      e.preventDefault();
      btn.disabled = true;
      try {
        const consents = Object.fromEntries([...form.querySelectorAll('[data-optional]')].map(i => [i.dataset.optional, i.checked]));
        const r = await api('/seeker-cta/accept', { method: 'POST', body: { version: f.version, agreeAll: form.agreeAll.checked, name: form.signName.value, designation: form.designation.value, consents } });
        cta = r.full; drawBar(); drawCta(el, cta); Seeker.refresh();
        if (typeof toast === 'function') toast('Signed. You’ll see the spaces we pick for you in Spaces for you.');
      } catch (ex) { form.querySelector('.error-box').textContent = ex.message; sync(); }
    });
  }
  async function renderCta() {
    const el = document.getElementById('seekerCtaBox');
    try { cta = cta || (await api('/seeker-cta')).full; drawCta(el, cta); } catch (e) { el.innerHTML = `<p class="error-box">${esc(e.message)}</p>`; }
  }
  document.getElementById('ctaBar').addEventListener('click', e => { if (e.target.closest('[data-find-for-me]')) Market.openConcierge(user); });

  document.getElementById('profileBox').innerHTML = `
    <p><strong>${esc(user.name)}</strong></p>
    <p class="meta">${esc(user.email)}${user.phone ? `<br>${esc(user.phone)}` : ''}</p>
    <p class="meta">${esc(type)}${user.buyer?.company ? `, ${esc(user.buyer.company)}` : ''}${user.location ? `. ${esc(user.location)}` : ''}</p>
    <p class="meta">To change these details, reply to any of our emails or call +91 80 4013 8141.</p>`;

  let browse = null;
  document.addEventListener('market:requested', () => { location.hash = 'requests'; });
  initViews(view => {
    if (view === 'find' && !browse) browse = Market.renderBrowse(document.getElementById('findBox'), { user });
    if (view === 'requests') { Seeker.renderBookings(); Market.renderMyRequests(document.getElementById('myRequestsBox')); }
    if (view === 'spaces') Seeker.renderSpaces();
    if (view === 'want') Seeker.renderWant();
    if (view === 'cta') renderCta();
  });
})();
