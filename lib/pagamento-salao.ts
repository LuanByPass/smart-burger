export const meiosSalao={
  pix:'Pix',
  debito:'Cartão de débito',
  credito:'Cartão de crédito',
  dinheiro:'Dinheiro',
} as const;

export type MeioSalao=keyof typeof meiosSalao;

export function isMeioSalao(value:unknown):value is MeioSalao{
  return typeof value==='string'&&Object.hasOwn(meiosSalao,value);
}

export function dinheiroEmCentavos(value:string){
  const match=/^(\d{1,10})(?:[,.](\d{1,2}))?$/.exec(value.trim());
  return match?Number(match[1])*100+Number((match[2]??'').padEnd(2,'0')):null;
}
