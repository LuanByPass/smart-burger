ALTER TABLE pedidos DROP CONSTRAINT IF EXISTS pedidos_cupom_check;
ALTER TABLE pedidos ADD CONSTRAINT pedidos_cupom_check CHECK (cupom IN ('freall','1cent','alanna'));
