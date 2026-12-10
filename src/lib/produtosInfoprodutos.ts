// Infoproduto vendido pelos operadores. Hoje é um só: o acesso à Academy.
export const PRODUTO_ACADEMY = 'Acesso à Academy';

// O formulário novo (só a Academy, data de hoje e valores fixos) começa a
// valer neste instante. Antes disso fica o formulário antigo.
export const INICIO_ACADEMY = new Date('2026-12-05T16:00:00-03:00').getTime();
export const academyAtiva = () => Date.now() >= INICIO_ACADEMY;

const PRODUTOS_ANTIGOS = [
  'Sala de Sinais',
  'Transmissões VIP',
  'Combo (Sala de Sinais + Transmissões VIP)',
];

// Lista suspensa dos formulários (vendas antigas com outros produtos
// continuam aparecendo com o nome que tinham).
export const produtosInfoprodutos = () => (academyAtiva() ? [PRODUTO_ACADEMY] : PRODUTOS_ANTIGOS);

// Valores (US$) que o operador pode escolher ao registrar a venda, em ordem
// crescente.
export const VALORES_ACADEMY = [37, 57, 67, 77.6, 97, 147, 167];

// Valor com o cupom de desconto (recuperação de lead).
export const VALOR_CUPOM = 77.6;

// Valor que já vem marcado numa venda nova.
export const VALOR_PADRAO = 97;

// Valores já liberados para seleção. Para bloquear um valor, tire-o daqui.
export const VALORES_LIBERADOS = [...VALORES_ACADEMY];

// Upsell: planos com valor fixo. A comissão (5%) fica inteira com quem
// vendeu. Os mesmos nomes e valores estão no banco (valor_plano_upsell).
export const PLANOS_UPSELL = [
  { produto: 'Trader Expert', valor: 497 },
  { produto: 'Trader Pro', valor: 297 },
  { produto: 'Estratégias Avançadas', valor: 197 },
];
export const PERCENTUAL_UPSELL = 0.05;
export const ehUpsell = (produto: string) => PLANOS_UPSELL.some((p) => p.produto === produto.trim());
