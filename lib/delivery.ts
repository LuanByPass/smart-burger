export function deliveryDetails(input: Record<string,unknown>, accountPhone?: string|null) {
  const modalidade = input.modalidade;
  if (modalidade !== 'retirada' && modalidade !== 'delivery') throw Error('Selecione entrega ou retirada.');
  const digits = String(input.whatsapp || accountPhone || '').replace(/\D/g,'');
  const whatsapp = input.notificar === true ? (digits.length===11 ? '55'+digits : digits) : null;
  if (whatsapp !== null && !/^55[1-9]\d{9,10}$/.test(whatsapp)) throw Error('Informe um WhatsApp com DDD para receber as etapas do pedido.');
  if (modalidade === 'retirada') return {modalidade,endereco:null,whatsapp};
  return {modalidade,whatsapp,endereco:deliveryAddress(input.endereco)};
}

export type DeliveryAddress = ReturnType<typeof deliveryAddress>;

export function deliveryAddress(address:unknown) {
  const raw = address as Record<string,unknown> | undefined;
  function field(key:string,max:number,required=true) {
    const value = raw?.[key];
    if (typeof value !== 'string' || value.trim().length>max || (required && !value.trim())) throw Error('Confira o endereço de entrega.');
    return value.trim();
  }
  const cep = field('cep',9).replace('-','');
  if (!/^64\d{6}$/.test(cep) || field('cidade',80).toLowerCase() !== 'teresina' || field('uf',2).toUpperCase() !== 'PI') throw Error('Atendemos endereços em Teresina, PI.');
  return {cep,rua:field('rua',160),bairro:field('bairro',100),numero:field('numero',16),complemento:field('complemento',100,false),cidade:'Teresina',uf:'PI'};
}

export async function checkDeliveryCEP(cep:string) {
  const result = await fetch('https://viacep.com.br/ws/'+cep+'/json/',{signal:AbortSignal.timeout(3500)})
    .then(r=>r.ok?r.json():null).catch(()=>null);
  if(result && (result.erro || result.localidade!=='Teresina' || result.uf!=='PI'))
    throw Error('Informe um CEP de Teresina, PI.');
}
