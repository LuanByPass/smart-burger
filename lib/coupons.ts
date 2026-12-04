export type Coupon='freall'|'1cent'|'alanna';
export function parseCoupon(value:unknown):Coupon|null{
  if(value==null || value==='')return null;
  const code=typeof value==='string'?value.trim().toLowerCase():'';
  if(code==='freall'||code==='1cent'||code==='alanna')return code;
  throw Error('Cupom inválido.');
}
export function isFreeCoupon(coupon?:Coupon|null) {
  return coupon==='freall'||coupon==='alanna';
}

export function orderTotal(subtotal:number,coupon?:Coupon|null){
  if(isFreeCoupon(coupon))return 0;
  if(coupon==='1cent')return Math.min(1,subtotal);
  return subtotal;
}
