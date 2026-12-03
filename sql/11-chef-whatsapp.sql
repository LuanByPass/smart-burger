CREATE TABLE IF NOT EXISTS chef_whatsapp (
  conversa text PRIMARY KEY,
  rascunho uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  historico jsonb NOT NULL DEFAULT '[]',
  itens jsonb NOT NULL DEFAULT '[]',
  modalidade text CHECK (modalidade IN ('retirada','delivery')),
  expira_em timestamptz NOT NULL DEFAULT now()+interval '30 minutes'
);
CREATE TABLE IF NOT EXISTS chef_whatsapp_mensagens (
  id text PRIMARY KEY,
  criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS chef_whatsapp_expira_idx ON chef_whatsapp(expira_em);
CREATE INDEX IF NOT EXISTS chef_whatsapp_mensagens_data_idx ON chef_whatsapp_mensagens(criado_em);
