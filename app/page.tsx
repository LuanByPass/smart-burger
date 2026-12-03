import {checkoutConfigured} from '../lib/mercado-pago';
import Home from './Shop';
import { session } from '../lib/session';

export default async function Page() {
  const account = await session().catch(() => null);
  const initialUser = account ? {id:account.id, nome:account.nome, papel:account.papel,endereco:account.endereco_padrao} : null;
  return <Home coupons={process.env.TEST_COUPONS_ENABLED==='true'} payments={Boolean(checkoutConfigured())} initialUser={initialUser}/>;
}
