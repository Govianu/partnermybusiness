// The space seeker's CTA (buyer dashboard, "My CTA"): short terms for people who book spaces through PMB
// (event managers, yoga and dance teachers, companies, tutors). Once they sign, the team shares pictures and
// details of spaces that fit, on WhatsApp. Kept separate from the partner CTA (utils/ctaFull.js), which is for
// the businesses that list spaces. Stored on user.seekerCta.
const crypto = require('crypto');

const SEEKER_CTA_VERSION = 'Seeker CTA v1.0, 15 December 2026';

function summary(user) {
  const need = user.buyer?.need || {};
  return [
    ['You', user.buyer?.company ? `${user.name}, ${user.buyer.company}` : user.name],
    ['Looking for', need.for || 'A space'],
    ['Area', need.area || user.location || 'Bengaluru'],
    ['What happens next', 'Our team shares pictures and details of spaces that fit on WhatsApp. You pick one, and we book it for you.'],
    ['What you pay', 'The price shown for each space before you book. Nothing to pay for the pictures or the shortlist.'],
    ['Who you pay', 'PMB only, through the website. We pay the space owner.'],
    ['If you cancel', 'Full refund if more than 24 hours before the booking; none after (unless the space owner agrees an easier rule).']
  ];
}

const SECTIONS = [
  { title: '1. What PMB does', points: [
    'Partnermybusiness (PMB) finds spaces for you from our partner businesses: halls, studios, clubhouses, classrooms, rooftops and more.',
    'We share pictures and details, book the space you choose, take payment and pay the owner.',
    'The space owner runs the space; you run your event, class or session.'] },
  { title: '2. Pictures and details we share', points: [
    'Pictures, addresses and prices of our partner spaces are shared only with you, to help you choose.',
    'Please do not forward them, post them or use them for anything else.'] },
  { title: '3. Booking through PMB', points: [
    'All bookings, messages and payments for spaces you found through PMB go through PMB.',
    'Do not contact the space owner directly to book or pay outside PMB for 12 months after we show you their space.',
    'If you do, PMB may charge the fee it would have earned on that booking.'] },
  { title: '4. Payment, cancellations and refunds', points: [
    'You pay the price shown before you book. Any extra (cleaning, sound, food) is shown before you pay.',
    'If you cancel more than 24 hours before, you get a full refund; later, no refund unless the owner agrees.',
    'If the owner cancels, you get a full refund, and we try to find you another space.'] },
  { title: '5. Using the space', points: [
    'Use the space only for what you booked, within the agreed time and number of people.',
    'Follow the house rules, leave it as you found it, and pay for any damage you or your guests cause.',
    'You hold any permission or licence your event needs (for example music or alcohol).'] },
  { title: '6. Privacy and disputes', points: [
    'We use your details only to find and book spaces for you, and never sell them.',
    'Complaints go to info@partnermybusiness.ai. We reply within 48 hours.',
    'Disputes are first discussed in good faith, then go to a sole arbitrator in Bengaluru under Indian law.'] }
];

const CONSENTS = [
  { id: 'terms', required: true, label: 'I have read and agree to the PMB space seeker terms above.' },
  { id: 'through_pmb', required: true, label: 'I will book and pay for spaces I find through PMB only through PMB, and not contact the owners directly.' },
  { id: 'pictures', required: true, label: 'I will keep the pictures and details PMB shares private and use them only to choose a space.' },
  { id: 'use', required: true, label: 'I will use each space as booked and follow its house rules.' },
  { id: 'privacy', required: true, label: 'PMB may use my details to find and book spaces for me, as the Privacy Policy explains.' },
  { id: 'marketing', required: false, label: 'Optional: send me new spaces and offers on WhatsApp, SMS or email.' }
];

const termsText = () => SECTIONS.map(s => s.title + '\n' + s.points.join('\n')).join('\n\n');
const hash = text => crypto.createHash('sha256').update(text).digest('hex');
const signed = user => Boolean(user.seekerCta && user.seekerCta.version === SEEKER_CTA_VERSION);

function seekerCta(user) {
  const a = signed(user) ? user.seekerCta : null;
  return {
    version: SEEKER_CTA_VERSION, dealSheet: summary(user), sections: SECTIONS,
    consents: CONSENTS.map(({ id, required, label }) => ({ id, required, label })),
    accepted: a ? { at: a.at, name: a.name, designation: a.designation, optional: a.consents.filter(c => !c.required).map(c => ({ id: c.id, value: c.value })) } : null
  };
}

function acceptSeekerCta(user, body, req) {
  const { fail } = require('./http');
  if (body.version !== SEEKER_CTA_VERSION) throw fail('These terms were updated. Reload the page and read them again.', 409);
  if (body.agreeAll !== true) throw fail('Tick "I agree" to accept.');
  const name = String(body.name || '').trim().slice(0, 120);
  if (name.length < 3) throw fail('Type your full name to sign');
  const at = new Date();
  user.seekerCta = {
    version: SEEKER_CTA_VERSION, termsHash: hash(termsText()), summary: summary(user),
    name, designation: String(body.designation || '').trim().slice(0, 80),
    at: at.toISOString(), atIST: at.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST',
    ip: String(req.headers['x-forwarded-for'] || req.ip || '').split(',')[0].trim(), userAgent: String(req.headers['user-agent'] || '').slice(0, 300),
    email: user.email,
    consents: CONSENTS.map(c => ({ id: c.id, label: c.label, required: c.required, value: c.required || body.consents?.[c.id] === true }))
  };
  // WhatsApp & Calls: the seeker shows "CTA signed" and the team is told to share pictures of the spaces
  if (user.phone) require('./hubNotify').notifyHub({ type: 'cta', role: 'seeker', phone: user.phone, name: user.name, email: user.email, signedAs: name, need: user.buyer?.need?.for || '' });
  return user.seekerCta;
}

function acceptedHtml(user) {
  const a = user.seekerCta;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const row = ([k, v]) => `<tr><td style="padding:6px 10px;border-bottom:1px solid #D5DCEC;color:#47537C;font-size:13px;vertical-align:top">${esc(k)}</td><td style="padding:6px 10px;border-bottom:1px solid #D5DCEC;font-size:14px">${esc(v)}</td></tr>`;
  return `<table style="border-collapse:collapse;width:100%">${a.summary.map(row).join('')}</table>`
    + SECTIONS.map(s => `<h3 style="font-size:15px;color:#142C7A;margin:16px 0 6px">${esc(s.title)}</h3><ul style="margin:0;padding-left:20px;font-size:14px;line-height:1.6">${s.points.map(p => `<li>${esc(p)}</li>`).join('')}</ul>`).join('')
    + `<p style="font-size:13px;color:#47537C;margin-top:14px">Signed by ${esc(a.name)} on ${esc(a.atIST)}. ${esc(a.version)}. Record ${esc(a.termsHash.slice(0, 16))}.</p>`;
}

module.exports = { seekerCta, acceptSeekerCta, acceptedHtml, signed, SEEKER_CTA_VERSION, CONSENTS, SECTIONS };
