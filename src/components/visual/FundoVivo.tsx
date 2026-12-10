// Fundo vivo da identidade Eclipse: duas luzes se movendo devagar e um anel
// de eclipse girando no canto, atrás de todo o conteúdo. Só decoração.
export function FundoVivo() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden>
      <div className="fundo-vivo-luz fundo-vivo-luz-a" />
      <div className="fundo-vivo-luz fundo-vivo-luz-b" />
      <div className="fundo-vivo-eclipse">
        <div className="fundo-vivo-halo" />
        <div className="fundo-vivo-anel" />
      </div>
    </div>
  );
}
