ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS celular varchar(13) UNIQUE;
ALTER TABLE usuarios ALTER COLUMN email DROP NOT NULL;
CREATE TABLE IF NOT EXISTS confirmacoes_celular (
  celular varchar(13) PRIMARY KEY,
  desafio uuid NOT NULL UNIQUE,
  nome varchar(80) NOT NULL,
  usuario_id uuid REFERENCES usuarios ON DELETE CASCADE,
  codigo_hash text NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  tentativas integer NOT NULL DEFAULT 0
);
