// WhatsApp & Calls tab of the team dashboard (admin.html#comms).
// Data comes from the Govianu Hub through this site's /api/hub/* (routes/hub.js), always for this site's brand.
// Uses api(), esc() and toast() from api.js.
(function () {
  const root = () => document.getElementById('comms');
  const S = { skView: 'approaching', skKind: '', sub: 'overview', range: 'today', me: null, leadQ: '', leadStage: '', leadAssigned: '', leadContacted: '', leadCampaign: '', leadOrigin: '', leadView: '', callEmp: '', inboxMine: false, templates: null };

  const ago = (t) => { if (!t) return ''; const m = Math.round((Date.now() - t) / 60000); return m < 60 ? `${m} min` : m < 1440 ? `${Math.floor(m / 60)} h ${m % 60} m` : `${Math.floor(m / 1440)} d`; };
  const when = (t) => (t ? new Date(t).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
  const secs = (s) => { s = Number(s) || 0; return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`; };
  const ph = (p) => (p ? '+' + p : '');
  const isHubAdmin = () => S.me?.me?.role === 'admin';
  const empName = (id) => S.me?.employees.find((e) => e.id === id)?.name || '';
  const empOptions = (sel, first = '') => first + (S.me?.employees || []).map((e) => `<option value="${esc(e.id)}" ${e.id === sel ? 'selected' : ''}>${esc(e.name)}</option>`).join('');
  const hub = (path, opts) => api('/hub' + path, opts);
  async function run(fn, ok) {
    try { const r = await fn(); if (ok) toast(typeof ok === 'function' ? ok(r) : ok); return r; } catch (e) { toast(e.message, true); return undefined; }
  }

  // Per-employee numbers live in the Govianu Hub report (hub.govianu.com), so there is no Team tab here
  const SUBS = [['overview', 'Overview'], ['potential', 'Potential leads'], ['leads', 'Space providers'], ['seekers', 'Space seekers'], ['calls', 'Calls'], ['setup', 'Setup']];
  const L10 = (v) => String(v || '').replace(/[^0-9]/g, '').slice(-10);
  // Plots owners uploaded on this site (/list-plot) – only RentMySite has them; elsewhere the tab stays hidden
  async function plotPhones() {
    if (S.plotsOn === false) return {};
    try { const r = await api('/plots/admin/phones'); S.plotsOn = true; S.plotWords = r.words || null; return (S.plotPhones = r.phones || {}); } catch { S.plotsOn = false; return {}; }
  }

  window.loadComms = async function () {
    const el = root();
    if (!el) return;
    try {
      S.me = await hub('/me');
    } catch (e) {
      el.innerHTML = `<div class="comms-banner err"><strong>Not connected.</strong> ${esc(e.message)}</div>`;
      return;
    }
    if (S.plotsOn === undefined) await plotPhones();
    const subs = SUBS.filter(([k]) => (k !== 'setup' || isHubAdmin()) && (k !== 'uploads' || S.plotsOn));
    if (!subs.some(([k]) => k === S.sub)) S.sub = 'overview';
    const c = S.me.configured;
    const warn = [
      c.dryRun && 'Test mode: the Hub is not sending anything to MyOperator (MYOP_DRY_RUN=true).',
      !c.waNumberId && 'WhatsApp number not confirmed yet: it is learned from the first incoming WhatsApp message.',
      !c.calling && 'Call recordings need the MyOperator Calling API token (MYOP_CALL_TOKEN) in the Hub.',
      S.me.campaignPausedReason,
    ].filter(Boolean);
    // No banner: admin view is a small lock at the end of the tab row
    const viewBar = '';
    const adminCtl = isHubAdmin()
      ? '<span class="pill approved" style="align-self:center">Admin</span><button class="btn ghost small" type="button" id="cLeaveAdmin" style="align-self:center">Exit admin</button>'
      : `<button type="button" id="cLock" class="btn ghost small" style="align-self:center" title="Admin: setup, imports and templates">Admin</button>
         <form id="cAdminForm" class="comms-admin-form" hidden style="align-self:center"><input type="password" id="cAdminCode" placeholder="Admin code" autocomplete="off" aria-label="Admin code"><button class="btn small" type="submit">Open</button></form>`;
    const askNotif = 'Notification' in window && Notification.permission === 'default'
      ? '<div class="comms-banner"><strong>Turn on desktop alerts</strong> so customer messages and missed calls pop up on your screen, even when this tab is in the background. <button class="btn small" type="button" id="cNotifOn">Turn on</button></div>'
      : '';
    const myPhone = S.me.me.phone || '';
    const phoneBar = `<form id="cMyPhone" class="comms-view" style="justify-content:flex-start;gap:.6rem">
        <span><strong>My WhatsApp for alerts:</strong></span>
        <input id="cMyPhoneIn" value="${esc(myPhone)}" placeholder="98xxxxxxxx" aria-label="My WhatsApp number for alerts" style="width:150px">
        <button class="btn ${myPhone ? 'ghost ' : ''}small" type="submit">${myPhone ? 'Update' : 'Save'}</button>
        <span class="meta">${myPhone ? 'Customer messages, missed calls and reminders also come to this WhatsApp.' : 'Add it so customer messages, missed calls and reminders reach your phone too.'}</span></form>`;
    const ah = S.me.aiHealth;
    const aiBar = ah && !ah.ok ? `<div class="comms-banner err"><strong>The AI is not replying.</strong> ${ah.problems.map(esc).join(' ')}
        ${ah.stuck.length ? `<br>Reply to them yourself now (WhatsApp lets us reply only within 24 hours of their last message):<br>${ah.stuck.map((x) => `<button type="button" style="background:none;border:0;padding:0;color:inherit;text-decoration:underline;font-weight:700;cursor:pointer" data-aiopen="${esc(x.phone)}">${esc(x.name || '+' + x.phone)}</button> <span class="meta">waiting ${x.waitingMin >= 60 ? Math.floor(x.waitingMin / 60) + ' h ' : ''}${x.waitingMin % 60} m · window closes in ${x.closesInMin >= 60 ? Math.floor(x.closesInMin / 60) + ' h ' : ''}${x.closesInMin % 60} m</span>`).join('<br>')}` : ''}
        <br><span class="meta">The Hub retries every few minutes. If this stays, send the Hub log to whoever looks after the server.</span></div>` : '';
    el.innerHTML = `${viewBar}${phoneBar}${aiBar}${askNotif}${warn.length && isHubAdmin() ? `<div class="comms-banner">${warn.map(esc).join('<br>')}</div>` : ''}
      <div class="comms-tabs" role="tablist">${subs.map(([k, l]) => (k === 'uploads' && S.plotWords ? [k, 'Uploaded ' + S.plotWords.nouns] : [k, l])).map(([k, l]) => `<button type="button" data-sub="${k}" ${k === S.sub ? 'aria-current="page"' : ''}>${l}</button>`).join('')}<span style="flex:1"></span>${adminCtl}</div>
      <div id="commsBody"><p class="meta">Loading…</p></div>`;
    el.querySelectorAll('[data-aiopen]').forEach((b) => b.addEventListener('click', () => openLead(b.dataset.aiopen)));
    el.querySelectorAll('[data-sub]').forEach((b) => b.addEventListener('click', () => { S.sub = b.dataset.sub; window.loadComms(); }));
    document.getElementById('cMyPhone').addEventListener('submit', (e) => {
      e.preventDefault();
      const v = document.getElementById('cMyPhoneIn').value.trim();
      if (!/^(\+?91)?[6-9]\d{9}$/.test(v.replace(/[\s-]/g, ''))) return toast('Enter a 10-digit Indian mobile number', true);
      run(() => hub(`/employees/${encodeURIComponent(S.me.me.id)}`, { method: 'PATCH', body: { phone: v } }), 'Saved – alerts will come to this WhatsApp').then(window.loadComms);
    });
    document.getElementById('cNotifOn')?.addEventListener('click', () => Notification.requestPermission().then(() => window.loadComms()));
    document.getElementById('cLock')?.addEventListener('click', () => {
      const f = document.getElementById('cAdminForm');
      f.hidden = !f.hidden;
      if (!f.hidden) document.getElementById('cAdminCode').focus();
    });
    document.getElementById('cAdminForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const code = document.getElementById('cAdminCode').value.trim();
      if (!code) return toast('Enter the admin code', true);
      const ok = await run(() => hub('/admin-view', { method: 'POST', body: { code } }), 'Admin view on for 12 hours');
      if (ok) window.loadComms();
    });
    document.getElementById('cLeaveAdmin')?.addEventListener('click', () => run(() => hub('/admin-view', { method: 'DELETE' }), 'Back to your own view').then(() => { if (S.sub === 'setup') S.sub = 'overview'; window.loadComms(); }));
    try {
      await ({ overview, inbox, leads, potential: leads, uploads, calls, team, setup, seekers }[S.sub])();
    } catch (e) {
      document.getElementById('commsBody').innerHTML = `<div class="comms-banner err">${esc(e.message)}</div>`;
    }
  };
  const body = () => document.getElementById('commsBody');
  const rangeSel = () => `<select id="cRange">${[['today', 'Today'], ['7d', 'Last 7 days'], ['30d', 'Last 30 days'], ['all', 'All time']].map(([v, l]) => `<option value="${v}" ${v === S.range ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
  const wireRange = () => document.getElementById('cRange')?.addEventListener('change', (e) => { S.range = e.target.value; window.loadComms(); });
  const stat = (v, k) => `<div class="stat"><div class="v">${v ?? 0}</div><div class="k">${k}</div></div>`;

  // ───────── Overview ─────────
  async function overview() {
    const o = await hub(`/overview?range=${S.range}`);
    const total = o.leads || 1;
    body().innerHTML = `<div class="comms-bar">${rangeSel()}</div>
      <div class="stats">${stat(o.leads, 'leads')}${stat(o.newLeads, 'new in period')}${stat(o.openNow, 'waiting for a reply now')}${stat(o.unassigned, 'not assigned')}</div>
      <div class="stats">${stat(o.inbound, 'WhatsApp received')}${stat(o.outbound, 'WhatsApp sent')}${stat(o.aiReplies, 'answered by AI')}${stat(o.emails, 'emails sent')}${stat(o.calls, 'calls')}${stat(o.callsConnected, 'calls connected')}${stat(o.callsMissed, 'calls missed')}</div>
      <div class="comms-cols"><div class="comms-card"><h3>Pipeline</h3>${S.me.stages.map((s) => `<div class="meta" style="display:flex"><span style="flex:1">${esc(pretty(s))}</span><strong>${o.stages[s] || 0}</strong></div><div class="comms-bar-chart"><i style="width:${Math.round(((o.stages[s] || 0) / total) * 100)}%"></i></div>`).join('')}</div>
      <div class="comms-card"><h3>WhatsApp campaign</h3><div class="stats" style="margin:0">${stat(o.campaign.queued, 'queued')}${stat(o.campaign.sent, 'sent')}${stat(o.campaign.replied, 'replied')}${stat(o.campaign.failed, 'failed')}</div></div></div>`;
    wireRange();
  }

  // ───────── Waiting for reply ─────────
  function waitingTable(rows) {
    if (!rows.length) return '<p class="empty"><strong>Nobody is waiting</strong>Everyone who wrote or called has been answered.</p>';
    return `<div class="table-wrap"><table><thead><tr><th>Customer</th><th>Waiting</th><th>Last message</th><th>Assigned to</th><th>AI</th><th>Reminders</th><th></th></tr></thead><tbody>${rows.map((p) => `
      <tr class="comms-row" data-ph="${esc(p.phone)}"><td><strong>${esc(p.name || ph(p.phone))}</strong><div class="meta">${esc(ph(p.phone))}</div></td>
      <td><span class="pill ${Date.now() - p.firstAt > 30 * 60000 ? 'rejected' : 'pending'}">${ago(p.firstAt)}</span></td>
      <td>${p.kind === 'missed_call' ? '' : ''}${esc((p.lastText || '').slice(0, 120))}${p.count > 1 ? ` <span class="meta">(+${p.count - 1})</span>` : ''}</td>
      <td>${esc(p.assignedName || '—')}</td><td class="meta">${p.aiReplied ? 'replied<br>' : ''}${esc(p.aiSummary || '')}</td><td>${p.remindersSent}</td>
      <td><button class="btn ghost small" type="button" data-done="${esc(p.phone)}">Done</button></td></tr>`).join('')}</tbody></table></div>`;
  }
  function wireRows() {
    body().querySelectorAll('tr.comms-row[data-ph]').forEach((tr) => tr.addEventListener('click', (e) => { if (!e.target.closest('[data-done],[data-call],[data-wa]')) openLead(tr.dataset.ph); }));
    body().querySelectorAll('[data-call]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); callLead(b.dataset.call); }));
    body().querySelectorAll('[data-wa]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); waLead(b.dataset.wa); }));
    body().querySelectorAll('[data-done]').forEach((b) => b.addEventListener('click', () => run(() => hub(`/inbox/${b.dataset.done}/done`, { method: 'POST', body: {} }), 'Marked done').then(window.loadComms)));
  }
  async function inbox() {
    const rows = await hub(`/inbox${S.inboxMine ? '?mine=1' : ''}`);
    body().innerHTML = `<div class="comms-bar"><label class="check"><input type="checkbox" id="cMine" ${S.inboxMine ? 'checked' : ''}> Only mine</label></div>
      <p class="meta">Someone leaves this list when a team member replies on WhatsApp (here or in MyOperator) or talks to them on a call. The assigned person is reminded on WhatsApp until then.</p>${waitingTable(rows)}`;
    document.getElementById('cMine').addEventListener('change', (e) => { S.inboxMine = e.target.checked; window.loadComms(); });
    wireRows();
  }

  // ───────── Uploaded plots (owners' /list-plot submissions) ─────────
  async function uploads() {
    const r = await api('/plots/admin/list?status=all');
    const LBL = { pending_review: 'to approve', live: 'published', rejected: 'rejected', removed: 'taken down' };
    body().innerHTML = `<p class="meta">Everything uploaded from dashboards (link: ${esc((S.plotWords && S.plotWords.formPath) || '/list-plot')}): ${r.counts.pending_review} to approve, ${r.counts.live} published. Click a row to open that person's chat and history. Approve it with the KYC in <a href="#plots">Approvals</a>.</p>
      <div class="table-wrap"><table><thead><tr><th>Photo</th><th>Plot</th><th>Owner</th><th>Area</th><th>Size</th><th>Files</th><th>Status</th><th>Uploaded</th><th></th></tr></thead><tbody>
      ${r.plots.map((p) => `<tr class="comms-row" data-ph="91${esc(L10(p.ownerPhone))}">
        <td>${p.photos[0] ? `<img src="${esc(p.photos[0])}" alt="" style="width:72px;height:52px;object-fit:cover;border-radius:6px">` : '—'}</td>
        <td><strong>${esc(p.title)}</strong><div class="meta">${esc(p.plotId)} · ${esc(p.type)}</div></td>
        <td>${esc(p.ownerName)}<div class="meta">${esc(p.ownerPhone)}</div></td>
        <td>${esc(p.locality)}</td><td>${esc(p.sizeText)}</td>
        <td class="meta">${p.photos.length} photos${(p.videos || []).length ? ` · ${p.videos.length} videos` : ''} · ${p.documents.length} docs</td>
        <td><span class="pill ${p.status === 'live' ? 'approved' : p.status === 'pending_review' ? 'pending' : 'rejected'}">${LBL[p.status] || esc(p.status)}</span></td>
        <td class="meta">${when(Date.parse(p.createdAt))}</td>
        <td style="white-space:nowrap"><button class="btn small" type="button" data-call="91${esc(L10(p.ownerPhone))}">Call</button> <button class="btn ghost small" type="button" data-wa="91${esc(L10(p.ownerPhone))}">WhatsApp</button></td></tr>`).join('') || '<tr><td colspan="9" class="empty"><strong>No uploads yet</strong>When an owner uploads a plot (the AI and the welcome WhatsApp send them the link), it shows here.</td></tr>'}
      </tbody></table></div>`;
    wireRows();
  }
  // Plots this person uploaded, inside the lead drawer
  async function drawerPlots(dr, phone) {
    const box = dr.querySelector('[data-plots]');
    if (!box || S.plotsOn === false) return;
    try {
      const { plots } = await api('/plots/admin/by-phone/' + L10(phone));
      if (!plots.length) { box.innerHTML = '<h3>Uploaded ' + ((S.plotWords && S.plotWords.nouns) || 'plots') + '</h3><p class="meta">Nothing uploaded yet. The link to send them: ' + location.host + ((S.plotWords && S.plotWords.formPath) || '/list-plot') + '</p>'; return; }
      box.innerHTML = '<h3>Uploaded ' + ((S.plotWords && S.plotWords.nouns) || 'plots') + '</h3>' + plots.map((p) => `<div class="comms-card">
        <div style="display:flex;gap:.5rem;align-items:center;flex-wrap:wrap"><strong style="flex:1">${esc(p.title)}</strong><span class="pill ${p.status === 'live' ? 'approved' : p.status === 'pending_review' ? 'pending' : 'rejected'}">${esc({ pending_review: 'to approve', live: 'published', rejected: 'rejected', removed: 'taken down' }[p.status] || p.status)}</span></div>
        <p class="meta">${esc(p.plotId)} · ${esc(p.type)} · ${esc(p.sizeText)} · ${esc(p.locality)}${p.address ? ' · ' + esc(p.address) : ''}</p>
        <div style="display:flex;gap:.3rem;flex-wrap:wrap">${p.photos.map((src) => `<a href="${esc(src)}" target="_blank" rel="noopener"><img src="${esc(src)}" alt="" style="width:90px;height:66px;object-fit:cover;border-radius:6px"></a>`).join('')}</div>
        <p style="display:flex;gap:.4rem;flex-wrap:wrap;margin:.5rem 0 0">${p.mapUrl ? `<a class="btn ghost small" href="${esc(p.mapUrl)}" target="_blank" rel="noopener">Map</a>` : ''}${(p.videos || []).map((v, i) => `<a class="btn ghost small" href="${esc(v)}" target="_blank" rel="noopener">Video ${i + 1}</a>`).join('')}${p.documents.map((d) => `<a class="btn ghost small" href="${esc(d.url)}" target="_blank" rel="noopener">${esc(d.kindText)}</a>`).join('')}<a class="btn small" href="#plots">Review in Approvals</a></p>
      </div>`).join('');
      box.querySelectorAll('a[href="#plots"]').forEach((a) => a.addEventListener('click', closeLead));
    } catch { box.innerHTML = ''; }
  }

  // ───────── Leads ─────────
  async function leads() {
    const pot = S.sub === 'potential';
    const q = new URLSearchParams({ q: S.leadQ, stage: S.leadStage, assigned: S.leadAssigned, contactedBy: S.leadContacted, campaign: S.leadCampaign, origin: S.leadOrigin, view: pot ? 'hot' : (S.leadView === 'hot' ? '' : S.leadView), limit: 300 });
    if (!pot) q.set('notHot', '1');
    const [res, pp] = await Promise.all([hub('/leads?' + q), plotPhones()]);
    body().innerHTML = `${pot ? '<p class="comms-banner">Potential leads: they said they are ready to invest or are looking for a partner / investor – or the team marked them. Only these alert the team. If they sent a Google pin, approve the site in <a href="#plots">Approvals</a>.</p>' : '<p class="meta">Space providers: businesses and owners with a space to share. The AI talks to them and follows up; they move to Potential leads when they are ready to go ahead.</p>'}<div class="comms-bar">
        <input id="cQ" placeholder="Search name, phone, email, area…" value="${esc(S.leadQ)}">
        <select id="cView" aria-label="Show"><option value="">All leads${res.counts ? ` (${res.counts.all})` : ''}</option><option value="waiting" ${S.leadView === 'waiting' ? 'selected' : ''}>Waiting for reply${res.counts ? ` (${res.counts.waiting})` : ''}</option><option value="overdue" ${S.leadView === 'overdue' ? 'selected' : ''}>Overdue${res.counts ? ` (${res.counts.overdue})` : ''}</option><option value="new" ${S.leadView === 'new' ? 'selected' : ''}>Not contacted yet${res.counts ? ` (${res.counts.new})` : ''}</option></select>
        <select id="cOrigin" aria-label="Came from"><option value="">From anywhere</option>${[['Website', 'Website enquiries'], ['WhatsApp', 'WhatsApp'], ['Call', 'Calls'], ['Sheet / ads', 'Sheet / re-approach'], ['Email', 'Email']].map(([v, l]) => `<option value="${v}" ${S.leadOrigin === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <select id="cStage"><option value="">All stages</option>${S.me.stages.map((s) => `<option value="${s}" ${s === S.leadStage ? 'selected' : ''}>${esc(pretty(s))}</option>`).join('')}</select>
        <select id="cContacted" aria-label="Contacted by"><option value="">Contacted by anyone</option><option value="me" ${S.leadContacted === 'me' ? 'selected' : ''}>Contacted by me</option><option value="none" ${S.leadContacted === 'none' ? 'selected' : ''}>Not contacted yet</option>${S.me.employees.map((e) => `<option value="${esc(e.id)}" ${S.leadContacted === e.id ? 'selected' : ''}>Contacted by ${esc(e.name)}</option>`).join('')}</select>
        <select id="cAssigned" aria-label="Assigned to"><option value="">Assigned to anyone</option><option value="me" ${S.leadAssigned === 'me' ? 'selected' : ''}>Assigned to me</option><option value="none" ${S.leadAssigned === 'none' ? 'selected' : ''}>Not assigned</option>${S.me.employees.map((e) => `<option value="${esc(e.id)}" ${S.leadAssigned === e.id ? 'selected' : ''}>Assigned to ${esc(e.name)}</option>`).join('')}</select>
        <select id="cCamp"><option value="">Any campaign state</option>${['none', 'queued', 'sent', 'replied', 'failed', 'skipped'].map((s) => `<option ${s === S.leadCampaign ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
      <p class="meta">${res.total} leads${res.total > res.rows.length ? ` (showing ${res.rows.length})` : ''}</p>
      <div class="table-wrap"><table><thead><tr><th>Name</th><th>Phone</th><th>Area</th><th>Stage</th><th>Contacted by</th><th>Last contact</th><th>Assigned to</th><th>WhatsApp campaign</th><th>Notes</th><th>Actions</th></tr></thead><tbody>
      ${res.rows.map((l) => `<tr class="comms-row${l.hot ? ' comms-hot' : ''}" data-ph="${esc(l.phone)}"><td><strong>${esc(l.name || '—')}</strong>${l.hot ? ` <span class="pill comms-hot-pill" title="Ready to invest or looking for a partner">${l.funding === 'self' ? 'Ready to invest' : l.funding === 'investor' ? 'Looking for a partner' : 'Potential'}</span>` : ''}${pp[L10(l.phone)] ? ` <span class="pill ${pp[L10(l.phone)] === 'live' ? 'approved' : 'pending'}" title="Uploaded">${(S.plotWords && S.plotWords.noun) || 'plot'} ${pp[L10(l.phone)] === 'live' ? 'published' : pp[L10(l.phone)] === 'pending_review' ? 'to approve' : esc(pretty(pp[L10(l.phone)]))}</span>` : ''}${l.waitingSince ? `<br><span class="pill rejected">${l.waitingKind === 'missed_call' ? 'missed call' : 'waiting'} ${ago(l.waitingSince)}</span> <button class="btn ghost small" type="button" data-done="${esc(l.phone)}">Done</button>` : ''}</td><td>${esc(ph(l.phone))}</td>
        <td>${l.mapPin ? `<a href="${esc(l.mapPin)}" target="_blank" rel="noopener">pin</a> ` : ''}${/^https?:\/\//.test(l.area || '') ? `<a href="${esc(l.area)}" target="_blank" rel="noopener">map</a>` : esc(l.area)}</td>
        <td>${pill(l.stage)}</td>
        <td>${l.contactedByName ? `<strong>${esc(l.contactedByName)}</strong><div class="meta">${when(l.contactedAt)} · ${esc(l.contactedHow)}</div>` : '<span class="meta">not yet</span>'}</td>
        <td class="meta">${l.lastContactByName ? `${esc(l.lastContactByName)} · ${when(l.lastContactAt)}` : when(Math.max(l.lastInboundAt || 0, l.lastOutboundAt || 0) || null)}</td>
        <td>${esc(l.assignedName || '—')}</td><td>${pill(l.campaign)}</td>
        <td class="meta"><div class="comms-notes">${esc(l.aiSummary || l.skip || l.sheetStatus || '')}</div></td>
        <td style="white-space:nowrap"><button class="btn small" type="button" data-call="${esc(l.phone)}">Call</button> <button class="btn ghost small" type="button" data-wa="${esc(l.phone)}">WhatsApp</button></td></tr>`).join('') || '<tr><td colspan="10" class="empty"><strong>No leads yet</strong>Import the sheet in the Campaign tab.</td></tr>'}
      </tbody></table></div>`;
    let t;
    document.getElementById('cQ').addEventListener('input', (e) => {
      clearTimeout(t);
      t = setTimeout(async () => {
        S.leadQ = e.target.value;
        await window.loadComms();
        const i = document.getElementById('cQ');
        if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
      }, 400);
    });
    document.getElementById('cStage').addEventListener('change', (e) => { S.leadStage = e.target.value; window.loadComms(); });
    document.getElementById('cOrigin').addEventListener('change', (e) => { S.leadOrigin = e.target.value; window.loadComms(); });
    document.getElementById('cView').addEventListener('change', (e) => { S.leadView = e.target.value; window.loadComms(); });
    document.getElementById('cAssigned')?.addEventListener('change', (e) => { S.leadAssigned = e.target.value; window.loadComms(); });
    document.getElementById('cContacted').addEventListener('change', (e) => { S.leadContacted = e.target.value; window.loadComms(); });
    document.getElementById('cCamp').addEventListener('change', (e) => { S.leadCampaign = e.target.value; window.loadComms(); });
    wireRows();
  }

  // ───────── Calls ─────────
  async function calls() {
    const rows = await hub(`/calls?range=${S.range}${S.callEmp ? '&employee=' + encodeURIComponent(S.callEmp) : ''}`);
    body().innerHTML = `<div class="comms-bar">${rangeSel()}<select id="cEmp"><option value="">All team members</option>${empOptions(S.callEmp)}</select></div>
      <div class="table-wrap"><table><thead><tr><th>When</th><th>Customer</th><th>Direction</th><th>Result</th><th>Talk time</th><th>Handled by</th><th>Recording</th></tr></thead><tbody>
      ${rows.map((c) => `<tr><td class="meta">${when(c.startedAt)}</td><td class="comms-row" data-ph="${esc(c.phone)}"><strong>${esc(c.name || ph(c.phone))}</strong></td>
        <td>${c.direction === 'outgoing' ? 'outgoing' : 'incoming'}</td>
        <td>${pill(c.status === 'bridged' ? 'connected' : c.status || 'ringing')}${c.missedBy.length ? `<div class="meta">rang: ${esc(c.missedBy.join(', '))}</div>` : ''}</td>
        <td>${secs(c.talk)}</td><td>${esc(c.employeeName || '—')}</td>
        <td>${c.hasRecording ? `<a class="btn ghost small" href="https://in.app.myoperator.com/logs" target="_blank" rel="noopener">Play in MyOperator</a>` : ''}</td></tr>`).join('') || '<tr><td colspan="7" class="empty"><strong>No calls in this period</strong>Calls appear once MyOperator sends them to the Hub.</td></tr>'}
      </tbody></table></div>`;
    wireRange();
    document.getElementById('cEmp')?.addEventListener('change', (e) => { S.callEmp = e.target.value; window.loadComms(); });
    body().querySelectorAll('td[data-ph]').forEach((td) => td.addEventListener('click', () => openLead(td.dataset.ph)));
  }

  // ───────── Team ─────────
  async function team() {
    const t = await hub(`/team?range=${S.range}`);
    const unmapped = Object.entries(t.unmappedAgents || {});
    const n = (v, cls) => (v ? `<span class="pill ${cls}">${v}</span>` : '0');
    body().innerHTML = `<div class="comms-bar">${rangeSel()}</div>
      <div class="table-wrap"><table><thead><tr><th>Team member</th><th>Assigned</th><th>Not contacted yet</th><th>Leads contacted first</th><th>People contacted</th><th>Calls out</th><th>Calls in</th><th>Connected</th><th>Talk time</th><th>Missed (their leads)</th><th>WhatsApp sent</th><th>Emails</th><th>Replied</th><th>Avg reply</th><th>Waiting now</th><th>Qualified</th><th>Signed</th></tr></thead><tbody>
      ${t.rows.map((r) => `<tr class="comms-row" data-emp="${esc(r.id)}"><td><strong>${esc(r.name)}</strong>${r.mapped ? '' : ' <span class="pill pending" title="Not linked to a MyOperator user yet: their calls cannot be credited">not linked</span>'}<div class="meta">${esc(r.email)}</div></td>
        <td>${r.assigned}</td><td>${n(r.untouched, 'pending')}</td><td>${r.contactedFirst || 0}</td><td>${r.contactedInRange}</td><td>${r.callsOut}</td><td>${r.callsIn}</td><td>${r.connected}</td><td>${secs(r.talkSec)}</td>
        <td>${n(r.missedAssigned, 'rejected')}</td><td>${r.waSent}</td><td>${r.emailsSent || 0}</td><td>${r.replied}</td><td>${r.avgResponseMin == null ? '—' : r.avgResponseMin + ' min'}</td>
        <td>${n(r.waitingNow, 'rejected')}</td><td>${r.qualified}</td><td>${r.signed}</td></tr>`).join('') || '<tr><td colspan="17" class="empty"><strong>No team members yet</strong>They appear after they open this tab or the Hub.</td></tr>'}
      </tbody></table></div><p class="meta">Click a person to see everything they did.</p>
      ${isHubAdmin() && unmapped.length ? `<div class="comms-card"><h3>MyOperator users not linked to a team member</h3><p class="meta">Link each one so their calls and WhatsApp replies count for them. Earlier activity is credited too.</p>
        <div class="table-wrap"><table><tbody>${unmapped.map(([id, u]) => `<tr><td><strong>${esc(u.name || id)}</strong><div class="meta">${esc(u.email || '')} · ${esc(id)}</div></td><td class="meta">${u.count}×</td>
        <td><select data-link="${esc(id)}"><option value="">Link to…</option>${empOptions('')}</select></td></tr>`).join('')}</tbody></table></div></div>` : ''}
      <div id="cTimeline"></div>`;
    wireRange();
    body().querySelectorAll('[data-emp]').forEach((tr) => tr.addEventListener('click', () => timeline(tr.dataset.emp)));
    body().querySelectorAll('[data-link]').forEach((s) => s.addEventListener('change', () => s.value && run(() => hub(`/employees/${s.value}`, { method: 'PATCH', body: { myopUserId: s.dataset.link } }), 'Linked').then(window.loadComms)));
  }
  async function timeline(id) {
    const rows = await hub(`/team/${encodeURIComponent(id)}/timeline`);
    const icon = { contacted: '', call_out: '', call_in: '', wa_sent: '', replied: '', stage: '', note: '', assigned: '', email_sent: '', test_send: '' };
    const box = document.getElementById('cTimeline');
    box.innerHTML = `<div class="comms-card"><h3>${esc(empName(id))}: activity</h3><div class="table-wrap"><table><tbody>${rows.map((a) => `<tr class="${a.phone ? 'comms-row' : ''}" ${a.phone ? `data-ph="${esc(a.phone)}"` : ''}><td class="meta" style="white-space:nowrap">${when(a.at)}</td><td>${icon[a.type] || '•'}</td><td>${esc(a.text)}</td><td class="meta">${esc(a.leadName || ph(a.phone))}</td></tr>`).join('') || '<tr><td class="meta">No activity yet</td></tr>'}</tbody></table></div></div>`;
    box.querySelectorAll('[data-ph]').forEach((tr) => tr.addEventListener('click', () => openLead(tr.dataset.ph)));
    box.scrollIntoView({ behavior: 'smooth' });
  }

  // ───────── Space seekers: people who NEED space (event managers, yoga, dance, corporate …), approached from the
  // same PMB number. Lists by where each one stands. Import, templates, test and start/stop are in Setup (admin).
  const SK_STAGES = [['approaching', 'Approaching', 'approaching'], ['replied', 'Replied', 'replied'], ['interested', 'Interested', 'interested'],
    ['potential', 'Potential (CTA signed)', 'potential'], ['new', 'Not messaged yet', 'new'], ['stopped', 'Not interested', 'stopped'], ['failed', 'Failed', 'failed'], ['all', 'All', 'leads']];
  const skTotals = (d) => {
    const K = ['leads', 'new', 'approaching', 'replied', 'interested', 'potential', 'form', 'stopped', 'failed'];
    return Object.values(d.stats || {}).reduce((a, c) => { K.forEach((k) => { a[k] = (a[k] || 0) + (c[k] || 0); }); return a; }, {});
  };
  async function seekers() {
    const d = await hub('/seekers?view=' + encodeURIComponent(S.skView) + '&kind=' + encodeURIComponent(S.skKind));
    const tot = skTotals(d);
    const where = (l) => l.ctaAt ? `CTA signed ${when(l.ctaAt)}: share pictures` : l.formAt ? `Signed up ${when(l.formAt)}: CTA pending` : l.agreed ? 'Interested: asked to sign up' : l.repliedAt ? 'In conversation' : l.sentAt ? 'Messaged' : 'Not messaged';
    const list = d.list.length ? `<div class="table-wrap"><table><thead><tr><th>Name</th><th>Kind</th><th>Area</th><th>Messaged</th><th>Replied</th><th>Status</th></tr></thead><tbody>
        ${d.list.map((l) => `<tr class="comms-row" data-ph="${esc(l.phone)}"><td><strong>${esc(l.name)}</strong><div class="meta">+${esc(l.phone)}</div></td><td class="meta">${esc(l.kind)}</td><td class="meta">${esc(l.area)}</td>
          <td class="meta">${when(l.sentAt)}</td><td class="meta">${when(l.repliedAt)}</td><td>${esc(where(l))}${l.error ? ` <span class="pill rejected">${esc(l.error.slice(0, 80))}</span>` : ''}<div class="meta">${esc((l.summary || l.need || '').slice(0, 160))}</div></td></tr>`).join('')}</tbody></table></div>
        ${d.list.length >= 500 ? '<p class="meta">Showing the first 500. Pick a kind to narrow it.</p>' : ''}`
      : '<div class="empty"><strong>Nobody here yet</strong>' + (tot.leads ? 'Try another status or kind.' : (isHubAdmin() ? 'Import the list in Setup.' : 'The list has not been imported yet.')) + '</div>';
    const rows = Object.entries(d.stats || {});
    body().innerHTML = `<p class="meta">Space seekers: event managers, trainers, teachers, companies and coaches who need a space. Approached from the PMB number; the AI gets to know them and asks interested ones to sign up and sign the CTA. Potential means the CTA is signed: share pictures of matching spaces from <a href="#seekers">Seeker shortlists</a>.</p>
      <div class="stats">${stat(tot.leads || 0, 'space seekers')}${stat(tot.approaching || 0, 'approaching')}${stat(tot.replied || 0, 'replied')}${stat(tot.interested || 0, 'interested')}${stat(tot.potential || 0, 'potential (CTA signed)')}</div>
      <p class="meta">Outreach is <strong>${d.on ? 'on' : 'off'}</strong>${d.on ? ` · ${d.sentToday} sent today from the PMB number` : ''}${d.pausedReason ? ` · <span class="pill rejected">${esc(d.pausedReason)}</span>` : ''}</p>
      <div class="comms-card">
        <div class="comms-tabs" role="tablist" style="margin-bottom:.8rem">${SK_STAGES.map(([k, l, c]) => `<button type="button" data-skv="${k}" ${S.skView === k ? 'aria-current="page"' : ''}>${l} <span class="pill">${tot[c] || 0}</span></button>`).join('')}</div>
        <div class="comms-bar"><select id="skKind" aria-label="Kind"><option value="">All kinds</option>${d.kinds.map((k) => `<option value="${esc(k.key)}" ${S.skKind === k.key ? 'selected' : ''}>${esc(k.label)}</option>`).join('')}</select></div>
        ${list}
      </div>
      ${rows.length ? `<details class="comms-card"><summary><strong>By kind</strong></summary><div class="table-wrap" style="margin-top:.7rem"><table><thead><tr><th>Kind</th><th>Total</th><th>Not messaged</th><th>Approaching</th><th>Replied</th><th>Interested</th><th>CTA signed</th><th>Signed up</th><th>Not interested</th><th>Failed</th></tr></thead><tbody>
        ${rows.map(([label, c]) => `<tr class="comms-row" data-skkind="${esc(c.kind)}"><td><strong>${esc(label)}</strong></td><td>${c.leads}</td><td>${c.new}</td><td>${c.approaching}</td><td>${c.replied}</td><td>${c.interested || 0}</td><td><strong>${c.potential}</strong></td><td>${c.form}</td><td>${c.stopped}</td><td>${c.failed}</td></tr>`).join('')}</tbody></table></div></details>` : ''}`;
    const re = () => window.loadComms();
    body().querySelectorAll('[data-skv]').forEach((b) => b.addEventListener('click', () => { S.skView = b.dataset.skv; re(); }));
    body().querySelectorAll('[data-skkind]').forEach((tr) => tr.addEventListener('click', () => { S.skKind = tr.dataset.skkind; S.skView = 'all'; re(); }));
    body().querySelectorAll('[data-ph]').forEach((tr) => tr.addEventListener('click', () => openLead(tr.dataset.ph)));
    document.getElementById('skKind').addEventListener('change', (e) => { S.skKind = e.target.value; re(); });
  }

  // ───────── Setup (admin only): both outreach programmes on the PMB number, their lists, templates and tests
  async function setup() {
    body().innerHTML = `<p class="meta">Admin only. Everything that sends WhatsApp from the PMB number is set up here: the lists, the message templates Meta approves, test messages, and the daily switch. Both programmes share one daily limit.</p>
      <h2 class="comms-h2">Space provider outreach</h2><div id="setupProv"><p class="meta">Loading…</p></div>
      <h2 class="comms-h2">Space seeker outreach</h2><div id="setupSeek"><p class="meta">Loading…</p></div>`;
    await Promise.all([campaign(), seekerSetup()]);
  }
  async function seekerSetup() {
    const el = document.getElementById('setupSeek');
    const d = await hub('/seekers?view=new');
    const tot = skTotals(d);
    const tp = (st) => `<span class="pill ${st === 'approved' ? 'approved' : st === 'not created' ? 'rejected' : 'pending'}">${esc(st)}</span>`;
    const on = d.on;
    const samples = Object.entries(d.samples || {}).map(([label, x]) => `<details><summary class="meta">First message: ${esc(label)} (e.g. ${esc(x.to)})</summary><div class="meta" style="white-space:pre-wrap;margin:.4rem 0">${esc(x.text)}</div></details>`).join('');
    el.innerHTML = `<div class="comms-card" style="border:2px solid ${on ? 'var(--teal)' : 'var(--line)'}">
        <h3>Sending: ${on ? 'on' : 'off'}</h3>
        <p class="meta">${on ? esc(d.status) : `${tot.leads || 0} seekers imported, ${tot.new || 0} not messaged yet. The first WhatsApp only asks about what they do; the AI takes it from there.`}</p>
        ${d.pmbNumber ? '' : '<p><span class="pill rejected">PMB_WA_PHONE_NUMBER_ID is not set in the hub .env: messages can’t go from the PMB number yet</span></p>'}
        ${d.pausedReason ? `<p><span class="pill rejected">${esc(d.pausedReason)}</span></p>` : ''}
        <div class="comms-bar">${on
          ? `<span class="meta">Sent today: ${d.sentToday} / ${d.settings.dailyCap} (shared limit)</span><button class="btn warn small" type="button" id="skStop">Stop</button>`
          : `<label>Per day <input id="skDay" type="number" value="${d.settings.dailyCap}" min="10" max="250" style="width:90px"></label><button class="btn" type="button" id="skGo">Start</button><span class="meta">10:00 to 18:00; starts once Meta approves the first-message template.</span>`}</div>
      </div>
      <div class="comms-cols">
        <div class="comms-card"><h3>1. Import the list</h3>
          <label>Google Sheet link (tab “All Space Seekers”)</label><div class="comms-bar"><input id="skLink" placeholder="https://docs.google.com/spreadsheets/d/…" style="flex:1"><button class="btn ghost" type="button" id="skSheet">Import from sheet</button></div>
          <label>or upload it as .xlsx</label><div class="comms-bar"><input type="file" id="skFile" accept=".xlsx,.csv"><button class="btn ghost" type="button" id="skUp">Upload</button></div>
          <p class="meta">Landlines, repeated numbers and centres already approached as space providers are skipped.</p></div>
        <div class="comms-card"><h3>2. Templates and test</h3>
          <p class="meta">Created once in the PMB WhatsApp account; Meta approves them, usually within a day.</p>
          <div class="comms-bar"><button class="btn ghost" type="button" id="skTpl">Create templates</button></div>
          <p class="meta">${Object.entries(d.templates || {}).map(([n, st]) => esc(n) + ' ' + tp(st)).join(' · ')}</p>
          <label>Test on your own phone</label><div class="comms-bar"><select id="skTKind">${d.kinds.map((k) => `<option value="${esc(k.key)}">${esc(k.label)}</option>`).join('')}</select><input id="skPh" placeholder="Your mobile number" style="max-width:200px"><button class="btn ghost" type="button" id="skTest">Send test</button></div>
          ${samples}</div>
      </div>`;
    const re = () => window.loadComms();
    const $ = (id) => document.getElementById(id);
    const imported = (r) => [`+${r.added} new`, r.updated && `${r.updated} updated`, r.landline && `${r.landline} landlines skipped`, r.duplicates && `${r.duplicates} repeated numbers`,
      r.provider && `${r.provider} already approached as space providers`, r.otherBrand && `${r.otherBrand} already RentMySite contacts`].filter(Boolean).join(', ');
    $('skSheet').addEventListener('click', () => run(() => hub('/seekers/import-sheet', { method: 'POST', body: { link: $('skLink').value.trim() } }), imported).then(re));
    $('skUp').addEventListener('click', async () => {
      const file = $('skFile').files[0];
      if (!file) return toast('Choose the .xlsx file first', true);
      const r = await fetch('/api/hub/seekers/import', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/octet-stream' }, body: await file.arrayBuffer() });
      const j = await r.json().catch(() => ({}));
      toast(r.ok ? imported(j) : j.error || 'Upload failed', !r.ok);
      re();
    });
    $('skTpl').addEventListener('click', () => run(() => hub('/seekers/templates', { method: 'POST', body: {} }), (r) => r.map((x) => `${x.name}: ${x.ok ? 'sent for approval' : x.error}`).join(' · ')).then(re));
    $('skTest').addEventListener('click', () => run(() => hub('/seekers/test', { method: 'POST', body: { phone: $('skPh').value, kind: $('skTKind').value } }), (r) => (r.dryRun ? 'Test mode: logged, not sent' : 'Test sent from the PMB number')));
    $('skGo')?.addEventListener('click', () => {
      const n = +$('skDay').value;
      if (confirm(`Start WhatsApp to the space seekers, up to ${n} a day from the PMB number (10:00 to 18:00, shared limit)?`)) run(() => hub('/seekers/start', { method: 'POST', body: { perDay: n } }), (r) => r.status || 'Started').then(re);
    });
    $('skStop')?.addEventListener('click', () => run(() => hub('/seekers/stop', { method: 'POST', body: {} }), 'Stopped').then(re));
  }

  // ───────── Campaign (Hub admins): PMB first approach on WhatsApp to academies & institutions ─────────
  // Upload the lists (the .xlsx as they are); each kind gets its own first message from the PMB number.
  // RentMySite's owner follow-ups run from the RentMySite dashboard, not here.
  async function campaign() {
    const d = await hub('/outreach');
    const lists = Object.entries(d.lists || {});
    const tpls = Object.entries(d.templates || {});
    const tp = (st) => `<span class="pill ${st === 'approved' ? 'approved' : st === 'not created' ? 'rejected' : 'pending'}">${esc(st)}</span>`;
    const K = ['leads', 'queued', 'sent', 'replied', 'potential', 'signed', 'optedOut', 'failed'];
    const tot = lists.reduce((a, [, c]) => { K.forEach((k) => { a[k] = (a[k] || 0) + (c[k] || 0); }); return a; }, {});
    const on = d.settings.autopilot;
    const intro = 'First WhatsApp to the academies and institutions on the lists you upload, from the PMB number, written for each kind and how it runs: busy after school and on weekends, empty in the mornings. No investment from them: PMB takes 25% of what they earn. When they reply, the AI takes over and works towards the CTA; those who agree move to Potential leads.';
    const row = (label, c) => `<tr><td><strong>${esc(label)}</strong></td><td>${c.leads}</td><td>${c.queued}</td><td>${c.sent}</td><td>${c.replied}</td><td>${c.potential}</td><td>${c.signed}</td><td>${c.optedOut}</td><td>${c.failed}</td><td class="meta">${esc(c.template)} ${tp(d.templates[c.template] || 'not created')}</td></tr>`;
    const table = lists.length
      ? `<div class="table-wrap"><table><thead><tr><th>List</th><th>Centres</th><th>Queued</th><th>Sent</th><th>Replied</th><th>Potential</th><th>CTA signed</th><th>Stopped</th><th>Failed</th><th>Template</th></tr></thead><tbody>
          ${lists.map(([label, c]) => row(label, c)).join('')}
          <tr><td><strong>Total</strong></td><td><strong>${tot.leads}</strong></td><td>${tot.queued}</td><td>${tot.sent}</td><td>${tot.replied}</td><td><strong>${tot.potential}</strong></td><td><strong>${tot.signed}</strong></td><td>${tot.optedOut}</td><td>${tot.failed}</td><td></td></tr></tbody></table></div>`
      : '<p class="meta">No lists uploaded yet.</p>';
    const samples = Object.entries(d.samples || {}).map(([label, x]) => `<details><summary class="meta">First message: ${esc(label)} (e.g. ${esc(x.to)})</summary><div class="meta" style="white-space:pre-wrap;margin:.4rem 0">${esc(x.text)}</div></details>`).join('');
    const bar = on
      ? `<span class="meta">Sent today: ${d.sentToday} / ${d.settings.dailyCap}</span><button class="btn warn small" type="button" id="oStop">Stop</button>`
      : `<label>Per day <input id="oDay" type="number" value="${d.settings.dailyCap}" min="10" max="250" style="width:90px"></label><button class="btn" type="button" id="oGo">Start</button><span class="meta">10:00–18:00; each list starts as soon as Meta approves its template.</span>`;
    const kinds = lists.map(([label, c]) => `<option value="${esc(c.kind)}">${esc(label)}</option>`).join('') || '<option value="abacus">Abacus &amp; Vedic Maths</option>';
    (document.getElementById('setupProv') || body()).innerHTML = `<div class="comms-card" style="border:2px solid ${on ? 'var(--teal)' : 'var(--line)'}">
        <h3>Sending: ${on ? 'on' : 'off'}</h3>
        <p>${on ? `<strong>${esc(d.status)}</strong>` : intro}</p>
        ${d.pmbNumber ? '' : '<p><span class="pill rejected">PMB_WA_PHONE_NUMBER_ID is not set in the hub .env: messages can’t go from the PMB number yet</span></p>'}
        ${d.pausedReason ? `<p><span class="pill rejected">${esc(d.pausedReason)}</span></p>` : ''}
        <div class="comms-bar">${bar}</div>
      </div>
      <div class="comms-card"><h3>Lists</h3>${table}${samples}</div>
      <div class="comms-cols">
      <div class="comms-card"><h3>1. Upload lists</h3>
        <label>The Excel files as they are (several at once is fine)</label><div class="comms-bar"><input type="file" id="oFiles" accept=".xlsx,.csv" multiple><button class="btn ghost" type="button" id="oUp">Upload</button></div>
        <p class="meta">Each centre's area, address, coach, chain, rating and remarks are kept for the AI. Branches sharing one number get one message.</p></div>
      <div class="comms-card"><h3>2. Templates &amp; test</h3>
        <p class="meta">Created once in the PMB WhatsApp account; Meta approves them, usually within a day.</p>
        <div class="comms-bar"><button class="btn ghost" type="button" id="oTpl">Create templates</button></div>
        <p class="meta">${tpls.map(([n, st]) => esc(n) + ' ' + tp(st)).join(' · ')}</p>
        <label>Test on your own phone</label><div class="comms-bar"><select id="oKind">${kinds}</select><input id="oPh" placeholder="Your mobile number" style="max-width:200px"><button class="btn ghost" type="button" id="oTest">Send test</button></div></div>
      </div>`;
    const re = () => window.loadComms();
    const $ = (id) => document.getElementById(id);
    $('oUp').addEventListener('click', async () => {
      const files = [...$('oFiles').files];
      if (!files.length) return toast('Choose the Excel files first', true);
      const msgs = [];
      for (const f of files) {
        const r = await fetch('/api/hub/outreach/import?file=' + encodeURIComponent(f.name), { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/octet-stream' }, body: await f.arrayBuffer() });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) { msgs.push(`${f.name}: ${j.error || r.statusText}`); continue; }
        const bits = [`+${j.added} new`];
        if (j.updated) bits.push(`${j.updated} updated`);
        if (j.duplicates) bits.push(`${j.duplicates} branches sharing a number`);
        if (j.noPhone) bits.push(`${j.noPhone} without a mobile`);
        if (j.otherBrand) bits.push(`${j.otherBrand} already RentMySite contacts`);
        msgs.push(`${f.name}: ${bits.join(', ')}`);
      }
      alert(msgs.join('\n'));
      re();
    });
    $('oTpl').addEventListener('click', () => run(() => hub('/outreach/templates', { method: 'POST', body: {} }), (r) => r.map((x) => `${x.name}: ${x.ok ? 'sent for approval' : x.error}`).join(' · ')).then(re));
    $('oTest').addEventListener('click', () => run(() => hub('/outreach/test', { method: 'POST', body: { phone: $('oPh').value, kind: $('oKind').value } }), (r) => (r.dryRun ? 'Test mode: logged, not sent' : `Test sent from the PMB number (${r.template}, as ${r.as})`)));
    $('oGo')?.addEventListener('click', () => {
      const n = +$('oDay').value;
      if (confirm(`Start WhatsApp to the uploaded lists, up to ${n} a day (10:00–18:00)?`)) run(() => hub('/outreach/start', { method: 'POST', body: { perDay: n } }), (r) => r.status).then(re);
    });
    $('oStop')?.addEventListener('click', () => run(() => hub('/outreach/stop', { method: 'POST', body: {} }), 'Stopped').then(re));
  }

  // ───────── Lead panel ─────────
  // through MyOperator: the team member's phone rings first, then the customer, from the company number
  async function callLead(phone) {
    if (!confirm('MyOperator will ring your phone first, then connect this customer from the company number. Call now?')) return;
    await run(() => hub(`/leads/${encodeURIComponent(phone)}/call`, { method: 'POST', body: {} }), (r) => (r.dryRun ? 'Test mode: call logged, not placed' : 'Calling – pick up your phone'));
  }
  // opens the chat at the reply box (or the template list when the 24-hour window is closed)
  async function waLead(phone) {
    await openLead(phone);
    const box = document.querySelector('.comms-drawer [data-reply], .comms-drawer [data-tpl]');
    if (box) { box.scrollIntoView({ behavior: 'smooth', block: 'center' }); box.focus(); }
  }
  function closeLead() {
    document.querySelector('.comms-drawer')?.remove();
    document.querySelector('.comms-drawer-bg')?.remove();
    window.loadComms();
  }
  async function openLead(phone) {
    const d = await run(() => hub('/leads/' + encodeURIComponent(phone)));
    if (!d) return;
    const l = d.lead;
    const items = [
      ...d.messages.map((m) => ({
        at: m.at,
        html: `<div class="comms-msg ${m.channel === 'email' ? 'email' : m.dir}">${m.channel === 'email' ? '' : ''}${esc(m.text)}<div class="meta">${m.dir === 'out' ? esc(m.byName || '') + ' · ' : ''}${when(m.at)}${m.dir === 'out' && m.status ? ' · ' + esc(m.status) : ''}</div></div>`,
      })),
      ...d.calls.map((c) => ({
        at: c.startedAt || c.createdAt,
        html: `<div class="comms-msg call">${c.direction === 'outgoing' ? 'Outgoing' : 'Incoming'} call · <strong>${esc(c.status === 'bridged' ? 'connected' : c.status || '')}</strong> · ${secs(c.talk)} · ${esc(c.employeeName || 'no one answered')}${c.recording_filename ? ` · <a href="https://in.app.myoperator.com/logs" target="_blank" rel="noopener">recording</a>` : ''}<div class="meta">${when(c.startedAt || c.createdAt)}</div></div>`,
      })),
    ].sort((a, b) => a.at - b.at);
    document.querySelector('.comms-drawer')?.remove();
    document.querySelector('.comms-drawer-bg')?.remove();
    const bg = document.createElement('div');
    bg.className = 'comms-drawer-bg';
    const dr = document.createElement('div');
    dr.className = 'comms-drawer';
    dr.setAttribute('role', 'dialog');
    dr.innerHTML = `<div style="display:flex;gap:.6rem;align-items:center"><h2 style="flex:1">${esc(l.name || ph(l.phone))}</h2><button class="btn small" type="button" data-callnow>Call</button><button class="btn ghost small" type="button" data-close>Close</button></div>
      <p class="meta">${esc(ph(l.phone))}${l.email ? ' · ' + esc(l.email) : ''}${l.area ? ' · ' + esc(l.area) : ''} · source: ${esc(l.source || '—')}${l.sheetStatus ? ' · sheet: ' + esc(l.sheetStatus) : ''}</p>
      <div class="comms-fields">
        <div><label>Stage</label><select data-f="stage">${S.me.stages.map((s) => `<option value="${s}" ${s === l.stage ? 'selected' : ''}>${esc(pretty(s))}</option>`).join('')}</select></div>
        <div><label>Assigned to</label>${isHubAdmin() ? `<select data-f="assignedTo">${empOptions(l.assignedTo, '<option value="">Nobody</option>')}</select>` : `<p style="margin:.4rem 0">${esc(l.assignedName || 'Nobody')}</p>`}</div></div>
      <p class="comms-contacted">${l.contactedByName
        ? `<strong>Contacted by ${esc(l.contactedByName)}</strong> · ${when(l.contactedAt)} (${esc(l.contactedHow)})${l.lastContactByName && (l.lastContactBy !== l.contactedBy || l.lastContactAt !== l.contactedAt) ? `<br>Last contact: ${esc(l.lastContactByName)} · ${when(l.lastContactAt)} (${esc(l.lastContactHow)})` : ''}`
        : '<span class="meta">Not contacted by the team yet. Call from the MyOperator app or reply below, and it will show your name.</span>'}</p>
      <p class="comms-contacted" style="background:${l.aiPaused ? 'var(--paper)' : 'var(--teal-soft)'}">${l.aiPaused
        ? '<strong>A team member is handling this chat</strong> – the AI is paused. <button class="btn ghost small" type="button" data-ai="on">Hand back to AI</button>'
        : '<strong>The AI assistant is replying</strong> until a team member replies or calls. <button class="btn ghost small" type="button" data-ai="off">Pause AI</button>'}</p>
      <p class="comms-contacted" style="background:${l.hot ? 'var(--danger-soft, #F7E3E0)' : 'var(--paper)'}">${l.hot ? '<strong>Potential lead</strong> – the team is alerted for this one.' : 'Not potential yet: the AI handles the conversation; no alerts.'} ${l.mapPin ? `<a href="${esc(l.mapPin)}" target="_blank" rel="noopener">Google pin</a>${l.siteStatus ? ` · site ${esc(l.siteStatus)}` : ''}` : ''} <button class="btn ghost small" type="button" data-potential="${l.hot ? 'off' : 'on'}">${l.hot ? 'Remove from potential' : 'Mark as potential'}</button></p>
      ${l.aiSummary ? `<p><span class="pill">AI summary</span> ${esc(l.aiSummary)}</p>` : ''}
      <div data-plots></div>
      ${d.pending?.status === 'open' ? `<p><span class="pill rejected">Waiting ${ago(d.pending.firstAt)}</span> <button class="btn ghost small" type="button" data-done-lead>Mark done</button></p>` : ''}
      <h3>Messages, emails &amp; calls</h3>
      <div class="comms-thread">${items.map((i) => i.html).join('') || '<span class="meta">Nothing yet</span>'}</div>
      ${d.windowOpen
        ? `<div class="comms-reply"><textarea data-reply placeholder="Reply on WhatsApp as ${esc(S.me.me.name)}…"></textarea><button class="btn" type="button" data-send>Send</button></div>`
        : `<p class="meta" style="margin-top:.7rem">This person hasn't written in the last 24 h, so WhatsApp only allows an approved template:</p><div class="comms-reply"><select data-tpl><option value="">Choose a template…</option></select><button class="btn" type="button" data-send-tpl>Send template</button></div>`}
      <p class="meta">Calls: dial from the MyOperator app so the call is recorded and counted for you.</p>
      <h3>Notes</h3>
      ${(l.notes || []).map((n) => `<p class="meta"><strong>${esc(empName(n.by))}</strong> · ${when(n.at)}<br>${esc(n.text)}</p>`).join('')}
      <div class="comms-reply"><input data-note placeholder="What was discussed, next step…" style="flex:1"><button class="btn ghost" type="button" data-add-note>Add note</button></div>
      <h3>History</h3>
      <div class="table-wrap"><table><tbody>${d.activity.map((a) => `<tr><td class="meta" style="white-space:nowrap">${when(a.at)}</td><td class="meta">${esc(a.byName)}</td><td>${esc(a.text)}</td></tr>`).join('') || '<tr><td class="meta">Nothing yet</td></tr>'}</tbody></table></div>`;
    document.body.append(bg, dr);
    drawerPlots(dr, phone);
    const th = dr.querySelector('.comms-thread');
    th.scrollTop = th.scrollHeight;
    const patch = (b) => run(() => hub('/leads/' + encodeURIComponent(phone), { method: 'PATCH', body: b }), 'Saved').then(() => openLead(phone));
    bg.addEventListener('click', closeLead);
    dr.querySelector('[data-close]').addEventListener('click', closeLead);
    dr.querySelector('[data-callnow]').addEventListener('click', () => callLead(phone));
    dr.querySelectorAll('[data-f]').forEach((s) => s.addEventListener('change', () => patch({ [s.dataset.f]: s.value || null })));
    dr.querySelector('[data-ai]')?.addEventListener('click', (e) => patch({ aiPaused: e.target.dataset.ai === 'off' }));
    dr.querySelector('[data-potential]')?.addEventListener('click', (e) => patch({ potential: e.target.dataset.potential === 'on' }));
    dr.querySelector('[data-add-note]').addEventListener('click', () => { const v = dr.querySelector('[data-note]').value.trim(); if (v) patch({ note: v }); });
    dr.querySelector('[data-done-lead]')?.addEventListener('click', () => run(() => hub(`/inbox/${phone}/done`, { method: 'POST', body: {} }), 'Marked done').then(() => openLead(phone)));
    dr.querySelector('[data-send]')?.addEventListener('click', () => {
      const v = dr.querySelector('[data-reply]').value.trim();
      if (v) run(() => hub(`/leads/${encodeURIComponent(phone)}/send`, { method: 'POST', body: { text: v } }), 'Sent').then(() => openLead(phone));
    });
    const tplSel = dr.querySelector('[data-tpl]');
    if (tplSel) {
      hub('/templates').then((t) => { tplSel.innerHTML = '<option value="">Choose a template…</option>' + t.filter((x) => x.status === 'approved' && !x.variables.length && !x.headerFormat).map((x) => `<option>${esc(x.name)}</option>`).join(''); }).catch(() => { tplSel.innerHTML = '<option value="">Templates: Hub admins only</option>'; });
      dr.querySelector('[data-send-tpl]').addEventListener('click', () => tplSel.value && run(() => hub(`/leads/${encodeURIComponent(phone)}/send`, { method: 'POST', body: { template: tplSel.value } }), 'Template sent').then(() => openLead(phone)));
    }
  }

  // Desktop notifications while the team dashboard is open (any tab, also in the background): customer messages,
  // missed calls and the repeating reminders, until someone replies. Clicking one opens the chat.
  let seen = 0;
  try { seen = Number(localStorage.getItem('hubNotifSeen')) || Date.now(); } catch { seen = Date.now(); }
  async function checkNotifs() {
    const list = await api('/hub/notifications').catch(() => []);
    if (!Array.isArray(list)) return;
    const fresh = list.filter((n) => !n.read && n.at > seen).sort((a, b) => a.at - b.at).slice(-3);
    if ('Notification' in window && Notification.permission === 'granted') {
      for (const n of fresh) {
        const pop = new Notification('WhatsApp & Calls', { body: n.text, tag: n.id, requireInteraction: true });
        pop.onclick = () => { window.focus(); location.hash = 'comms'; if (n.phone) openLead(n.phone); pop.close(); };
      }
    }
    if (list.length) seen = Math.max(seen, ...list.map((n) => n.at));
    try { localStorage.setItem('hubNotifSeen', String(seen)); } catch {}
  }
  setInterval(() => checkNotifs().catch(() => {}), 30000);
  setTimeout(() => checkNotifs().catch(() => {}), 3000);

  // Keep "Waiting for reply" and Overview fresh while open
  setInterval(() => {
    const sec = document.getElementById('view-comms');
    if (sec && !sec.hidden && !document.hidden && !document.querySelector('.comms-drawer') && ['overview', 'inbox', 'team'].includes(S.sub)) window.loadComms().catch(() => {});
  }, 30000);
})();
