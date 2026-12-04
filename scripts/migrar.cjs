const fs = require('node:fs');
const path = require('node:path');
require('@next/env').loadEnvConfig(path.resolve(__dirname, '..'));
const { neon } = require('@neondatabase/serverless');
async function main() {
  const sql = neon(process.env.DATABASE_URL);
  const files = ['03-contas.sql','04-celular.sql','05-foto.sql','06-perfil.sql','07-atendimento.sql','08-cupons.sql','09-pix.sql','10-endereco-email.sql','11-chef-whatsapp.sql','15-comandas.sql','16-pagamento-salao.sql'];
  const statements = files.flatMap(file => fs.readFileSync(path.resolve(__dirname, '../sql', file), 'utf8').split(';').map(s => s.trim()).filter(Boolean));
  const history = fs.readFileSync(path.resolve(__dirname,'../sql/12-historico-pedidos.sql'),'utf8');
  statements.push(...history.split(/^-- statement\s*$/m).map(s=>s.trim()).filter(Boolean));
  const coupons = fs.readFileSync(path.resolve(__dirname,'../sql/13-cupom-alanna.sql'),'utf8');
  statements.push(...coupons.split(';').map(s=>s.trim()).filter(Boolean));
  const support = fs.readFileSync(path.resolve(__dirname,'../sql/14-chef-atendimento.sql'),'utf8');
  statements.push(...support.split(';').map(s=>s.trim()).filter(Boolean));
  await sql.transaction(statements.map(statement => sql.query(statement, [])));
  console.log('Migração de contas aplicada.');
}
main().catch(error => { console.error('Falha na migração:', error.code || error.cause?.code || error.name); process.exitCode = 1; });
