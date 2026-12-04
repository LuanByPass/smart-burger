ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS meio_pagamento_salao text CHECK(meio_pagamento_salao IN ('pix','debito','credito','dinheiro'));
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS dinheiro_recebido_centavos bigint CHECK(dinheiro_recebido_centavos > 0);
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS revisao_comanda integer NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX IF NOT EXISTS pedidos_mesa_em_atendimento ON pedidos(lower(mesa)) WHERE mesa IS NOT NULL AND status NOT IN ('cancelado','concluído');
