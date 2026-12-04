-- ============================================================================
-- Jornada 360 — Migration: sábado 05/12/2026 em horários especiais
--
-- Só para o fim de semana de 05 e 06/12/2026:
--   * sábado: 1º horário 08:00–15:00 (2 pessoas) e 2º horário 15:00–02:00
--     (6 pessoas);
--   * domingo: horário normal (não é tocado aqui).
--
-- 1. Cria os turnos "Sábado 1º horário" e "Sábado 2º horário", só no sábado
--    (ativo_domingo = false). Depois do fim de semana devem ser desativados
--    na tela de Turnos; as escalas de 05/12 guardam o horário no snapshot.
-- 2. No sábado 05/12:
--    - a Ketenllyn sai e o Cauê Christian entra no 1º horário;
--    - quem estava na Manhã (Fabrício) vai para o 1º horário;
--    - quem estava na Noite vai para o 2º horário.
--    As linhas existentes só trocam de turno (trocas e "vi minha escala"
--    continuam valendo).
--
-- Se o sábado não estiver como esperado (Manhã com Fabrício e Ketenllyn,
-- Noite com 6 pessoas, Cauê sem escala no dia), nada é alterado.
-- ============================================================================

BEGIN;

DO $$
DECLARE
  v_data constant date := '2026-12-05';
  v_manha uuid;
  v_noite uuid;
  v_ordem_noite integer;
  v_primeiro uuid;
  v_segundo uuid;
  v_ketenllyn uuid;
  v_caue uuid;
  v_admin uuid;
  v_escala_ketenllyn uuid;
  v_periodo uuid;
  v_qtd_manha integer;
  v_qtd_noite integer;
BEGIN
  SELECT id INTO v_manha FROM turnos WHERE ativo AND nome ILIKE 'manh%';
  SELECT id, ordem_exibicao INTO v_noite, v_ordem_noite FROM turnos WHERE ativo AND nome ILIKE 'noite%';
  IF v_manha IS NULL OR v_noite IS NULL THEN
    RAISE EXCEPTION 'Turnos Manhã e Noite não encontrados — nada foi alterado.';
  END IF;

  SELECT c.id INTO v_ketenllyn
    FROM colaboradores c JOIN perfis p ON p.id = c.perfil_id
   WHERE c.ativo AND p.nome_completo ILIKE 'ketenllyn%';
  SELECT c.id INTO v_caue
    FROM colaboradores c JOIN perfis p ON p.id = c.perfil_id
   WHERE c.ativo AND p.nome_completo ILIKE 'cau% christian%';
  IF v_ketenllyn IS NULL OR v_caue IS NULL THEN
    RAISE EXCEPTION 'Ketenllyn ou Cauê não encontrados — nada foi alterado.';
  END IF;

  SELECT count(*) INTO v_qtd_manha FROM escalas WHERE data = v_data AND turno_id = v_manha;
  SELECT count(*) INTO v_qtd_noite FROM escalas WHERE data = v_data AND turno_id = v_noite;
  SELECT id, periodo_id INTO v_escala_ketenllyn, v_periodo
    FROM escalas WHERE data = v_data AND turno_id = v_manha AND colaborador_id = v_ketenllyn;

  IF v_qtd_manha <> 2 OR v_qtd_noite <> 6 OR v_escala_ketenllyn IS NULL THEN
    RAISE EXCEPTION 'Sábado 05/12 diferente do esperado (Manhã: %, Noite: %) — nada foi alterado.',
      v_qtd_manha, v_qtd_noite;
  END IF;
  IF EXISTS (SELECT 1 FROM escalas WHERE data = v_data AND colaborador_id = v_caue) THEN
    RAISE EXCEPTION 'O Cauê já tem escala no sábado 05/12 — nada foi alterado.';
  END IF;
  IF EXISTS (
    SELECT 1 FROM solicitacoes_troca
     WHERE escala_solicitante_id = v_escala_ketenllyn OR escala_colega_id = v_escala_ketenllyn
  ) THEN
    RAISE EXCEPTION 'A escala da Ketenllyn no sábado tem pedido de troca — nada foi alterado.';
  END IF;

  SELECT id INTO v_admin FROM perfis WHERE papel = 'administrador' ORDER BY created_at LIMIT 1;

  -- 1. Turnos especiais (só sábado), exibidos depois da Noite.
  INSERT INTO turnos (nome, hora_inicio, hora_fim, ordem_exibicao, ativo, ativo_sabado, ativo_domingo)
  VALUES ('Sábado 1º horário', '08:00', '15:00', coalesce(v_ordem_noite, 0) + 1, true, true, false)
  RETURNING id INTO v_primeiro;
  INSERT INTO turnos (nome, hora_inicio, hora_fim, ordem_exibicao, ativo, ativo_sabado, ativo_domingo)
  VALUES ('Sábado 2º horário', '15:00', '02:00', coalesce(v_ordem_noite, 0) + 2, true, true, false)
  RETURNING id INTO v_segundo;

  -- 2. Sábado 05/12.
  DELETE FROM escalas WHERE id = v_escala_ketenllyn;

  UPDATE escalas SET turno_id = v_primeiro, updated_by = v_admin
   WHERE data = v_data AND turno_id = v_manha;
  UPDATE escalas SET turno_id = v_segundo, updated_by = v_admin
   WHERE data = v_data AND turno_id = v_noite;

  INSERT INTO escalas (colaborador_id, periodo_id, data, turno_id, created_by)
  VALUES (v_caue, v_periodo, v_data, v_primeiro, v_admin);
END $$;

COMMIT;
