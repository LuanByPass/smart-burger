CREATE TABLE IF NOT EXISTS chef_vinculos (
  conversa text PRIMARY KEY,
  usuario_id uuid NOT NULL UNIQUE REFERENCES usuarios(id) ON DELETE CASCADE,
  celular varchar(13) NOT NULL
);
CREATE TABLE IF NOT EXISTS chef_codigos_vinculo (
  codigo_hash text PRIMARY KEY,
  usuario_id uuid NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  sessao text NOT NULL REFERENCES sessoes(token_hash) ON DELETE CASCADE,
  expira_em timestamptz NOT NULL DEFAULT now()+interval '10 minutes'
);
CREATE TABLE IF NOT EXISTS chef_atendimentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id uuid REFERENCES usuarios(id) ON DELETE CASCADE,
  chat text,
  mensagem text NOT NULL,
  resposta text,
  criado_em timestamptz NOT NULL DEFAULT now(),
  resolvido_em timestamptz,
  CHECK (usuario_id IS NOT NULL OR chat IS NOT NULL)
);
CREATE UNIQUE INDEX IF NOT EXISTS chef_atendimento_chat_aberto ON chef_atendimentos(chat) WHERE resolvido_em IS NULL AND chat IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS chef_atendimento_site_aberto ON chef_atendimentos(usuario_id) WHERE resolvido_em IS NULL AND chat IS NULL;
