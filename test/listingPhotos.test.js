// Listed spaces: photos (first is the cover), amenities, public photo links while live, the hub is told
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'pmb-listph-'));
process.env.UPLOAD_DIR = path.join(process.env.DATA_DIR, 'uploads');
process.env.JWT_SECRET = 'test-secret';
process.env.NODE_ENV = 'test';

const mailer = require('../utils/mailer');
mailer.sendMail = async () => ({ sent: true });
const hub = require('../utils/hubNotify');
const hubEvents = [];
hub.notifyHub = async e => { hubEvents.push(e); return null; };

const jwt = require('jsonwebtoken');
const express = require('express');
const cookieParser = require('cookie-parser');
const { initialize } = require('../utils/jsonModel');
const User = require('../models/User');
let base, server, owner;
const auth = u => u ? { authorization: `Bearer ${jwt.sign({ id: u._id, role: u.role }, process.env.JWT_SECRET)}` } : {};
const call = async (u, method, url, body) => {
  const isForm = body instanceof FormData;
  const res = await fetch(base + url, { method, headers: { ...auth(u), ...(body && !isForm ? { 'content-type': 'application/json' } : {}) }, body: body ? (isForm ? body : JSON.stringify(body)) : undefined });
  const type = res.headers.get('content-type') || '';
  return { status: res.status, type, cache: res.headers.get('cache-control'), body: type.includes('json') ? await res.json() : null };
};
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const pic = (name = 'hall.png') => { const fd = new FormData(); fd.append('file', new Blob([PNG], { type: 'image/png' }), name); return fd; };

test.before(async () => {
  fs.mkdirSync(path.join(process.env.UPLOAD_DIR, '.tmp'), { recursive: true });
  initialize();
  owner = await User.create({ role: 'business', name: 'Ravi Kumar', email: 'ravi@example.com', phone: '+919000000001', status: 'approved', location: 'jayanagar', business: { businessName: 'Ravi Hall' } });
  const app = express();
  app.use(express.json()); app.use(cookieParser());
  app.use('/api/market', require('../routes/market').router);
  app.use((err, req, res, next) => res.status(err.status || 500).json({ error: err.message }));
  await new Promise(r => { server = app.listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}/api`;
});
test.after(() => server?.close());

test('a provider adds photos, price, hours and amenities; seekers see them while it is live', async () => {
  const pub = await call(owner, 'POST', '/market/my/listings', { title: 'Rooftop terrace', price: 2500, priceUnit: 'hour', availability: 'Mon–Fri, 6–9 AM', capacity: 40,
    amenities: ['AC', 'Parking', 'Washrooms', 'AC'] });
  assert.equal(pub.status, 201);
  const id = pub.body.listing.id;
  assert.deepEqual(pub.body.listing.amenities, ['AC', 'Parking', 'Washrooms']);
  assert.equal(hubEvents.at(-1).type, 'listing'); assert.equal(hubEvents.at(-1).phone, '+919000000001');

  let r = await call(owner, 'POST', `/market/my/listings/${id}/photos`, pic('a.png'));
  assert.equal(r.status, 201); r = await call(owner, 'POST', `/market/my/listings/${id}/photos`, pic('b.png'));
  const [p1, p2] = r.body.listing.photos;
  assert.match(p1, /^\/api\/market\/photo\//);
  assert.equal(hubEvents.filter(e => e.type === 'listing').length, 2, 'told on the first photo');

  // public: anyone sees the photo of a live listing, cached
  const pub1 = await call(null, 'GET', p1.replace('/api', ''));
  assert.equal(pub1.status, 200); assert.equal(pub1.type, 'image/png'); assert.match(pub1.cache, /public/);
  const browse = await call(null, 'GET', '/market/listings?kind=space');
  assert.deepEqual(browse.body.listings[0].photos, [p1, p2]);
  assert.equal(browse.body.listings[0].availability, 'Mon–Fri, 6–9 AM');

  // cover: second photo first
  const mid2 = p2.split('/').pop();
  r = await call(owner, 'POST', `/market/my/listings/${id}/photos/${mid2}/cover`);
  assert.deepEqual(r.body.listing.photos, [p2, p1]);

  // paused: hidden from the public, the owner still sees it
  await call(owner, 'PATCH', `/market/my/listings/${id}`, { action: 'pause' });
  assert.equal((await call(null, 'GET', p1.replace('/api', ''))).status, 404);
  assert.equal((await call(owner, 'GET', p1.replace('/api', ''))).status, 200);

  // delete a photo
  r = await call(owner, 'DELETE', `/market/my/listings/${id}/photos/${p1.split('/').pop()}`);
  assert.deepEqual(r.body.listing.photos, [p2]);
  // someone else can't add photos to it
  const other = await User.create({ role: 'business', name: 'X', email: 'x@example.com', status: 'approved' });
  assert.equal((await call(other, 'POST', `/market/my/listings/${id}/photos`, pic())).status, 404);
});
