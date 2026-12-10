import { calculateCommission } from '../src/lib/commission';
import { describe, expect, it } from 'vitest';
describe('commission calculation', () => { it('splits eligible sale at 10%', () => { expect(calculateCommission(100)).toEqual({ lineTotal: 100, commissionAmount: 10, sellerAmount: 90 }); }); it('rounds to cents', () => { expect(calculateCommission(19.99)).toEqual({ lineTotal: 19.99, commissionAmount: 2, sellerAmount: 17.99 }); }); it('rejects invalid rate', () => { expect(() => calculateCommission(10, 2)).toThrow(); }); });
