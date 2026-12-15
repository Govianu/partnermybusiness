/* Space seekers on the public site: "Tell us what you need" (two short steps, then the email code
   opens their dashboard) and for "Log in" (email, then code). No separate page. Used by /find; /need-space links
   (WhatsApp, emails) land on /find#request with the same details filled in.
   Opens with: <button data-seek="request" data-need="yoga">, <a data-seek="login">, or the #request / #login hash.
   SeekFlow.mount(el) puts the same form inside the page (the /find hero card); then every trigger fills that card
   instead of opening a pop-up. */
(function () {
  const NEEDS = ['Yoga, fitness or Zumba classes', 'Dance classes or rehearsals', 'Martial arts or self-defence classes', 'Music classes or recitals',
    "Kids' classes, camps or activities", 'Tuition, coaching or spoken English batches', 'Workshops (art, craft, theatre, wellness)', 'An event or a party',
    'Corporate training, meeting or offsite', 'Sports coaching (courts, pools, grounds)', 'A photo or video shoot', 'A kitchen or food counter', 'Something else'];
  const SHORT = { 'Yoga, fitness or Zumba classes': 'Yoga & fitness', 'Dance classes or rehearsals': 'Dance', 'Martial arts or self-defence classes': 'Martial arts',
    'Music classes or recitals': 'Music', "Kids' classes, camps or activities": 'Kids’ classes', 'Tuition, coaching or spoken English batches': 'Tuition & coaching',
    'Workshops (art, craft, theatre, wellness)': 'Workshops', 'An event or a party': 'Event or party', 'Corporate training, meeting or offsite': 'Corporate & offsites',
    'Sports coaching (courts, pools, grounds)': 'Sports', 'A photo or video shoot': 'Photo / video shoot', 'A kitchen or food counter': 'Kitchen', 'Something else': 'Something else' };
  const css = `
  .sx { width: min(640px, calc(100% - 1.5rem)); max-height: calc(100% - 1.5rem); padding: 0; border: 0; border-radius: 22px; box-shadow: 0 30px 80px -20px rgba(11,18,48,.55); color: var(--ink); background: var(--surface); }
  .sx::backdrop { background: rgba(11,18,48,.55); backdrop-filter: blur(3px); }
  .sx-top { display: flex; justify-content: space-between; align-items: center; gap: 1rem; padding: 1.1rem 1.4rem; border-bottom: 1px solid var(--line); }
  .sx-top strong { font-family: var(--display); font-size: 1.15rem; }
  .sx-x { border: 0; background: var(--paper); width: 2.2rem; height: 2.2rem; border-radius: 999px; font-size: 1.3rem; line-height: 1; cursor: pointer; color: var(--ink); }
  .sx-steps { display: flex; gap: .4rem; padding: .9rem 1.4rem 0; list-style: none; margin: 0; }
  .sx-steps li { flex: 1; font-size: .78rem; font-weight: 700; color: var(--muted); padding-top: .45rem; border-top: 3px solid var(--line); }
  .sx-steps li.on { color: var(--ink); border-color: #142C7A; }
  .sx-body { padding: 1.1rem 1.4rem 1.4rem; }
  .sx-body h3 { margin: 0 0 .25rem; font-size: 1.3rem; }
  .sx-body > p, .sx-sub { margin: 0 0 1rem; color: var(--muted); }
  .sx-grid { display: grid; grid-template-columns: 1fr 1fr; gap: .8rem 1rem; }
  .sx-grid .full { grid-column: 1 / -1; }
  .sx label { display: block; font-weight: 600; font-size: .9rem; margin: 0 0 .3rem; }
  .sx label .hint { font-weight: 400; color: var(--muted); }
  .sx input, .sx select, .sx textarea { width: 100%; box-sizing: border-box; }
  .sx-needs { display: flex; flex-wrap: wrap; gap: .45rem; }
  .sx-needs button { font: 600 .88rem var(--body); padding: .45rem .8rem; border-radius: 999px; border: 1.5px solid var(--line); background: var(--surface); color: var(--ink); cursor: pointer; }
  .sx-needs button[aria-pressed="true"] { background: #142C7A; border-color: #142C7A; color: #fff; }
  .sx-agree { display: flex; gap: .55rem; align-items: flex-start; font-weight: 400 !important; margin-top: .4rem !important; }
  .sx-agree input { width: auto; margin-top: .2rem; }
  .sx-err { color: var(--danger, #B42318); margin: .7rem 0 0; min-height: 1.2em; }
  .sx-actions { display: flex; justify-content: space-between; align-items: center; gap: .6rem; margin-top: 1.2rem; flex-wrap: wrap; }
  .sx-actions .btn { min-width: 9rem; justify-content: center; }
  .sx-code { font: 700 1.6rem var(--display); letter-spacing: .5em; text-align: center; padding: .6rem; }
  .sx-link { background: none; border: 0; padding: 0; color: var(--teal); font: inherit; font-weight: 600; cursor: pointer; text-decoration: underline; }
  .sx-done { text-align: center; padding: 1rem 0; }
  @media (max-width: 560px) { .sx-grid { grid-template-columns: 1fr; } }
  .sx.sx-inline { width: auto; max-height: none; border-radius: 0; box-shadow: none; background: transparent; }
  .sx-inline .sx-top { padding: 0 0 .2rem; border: 0; }
  .sx-inline .sx-top strong { font-size: 1.45rem; letter-spacing: -.01em; }
  .sx-inline .sx-steps, .sx-inline .sx-body { padding-inline: 0; }
  .sx-inline .sx-body { padding-bottom: 0; }
  .sx-inline .sx-needs button { font-size: .84rem; padding: .38rem .7rem; }`;

  let dlg, inline = false, state = {};
  const $ = sel => dlg.querySelector(sel);
  const val = name => (dlg.querySelector(`[name="${name}"]`)?.value || '').trim();

  let styled = false;
  function style() { if (styled) return; styled = true; const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st); }
  function ensure() {
    if (dlg) return;
    style();
    dlg = document.createElement('dialog'); dlg.className = 'sx'; dlg.setAttribute('aria-labelledby', 'sxTitle');
    document.body.appendChild(dlg);
    dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('.sx-x')) dlg.close(); });
    dlg.addEventListener('close', () => { if (/^#(request|login)$/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search); });
  }
  const frame = (title, steps, step, inner) => `<div class="sx-top"><strong id="sxTitle">${title}</strong>${inline ? '' : '<button type="button" class="sx-x" aria-label="Close">×</button>'}</div>
    ${steps ? `<ol class="sx-steps">${steps.map((s, i) => `<li class="${i <= step ? 'on' : ''}">${i + 1}. ${s}</li>`).join('')}</ol>` : ''}
    <div class="sx-body">${inner}</div>`;
  const fail = msg => { const e = $('.sx-err'); if (e) e.textContent = msg; };

  // ---------- Tell us what you need ----------
  const STEPS = ['Your space', 'About you', 'Open your dashboard'];
  function stepSpace() {
    const d = state.form;
    dlg.innerHTML = frame('Tell us what you need', STEPS, 0, `
      <h3>What is the space for?</h3><p class="sx-sub">Pick one. We use it to shortlist the right kind of space.</p>
      <div class="sx-needs" role="group" aria-label="What the space is for">${NEEDS.map(n => `<button type="button" data-need="${esc(n)}" aria-pressed="${d.need === n}">${esc(SHORT[n])}</button>`).join('')}</div>
      <div class="sx-grid" style="margin-top:1.1rem">
        <div class="full"><label for="sxArea">Preferred area <span class="hint">(area, or a Google Maps link)</span></label><input id="sxArea" name="area" value="${esc(d.area || '')}" placeholder="e.g. Jayanagar, Bengaluru" autocomplete="off"></div>
        <div><label for="sxWhen">When and how often</label><input id="sxWhen" name="when" value="${esc(d.when || '')}" placeholder="Mon–Fri 6–8 AM, or 20 Dec evening"></div>
        <div><label for="sxPeople">How many people</label><input id="sxPeople" name="people" value="${esc(d.people || '')}" placeholder="e.g. 25"></div>
        <div class="full"><label for="sxBudget">Budget <span class="hint">(optional)</span></label><input id="sxBudget" name="budget" value="${esc(d.budget || '')}" placeholder="e.g. ₹500 an hour"></div>
      </div>
      <p class="sx-err" role="alert"></p>
      <div class="sx-actions"><button type="button" class="sx-link" data-go-login>I already have an account</button><button type="button" class="btn" data-next>Continue</button></div>`);
    dlg.querySelectorAll('[data-need]').forEach(b => b.onclick = () => { d.need = b.dataset.need; dlg.querySelectorAll('[data-need]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); });
    $('[data-go-login]').onclick = () => login();
    $('[data-next]').onclick = () => {
      Object.assign(d, { area: val('area'), when: val('when'), people: val('people'), budget: val('budget') });
      if (!d.need) return fail('Pick what the space is for.');
      if (!d.area) { $('#sxArea').focus(); return fail('Add the area you would like the space in.'); }
      stepYou();
    };
  }
  function stepYou() {
    const d = state.form;
    dlg.innerHTML = frame('Tell us what you need', STEPS, 1, `
      <h3>About you</h3><p class="sx-sub">Your details stay private. Space owners never see your number or email.</p>
      <form novalidate><p hidden><label>Leave this empty <input name="bot" tabindex="-1" autocomplete="off"></label></p>
      <div class="sx-grid">
        <div><label for="sxName">Your name</label><input id="sxName" name="name" value="${esc(d.name || '')}" autocomplete="name" required></div>
        <div><label for="sxBiz">Academy, company or brand <span class="hint">(optional)</span></label><input id="sxBiz" name="business" value="${esc(d.business || '')}" autocomplete="organization"></div>
        <div><label for="sxPhone">Phone or WhatsApp</label><input id="sxPhone" name="phone" type="tel" value="${esc(d.phone || '')}" autocomplete="tel" required></div>
        <div><label for="sxEmail">Email <span class="hint">(your code comes here)</span></label><input id="sxEmail" name="email" type="email" value="${esc(d.email || '')}" autocomplete="email" required></div>
        <div class="full"><label for="sxMsg">Anything else <span class="hint">(optional)</span></label><textarea id="sxMsg" name="message" rows="2" placeholder="Must-haves: mirrors, AC, parking, sound…">${esc(d.message || '')}</textarea></div>
        <label class="full sx-agree"><input type="checkbox" name="terms" ${d.terms ? 'checked' : ''}> <span>I agree to the <a href="/terms" target="_blank" rel="noopener">Terms and Conditions</a>.</span></label>
      </div>
      <p class="sx-err" role="alert"></p>
      <div class="sx-actions"><button type="button" class="btn ghost" data-back>Back</button><button type="submit" class="btn">Send and get my code</button></div></form>`);
    const f = $('form');
    $('[data-back]').onclick = () => { keep(); stepSpace(); };
    const keep = () => Object.assign(d, { name: val('name'), business: val('business'), phone: val('phone'), email: val('email'), message: val('message'), terms: f.terms.checked });
    f.onsubmit = async e => {
      e.preventDefault(); keep();
      if (!d.name) return fail('Add your name.');
      if (d.phone.replace(/\D/g, '').length < 10) return fail('Add your phone or WhatsApp number (10 digits).');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) return fail('Add a valid email address. Your code is sent there.');
      if (!d.terms) return fail('Tick the box to agree to the Terms and Conditions.');
      const btn = f.querySelector('[type=submit]'); btn.disabled = true; btn.textContent = 'Sending…';
      try {
        const r = await api('/enquiry', { method: 'POST', body: { 'bot-field': val('bot'), role: 'seeker', name: d.name, business: d.business, phone: d.phone, email: d.email,
          need: d.need, location: d.area, when: d.when, people: d.people, budget: d.budget, message: d.message, termsAccepted: true } });
        state.email = r.email || d.email; state.profileId = r.profileId; state.devOtp = r.devOtp;
        stepCode(true);
      } catch (ex) { fail(ex.message); btn.disabled = false; btn.textContent = 'Send and get my code'; }
    };
  }
  // the code they got by email opens their dashboard (straight to My CTA)
  function stepCode(fromRequest) {
    dlg.innerHTML = frame(fromRequest ? 'Tell us what you need' : 'Log in', fromRequest ? STEPS : null, 2, `
      <h3>${fromRequest ? 'Thank you, it reached our team' : 'Check your email'}</h3>
      <p class="sx-sub">We sent a 6-digit code to <strong>${esc(state.email)}</strong> (check spam too). Type it to open your dashboard${fromRequest ? ', then sign your CTA and we start sending you spaces' : ''}.</p>
      <form novalidate><label for="sxCode">Your code</label><input id="sxCode" name="code" class="sx-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="••••••" value="${esc(state.devOtp || '')}">
      <p class="sx-err" role="alert"></p>
      <div class="sx-actions"><button type="button" class="sx-link" data-resend>Send a new code</button><button type="submit" class="btn">Open my dashboard</button></div></form>`);
    $('#sxCode').focus();
    $('[data-resend]').onclick = async () => {
      try { const r = await api('/auth/request-otp', { method: 'POST', body: { email: state.email, profileId: state.profileId || undefined } }); if (r.devOtp) $('#sxCode').value = r.devOtp; fail(''); toast?.('A new code is on its way'); } catch (ex) { fail(ex.message); }
    };
    $('form').onsubmit = async e => {
      e.preventDefault();
      const code = val('code').replace(/\D/g, '');
      if (code.length < 6) return fail('Type the 6-digit code from the email.');
      const btn = $('[type=submit]'); btn.disabled = true;
      try {
        const { user, redirect } = await api('/auth/verify-otp', { method: 'POST', body: { email: state.email, code } });
        location.href = user?.role === 'buyer' ? '/buyer' + (fromRequest ? '#cta' : '') : redirect;
      } catch (ex) { fail(ex.message); btn.disabled = false; }
    };
  }

  // ---------- Log in ----------
  function login() {
    ensure();
    dlg.innerHTML = frame('Log in', null, 0, `
      <h3>Welcome back</h3><p class="sx-sub">Enter your email and we send you a code. No password needed.</p>
      <form novalidate><label for="sxLEmail">Email</label><input id="sxLEmail" name="email" type="email" autocomplete="email" value="${esc(state.email || '')}">
      <p class="sx-err" role="alert"></p>
      <div class="sx-actions"><button type="button" class="sx-link" data-go-request>New here? Tell us what you need</button><button type="submit" class="btn">Send my code</button></div></form>`);
    $('#sxLEmail').focus();
    $('[data-go-request]').onclick = () => request();
    $('form').onsubmit = async e => {
      e.preventDefault();
      const email = val('email');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('Enter a valid email address.');
      const btn = $('[type=submit]'); btn.disabled = true;
      try { const r = await api('/auth/request-otp', { method: 'POST', body: { email } }); state.email = email; state.profileId = null; state.devOtp = r.devOtp; stepCode(false); }
      catch (ex) { fail(ex.message); btn.disabled = false; }
    };
    show();
  }
  function show() {
    if (!inline) { if (!dlg.open) dlg.showModal(); return; }
    const r = dlg.getBoundingClientRect();
    if (r.top < 60 || r.top > innerHeight * .6) dlg.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(() => dlg.querySelector('input:not([type=checkbox]):not([name=bot])')?.focus({ preventScroll: true }), 350);
  }

  function request(prefill = {}) {
    ensure();
    const want = String(prefill.need || '').toLowerCase();
    const need = want ? NEEDS.find(n => n.toLowerCase().includes(want)) : '';
    state.form = { ...(state.form || {}), ...Object.fromEntries(Object.entries({ ...prefill, need }).filter(([, v]) => v)) };
    stepSpace();
    show();
  }
  // the form inside the page
  function mount(el, prefill = {}) {
    style();
    dlg = el; inline = true;
    el.classList.add('sx', 'sx-inline');
    state.form = { ...(state.form || {}), ...Object.fromEntries(Object.entries(prefill).filter(([, v]) => v)) };
    stepSpace();
  }

  document.addEventListener('click', e => {
    const t = e.target.closest('[data-seek]');
    if (!t) return;
    e.preventDefault();
    t.dataset.seek === 'login' ? login() : request({ need: t.dataset.need || '', area: document.querySelector('#fsearch [name=area]')?.value.trim() || '' });
  });
  // links from WhatsApp and emails: /find?phone=…&need=yoga&area=…#request
  window.addEventListener('load', () => {
    const q = new URLSearchParams(location.search);
    if (location.hash === '#request') request({ phone: q.get('phone') || '', name: q.get('name') || '', area: q.get('area') || '', need: q.get('need') || '' });
    if (location.hash === '#login') login();
  });
  window.SeekFlow = { request, login, mount };
})();
