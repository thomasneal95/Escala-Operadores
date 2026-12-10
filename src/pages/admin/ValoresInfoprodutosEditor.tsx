import { useState, type FormEvent } from 'react';
import { useConfirm, useToast } from '../../components/FeedbackProvider';
import { useValoresInfoprodutos } from '../../features/ganhos/useValoresInfoprodutos';
import { moeda } from '../../lib/formatoPortal';

// Botões de valor que o operador vê ao registrar uma venda de infoproduto.
// O admin liga/desliga, marca como cupom e cria valores novos aqui, sem
// precisar mexer no código.
export function ValoresInfoprodutosEditor() {
  const { valores, carregando, processando, adicionar, alterar, excluir } = useValoresInfoprodutos();
  const [novoValor, setNovoValor] = useState('');
  const [novoCupom, setNovoCupom] = useState(true);
  const toast = useToast();
  const confirmar = useConfirm();

  async function criar(e: FormEvent) {
    e.preventDefault();
    const valor = Math.round(Number(novoValor.replace(',', '.')) * 100) / 100;
    if (!(valor > 0)) {
      toast('Digite um valor maior que zero.', 'erro');
      return;
    }
    const { erro } = await adicionar(valor, novoCupom);
    toast(erro ?? `${moeda(valor)} liberado para os operadores.`, erro ? 'erro' : 'sucesso');
    if (!erro) setNovoValor('');
  }

  async function remover(valor: number) {
    const ok = await confirmar({
      titulo: 'Excluir valor',
      mensagem: `Tirar o botão de ${moeda(valor)} da lista? As vendas já lançadas com esse valor não mudam.`,
      textoConfirmar: 'Excluir',
      perigoso: true,
    });
    if (!ok) return;
    const { erro } = await excluir(valor);
    toast(erro ?? 'Valor excluído.', erro ? 'erro' : 'sucesso');
  }

  async function mudar(valor: number, campos: { ativo?: boolean; cupom?: boolean }) {
    const { erro } = await alterar(valor, campos);
    if (erro) toast(erro, 'erro');
  }

  if (carregando) return <p className="text-sm text-slate-500">Carregando valores...</p>;

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-500">
        Os operadores só veem os valores <strong className="text-tinta">ligados</strong>. Desligue um cupom quando ele
        acabar; as vendas já lançadas não mudam.
      </p>

      <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
        {valores.map((v) => (
          <li key={v.valor} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <span className={`w-28 font-numero text-lg tabular-nums ${v.ativo ? 'text-tinta' : 'text-slate-400 line-through'}`}>
              {moeda(v.valor)}
            </span>
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input
                type="checkbox"
                checked={v.cupom}
                disabled={processando}
                onChange={(e) => mudar(v.valor, { cupom: e.target.checked })}
              />
              Cupom
            </label>
            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                role="switch"
                aria-checked={v.ativo}
                aria-label={`${v.ativo ? 'Desligar' : 'Ligar'} ${moeda(v.valor)}`}
                disabled={processando}
                onClick={() => mudar(v.valor, { ativo: !v.ativo })}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition disabled:opacity-60 ${
                  v.ativo ? 'bg-esmeralda text-white' : 'bg-slate-100 text-slate-500 hover:text-tinta'
                }`}
              >
                {v.ativo ? 'Ligado' : 'Desligado'}
              </button>
              <button
                type="button"
                onClick={() => remover(v.valor)}
                disabled={processando}
                className="rounded-md px-2 py-1 text-xs text-slate-400 hover:bg-red-50 hover:text-red-700 disabled:opacity-60"
              >
                Excluir
              </button>
            </div>
          </li>
        ))}
      </ul>

      <form onSubmit={criar} className="flex flex-wrap items-end gap-3">
        <label className="block text-sm text-slate-700">
          Novo valor (US$)
          <input
            inputMode="decimal"
            value={novoValor}
            onChange={(e) => setNovoValor(e.target.value)}
            placeholder="Ex.: 83,50"
            className="mt-1 block w-36 rounded-md border border-slate-300 bg-white px-3 py-2 text-tinta"
          />
        </label>
        <label className="flex items-center gap-2 pb-2.5 text-sm text-slate-600">
          <input type="checkbox" checked={novoCupom} onChange={(e) => setNovoCupom(e.target.checked)} />
          É cupom
        </label>
        <button
          type="submit"
          disabled={processando || !novoValor.trim()}
          className="rounded-md bg-esmeralda px-4 py-2 text-sm font-medium text-white hover:bg-esmeralda-dark disabled:opacity-60"
        >
          Adicionar valor
        </button>
      </form>
    </div>
  );
}
