/* The spaces on /find as a slide presentation: one space per slide (photos, price, hours, amenities), with arrows,
   dots, keyboard and a full-screen "Present" mode. While few spaces are listed, slides for each kind of space follow,
   each opening the "Tell us what you need" form for that kind. Needs market.js (details and booking) and seekflow.js. */
(function () {
  const KINDS = [
    { need: 'event', kicker: 'Events and parties', title: 'Banquet halls, lawns, rooftops and clubhouses', body: 'Weddings, birthdays, launches and get-togethers. Tell us the date and the guest count; we shortlist the venues that fit.', facts: ['50 to 500 guests', 'Decor and catering can be arranged', 'Book for the hours or the day'], g: '#E8590C,#C2255C' },
    { need: 'yoga', kicker: 'Yoga and fitness', title: 'Halls and clubhouses for your batches', body: 'A regular morning or evening slot near your students, without a lease or a deposit.', facts: ['Mats, mirrors and AC on request', 'Same slot every week', 'Start a new batch in a new area'], g: '#2B8A3E,#0B7285' },
    { need: 'dance', kicker: 'Dance', title: 'Studios with mirrors and wooden floors', body: 'For classes, rehearsals and sangeet practice, at the times you teach.', facts: ['Sound system', 'Changing rooms', 'Weekday mornings and afternoons'], g: '#AE3EC9,#5F3DC4' },
    { need: 'corporate', kicker: 'Companies', title: 'Training rooms, meeting rooms and offsites', body: 'No need to rent a whole place: a room, a hall or a resort just for your session.', facts: ['Projector and Wi-Fi', 'Near your office', 'Resorts for team offsites'], g: '#364FC7,#0B1230' },
    { need: 'tuition', kicker: 'Classes and coaching', title: 'Classrooms for evening and weekend batches', body: 'School and institute classrooms that sit empty after hours, near your students.', facts: ['Boards and seating', 'After 3:30 and weekends', 'Holiday camps too'], g: '#1971C2,#142C7A' },
    { need: 'workshop', kicker: 'Workshops and shoots', title: 'Cafes, studios and kitchens in their quiet hours', body: 'Art, craft, food and wellness workshops, or a photo and video shoot.', facts: ['Natural light', 'Weekday mornings', 'Kitchens for food sessions'], g: '#F08C00,#D9480F' },
    { need: 'sports', kicker: 'Sports', title: 'Courts, turfs and grounds with open slots', body: 'Coaching sessions in the mornings and evenings, close to where your players live.', facts: ['Badminton, football, cricket nets', 'Mornings and evenings', 'Regular slots'], g: '#5C940D,#2B8A3E' },
  ];
  const css = `
  .sd { background: #142C7A; color: #fff; border-radius: 22px; padding: clamp(1rem, 3vw, 2rem); outline: none; position: relative; }
  .sd:focus-visible { box-shadow: 0 0 0 3px #F7B32B; }
  .sd:fullscreen { border-radius: 0; display: grid; align-content: center; padding: 3vw 5vw; }
  .sd-stage { min-height: 380px; display: grid; }
  .sd-slide { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: clamp(1rem, 3vw, 2.2rem); align-items: center; animation: sdIn .28s ease; }
  @keyframes sdIn { from { opacity: .35; transform: translateX(10px); } to { opacity: 1; transform: none; } }
  @media (prefers-reduced-motion: reduce) { .sd-slide { animation: none; } }
  .sd-media { position: relative; aspect-ratio: 4 / 3; border-radius: 16px; overflow: hidden; background: #0F1F5C; }
  .sd-media img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .sd-art { position: absolute; inset: 0; background: linear-gradient(140deg, var(--g)); display: grid; place-items: end start; padding: 1.4rem; }
  .sd-art b { font: 800 clamp(1.6rem, 3.4vw, 2.6rem)/1.05 var(--display); color: rgba(255,255,255,.95); max-width: 12ch; }
  .sd-art::after { content: ''; position: absolute; right: -60px; top: -60px; width: 240px; height: 240px; border-radius: 50%; background: rgba(255,255,255,.12); }
  .sd-thumbs { position: absolute; left: .7rem; bottom: .7rem; display: flex; gap: .35rem; }
  .sd-thumbs button { width: 54px; height: 40px; padding: 0; border: 2px solid rgba(255,255,255,.6); border-radius: 7px; overflow: hidden; cursor: pointer; background: none; opacity: .75; }
  .sd-thumbs button.on { border-color: #F7B32B; opacity: 1; }
  .sd-thumbs img { width: 100%; height: 100%; object-fit: cover; }
  .sd-text { display: grid; gap: .65rem; align-content: center; justify-items: start; }
  .sd-kicker { font-size: .78rem; letter-spacing: .08em; text-transform: uppercase; color: #F7B32B; font-weight: 700; }
  .sd-title { margin: 0; font: 700 clamp(1.5rem, 3vw, 2.2rem)/1.12 var(--display); color: #fff; letter-spacing: -.015em; }
  .sd-body { margin: 0; font-size: 1.05rem; line-height: 1.55; color: #E6EBFA; max-width: 46ch; }
  .sd-facts { margin: 0; padding: 0; list-style: none; display: grid; gap: .3rem; font-size: .95rem; color: #D5DCF6; }
  .sd-facts li::before { content: '• '; color: #F7B32B; }
  .sd-price { font: 700 1.35rem var(--display); color: #fff; }
  .sd-am { display: flex; flex-wrap: wrap; gap: .3rem; margin: 0; padding: 0; list-style: none; }
  .sd-am li { font-size: .78rem; font-weight: 600; padding: .2rem .6rem; border-radius: 999px; background: rgba(255,255,255,.12); color: #E6EBFA; }
  .sd-acts { display: flex; gap: .6rem; flex-wrap: wrap; margin-top: .3rem; }
  .sd-acts .btn { background: #F7B32B; color: #1A1400; border-color: #F7B32B; }
  .sd-acts .btn.ghost { background: transparent; color: #fff; border-color: rgba(255,255,255,.55); }
  .sd-nav { display: flex; align-items: center; gap: .75rem; margin-top: 1.25rem; }
  .sd-arrow { flex: none; width: 44px; height: 44px; border-radius: 50%; border: 1.5px solid rgba(255,255,255,.4); background: transparent; color: #fff; font-size: 1.6rem; line-height: 1; cursor: pointer; }
  .sd-arrow:hover, .sd-arrow:focus-visible { background: rgba(255,255,255,.12); }
  .sd-dots { display: flex; flex-wrap: wrap; gap: .4rem; flex: 1; justify-content: center; }
  .sd-dot { width: 10px; height: 10px; border-radius: 50%; border: 0; padding: 0; background: rgba(255,255,255,.35); cursor: pointer; }
  .sd-dot[aria-current="true"] { background: #F7B32B; width: 22px; border-radius: 6px; }
  .sd-count { font-size: .85rem; color: #B9C4EC; font-variant-numeric: tabular-nums; min-width: 3.2em; text-align: right; }
  .sd-present { position: absolute; right: clamp(1rem, 3vw, 2rem); top: clamp(.8rem, 2vw, 1.4rem); z-index: 2; font: 600 .82rem var(--body); color: #fff; background: rgba(255,255,255,.1); border: 1px solid rgba(255,255,255,.35); border-radius: 999px; padding: .35rem .8rem; cursor: pointer; }
  @media (max-width: 760px) { .sd-slide { grid-template-columns: 1fr; } .sd-stage { min-height: 0; } .sd-present { display: none; } }`;

  let styled = false;
  const style = () => { if (styled) return; styled = true; const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); };

  function render(el, { listings = [], user = null, minSlides = 4 } = {}) {
    style();
    const slides = [...listings.map(l => ({ type: 'space', l })), ...(listings.length < minSlides ? KINDS.map(k => ({ type: 'kind', k })) : [])];
    let i = 0, ph = 0;
    el.className = 'sd'; el.tabIndex = 0;
    el.setAttribute('role', 'region'); el.setAttribute('aria-roledescription', 'carousel'); el.setAttribute('aria-label', 'Spaces');
    const slideHtml = s => {
      if (s.type === 'kind') {
        const k = s.k;
        return `<div class="sd-slide"><div class="sd-media"><div class="sd-art" style="--g:${k.g}"><b>${esc(k.kicker)}</b></div></div>
          <div class="sd-text"><span class="sd-kicker">${esc(k.kicker)}</span><h3 class="sd-title">${esc(k.title)}</h3><p class="sd-body">${esc(k.body)}</p>
            <ul class="sd-facts">${k.facts.map(f => `<li>${esc(f)}</li>`).join('')}</ul>
            <div class="sd-acts"><button class="btn" type="button" data-seek="request" data-need="${esc(k.need)}">Find me one</button></div></div></div>`;
      }
      const l = s.l, photos = l.photos || [];
      const facts = [l.area, l.capacity && `Up to ${l.capacity} people`, l.availability && `Free: ${l.availability}`].filter(Boolean);
      return `<div class="sd-slide"><div class="sd-media">${photos.length ? `<img src="${esc(photos[ph] || photos[0])}" alt="${esc(l.title)}">` : `<div class="sd-art" style="--g:#1B3A9E,#3B5BDB"><b>${esc(l.title)}</b></div>`}
          ${photos.length > 1 ? `<div class="sd-thumbs">${photos.slice(0, 6).map((p, n) => `<button type="button" data-ph="${n}" class="${n === ph ? 'on' : ''}" aria-label="Photo ${n + 1}"><img src="${esc(p)}" alt=""></button>`).join('')}</div>` : ''}</div>
        <div class="sd-text"><span class="sd-kicker">${esc(l.seller)}</span><h3 class="sd-title">${esc(l.title)}</h3>
          <span class="sd-price">${esc(l.priceText)}</span>
          ${facts.length ? `<ul class="sd-facts">${facts.map(f => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}
          ${(l.amenities || []).length ? `<ul class="sd-am">${l.amenities.slice(0, 8).map(a => `<li>${esc(a)}</li>`).join('')}</ul>` : ''}
          <div class="sd-acts"><button class="btn" type="button" data-sd-book>Book this space</button><button class="btn ghost" type="button" data-sd-open>Photos and details</button></div></div></div>`;
    };
    function draw() {
      el.innerHTML = `${document.fullscreenEnabled ? `<button type="button" class="sd-present" data-sd-present>${document.fullscreenElement === el ? 'Exit' : 'Present'}</button>` : ''}
        <div class="sd-stage" aria-live="polite">${slides.length ? slideHtml(slides[i]) : ''}</div>
        ${slides.length > 1 ? `<div class="sd-nav"><button type="button" class="sd-arrow" data-sd="-1" aria-label="Previous slide">‹</button>
          <div class="sd-dots">${slides.map((_, n) => `<button type="button" class="sd-dot" data-sd-go="${n}" aria-label="Slide ${n + 1}" ${n === i ? 'aria-current="true"' : ''}></button>`).join('')}</div>
          <span class="sd-count">${i + 1} / ${slides.length}</span><button type="button" class="sd-arrow" data-sd="1" aria-label="Next slide">›</button></div>` : ''}`;
    }
    const go = n => { i = (n + slides.length) % slides.length; ph = 0; draw(); };
    el.onclick = e => {
      const s = slides[i];
      const a = e.target.closest('[data-sd]'); if (a) return go(i + Number(a.dataset.sd));
      const d = e.target.closest('[data-sd-go]'); if (d) return go(Number(d.dataset.sdGo));
      const p = e.target.closest('[data-ph]'); if (p) { ph = Number(p.dataset.ph); return draw(); }
      if (e.target.closest('[data-sd-present]')) return document.fullscreenElement ? document.exitFullscreen() : el.requestFullscreen?.();
      if (s?.type === 'space' && e.target.closest('[data-sd-book]')) return Market.openRequest(s.l, user);
      if (s?.type === 'space' && e.target.closest('[data-sd-open]')) return Market.openDetail(s.l, user);
    };
    el.onkeydown = e => { if (e.key === 'ArrowRight') go(i + 1); if (e.key === 'ArrowLeft') go(i - 1); };
    el._sdDraw = draw;
    if (!el._sdFs) { el._sdFs = true; document.addEventListener('fullscreenchange', () => el._sdDraw && el._sdDraw()); }
    draw();
    return { go, count: slides.length };
  }

  window.SpaceDeck = { render, KINDS };
})();
