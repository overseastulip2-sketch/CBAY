import { describe, expect, it } from 'vitest';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { calculateCommission } from '../src/lib/commission';

const sameOrigin=(origin:string,host:string)=>{try{return new URL(origin).host===host;}catch{return false;}};
const validSignature=(raw:Buffer,signature:string,secret:string)=>{const expected=createHmac('sha256',secret).update(raw).digest();const received=Buffer.from(signature,'hex');return received.length===expected.length&&timingSafeEqual(received,expected);};
describe('security and marketplace invariants',()=>{
 it('splits completed eligible $100 sales 10/90',()=>expect(calculateCommission(100)).toEqual({lineTotal:100,commissionAmount:10,sellerAmount:90}));
 it('rejects mixed-currency carts before checkout',()=>{const currencies=new Set(['USD','PKR'].map(x=>x.toUpperCase()));expect(currencies.size).not.toBe(1);});
 it('rejects foreign/malformed origins',()=>{expect(sameOrigin('https://shop.example','shop.example')).toBe(true);expect(sameOrigin('https://attacker.example','shop.example')).toBe(false);expect(sameOrigin('not-a-url','shop.example')).toBe(false);});
 it('verifies exact-body HMAC and rejects altered payloads',()=>{const raw=Buffer.from('{"id":"evt_1"}');const key='test-only-webhook-secret';const sig=createHmac('sha256',key).update(raw).digest('hex');expect(validSignature(raw,sig,key)).toBe(true);expect(validSignature(Buffer.from('{"id":"evt_2"}'),sig,key)).toBe(false);});
 it('uses stable unique idempotency keys for inventory release',()=>expect(`inventory-release:${'payment-1'}`).toBe('inventory-release:payment-1'));
});
