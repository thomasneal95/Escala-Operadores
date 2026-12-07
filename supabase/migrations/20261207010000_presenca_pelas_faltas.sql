-- ============================================================================
-- Jornada 360 — Migration: presença deixa de ser confirmada à mão
--
-- Todo mundo escalado conta como presente; só é falta o que o administrador
-- registra na aba Faltas (o fechamento já funcionava assim).
--
--   1. minhas_faltas(): o operador vê os dias em que tem falta registrada
--      (só data e se foi justificada; o motivo continua só para o admin),
--      para o histórico dele.
--   2. lembretes_push(): sai o lembrete "Presenças a confirmar" do admin.
--      O resto da função fica igual.
--
-- Nenhum dado é alterado (a coluna escalas.compareceu continua existindo,
-- só deixa de ser usada).
-- ============================================================================

BEGIN;

-- 1. Faltas do próprio operador --------------------------------------------------
CREATE OR REPLACE FUNCTION minhas_faltas()
RETURNS TABLE (data date, justificada boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT f.data, f.justificada FROM faltas f WHERE f.colaborador_id = meu_colaborador_id();
$$;

REVOKE ALL ON FUNCTION minhas_faltas() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION minhas_faltas() TO authenticated;

-- 2. Lembretes diários sem o de presença ------------------------------------------
CREATE OR REPLACE FUNCTION lembretes_push()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  hoje date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
  p record;
BEGIN
  -- Operador: fim de semana confirmado começando em até 2 dias, sem o
  -- "estou ciente" (termo de aceite).
  FOR p IN
    SELECT id, data_inicio, data_fim FROM periodos_operacao
    WHERE status = 'confirmado' AND data_inicio BETWEEN hoje AND hoje + 2
  LOOP
    PERFORM enfileirar_push(
      ARRAY(
        SELECT DISTINCT c.perfil_id
        FROM escalas e JOIN colaboradores c ON c.id = e.colaborador_id
        WHERE e.periodo_id = p.id
          AND NOT EXISTS (
            SELECT 1 FROM termos_aceite t WHERE t.periodo_id = p.id AND t.colaborador_id = e.colaborador_id
          )
      ),
      'Confirme sua escala',
      format('O fim de semana de %s a %s está chegando. Abra o app e confirme que está ciente dos seus turnos.',
        to_char(p.data_inicio, 'DD/MM'), to_char(p.data_fim, 'DD/MM')),
      'minha-area',
      'termo:' || p.id || ':' || hoje
    );
  END LOOP;

  DELETE FROM push_fila WHERE criado_em < now() - interval '30 days';
END;
$$;

COMMIT;
