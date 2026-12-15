/* Team dashboard → Space seekers: who is looking for a space, their sample pictures, and the spaces we shortlist
   for them (title, area, price, notes and pictures). They see the shortlist as slides once they sign their CTA,
   and press "Book this"; the team then confirms with the owner and marks it Booked. (routes/seeker.js) */
(function () {
  const box = () => document.getElementById('seekersBox');
  let openId = null;

  async function loadSeekers() {
    const el = box();
    if (openId) return openSeeker(openId);
    el.innerHTML = '<p class="meta">Loading…</p>';
    const { seekers } = await api('/seeker/admin');
    el.innerHTML = seekers.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Seeker</th><th>Looking for</th><th>CTA</th><th>Samples</th><th>Shared</th><th>Booking requests</th></tr></thead><tbody>
      ${seekers.map(s => `<tr data-seeker="${esc(s.id)}" style="cursor:pointer"><td><strong>${esc(s.company || s.name)}</strong><div class="meta">${esc(s.name)} · ${esc(s.phone)}</div></td>
        <td>${esc(s.need.for || '')}<div class="meta">${esc(s.need.area || '')}</div></td>
        <td>${s.ctaSigned ? `<span class="pill approved">Signed</span>` : '<span class="pill pending">Not yet</span>'}</td>
        <td>${s.samples}</td><td>${s.shared}</td><td>${s.booking ? `<span class="pill pending">${s.booking}</span>` : '0'}</td></tr>`).join('')}
      </tbody></table></div>` : '<div class="empty"><strong>No space seekers yet</strong>They appear here when someone fills the Need a space form.</div>';
    el.querySelectorAll('[data-seeker]').forEach(tr => (tr.onclick = () => { openId = tr.dataset.seeker; openSeeker(openId); }));
  }

  async function openSeeker(id) {
    const el = box();
    el.innerHTML = '<p class="meta">Loading…</p>';
    const s = await api('/seeker/admin/' + encodeURIComponent(id));
    const n = s.need || {};
    const STATUS = { shared: 'Shared', book: 'Booking requested', confirmed: 'Booked', pass: 'Not for me' };
    el.innerHTML = `<p><button class="link-btn" type="button" data-back>← All space seekers</button></p>
      <div class="panel">
        <h2 style="margin-top:0">${esc(s.company || s.name)} ${s.ctaSigned ? '<span class="pill approved">CTA signed</span>' : '<span class="pill pending">CTA not signed – they see the pictures once they sign</span>'}</h2>
        <p class="meta">${esc(s.name)} · ${esc(s.phone)} · ${esc(s.email)}</p>
        <p><strong>Looking for:</strong> ${esc([n.for, n.area, n.when, n.people && n.people + ' people', n.budget].filter(Boolean).join(' · ') || '—')}</p>
        ${n.wish ? `<p><strong>In their words:</strong> ${esc(n.wish)}</p>` : ''}
        ${s.samples.length ? `<p><strong>Their sample pictures</strong></p><div class="sk-samples">${s.samples.map(x => `<figure><a href="${esc(x.url)}" target="_blank" rel="noopener"><img src="${esc(x.url)}" alt="${esc(x.title)}" loading="lazy"></a><figcaption>${esc(x.title)}</figcaption></figure>`).join('')}</div>` : '<p class="meta">No sample pictures yet.</p>'}
      </div>
      <div class="panel" style="margin-top:1.25rem">
        <h3 style="margin-top:0">Add a space for them</h3>
        <form id="slForm" class="sl-form" novalidate>
          <div class="row"><div class="field"><label>Name or short title</label><input name="title" maxlength="120" required placeholder="e.g. Bright hall with mirrors, Jayanagar 4th Block"></div>
            <div class="field"><label>Area</label><input name="area" maxlength="120" placeholder="Jayanagar"></div></div>
          <div class="row"><div class="field"><label>Price the seeker sees <span class="hint">(owner’s price + 25%)</span></label><input name="price" maxlength="120" placeholder="₹750 an hour"></div>
            <div class="field"><label>Size / capacity</label><input name="size" maxlength="120" placeholder="1,200 sq ft · 40 people"></div></div>
          <div class="field"><label>Notes <span class="hint">(what’s included, timings, house rules – no owner phone or address)</span></label><textarea name="notes" rows="3" maxlength="1500"></textarea></div>
          <div class="field"><label>Pictures <span class="hint">(up to 12, JPG/PNG/WebP)</span></label><input name="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple></div>
          <p class="error-box" role="alert"></p>
          <button class="btn" type="submit">Add to their shortlist</button> <span class="meta" id="slMsg" role="status"></span>
        </form>
      </div>
      <div class="panel" style="margin-top:1.25rem">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:.5rem;flex-wrap:wrap"><h3 style="margin:0">Their shortlist (${s.shortlist.length})</h3>
          ${s.shortlist.length ? '<button class="btn ghost small" type="button" data-notify>Email them: spaces ready</button>' : ''}</div>
        ${s.shortlist.length ? s.shortlist.map(it => `<div class="sl-item" style="display:grid;grid-template-columns:110px 1fr;gap:.9rem;padding:.8rem 0;border-top:1px solid var(--line);margin-top:.6rem">
          ${it.photos[0] ? `<img src="${esc(it.photos[0])}" alt="" style="width:110px;height:80px;object-fit:cover;border-radius:10px">` : '<span class="meta">No picture</span>'}
          <div><strong>${esc(it.title)}</strong> ${pill(it.status === 'confirmed' ? 'approved' : it.status === 'book' ? 'pending' : it.status === 'pass' ? 'rejected' : 'new').replace(/>[^<]*</, `>${esc(STATUS[it.status])}<`)}
            <div class="meta">${esc([it.area, it.size, it.price].filter(Boolean).join(' · '))} · ${it.photos.length} picture${it.photos.length === 1 ? '' : 's'}</div>
            ${it.status === 'book' ? `<p class="meta"><strong>Wants to book:</strong> ${esc(it.reply || '')} ${it.respondedAt ? '(' + fmtDate(it.respondedAt) + ')' : ''}</p>` : ''}
            <div style="display:flex;gap:.4rem;flex-wrap:wrap;margin-top:.4rem">
              <label class="btn ghost small" style="cursor:pointer">Add pictures<input type="file" hidden multiple accept="image/jpeg,image/png,image/webp" data-addph="${esc(it.id)}"></label>
              ${it.status === 'book' ? `<button class="btn small" type="button" data-status="confirmed" data-item="${esc(it.id)}">Mark booked</button>` : ''}
              <button class="btn ghost small" type="button" data-remove="${esc(it.id)}">Remove</button>
            </div></div></div>`).join('') : '<p class="meta">Nothing shared yet.</p>'}
      </div>`;
    el.querySelector('[data-back]').onclick = () => { openId = null; loadSeekers(); };
    const uploadPhotos = async (itemId, files, msg) => {
      for (const [k, f] of [...files].entries()) {
        if (msg) msg.textContent = `Uploading picture ${k + 1} of ${files.length}…`;
        const fd = new FormData(); fd.append('file', f);
        await api(`/seeker/admin/${encodeURIComponent(id)}/shortlist/${encodeURIComponent(itemId)}/photo`, { method: 'POST', body: fd });
      }
    };
    const form = document.getElementById('slForm');
    form.onsubmit = async e => {
      e.preventDefault();
      const btn = form.querySelector('[type=submit]'); btn.disabled = true;
      form.querySelector('.error-box').textContent = '';
      try {
        const body = Object.fromEntries(['title', 'area', 'price', 'size', 'notes'].map(k => [k, form[k].value]));
        const { item } = await api(`/seeker/admin/${encodeURIComponent(id)}/shortlist`, { method: 'POST', body });
        await uploadPhotos(item.id, form.photos.files, document.getElementById('slMsg'));
        toast('Added to their shortlist');
        openSeeker(id);
      } catch (ex) { form.querySelector('.error-box').textContent = ex.message; btn.disabled = false; }
    };
    el.querySelectorAll('[data-addph]').forEach(inp => (inp.onchange = async () => {
      try { await uploadPhotos(inp.dataset.addph, inp.files); toast('Pictures added'); openSeeker(id); } catch (ex) { toast(ex.message, true); }
    }));
    el.querySelectorAll('[data-status]').forEach(b => (b.onclick = async () => {
      try { await api(`/seeker/admin/${encodeURIComponent(id)}/shortlist/${encodeURIComponent(b.dataset.item)}/status`, { method: 'POST', body: { status: b.dataset.status } }); toast('Marked booked'); openSeeker(id); } catch (ex) { toast(ex.message, true); }
    }));
    el.querySelectorAll('[data-remove]').forEach(b => (b.onclick = async () => {
      if (!confirm('Remove this space and its pictures from their shortlist?')) return;
      try { await api(`/seeker/admin/${encodeURIComponent(id)}/shortlist/${encodeURIComponent(b.dataset.remove)}`, { method: 'DELETE' }); openSeeker(id); } catch (ex) { toast(ex.message, true); }
    }));
    const nb = el.querySelector('[data-notify]');
    if (nb) nb.onclick = async () => {
      try { const r = await api(`/seeker/admin/${encodeURIComponent(id)}/notify`, { method: 'POST' }); toast(r.emailed ? 'Emailed' : 'Email is not set up on this server'); } catch (ex) { toast(ex.message, true); }
    };
  }

  window.loadSeekers = loadSeekers;
})();
