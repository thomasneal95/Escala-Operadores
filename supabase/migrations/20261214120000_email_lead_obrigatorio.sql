-- ============================================================================
-- Jornada 360 — Migration: e-mail do lead obrigatório no portal do operador
--
-- Registrar ou editar uma venda (infoproduto ou upsell) pelo portal passa a
-- exigir o e-mail do lead, num formato válido (algo@dominio.ext). O resto das
-- funções fica igual a 20261207020000_upsell_infoprodutos.sql. Vendas já
-- gravadas não mudam; lançamentos do admin continuam sem essa exigência.
-- ============================================================================

BEGIN;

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
  IF coalesce(btrim(p_email_lead), '') = '' THEN
    RAISE EXCEPTION 'Informe o e-mail do lead.';
  END IF;
  IF btrim(p_email_lead) !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' THEN
    RAISE EXCEPTION 'Confira o e-mail do lead: parece estar incompleto.';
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
  IF coalesce(btrim(p_email_lead), '') = '' THEN
    RAISE EXCEPTION 'Informe o e-mail do lead.';
  END IF;
  IF btrim(p_email_lead) !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' THEN
    RAISE EXCEPTION 'Confira o e-mail do lead: parece estar incompleto.';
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
