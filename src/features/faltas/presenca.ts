// Presença num dia de escala: todo mundo escalado conta como presente; só é
// falta quando o administrador registra uma falta (aba Faltas) para a
// pessoa naquele dia. Dias que ainda não chegaram ficam "a acontecer".

export type Presenca = 'presente' | 'falta' | 'falta_justificada' | 'a_acontecer';

function hojeLocal() {
  const h = new Date();
  return `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, '0')}-${String(h.getDate()).padStart(2, '0')}`;
}

export function presencaDoDia(data: string, falta: { justificada: boolean } | undefined): Presenca {
  if (falta) return falta.justificada ? 'falta_justificada' : 'falta';
  return data > hojeLocal() ? 'a_acontecer' : 'presente';
}

export const etiquetaPresenca: Record<Exclude<Presenca, 'a_acontecer'>, { texto: string; classe: string }> = {
  presente: { texto: 'Presente', classe: 'bg-esmeralda text-white' },
  falta: { texto: 'Falta', classe: 'bg-red-500 text-white' },
  falta_justificada: { texto: 'Falta justificada', classe: 'bg-amber-100 text-amber-800' },
};
