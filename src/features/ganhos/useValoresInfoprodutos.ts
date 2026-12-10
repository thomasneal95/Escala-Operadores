import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase/client';
import { VALORES_ACADEMY, VALOR_CUPOM } from '../../lib/produtosInfoprodutos';

// Botões de valor do formulário de infoprodutos, guardados no banco
// (valores_infoprodutos). O admin liga/desliga e cria valores; o operador
// só vê os ativos.

export interface ValorInfoproduto {
  valor: number;
  ativo: boolean;
  cupom: boolean;
}

// Se o banco não responder, o formulário continua funcionando com a lista
// que existia no código.
const RESERVA: ValorInfoproduto[] = VALORES_ACADEMY.map((valor) => ({
  valor,
  ativo: true,
  cupom: valor === VALOR_CUPOM || valor === 83.5,
}));

export function useValoresInfoprodutos() {
  const [valores, setValores] = useState<ValorInfoproduto[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [processando, setProcessando] = useState(false);

  const carregar = useCallback(async () => {
    const { data, error } = await supabase
      .from('valores_infoprodutos')
      .select('valor, ativo, cupom')
      .order('valor');
    setValores(
      error || !data ? RESERVA : data.map((v) => ({ valor: Number(v.valor), ativo: v.ativo, cupom: v.cupom }))
    );
    setCarregando(false);
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  async function executar(acao: PromiseLike<{ error: { message?: string; code?: string } | null }>) {
    setProcessando(true);
    const { error } = await acao;
    await carregar();
    setProcessando(false);
    if (!error) return { erro: null };
    if (error.code === '23505') return { erro: 'Esse valor já existe.' };
    return { erro: error.message || 'Não foi possível salvar.' };
  }

  return {
    valores,
    ativos: valores.filter((v) => v.ativo),
    carregando,
    processando,
    adicionar: (valor: number, cupom: boolean) =>
      executar(supabase.from('valores_infoprodutos').insert({ valor, cupom, ativo: true })),
    alterar: (valor: number, campos: Partial<Pick<ValorInfoproduto, 'ativo' | 'cupom'>>) =>
      executar(supabase.from('valores_infoprodutos').update(campos).eq('valor', valor)),
    excluir: (valor: number) => executar(supabase.from('valores_infoprodutos').delete().eq('valor', valor)),
  };
}
