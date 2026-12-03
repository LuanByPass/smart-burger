ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS pagamento text NOT NULL DEFAULT 'simulado';
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS checkout_url text;
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS transacao text UNIQUE;
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS observacao varchar(300) NOT NULL DEFAULT '';
ALTER TABLE itens_pedido ADD COLUMN IF NOT EXISTS nome_produto text;
UPDATE itens_pedido i SET nome_produto=p.nome FROM produtos p WHERE i.produto_id=p.id AND i.nome_produto IS NULL;
CREATE TABLE IF NOT EXISTS versoes_cardapio (versao integer PRIMARY KEY);
WITH primeira AS (INSERT INTO versoes_cardapio VALUES (1) ON CONFLICT DO NOTHING RETURNING versao)
INSERT INTO produtos(nome,descricao,categoria,preco_centavos)
SELECT nome,descricao,categoria,preco FROM primeira CROSS JOIN (VALUES
('Smash Duplo','Dois smash burgers, cheddar e cebola na chapa','Burger',3490),
('Frango Crocante','Frango empanado, alface e maionese de limão','Burger',2890),
('Nordestino','Carne de sol desfiada, queijo coalho e cebola roxa','Burger',3590),
('Portobello','Cogumelo grelhado, rúcula e pesto','Burger',3190),
('BBQ da Casa','Carne bovina, barbecue defumado e cebola crocante','Burger',3390),
('Batata com Cheddar','Batatas com creme de cheddar','Acompanhamento',1690),
('Macaxeira Frita','Macaxeira dourada com sal e ervas','Acompanhamento',1390),
('Porção de Bacon','Bacon crocante à parte','Acompanhamento',550),
('Molho da Casa','Porção extra de maionese temperada','Acompanhamento',290),
('Suco de Caju','Suco de caju, copo de 300 ml','Bebida',890),
('Limonada','Limão espremido com hortelã, 300 ml','Bebida',850),
('Água Mineral','Garrafa de água sem gás, 500 ml','Bebida',450)
) AS novidades(nome,descricao,categoria,preco) ON CONFLICT(nome) DO NOTHING;

ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS callback_token uuid NOT NULL DEFAULT gen_random_uuid();
