import type {Coupon} from './coupons';

export function enabledCoupons():Coupon[] {
  const coupons:Coupon[]=process.env.TEST_COUPONS_ENABLED==='true'?['freall','1cent']:[];
  if(process.env.ALANNA_COUPON_ENABLED==='true')coupons.push('alanna');
  return coupons;
}
