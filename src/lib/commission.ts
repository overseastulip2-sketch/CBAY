export const COMMISSION_RATE = 0.1;
export function calculateCommission(lineTotal: number, rate = COMMISSION_RATE) {
  if (!Number.isFinite(lineTotal) || lineTotal < 0 || !Number.isFinite(rate) || rate < 0 || rate > 1) throw new Error('Invalid commission input');
  const line = Math.round((lineTotal + Number.EPSILON) * 100) / 100;
  const commission = Math.round((line * rate + Number.EPSILON) * 100) / 100;
  return { lineTotal: line, commissionAmount: commission, sellerAmount: Math.round((line - commission + Number.EPSILON) * 100) / 100 };
}
