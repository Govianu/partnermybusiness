// /need-space: a space seeker's request makes one buyer dashboard (per email), emails them a code, and reaches the team
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'pmb-seeker-'));
process.env.JWT_SECRET = 'test-secret';
process.env.NODE_ENV = 'test';

const mailer = require('../utils/mailer');
const sent = [];
mailer.sendMail = async m => { sent.push(m); return { sent: true }; };
const hub = require('../utils/hubNotify');
const hubEvents = [];
hub.notifyHub = async e => { hubEvents.push(e); return null; };

const express = require('express');
const cookieParser = require('cookie-parser');
const { initialize } = require('../utils/jsonModel');
let base, server;
const call = async (method, url, body) => {
  const res = await fetch(base + url, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, body: await res.json().catch(() => ({})) };
};
const EMAIL = 'seeker@example.com';
const ask = (extra = {}) => call('POST', '/enquiry', { role: 'seeker', name: 'Kavya R', phone: '+91 98765 11111', email: EMAIL, need: 'Yoga, fitness or Zumba classes',
  location: 'Jayanagar, Bengaluru', when: 'Mon–Fri 6–8 AM', people: '20', budget: '₹500 an hour', termsAccepted: true, ...extra });

test.before(async () => {
  initialize();
  const app = express();
  app.use(express.json()); app.use(cookieParser());
  app.use('/api/auth', require('../routes/auth'));
  app.use('/api/enquiry', require('../routes/enquiry'));
  app.use((err, req, res, next) => res.status(err.status || 500).json({ error: err.message }));
  await new Promise(r => { server = app.listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}/api`;
});
test.after(() => server?.close());

test('a space seeker gets a buyer dashboard, a code, and reaches the team and the hub', async () => {
  const r = await ask();
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(r.body.hasDashboard, true);
  const User = require('../models/User');
  const u = await User.findById(r.body.profileId);
  assert.equal(u.role, 'buyer');
  assert.equal(u.buyer.type, 'individual');
  assert.equal(u.buyer.need.for, 'Yoga, fitness or Zumba classes');
  assert.equal(u.buyer.need.area, 'Jayanagar, Bengaluru');

  const mine = sent.find(m => m.to === EMAIL);
  assert.match(mine.subject, /space request/);
  assert.match(mine.html, /yoga, fitness or zumba classes in Jayanagar/);
  assert.match(mine.html, /letter-spacing:8px[^>]*>\d{6}</, 'a sign-in code');
  const team = sent.find(m => m.to !== EMAIL);
  assert.match(team.subject, /Looking for a space/);
  assert.match(team.html, /Mon–Fri 6–8 AM/);

  const ev = hubEvents.at(-1);
  assert.equal(ev.type, 'enquiry'); assert.equal(ev.role, 'seeker'); assert.match(ev.details, /Yoga/);

  // the same email again: the same buyer dashboard, the need updated
  const again = await ask({ need: 'An event or a party', location: 'Indiranagar' });
  assert.equal(String(again.body.profileId), String(r.body.profileId));
  assert.equal((await User.findById(r.body.profileId)).buyer.need.for, 'An event or a party');
});

test('the need and the area are required', async () => {
  assert.equal((await ask({ need: '' })).status, 400);
  assert.equal((await ask({ location: '' })).status, 400);
});
