// A booking goes ahead only when both sides are set up: logged in, CTA signed (space seekers sign the seeker CTA,
// businesses and professionals the partner CTA) and KYC done. 25% of the booking amount is PMB's share (utils/split.js).
const { fail } = require('./http');
const { requireKyc } = require('./kyc');

function ctaSigned(user) {
  if (!user) return false;
  if (user.role === 'buyer') return require('./ctaSeeker').signed(user);
  const { CTA_VERSION } = require('./ctaFull');
  return Boolean(user.ctaAcceptance && user.ctaAcceptance.version === CTA_VERSION);
}

function requireReady(user, action = 'book') {
  if (!user) { const e = fail(`Log in or sign up to ${action}`, 401); e.code = 'LOGIN_REQUIRED'; throw e; }
  if (!ctaSigned(user)) {
    const e = fail(`Sign your CTA in your dashboard before you ${action}. It takes two minutes.`, 403);
    e.code = 'CTA_REQUIRED';
    e.ctaUrl = user.role === 'buyer' ? '/buyer#cta' : `/${user.role}#cta`;
    throw e;
  }
  requireKyc(user, action);
}

module.exports = { ctaSigned, requireReady };
