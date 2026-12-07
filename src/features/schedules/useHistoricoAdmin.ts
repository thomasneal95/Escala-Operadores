import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase/client';
import { presencaDoDia, type Presenca } from '../faltas/presenca';

interface EscalaHistoricoAdmin {
  id: string;
  colaborador_id: string;
  colaborador_nome: string;
  data: string;
  turno_nome_snapshot: string;
  turno_hora_inicio_snapshot: string;
  turno_hora_fim_snapshot: string;
  presenca: Presenca;
}

interface PeriodoHistoricoAdmin {
  id: string;
  data_inicio: string;
  data_fim: string;
  status: 'confirmado' | 'encerrado';
  escalas: EscalaHistoricoAdmin[];
}

export function useHistoricoAdmin() {
  const [periodos, setPeriodos] = useState<PeriodoHistoricoAdmin[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);

    const { data: periodosData, error: erroPeriodos } = await supabase
      .from('periodos_operacao')
      .select('id, data_inicio, data_fim, status')
      .in('status', ['confirmado', 'encerrado'])
      .order('data_inicio', { ascending: false });

    if (erroPeriodos) {
      setErro('Não foi possível carregar o histórico de períodos.');
      setCarregando(false);
      return;
    }

    const idsPeriodos = (periodosData ?? []).map((p) => p.id);

    const { data: escalasData, error: erroEscalas } = await supabase
      .from('escalas')
      .select(
        'id, periodo_id, colaborador_id, data, turno_nome_snapshot, turno_hora_inicio_snapshot, turno_hora_fim_snapshot, colaboradores(perfis(nome_completo))'
      )
      .in('periodo_id', idsPeriodos.length > 0 ? idsPeriodos : ['00000000-0000-0000-0000-000000000000']);

    if (erroEscalas) {
      setErro('Não foi possível carregar as escalas do histórico.');
      setCarregando(false);
      return;
    }

    // Só é falta o que foi registrado na aba Faltas.
    const datas = (escalasData ?? []).map((e) => e.data).sort();
    const { data: faltasData, error: erroFaltas } = datas.length
      ? await supabase
          .from('faltas')
          .select('colaborador_id, data, justificada')
          .gte('data', datas[0])
          .lte('data', datas[datas.length - 1])
      : { data: [], error: null };

    if (erroFaltas) {
      setErro('Não foi possível carregar as faltas.');
      setCarregando(false);
      return;
    }
    const faltas = new Map((faltasData ?? []).map((f) => [`${f.colaborador_id}|${f.data}`, f]));

    const historico: PeriodoHistoricoAdmin[] = (periodosData ?? []).map((p) => ({
      id: p.id,
      data_inicio: p.data_inicio,
      data_fim: p.data_fim,
      status: p.status as 'confirmado' | 'encerrado',
      escalas: (escalasData ?? [])
        .filter((e) => e.periodo_id === p.id)
        .map((e) => {
          const colaborador = e.colaboradores as unknown as {
            perfis: { nome_completo: string } | null;
          } | null;
          return {
            id: e.id,
            colaborador_id: e.colaborador_id,
            colaborador_nome: colaborador?.perfis?.nome_completo ?? '(desconhecido)',
            data: e.data,
            turno_nome_snapshot: e.turno_nome_snapshot,
            turno_hora_inicio_snapshot: e.turno_hora_inicio_snapshot,
            turno_hora_fim_snapshot: e.turno_hora_fim_snapshot,
            presenca: presencaDoDia(e.data, faltas.get(`${e.colaborador_id}|${e.data}`)),
          };
        })
        .sort((a, b) => a.colaborador_nome.localeCompare(b.colaborador_nome)),
    }));

    setPeriodos(historico);
    setCarregando(false);
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  return { periodos, carregando, erro };
}