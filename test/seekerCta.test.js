// The space seeker's CTA (buyer dashboard): signing needs "I agree" and a name, is recorded, and tells the hub
const test = require('node:test');
const assert = require('node:assert/strict');

const hub = require('../utils/hubNotify');
const hubEvents = [];
hub.notifyHub = async e => { hubEvents.push(e); return null; };
const cta = require('../utils/ctaSeeker');

const req = { headers: { 'user-agent': 'test' }, ip: '127.0.0.1' };
const seeker = () => ({ name: 'Kavya R', email: 'seeker@example.com', phone: '+919876511111', role: 'buyer',
  buyer: { type: 'individual', need: { for: 'Yoga, fitness or Zumba classes', area: 'Jayanagar, Bengaluru' } } });

test('unsigned seeker sees the summary, terms and the boxes to tick', () => {
  const f = cta.seekerCta(seeker());
  assert.equal(f.accepted, null);
  assert.equal(f.dealSheet.find(r => r[0] === 'Looking for')[1], 'Yoga, fitness or Zumba classes');
  assert.ok(f.sections.length >= 5);
  assert.ok(f.consents.some(c => c.required));
});

test('signing needs "I agree" and a full name, then records it and tells the hub', () => {
  const u = seeker();
  assert.throws(() => cta.acceptSeekerCta(u, { version: cta.SEEKER_CTA_VERSION, name: 'Kavya R' }, req), /I agree/);
  assert.throws(() => cta.acceptSeekerCta(u, { version: cta.SEEKER_CTA_VERSION, agreeAll: true, name: 'K' }, req), /full name/);
  assert.throws(() => cta.acceptSeekerCta(u, { version: 'old', agreeAll: true, name: 'Kavya R' }, req), /updated/);
  cta.acceptSeekerCta(u, { version: cta.SEEKER_CTA_VERSION, agreeAll: true, name: 'Kavya R', consents: { marketing: true } }, req);
  assert.ok(cta.signed(u));
  assert.equal(cta.seekerCta(u).accepted.name, 'Kavya R');
  assert.equal(u.seekerCta.consents.find(c => c.id === 'marketing').value, true);
  const ev = hubEvents.pop();
  assert.equal(ev.type, 'cta'); assert.equal(ev.role, 'seeker'); assert.equal(ev.phone, '+919876511111');
  assert.match(cta.acceptedHtml(u), /Signed by Kavya R/);
});
