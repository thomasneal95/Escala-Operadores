-- ============================================================================
-- Jornada 360 — Migration: nomes dos planos de upsell corrigidos
--
-- O certo é Trader Expert = US$ 497 e Trader Pro = US$ 297 (estava
-- trocado). O valor é o que vale: os upsells já lançados ficam com o mesmo
-- valor e passam a ter o nome do plano daquele valor.
-- ============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION valor_plano_upsell(p_produto text)
RETURNS numeric
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE btrim(p_produto)
    WHEN 'Trader Expert' THEN 497.00
    WHEN 'Trader Pro' THEN 297.00
    WHEN 'Estratégias Avançadas' THEN 197.00
  END;
$$;

-- Um único UPDATE, para não destrocar o que acabou de ser trocado.
UPDATE vendas_infoprodutos
   SET produto = CASE produto WHEN 'Trader Pro' THEN 'Trader Expert' ELSE 'Trader Pro' END
 WHERE (produto = 'Trader Pro' AND valor = 497)
    OR (produto = 'Trader Expert' AND valor = 297);

COMMIT;
