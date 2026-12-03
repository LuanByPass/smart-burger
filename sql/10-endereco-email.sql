ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS endereco_padrao jsonb;
ALTER TABLE confirmacoes_celular ADD COLUMN IF NOT EXISTS email varchar(254);
