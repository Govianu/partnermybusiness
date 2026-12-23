// PMB margin: the owner sets ₹100, seekers see and pay ₹125, the owner receives ₹75, PMB keeps ₹50.
// Neither side ever sees the other's price.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'pmb-price-'));
process.env.JWT_SECRET = 'test-secret';
process.env.TEAM_INBOX = 'info@partnermybusiness.ai';
delete process.env.RAZORPAY_KEY_ID; delete process.env.RAZORPAY_KEY_SECRET;
const mailer = require('../utils/mailer');
const sent = [];
mailer.sendMail = async m => { sent.push(m); return { sent: true }; };
require('../utils/hubNotify').notifyHub = async () => null;

const express = require('express');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const { initialize } = require('../utils/jsonModel');
const User = require('../models/User');
const pricing = require('../utils/pricing');
let base, server;
const call = async (method, url, user, body) => {
  const res = await fetch(base + url, { method, headers: { 'content-type': 'application/json', ...(user ? { authorization: `Bearer ${jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET)}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, body: await res.json().catch(() => ({})) };
};
test.before(async () => {
  initialize();
  const app = express(); app.use(express.json()); app.use(cookieParser());
  app.use('/api/admin', require('../routes/admin'));
  app.use('/api/market', require('../routes/market').router);
  app.use('/api/business', require('../routes/business'));
  app.use((err, req, res, next) => res.status(err.status || 500).json({ error: err.message }));
  await new Promise(r => { server = app.listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}/api`;
});
test.after(() => server?.close());

test('the numbers', () => {
  assert.deepEqual(pricing.margin(100), { base: 100, seekerTotal: 125, ownerPayout: 75, ownerFee: 25, seekerCharge: 25, pmbTotal: 50 });
  assert.equal(pricing.baseFromSeeker(1250), 1000);
});

test('each side sees only its own price, PMB keeps 25 + 25', async () => {
  const KYC = { aadhaarLast4: '9012', pan: 'ABCDE1234F', accountName: 'T', accountNumber: '123456789012', ifsc: 'HDFC0001234', docs: { aadhaar: { key: 'a' }, pan: { key: 'p' }, bank: { key: 'b' }, legal: { key: 'l' } } };
  const owner = await User.create({ role: 'business', name: 'Ravi Kumar', email: 'ravi@example.com', phone: '+91 90000 00001', status: 'approved', business: { businessName: 'Ravi Hall' },
    kyc: KYC, ctaAcceptance: { version: require('../utils/ctaFull').CTA_VERSION } });
  const seeker = await User.create({ role: 'buyer', name: 'Asha Rao', email: 'asha@example.com', status: 'approved', buyer: { type: 'company' },
    kyc: KYC, seekerCta: { version: require('../utils/ctaSeeker').SEEKER_CTA_VERSION } });
  const team = await User.create({ role: 'admin', name: 'Ops', email: 'ops@govianu.com', status: 'approved' });

  const pub = await call('POST', '/market/my/listings', owner, { title: 'Yoga hall', price: 1000, priceUnit: 'slot' });
  assert.equal(pub.body.listing.price, 1000); assert.equal(pub.body.listing.youReceive, 750);
  assert.equal(pub.body.listing.seekerPrice, undefined, 'the owner never sees the seeker price');
  const mine = await call('GET', '/market/my/listings', owner);
  assert.equal(mine.body.listings[0].price, 1000);

  const browse = await call('GET', '/market/listings', null);
  assert.equal(browse.body.listings[0].price, 1250); assert.match(browse.body.listings[0].priceText, /1,250/);
  assert.equal(browse.body.listings[0].youReceive, undefined);
  const one = await call('GET', `/market/listings/${pub.body.listing.id}`, null);
  assert.equal(one.body.listing.price, 1250);

  // the seeker's budget is in their terms; the owner sees it in theirs
  const rq = await call('POST', '/market/requests', seeker, { listingId: pub.body.listing.id, purpose: 'Yoga batch', budget: 1250 });
  assert.equal(rq.status, 201);
  const ownerMail = sent.find(m => m.to === 'ravi@example.com' && /New request/.test(m.subject));
  assert.match(ownerMail.html, /1,000/); assert.ok(!/1,250/.test(ownerMail.html), 'owner email has no seeker price');
  const inc = await call('GET', '/market/my/incoming', owner);
  assert.equal(inc.body.requests[0].budget, 1000);
  const dash = await call('GET', '/business/dashboard', owner);
  assert.equal(dash.status, 200, JSON.stringify(dash.body)); { assert.ok(!JSON.stringify(dash.body.bookings).includes('1250'), 'owner dashboard has no seeker amount'); assert.equal(dash.body.bookings[0].amount, 1000); }

  const id = rq.body.bookingId;
  assert.equal((await call('POST', `/market/my/incoming/${id}/accept`, owner, { agreementAccepted: true })).body.status, 'pending_approval');
  const teamView = await call('GET', '/admin/market', team);
  const tr = teamView.body.requests.find(r => r.id === id);
  assert.equal(tr.splitModel, 'pmb_margin'); assert.equal(tr.ownerPrice, 1000); assert.match(tr.price, /seekers see/);

  sent.length = 0;
  const appr = await call('POST', `/admin/market/requests/${id}/approve`, team, { amount: 1000 });
  assert.equal(appr.body.status, 'awaiting_payment'); assert.equal(appr.body.pmbShare, 500);
  const payMail = sent.find(m => /Pay to confirm/.test(m.subject));
  assert.equal(payMail.to, 'asha@example.com'); assert.match(payMail.html, /1,250/); assert.ok(!/1,000|750/.test(payMail.html));
  const sr = await call('GET', '/market/my/requests', seeker);
  assert.equal(sr.body.requests[0].share.amount, 1250); assert.equal(sr.body.requests[0].listing.price, 1250);
  const inc2 = await call('GET', '/market/my/incoming', owner);
  assert.equal(inc2.body.requests[0].share, null, 'the owner pays nothing'); assert.equal(inc2.body.requests[0].youReceive, 750);

  sent.length = 0;
  assert.equal((await call('POST', `/admin/market/requests/${id}/share-received`, team, { reference: 'UTR9' })).body.status, 'matched');
  const toOwner = sent.find(m => m.to === 'ravi@example.com'), toSeeker = sent.find(m => m.to === 'asha@example.com'), toTeam = sent.find(m => m.to === 'info@partnermybusiness.ai');
  assert.match(toOwner.html, /1,000/); assert.match(toOwner.html, /750/); assert.ok(!/1,250/.test(toOwner.html));
  assert.match(toSeeker.html, /1,250/); assert.ok(!/1,000|750/.test(toSeeker.html));
  assert.match(toTeam.html, /1,250/); assert.match(toTeam.html, /750/); assert.match(toTeam.html, /500/);
});
