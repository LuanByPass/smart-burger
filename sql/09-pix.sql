ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS pix_tentativa uuid;
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS pix_pagamento text;
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS pix_pagador_hash text;
