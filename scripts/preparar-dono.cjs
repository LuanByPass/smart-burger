const fs = require('node:fs');
const crypto = require('node:crypto');
const path = require('node:path');
const root = path.resolve(__dirname,'..');
require('@next/env').loadEnvConfig(root);
const {neon} = require('@neondatabase/serverless');
async function main(){
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email || !email.includes('@')) throw Error('Informe o e-mail do dono.');
  const sql = neon(process.env.DATABASE_URL);
  const [existing] = await sql`SELECT papel FROM usuarios WHERE email=${email}`;
  if(existing?.papel==='dono'){console.log('Conta do dono já configurada.');return;}
  if(existing) throw Error('E-mail já cadastrado. Confirme a titularidade antes de promover.');
  const secretPath = path.join(root,'.env.dono.local');
  let password;
  try {password=fs.readFileSync(secretPath,'utf8').trim().match(/^SMART_OWNER_INITIAL_PASSWORD=([a-f0-9]{40})$/)?.[1];}
  catch(error){if(error.code!=='ENOENT')throw error;password=crypto.randomBytes(20).toString('hex');fs.writeFileSync(secretPath,'SMART_OWNER_INITIAL_PASSWORD='+password+'\n',{flag:'wx',mode:0o600});}
  if(!password)throw Error('Arquivo local de senha inválido.');
  const salt=crypto.randomBytes(16).toString('hex');
  const hash=salt+':'+crypto.scryptSync(password,salt,64).toString('hex');
  await sql`INSERT INTO usuarios(nome,email,senha_hash,papel) VALUES('Dono',${email},${hash},'dono')`;
  console.log('Conta do dono criada. Senha disponível em .env.dono.local.');
}
main().catch(error=>{console.error('Falha no cadastro do dono:',error.code || error.name);process.exitCode=1;});
