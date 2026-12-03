CREATE TABLE IF NOT EXISTS usuarios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome varchar(80) NOT NULL, email varchar(254) NOT NULL UNIQUE,
  senha_hash text NOT NULL, papel text NOT NULL DEFAULT 'comprador' CHECK (papel IN ('comprador','dono'))
);
CREATE TABLE IF NOT EXISTS sessoes (
  token_hash text PRIMARY KEY, usuario_id uuid NOT NULL REFERENCES usuarios ON DELETE CASCADE,
  expira_em timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS conversas_chef (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, sessao text NOT NULL REFERENCES sessoes ON DELETE CASCADE,
  pergunta text NOT NULL, resposta text NOT NULL
);
CREATE INDEX IF NOT EXISTS conversas_chef_sessao ON conversas_chef(sessao,id);
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS usuario_id uuid REFERENCES usuarios;
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS modalidade text NOT NULL DEFAULT 'retirada' CHECK (modalidade IN ('retirada','delivery'));
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS endereco jsonb;
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS whatsapp varchar(13);
ALTER TABLE pedidos DROP CONSTRAINT IF EXISTS pedidos_status_check;
ALTER TABLE pedidos ADD CONSTRAINT pedidos_status_check CHECK(status IN ('recebido','em preparo','saiu para entrega','pronto para retirada','concluído','cancelado'));
CREATE INDEX IF NOT EXISTS pedidos_usuario_data ON pedidos(usuario_id, criado_em DESC);
