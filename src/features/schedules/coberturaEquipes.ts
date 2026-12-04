import type { PeriodoOperacao } from '../../types/database';

// Regra: toda equipe precisa ter pelo menos 1 pessoa em cada turno que
// funciona no dia, no sábado e no domingo. A escala só pode ser confirmada
// sem lacunas.

interface TurnoCobertura {
  id: string;
  nome: string;
  hora_inicio?: string;
  hora_fim?: string;
  ativo_sabado: boolean;
  ativo_domingo: boolean;
}

function minutos(hora: string) {
  const [h, m] = hora.split(':').map(Number);
  return h * 60 + m;
}

function intervalo(t: { hora_inicio?: string; hora_fim?: string }) {
  if (!t.hora_inicio || !t.hora_fim) return null;
  const inicio = minutos(t.hora_inicio);
  let fim = minutos(t.hora_fim);
  if (fim <= inicio) fim += 24 * 60; // cruza a meia-noite
  return { inicio, fim };
}

// Turnos que aparecem num dia. Um turno vazio no dia some quando outro turno
// com gente cobre o mesmo horário — ex.: um sábado com horários especiais
// (08h–15h e 15h–02h) esconde a Manhã e a Noite vazias, e os sábados normais
// escondem os horários especiais vazios.
export function turnosVisiveisNoDia<T extends { id: string; hora_inicio?: string; hora_fim?: string }>(
  turnos: T[],
  temGente: (turnoId: string) => boolean
): T[] {
  const ocupados = turnos.filter((t) => temGente(t.id));
  return turnos.filter((t) => {
    if (temGente(t.id)) return true;
    const a = intervalo(t);
    if (!a) return true;
    return !ocupados.some((o) => {
      const b = intervalo(o);
      return b !== null && a.inicio < b.fim && b.inicio < a.fim;
    });
  });
}

interface ColaboradorCobertura {
  id: string;
  equipe_id: string | null;
  equipe_nome: string | null;
}

interface EscalaCobertura {
  colaborador_id: string;
  data: string;
  turno_id: string;
}

export interface LacunaCobertura {
  data: string;
  equipe: string;
  turno: string;
}

export function lacunasDeCobertura(
  periodo: PeriodoOperacao,
  turnos: TurnoCobertura[],
  colaboradores: ColaboradorCobertura[],
  escalas: EscalaCobertura[]
): LacunaCobertura[] {
  const equipes = new Map<string, string>();
  for (const c of colaboradores) {
    if (c.equipe_id) equipes.set(c.equipe_id, c.equipe_nome ?? 'Equipe');
  }

  const equipeDoColaborador = new Map(colaboradores.map((c) => [c.id, c.equipe_id]));
  const cobertos = new Set(
    escalas.map((e) => `${e.data}|${e.turno_id}|${equipeDoColaborador.get(e.colaborador_id)}`)
  );

  const lacunas: LacunaCobertura[] = [];
  for (const data of [periodo.data_inicio, periodo.data_fim]) {
    const ehSabado = data === periodo.data_inicio;
    const doDia = turnos.filter((t) => (ehSabado ? t.ativo_sabado : t.ativo_domingo));
    const comGente = new Set(escalas.filter((e) => e.data === data).map((e) => e.turno_id));
    for (const turno of turnosVisiveisNoDia(doDia, (id) => comGente.has(id))) {
      for (const [equipeId, equipeNome] of equipes) {
        if (!cobertos.has(`${data}|${turno.id}|${equipeId}`)) {
          lacunas.push({ data, equipe: equipeNome, turno: turno.nome });
        }
      }
    }
  }

  return lacunas.sort(
    (a, b) => a.data.localeCompare(b.data) || a.equipe.localeCompare(b.equipe)
  );
}
