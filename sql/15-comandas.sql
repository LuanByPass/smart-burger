ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS acesso_ativo boolean NOT NULL DEFAULT true;
ALTER TABLE usuarios DROP CONSTRAINT IF EXISTS usuarios_papel_check;
ALTER TABLE usuarios ADD CONSTRAINT usuarios_papel_check CHECK (papel IN ('comprador','dono','atendente'));
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS mesa varchar(24);
CREATE UNIQUE INDEX IF NOT EXISTS pedidos_mesa_aberta ON pedidos(lower(mesa)) WHERE mesa IS NOT NULL AND pagamento='pendente' AND status<>'cancelado';
