import { useEffect, useRef, useState } from 'react';

const semMovimento = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Número que "conta" até o valor quando aparece ou muda.
export function NumeroAnimado({
  valor,
  duracao = 900,
  formatar = (n: number) => Math.round(n).toLocaleString('pt-BR'),
}: {
  valor: number;
  duracao?: number;
  formatar?: (n: number) => string;
}) {
  const [mostrado, setMostrado] = useState(semMovimento() ? valor : 0);
  const anterior = useRef(semMovimento() ? valor : 0);

  useEffect(() => {
    if (semMovimento()) {
      anterior.current = valor;
      setMostrado(valor);
      return;
    }
    const inicio = anterior.current;
    const t0 = performance.now();
    let quadro = 0;
    const passo = (t: number) => {
      const p = Math.min(1, (t - t0) / duracao);
      const suave = 1 - Math.pow(1 - p, 3);
      setMostrado(inicio + (valor - inicio) * suave);
      if (p < 1) quadro = requestAnimationFrame(passo);
      else anterior.current = valor;
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [valor, duracao]);

  return <span className="tabular-nums">{formatar(mostrado)}</span>;
}
