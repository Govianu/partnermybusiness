// The space seeker's CTA in the buyer dashboard (utils/ctaSeeker.js). Signing it tells the hub, and the team
// then shares pictures of spaces that fit on WhatsApp.
const router = require('express').Router();
const { requireAuth } = require('../middleware/auth');
const cta = require('../utils/ctaSeeker');

router.use(requireAuth('buyer'));

router.get('/', (req, res) => res.json({ full: cta.seekerCta(req.user) }));

router.post('/accept', async (req, res) => {
  const a = cta.acceptSeekerCta(req.user, req.body || {}, req);
  await req.user.save();
  const { sendMail } = require('../utils/mailer');
  const { layout, p, esc, TEAM_INBOX } = require('../utils/emails');
  const first = esc(String(req.user.name || '').split(' ')[0]);
  sendMail({ to: req.user.email, subject: `Your Partnermybusiness CTA (${a.version})`,
    html: layout('Your CTA', p(`Hi ${first}, thank you for signing. Our team will now share pictures and details of spaces that fit on WhatsApp. This is your copy of the terms.`) + cta.acceptedHtml(req.user)) }).catch(() => {});
  sendMail({ to: TEAM_INBOX(), subject: `Space seeker signed the CTA: ${req.user.buyer?.company || req.user.name}. Share pictures of spaces`,
    html: layout('Seeker CTA signed', p(`${esc(a.name)} signed ${esc(a.version)} on ${esc(a.atIST)}. Looking for: ${esc(req.user.buyer?.need?.for || 'a space')} in ${esc(req.user.buyer?.need?.area || req.user.location || 'Bengaluru')}. Phone: ${esc(req.user.phone || '')}. Please share pictures of matching spaces on WhatsApp.`) + cta.acceptedHtml(req.user)) }).catch(() => {});
  res.json({ full: cta.seekerCta(req.user) });
});

module.exports = router;
