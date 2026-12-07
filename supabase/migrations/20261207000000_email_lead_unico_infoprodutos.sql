-- ============================================================================
-- Jornada 360 — Migration: e-mail do lead só pode ser registrado uma vez
--
-- No portal do operador, a venda de infoproduto é recusada se o e-mail do
-- lead já aparece em outra venda (de qualquer operador ou lançada pelo
-- admin). A comparação ignora maiúsculas e espaços nas pontas. Vendas
-- recusadas pelo admin não contam (o e-mail fica livre de novo).
--
-- Vale para registrar e para editar uma venda pendente. O e-mail continua
-- opcional; sem e-mail não há o que comparar. Lançamentos do admin e vendas
-- já existentes não são alterados nem bloqueados.
-- ============================================================================

BEGIN;

CREATE INDEX IF NOT EXISTS ix_vendas_infoprodutos_email_lead
  ON vendas_infoprodutos (lower(btrim(email_lead)))
  WHERE email_lead IS NOT NULL;

-- Erro se o e-mail já está em outra venda (p_ignorar = a própria venda, na
-- edição). O advisory lock evita que dois registros simultâneos do mesmo
-- e-mail passem juntos.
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
       AND status <> 'recusada'
       AND id IS DISTINCT FROM p_ignorar
  ) THEN
    RAISE EXCEPTION 'Este e-mail de lead já foi registrado em outra venda.';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION exigir_email_lead_novo(text, uuid) FROM PUBLIC, anon, authenticated;

-- Mesmas funções de antes, com a verificação do e-mail antes de gravar.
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

  PERFORM exigir_email_lead_novo(p_email_lead, NULL);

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
BEGIN
  IF p_data IS NULL OR p_data > current_date OR p_valor IS NULL OR p_valor <= 0
     OR coalesce(btrim(p_produto), '') = '' THEN
    RAISE EXCEPTION 'Confira a data, o produto e o valor.';
  END IF;
  -- Só verifica se o e-mail mudou (não trava a edição de vendas antigas).
  IF NOT EXISTS (
    SELECT 1 FROM vendas_infoprodutos
     WHERE id = p_id AND lower(btrim(email_lead)) IS NOT DISTINCT FROM lower(nullif(btrim(p_email_lead), ''))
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
