-- ============================================================================
-- Jornada 360 — Migration: upsell dos infoprodutos
--
-- Os upsells (Trader Pro US$ 497, Trader Expert US$ 297, Estratégias
-- Avançadas US$ 197) são lançados como vendas em vendas_infoprodutos, com
-- tipo = 'upsell'. Assim a conferência, a lixeira e as notificações valem
-- igual. A comissão (5%, só para quem vendeu) é calculada no fechamento.
--
--   1. Coluna tipo ('infoproduto' | 'upsell'), preenchida pelo produto num
--      gatilho (vale para o portal, o admin, a importação e a restauração).
--      As vendas existentes ficam como 'infoproduto'.
--   2. O operador só registra upsell no valor do plano.
--   3. O bloqueio de e-mail de lead repetido vale só entre infoprodutos (o
--      upsell é vendido justamente para quem já comprou).
-- ============================================================================

BEGIN;

-- 1. Tipo da venda ------------------------------------------------------------
CREATE OR REPLACE FUNCTION valor_plano_upsell(p_produto text)
RETURNS numeric
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE btrim(p_produto)
    WHEN 'Trader Pro' THEN 497.00
    WHEN 'Trader Expert' THEN 297.00
    WHEN 'Estratégias Avançadas' THEN 197.00
  END;
$$;

ALTER TABLE vendas_infoprodutos
  ADD COLUMN tipo text NOT NULL DEFAULT 'infoproduto'
    CHECK (tipo IN ('infoproduto', 'upsell'));

COMMENT ON COLUMN vendas_infoprodutos.tipo IS
  'infoproduto: comissão dividida com a equipe. upsell: comissão só de quem vendeu. Definido pelo produto (gatilho).';

CREATE OR REPLACE FUNCTION definir_tipo_venda_infoproduto()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.tipo := CASE WHEN valor_plano_upsell(NEW.produto) IS NOT NULL THEN 'upsell' ELSE 'infoproduto' END;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_definir_tipo_venda_infoproduto
  BEFORE INSERT OR UPDATE OF produto, tipo ON vendas_infoprodutos
  FOR EACH ROW EXECUTE FUNCTION definir_tipo_venda_infoproduto();

-- 3. E-mail repetido só entre infoprodutos ----------------------------------------
CREATE OR REPLACE FUNCTION exigir_email_lead_novo(p_email text, p_ignorar uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email text := lower(btrim(p_email));
BEGIN
  IF coalesce(v_email, '') = '' THEN
    RETURN;
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext('email_lead:' || v_email));
  IF EXISTS (
    SELECT 1 FROM vendas_infoprodutos
     WHERE lower(btrim(email_lead)) = v_email
       AND tipo = 'infoproduto'
       AND status <> 'recusada'
       AND id IS DISTINCT FROM p_ignorar
  ) THEN
    RAISE EXCEPTION 'Este e-mail de lead já foi registrado em outra venda.';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION exigir_email_lead_novo(text, uuid) FROM PUBLIC, anon, authenticated;

-- 2. Portal do operador -----------------------------------------------------------
CREATE OR REPLACE FUNCTION registrar_venda_infoproduto(
  p_data date,
  p_produto text,
  p_email_lead text,
  p_valor numeric
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_colaborador uuid := meu_colaborador_id();
  v_nome_base text;
  v_ativo boolean;
  v_plano numeric := valor_plano_upsell(p_produto);
  v_id uuid;
BEGIN
  SELECT nome_base, ativo INTO v_nome_base, v_ativo FROM colaboradores WHERE id = v_colaborador;
  IF v_colaborador IS NULL OR NOT COALESCE(v_ativo, false) THEN
    RAISE EXCEPTION 'Seu cadastro de colaborador não está ativo.';
  END IF;
  IF v_nome_base IS NULL THEN
    RAISE EXCEPTION 'Seu nome ainda não foi ligado à base de vendas. Avise o administrador.';
  END IF;
  IF p_data IS NULL OR p_data > current_date THEN
    RAISE EXCEPTION 'Informe uma data de venda válida (não pode ser no futuro).';
  END IF;
  IF p_valor IS NULL OR p_valor <= 0 THEN
    RAISE EXCEPTION 'Informe o valor da venda.';
  END IF;
  IF coalesce(btrim(p_produto), '') = '' THEN
    RAISE EXCEPTION 'Informe o produto.';
  END IF;
  IF v_plano IS NOT NULL AND p_valor <> v_plano THEN
    RAISE EXCEPTION 'O valor não confere com o plano escolhido.';
  END IF;

  IF v_plano IS NULL THEN
    PERFORM exigir_email_lead_novo(p_email_lead, NULL);
  END IF;

  INSERT INTO vendas_infoprodutos (data, produto, email_lead, operador, valor, status, colaborador_id, criado_por)
  VALUES (p_data, btrim(p_produto), nullif(btrim(p_email_lead), ''), v_nome_base, p_valor, 'pendente', v_colaborador, auth.uid())
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION editar_venda_infoproduto_pendente(
  p_id uuid,
  p_data date,
  p_produto text,
  p_email_lead text,
  p_valor numeric
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_plano numeric := valor_plano_upsell(p_produto);
BEGIN
  IF p_data IS NULL OR p_data > current_date OR p_valor IS NULL OR p_valor <= 0
     OR coalesce(btrim(p_produto), '') = '' THEN
    RAISE EXCEPTION 'Confira a data, o produto e o valor.';
  END IF;
  IF v_plano IS NOT NULL AND p_valor <> v_plano THEN
    RAISE EXCEPTION 'O valor não confere com o plano escolhido.';
  END IF;
  -- Infoproduto: só verifica o e-mail se ele mudou ou se a venda era upsell.
  IF v_plano IS NULL AND NOT EXISTS (
    SELECT 1 FROM vendas_infoprodutos
     WHERE id = p_id AND tipo = 'infoproduto'
       AND lower(btrim(email_lead)) IS NOT DISTINCT FROM lower(nullif(btrim(p_email_lead), ''))
  ) THEN
    PERFORM exigir_email_lead_novo(p_email_lead, p_id);
  END IF;
  UPDATE vendas_infoprodutos
     SET data = p_data, produto = btrim(p_produto), email_lead = nullif(btrim(p_email_lead), ''), valor = p_valor
   WHERE id = p_id AND colaborador_id = meu_colaborador_id() AND status = 'pendente';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Só é possível alterar as suas vendas que ainda estão pendentes.';
  END IF;
END;
$$;

COMMIT;
