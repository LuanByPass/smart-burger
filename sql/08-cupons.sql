ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS cupom text CHECK (cupom IN ('freall','1cent'));
