// Space seekers (buyer dashboard): sample pictures of the kind of space they want, the spaces our team shortlists
// for them (shown as slides, pictures only after they sign their CTA), and booking the ones they like.
// The PMB team adds the shortlist from the team dashboard (Space seekers).
const router = require('express').Router();
const crypto = require('crypto');
const User = require('../models/User');
const Media = require('../models/Media');
const { requireAuth } = require('../middleware/auth');
const { uploadMiddleware } = require('../utils/mediaUpload');
const { createMediaUpload, deleteOwnedMedia } = require('../utils/mediaController');
const { fail, str } = require('../utils/http');
const rateLimit = require('../utils/rateLimit');
const { signed } = require('../utils/ctaSeeker');

const MAX_SAMPLES = 8, MAX_PHOTOS = 12;
const fileUrl = id => `/api/media/${encodeURIComponent(id)}/file`;
const STATUS = { shared: 'Shared with you', book: 'Booking requested', confirmed: 'Booked', pass: 'Not for me' };

async function samplesOf(user) {
  return (await Media.find({ owner: user._id, kind: 'seeker_sample' }))
    .map(m => ({ id: String(m._id), title: m.title, note: m.description || '', url: fileUrl(m._id), at: m.createdAt }));
}
const itemOut = it => ({ id: it.id, title: it.title, area: it.area || '', price: it.price || '', size: it.size || '', notes: it.notes || '',
  photos: (it.photos || []).map(fileUrl), status: it.status || 'shared', statusText: STATUS[it.status || 'shared'], reply: it.reply || '',
  at: it.at, respondedAt: it.respondedAt || null, confirmedAt: it.confirmedAt || null });
const need = u => ({ ...(u.buyer?.need || {}), wish: u.buyer?.wish || '' });

// ---------- the seeker ----------
router.get('/', requireAuth('buyer'), async (req, res) => {
  const u = req.user, ok = signed(u);
  const list = (u.shortlist || []).map(itemOut);
  res.json({ ctaSigned: ok, need: need(u), samples: await samplesOf(u),
    // pictures only once the CTA is signed; before that they see how many are waiting
    shortlist: ok ? list : [], waiting: ok ? 0 : list.length });
});

// What they want, in their words (shown to the team with the sample pictures)
router.patch('/wish', requireAuth('buyer'), async (req, res) => {
  const u = req.user;
  u.buyer = { ...(u.buyer || {}), wish: str(req.body?.wish).slice(0, 1500) };
  await u.save();
  res.json({ need: need(u) });
});

router.post('/samples', requireAuth('buyer'), rateLimit(30, 60 * 60 * 1000), uploadMiddleware, async (req, res) => {
  if ((await Media.find({ owner: req.user._id, kind: 'seeker_sample' })).length >= MAX_SAMPLES) {
    if (req.file) require('../utils/mediaUpload').removeTemporaryUpload(req.file);
    throw fail(`Up to ${MAX_SAMPLES} sample pictures. Remove one to add another.`);
  }
  req.body = { ...(req.body || {}), kind: 'seeker_sample', title: str(req.body?.title).slice(0, 120) || 'Sample picture' };
  await createMediaUpload({ req, owner: req.user, allowedKinds: ['seeker_sample'] });
  res.status(201).json({ samples: await samplesOf(req.user) });
});
router.delete('/samples/:id', requireAuth('buyer'), async (req, res) => {
  const m = await Media.findById(req.params.id);
  if (!m || m.kind !== 'seeker_sample') throw fail('Not found', 404);
  await deleteOwnedMedia({ id: req.params.id, owner: req.user });
  res.json({ samples: await samplesOf(req.user) });
});

// "Book this" or "Not for me" on a shortlisted space
router.post('/shortlist/:id/respond', requireAuth('buyer'), async (req, res) => {
  const u = req.user;
  if (!signed(u)) throw fail('Sign your CTA first (My CTA).', 403);
  const it = (u.shortlist || []).find(x => x.id === req.params.id);
  if (!it) throw fail('Not found', 404);
  if (it.status === 'confirmed') throw fail('This booking is already confirmed.');
  const action = req.body?.action === 'pass' ? 'pass' : 'book';
  it.status = action;
  it.reply = str(req.body?.note).slice(0, 1000);
  it.when = str(req.body?.when).slice(0, 200);
  it.respondedAt = new Date().toISOString();
  u.shortlist = [...u.shortlist];
  await u.save();
  if (action === 'book') {
    const { sendMail } = require('../utils/mailer');
    const { layout, p, esc, TEAM_INBOX } = require('../utils/emails');
    sendMail({ to: TEAM_INBOX(), subject: `Booking request from a space seeker: ${it.title} for ${u.buyer?.company || u.name}`,
      html: layout('Booking request', p(`${esc(u.name)} (${esc(u.phone || '')}, ${esc(u.email || '')}) wants to book <strong>${esc(it.title)}</strong>${it.area ? ` in ${esc(it.area)}` : ''}.`)
        + p(`When: ${esc(it.when || 'not given')}. Note: ${esc(it.reply || '-')}`) + p('Confirm with the owner, then mark it Booked in the team dashboard (Space seekers).')) }).catch(() => {});
    if (u.phone) require('../utils/hubNotify').notifyHub({ type: 'booking', phone: u.phone, name: u.name, email: u.email, title: it.title, when: it.when || '' });
  }
  res.json({ item: itemOut(it) });
});

// ---------- the PMB team ----------
const findBuyer = async id => {
  const u = await User.findById(id);
  if (!u || u.role !== 'buyer') throw fail('Not found', 404);
  return u;
};
router.get('/admin', requireAuth('admin'), async (req, res) => {
  const buyers = (await User.find({})).filter(u => u.role === 'buyer');
  const media = (await Media.find({ kind: 'seeker_sample' }));
  res.json({ seekers: buyers.map(u => ({ id: String(u._id), name: u.name, company: u.buyer?.company || '', phone: u.phone || '', email: u.email || '',
    need: need(u), ctaSigned: signed(u), ctaAt: signed(u) ? u.seekerCta.at : null,
    samples: media.filter(m => String(m.owner) === String(u._id)).length,
    shared: (u.shortlist || []).length, booking: (u.shortlist || []).filter(x => x.status === 'book').length, createdAt: u.createdAt }))
    .sort((a, b) => b.booking - a.booking || Number(b.ctaSigned) - Number(a.ctaSigned) || String(b.createdAt).localeCompare(String(a.createdAt))) });
});
router.get('/admin/:id', requireAuth('admin'), async (req, res) => {
  const u = await findBuyer(req.params.id);
  res.json({ id: String(u._id), name: u.name, company: u.buyer?.company || '', phone: u.phone || '', email: u.email || '', need: need(u), ctaSigned: signed(u),
    samples: await samplesOf(u), shortlist: (u.shortlist || []).map(itemOut) });
});
router.post('/admin/:id/shortlist', requireAuth('admin'), async (req, res) => {
  const u = await findBuyer(req.params.id);
  const b = req.body || {};
  const title = str(b.title).slice(0, 120);
  if (!title) throw fail('Give the space a name or short title');
  const it = { id: crypto.randomUUID(), title, area: str(b.area).slice(0, 120), price: str(b.price).slice(0, 120), size: str(b.size).slice(0, 120),
    notes: str(b.notes).slice(0, 1500), photos: [], status: 'shared', at: new Date().toISOString(), by: String(req.user._id) };
  u.shortlist = [...(u.shortlist || []), it];
  await u.save();
  res.status(201).json({ item: itemOut(it) });
});
// one picture at a time (the page sends each chosen file in turn); stored as the seeker's, so only they and the team see it
router.post('/admin/:id/shortlist/:item/photo', requireAuth('admin'), uploadMiddleware, async (req, res) => {
  const u = await findBuyer(req.params.id);
  const it = (u.shortlist || []).find(x => x.id === req.params.item);
  if (!it) { if (req.file) require('../utils/mediaUpload').removeTemporaryUpload(req.file); throw fail('Not found', 404); }
  if ((it.photos || []).length >= MAX_PHOTOS) { if (req.file) require('../utils/mediaUpload').removeTemporaryUpload(req.file); throw fail(`Up to ${MAX_PHOTOS} pictures per space`); }
  req.body = { ...(req.body || {}), kind: 'shortlist_image', title: it.title };
  const m = await createMediaUpload({ req, owner: u, allowedKinds: ['shortlist_image'] });
  it.photos = [...(it.photos || []), String(m._id)];
  u.shortlist = [...u.shortlist];
  await u.save();
  res.status(201).json({ item: itemOut(it) });
});
router.post('/admin/:id/shortlist/:item/status', requireAuth('admin'), async (req, res) => {
  const u = await findBuyer(req.params.id);
  const it = (u.shortlist || []).find(x => x.id === req.params.item);
  if (!it) throw fail('Not found', 404);
  const s = String(req.body?.status || '');
  if (!STATUS[s]) throw fail('Unknown status');
  it.status = s;
  if (s === 'confirmed') it.confirmedAt = new Date().toISOString();
  u.shortlist = [...u.shortlist];
  await u.save();
  res.json({ item: itemOut(it) });
});
router.delete('/admin/:id/shortlist/:item', requireAuth('admin'), async (req, res) => {
  const u = await findBuyer(req.params.id);
  const it = (u.shortlist || []).find(x => x.id === req.params.item);
  if (!it) throw fail('Not found', 404);
  for (const mid of it.photos || []) await deleteOwnedMedia({ id: mid, owner: u }).catch(() => {});
  u.shortlist = u.shortlist.filter(x => x.id !== it.id);
  await u.save();
  res.json({ ok: true });
});
// tell the seeker on email that new spaces are ready to see
router.post('/admin/:id/notify', requireAuth('admin'), async (req, res) => {
  const u = await findBuyer(req.params.id);
  const { sendMail } = require('../utils/mailer');
  const { layout, p, button, esc, APP_URL } = require('../utils/emails');
  const n = (u.shortlist || []).filter(x => x.status === 'shared').length;
  const r = await sendMail({ to: u.email, subject: 'Spaces picked for you on Partnermybusiness',
    html: layout('Spaces picked for you', p(`Hi ${esc(String(u.name || '').split(' ')[0])}, our team has picked ${n || 'some'} space${n === 1 ? '' : 's'} for you, with pictures.`)
      + p(signed(u) ? 'Open your dashboard to see them as slides and book the one you like.' : 'Sign your CTA in the dashboard (My CTA, two minutes) to see the pictures.')
      + button(`${APP_URL()}/buyer#spaces`, 'See the spaces')) });
  res.json({ emailed: Boolean(r?.sent) });
});

module.exports = router;
