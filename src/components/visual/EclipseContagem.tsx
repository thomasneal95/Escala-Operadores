import type { PeriodoOperacao } from '../../types/database';

function diaLocal(iso: string) {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(a, m - 1, d);
}

const dataCurta = (iso: string) => iso.slice(8, 10) + '.' + iso.slice(5, 7);

// Anel do eclipse com a contagem regressiva para o próximo fim de semana
// de operação (tela inicial do operador).
export function EclipseContagem({ periodo }: { periodo: PeriodoOperacao }) {
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const inicio = diaLocal(periodo.data_inicio);
  const fim = diaLocal(periodo.data_fim);
  const dias = Math.round((inicio.getTime() - hoje.getTime()) / 86_400_000);
  const emAndamento = hoje >= inicio && hoje <= fim;

  // Quanto da semana já passou: o anel vai "fechando" até o sábado.
  const progresso = emAndamento ? 1 : Math.max(0.04, Math.min(1, 1 - dias / 7));
  const raio = 46;
  const volta = 2 * Math.PI * raio;

  const grande = emAndamento ? 'Agora' : dias <= 0 ? 'Hoje' : String(dias);
  const legenda = emAndamento ? 'em operação' : dias === 1 ? 'dia para o fim de semana' : dias <= 0 ? 'começa hoje' : 'dias para o fim de semana';
  const trilha = `PRÓXIMO FIM DE SEMANA ✦ ${dataCurta(periodo.data_inicio)} → ${dataCurta(periodo.data_fim)} ✦ JORNADA 360 ✦ `;

  return (
    <div className="relative mx-auto mb-8 aspect-square w-full max-w-[300px] animate-fade-in" aria-label={`${grande} ${legenda}`} role="img">
      <div
        className="eclipse-giro absolute inset-[7%] rounded-full opacity-50 blur-[34px]"
        style={{
          background:
            'conic-gradient(from 0deg, transparent 0deg, transparent 200deg, var(--color-esmeralda) 280deg, var(--color-ceruleo) 318deg, transparent 350deg)',
        }}
      />
      <svg viewBox="0 0 120 120" className="absolute inset-0 h-full w-full -rotate-90 overflow-visible">
        <defs>
          <linearGradient id="eclipse-contagem-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--color-ceruleo)" />
            <stop offset="100%" stopColor="var(--color-esmeralda)" />
          </linearGradient>
        </defs>
        <circle cx="60" cy="60" r={raio} fill="none" stroke="rgb(232 238 246 / 0.07)" strokeWidth="2" />
        <circle
          cx="60"
          cy="60"
          r={raio}
          fill="none"
          stroke="url(#eclipse-contagem-grad)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray={volta}
          strokeDashoffset={volta * (1 - progresso)}
          className="eclipse-contagem-arco"
          style={{ filter: 'drop-shadow(0 0 4px rgb(52 232 160 / 0.7))' }}
        />
      </svg>
      <div
        className="absolute inset-[22%] rounded-full border border-white/[0.06]"
        style={{ background: 'radial-gradient(circle at 50% 120%, #0A1A16 0%, #020306 62%)' }}
      />
      <svg viewBox="0 0 100 100" className="eclipse-giro-lento absolute inset-0 h-full w-full overflow-visible" aria-hidden>
        <defs>
          <path id="eclipse-contagem-trilha" d="M50,50 m-43.5,0 a43.5,43.5 0 1,1 87,0 a43.5,43.5 0 1,1 -87,0" />
        </defs>
        <text fontFamily="JetBrains Mono, monospace" fontSize="2.7" letterSpacing="1.2" fill="rgb(232 238 246 / 0.32)">
          <textPath href="#eclipse-contagem-trilha">{trilha + trilha}</textPath>
        </text>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-titulo text-[64px] font-extralight leading-none tracking-[-0.06em] text-tinta">{grande}</span>
        <span className="mt-2 max-w-[9rem] text-center font-mono text-[9px] uppercase leading-relaxed tracking-[0.28em] text-slate-400">
          {legenda}
        </span>
      </div>
    </div>
  );
}
