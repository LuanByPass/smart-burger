import {checkoutConfigured} from '../lib/mercado-pago';
import Home from './Shop';
import { session } from '../lib/session';
import {enabledCoupons} from '../lib/coupon-config';

export default async function Page() {
  const account = await session().catch(() => null);
  const initialUser = account ? {id:account.id, nome:account.nome, papel:account.papel,endereco:account.endereco_padrao} : null;
  return <Home coupons={enabledCoupons()} payments={Boolean(checkoutConfigured())} initialUser={initialUser}/>;
}
