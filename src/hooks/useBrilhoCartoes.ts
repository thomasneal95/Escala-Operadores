import { useEffect } from 'react';

const SELETOR_CARTAO =
  ':is(.bg-white, .bg-slate-50):is(.rounded-lg, .rounded-xl, .rounded-2xl).border';

// Passa a posição do mouse para o cartão sob ele (--mx/--my), para o brilho
// que segue o cursor (ver "Cartões" no index.css). Um só ouvinte para a
// página inteira; só em aparelhos com mouse.
export function useBrilhoCartoes() {
  useEffect(() => {
    if (!window.matchMedia?.('(hover: hover)').matches) return;
    let quadro = 0;
    let ultimo: PointerEvent | null = null;
    const aplicar = () => {
      quadro = 0;
      const e = ultimo;
      if (!e || !(e.target instanceof Element)) return;
      const cartao = e.target.closest<HTMLElement>(SELETOR_CARTAO);
      if (!cartao) return;
      const r = cartao.getBoundingClientRect();
      cartao.style.setProperty('--mx', `${e.clientX - r.left}px`);
      cartao.style.setProperty('--my', `${e.clientY - r.top}px`);
    };
    const mover = (e: PointerEvent) => {
      ultimo = e;
      if (!quadro) quadro = requestAnimationFrame(aplicar);
    };
    window.addEventListener('pointermove', mover, { passive: true });
    return () => {
      window.removeEventListener('pointermove', mover);
      if (quadro) cancelAnimationFrame(quadro);
    };
  }, []);
}
