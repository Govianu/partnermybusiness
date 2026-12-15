// How PMB earns on a booking, and who sees which price.
//   The space owner sets their price (the base), e.g. ₹100.
//   Space seekers see and pay the base + 25%: ₹125.
//   The owner is told PMB's fee is 25% of their price, so they receive 75%: ₹75.
//   PMB keeps the difference: ₹50 (25 from each side).
// The seeker pays PMB the full amount and PMB pays the owner, so neither side ever sees the other's price.
const MARKUP = 0.25;   // added on top for the seeker
const FEE = 0.25;      // taken from the owner's price

const r = n => Math.round(Number(n) || 0);
const seekerPrice = base => r(base * (1 + MARKUP));
const ownerReceives = base => r(base * (1 - FEE));
const ownerFee = base => r(base) - ownerReceives(base);
// a seeker-side amount (their budget) in the owner's terms
const baseFromSeeker = amount => r(amount / (1 + MARKUP));

function margin(base) {
  const b = r(base);
  const seekerTotal = seekerPrice(b), ownerPayout = ownerReceives(b);
  return { base: b, seekerTotal, ownerPayout, ownerFee: b - ownerPayout, seekerCharge: seekerTotal - b, pmbTotal: seekerTotal - ownerPayout };
}

module.exports = { MARKUP, FEE, seekerPrice, ownerReceives, ownerFee, baseFromSeeker, margin };
