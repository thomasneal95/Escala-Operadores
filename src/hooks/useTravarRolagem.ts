import { useEffect } from 'react';

// Enquanto um menu ou painel está aberto, a página de baixo não rola.
// No iPhone só esconder o overflow do body não basta (o toque ainda arrasta
// a página), então o body fica "preso" no lugar e a posição é restaurada
// quando o menu fecha.
export function useTravarRolagem(ativo: boolean) {
  useEffect(() => {
    if (!ativo) return;
    const { body, documentElement: html } = document;
    const y = window.scrollY;
    const anterior = {
      htmlOverflow: html.style.overflow,
      overflow: body.style.overflow,
      position: body.style.position,
      top: body.style.top,
      width: body.style.width,
    };
    html.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
    body.style.position = 'fixed';
    body.style.top = `-${y}px`;
    body.style.width = '100%';
    return () => {
      html.style.overflow = anterior.htmlOverflow;
      body.style.overflow = anterior.overflow;
      body.style.position = anterior.position;
      body.style.top = anterior.top;
      body.style.width = anterior.width;
      window.scrollTo({ top: y, behavior: 'instant' });
    };
  }, [ativo]);
}
