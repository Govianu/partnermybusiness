// Space seekers: sample pictures, the team's shortlist (pictures only after the CTA), "Book this", Booked
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'pmb-seekersp-'));
process.env.UPLOAD_DIR = path.join(process.env.DATA_DIR, 'uploads');
process.env.JWT_SECRET = 'test-secret';
process.env.NODE_ENV = 'test';

const mailer = require('../utils/mailer');
const sent = [];
mailer.sendMail = async m => { sent.push(m); return { sent: true }; };
const hub = require('../utils/hubNotify');
const hubEvents = [];
hub.notifyHub = async e => { hubEvents.push(e); return null; };

const jwt = require('jsonwebtoken');
const express = require('express');
const cookieParser = require('cookie-parser');
const { initialize } = require('../utils/jsonModel');
const { staffDomains } = require('../utils/staff');
const User = require('../models/User');
const cta = require('../utils/ctaSeeker');
let base, server, seeker, team;
const auth = u => ({ authorization: `Bearer ${jwt.sign({ id: u._id, role: u.role }, process.env.JWT_SECRET)}` });
const call = async (u, method, url, body) => {
  const isForm = body instanceof FormData;
  const res = await fetch(base + url, { method, headers: { ...auth(u), ...(body && !isForm ? { 'content-type': 'application/json' } : {}) }, body: body ? (isForm ? body : JSON.stringify(body)) : undefined });
  return { status: res.status, body: await res.json().catch(() => ({})) };
};
// a real (tiny) PNG
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const pic = (name = 'hall.png') => { const fd = new FormData(); fd.append('file', new Blob([PNG], { type: 'image/png' }), name); return fd; };

test.before(async () => {
  fs.mkdirSync(path.join(process.env.UPLOAD_DIR, '.tmp'), { recursive: true });
  initialize();
  seeker = await User.create({ role: 'buyer', name: 'Kavya R', email: 'kavya@example.com', phone: '+919876511111', status: 'approved',
    buyer: { type: 'individual', need: { for: 'Yoga, fitness or Zumba classes', area: 'Jayanagar' } } });
  team = await User.create({ role: 'admin', name: 'Team', email: `ops@${staffDomains()[0]}`, status: 'approved' });
  const app = express();
  app.use(express.json()); app.use(cookieParser());
  app.use('/api/seeker', require('../routes/seeker'));
  app.use('/api/media', require('../routes/media'));
  app.use((err, req, res, next) => res.status(err.status || 500).json({ error: err.message }));
  await new Promise(r => { server = app.listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}/api`;
});
test.after(() => server.close());

test('seeker adds sample pictures and their wish; the team sees them', async () => {
  let r = await call(seeker, 'POST', '/seeker/samples', pic('mirror-hall.png'));
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(r.body.samples.length, 1);
  r = await call(seeker, 'PATCH', '/seeker/wish', { wish: 'Wooden floor, mirrors, AC' });
  assert.equal(r.body.need.wish, 'Wooden floor, mirrors, AC');
  r = await call(team, 'GET', `/seeker/admin/${seeker._id}`);
  assert.equal(r.body.samples.length, 1); assert.equal(r.body.need.wish, 'Wooden floor, mirrors, AC');
  // the picture opens for the team and the seeker
  const f = await fetch(base + r.body.samples[0].url.replace('/api', ''), { headers: auth(team) });
  assert.equal(f.status, 200);
  assert.equal((await call(seeker, 'GET', '/seeker/admin')).status, 403, 'seekers cannot open the team list');
});

test('team shortlists a space with pictures; seeker sees them only after signing the CTA, then books', async () => {
  let r = await call(team, 'POST', `/seeker/admin/${seeker._id}/shortlist`, { title: 'Bright hall, 4th Block', area: 'Jayanagar', price: '₹600 an hour' });
  assert.equal(r.status, 201);
  const id = r.body.item.id;
  r = await call(team, 'POST', `/seeker/admin/${seeker._id}/shortlist/${id}/photo`, pic());
  assert.equal(r.status, 201, JSON.stringify(r.body)); assert.equal(r.body.item.photos.length, 1);

  r = await call(seeker, 'GET', '/seeker');
  assert.equal(r.body.ctaSigned, false); assert.equal(r.body.shortlist.length, 0); assert.equal(r.body.waiting, 1);
  assert.equal((await call(seeker, 'POST', `/seeker/shortlist/${id}/respond`, { action: 'book' })).status, 403);

  const u = await User.findById(seeker._id);
  cta.acceptSeekerCta(u, { version: cta.SEEKER_CTA_VERSION, agreeAll: true, name: 'Kavya R' }, { headers: {}, ip: '' });
  await u.save();
  r = await call(seeker, 'GET', '/seeker');
  assert.equal(r.body.shortlist.length, 1); assert.equal(r.body.shortlist[0].photos.length, 1);
  const img = await fetch(base + r.body.shortlist[0].photos[0].replace('/api', ''), { headers: auth(seeker) });
  assert.equal(img.status, 200, 'the seeker can open the picture');

  sent.length = 0; hubEvents.length = 0;
  r = await call(seeker, 'POST', `/seeker/shortlist/${id}/respond`, { action: 'book', when: 'Mon–Fri 6–8 AM', note: '20 people' });
  assert.equal(r.body.item.status, 'book');
  assert.ok(sent.some(m => /Booking request/.test(m.subject)));
  assert.equal(hubEvents[0].type, 'booking'); assert.equal(hubEvents[0].title, 'Bright hall, 4th Block');

  r = await call(team, 'POST', `/seeker/admin/${seeker._id}/shortlist/${id}/status`, { status: 'confirmed' });
  assert.equal(r.body.item.status, 'confirmed');
  r = await call(team, 'GET', '/seeker/admin');
  assert.equal(r.body.seekers[0].ctaSigned, true); assert.equal(r.body.seekers[0].shared, 1);
  r = await call(team, 'DELETE', `/seeker/admin/${seeker._id}/shortlist/${id}`);
  assert.equal(r.body.ok, true);
});
