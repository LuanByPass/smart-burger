CREATE TABLE IF NOT EXISTS historico_pedido (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  pedido_id uuid NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
  tipo text NOT NULL CHECK (tipo IN ('etapa','pagamento')),
  valor text NOT NULL,
  ocorrido_em timestamptz,
  UNIQUE (pedido_id,tipo,valor)
);
-- statement
CREATE OR REPLACE FUNCTION registrar_historico_pedido() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO historico_pedido(pedido_id,tipo,valor,ocorrido_em)
    VALUES (NEW.id,'etapa',NEW.status,NEW.criado_em),
           (NEW.id,'pagamento',NEW.pagamento,NEW.criado_em)
    ON CONFLICT DO NOTHING;
  ELSE
    IF OLD.status IS DISTINCT FROM NEW.status THEN
      INSERT INTO historico_pedido(pedido_id,tipo,valor,ocorrido_em)
      VALUES (NEW.id,'etapa',NEW.status,clock_timestamp()) ON CONFLICT DO NOTHING;
    END IF;
    IF OLD.pagamento IS DISTINCT FROM NEW.pagamento THEN
      INSERT INTO historico_pedido(pedido_id,tipo,valor,ocorrido_em)
      VALUES (NEW.id,'pagamento',NEW.pagamento,clock_timestamp()) ON CONFLICT DO NOTHING;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
-- statement
DROP TRIGGER IF EXISTS registrar_historico_pedido ON pedidos;
-- statement
CREATE TRIGGER registrar_historico_pedido AFTER INSERT OR UPDATE OF status,pagamento ON pedidos
FOR EACH ROW EXECUTE FUNCTION registrar_historico_pedido();
-- statement
INSERT INTO historico_pedido(pedido_id,tipo,valor,ocorrido_em)
SELECT id,'etapa','recebido',criado_em FROM pedidos ON CONFLICT DO NOTHING;
-- statement
INSERT INTO historico_pedido(pedido_id,tipo,valor,ocorrido_em)
SELECT id,'etapa',status,NULL FROM pedidos WHERE status<>'recebido' ON CONFLICT DO NOTHING;
-- statement
INSERT INTO historico_pedido(pedido_id,tipo,valor,ocorrido_em)
SELECT id,'pagamento',pagamento,NULL FROM pedidos ON CONFLICT DO NOTHING;
