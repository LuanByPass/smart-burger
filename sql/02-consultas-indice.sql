SELECT p.id,p.cliente,pr.nome,i.quantidade,i.preco_centavos*i.quantidade AS subtotal_centavos FROM pedidos p JOIN itens_pedido i ON i.pedido_id=p.id JOIN produtos pr ON pr.id=i.produto_id;
SELECT status,COUNT(*) AS total FROM pedidos GROUP BY status ORDER BY total DESC;
-- Execute separadamente e capture cada plano real.
EXPLAIN SELECT id FROM pedidos WHERE status='recebido' ORDER BY criado_em DESC;
CREATE INDEX idx_pedidos_status_data ON pedidos(status,criado_em DESC);
EXPLAIN SELECT id FROM pedidos WHERE status='recebido' ORDER BY criado_em DESC;
