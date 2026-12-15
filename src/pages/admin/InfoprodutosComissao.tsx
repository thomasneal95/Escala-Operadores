import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  useVendasInfoprodutos,
  type NovaVendaInfoproduto,
  type VendaExcluida,
  type VendaInfoproduto,
} from '../../features/schedules/useVendasInfoprodutos';
import { useConfirm, useToast } from '../../components/FeedbackProvider';
import { SecaoRecolhivel } from '../../components/SecaoRecolhivel';
import { ValoresInfoprodutosEditor } from './ValoresInfoprodutosEditor';
import { PERCENTUAL_UPSELL, PLANOS_UPSELL, produtosInfoprodutos } from '../../lib/produtosInfoprodutos';
import {
  COMISSAO_FIXA_INFOPRODUTO,
  INICIO_COMISSAO_FIXA_INFOPRODUTO,
  LIMITE_COMISSAO_FIXA_INFOPRODUTO,
  PERCENTUAL_INFOPRODUTO_ACIMA_LIMITE,
  comissaoDaVenda,
} from '../../../supabase/functions/_shared/calculoFechamento';

type TipoVenda = 'infoproduto' | 'upsell';

const classeCampo =
  'mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm text-tinta focus:border-esmeralda focus:outline-none focus:ring-1 focus:ring-esmeralda';

function moeda(valor: number) {
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'USD' });
}

function dataBr(data: string) {
  const [a, m, d] = data.split('-');
  return `${d}/${m}/${a}`;
}

// Aba "Infoprodutos" do Comissionamento: lançamento das vendas (como a aba
// Vendas Infoprodutos da planilha) e resumo por produto e operador. Dentro
// dela, a aba "Upsell" (planos de valor fixo, comissão só de quem vendeu).
export function InfoprodutosComissao({
  mes,
  operadores,
  percentual,
  onAlterou,
}: {
  mes: string;
  operadores: string[];
  percentual: number;
  onAlterou: () => void;
}) {
  const info = useVendasInfoprodutos(mes);
  const toast = useToast();
  const confirmar = useConfirm();
  const entradaArquivo = useRef<HTMLInputElement>(null);
  const [editando, setEditando] = useState<VendaInfoproduto | null>(null);
  const [tipo, setTipo] = useState<TipoVenda>('infoproduto');
  const [busca, setBusca] = useState('');
  const upsell = tipo === 'upsell';
  const vendas = info.vendas.filter((v) => v.tipo === tipo);
  const excluidas = info.excluidas.filter((v) => v.tipo === tipo);
  const comissao = (v: VendaInfoproduto) => comissaoDaVenda(v, percentual);
  const pendentesPorTipo = (t: TipoVenda) => info.vendas.filter((v) => v.tipo === t && v.status === 'pendente').length;

  async function depois(resultado: { erro: string | null }, sucesso: string) {
    if (resultado.erro) {
      toast(resultado.erro, 'erro');
      return false;
    }
    toast(sucesso);
    onAlterou();
    return true;
  }

  async function handleImportar(event: ChangeEvent<HTMLInputElement>) {
    const arquivo = event.target.files?.[0];
    event.target.value = '';
    if (!arquivo) return;
    const confirmou = await confirmar(
      'Importar as vendas da aba "Vendas Infoprodutos" deste arquivo? Use só uma vez por mês: ' +
        'importar de novo duplica as vendas.' +
        (info.vendas.length > 0 ? `\n\nAtenção: este mês já tem ${info.vendas.length} venda(s) lançada(s).` : '')
    );
    if (!confirmou) return;
    const resultado = await info.importarDaPlanilha(arquivo);
    await depois(resultado, `${resultado.quantidade} venda(s) importada(s). Confira se está tudo certo.`);
  }

  async function handleExcluir(v: VendaInfoproduto) {
    const confirmou = await confirmar(
      `Excluir a venda de ${v.operador} (${v.produto}, ${moeda(v.valor)}) de ${dataBr(v.data)}? ` +
        'Ela vai para "Vendas excluídas", no fim da página, de onde pode ser restaurada.'
    );
    if (!confirmou) return;
    const ok = await depois(await info.remover(v.id), 'Venda excluída.');
    // Excluiu a venda que estava aberta no formulário: sai da edição.
    if (ok && editando?.id === v.id) setEditando(null);
  }

  async function handleRestaurar(v: VendaExcluida) {
    await depois(await info.restaurar(v.id), `Venda de ${v.operador} (${v.produto}) restaurada.`);
  }

  async function handleConferir(ids: string[], status: 'confirmada' | 'recusada') {
    if (status === 'recusada') {
      const confirmou = await confirmar('Recusar esta venda? Ela não entra na comissão (o operador vê que foi recusada).');
      if (!confirmou) return;
    }
    await depois(
      await info.conferir(ids, status),
      status === 'confirmada' ? `${ids.length} venda(s) confirmada(s).` : 'Venda recusada.'
    );
  }

  // Só as confirmadas contam no fechamento (e nos totais abaixo).
  const pendentes = vendas.filter((v) => v.status === 'pendente');
  const confirmadas = vendas.filter((v) => v.status === 'confirmada');
  const recusadas = vendas.filter((v) => v.status === 'recusada');
  // Busca por e-mail do lead: filtra só a tabela (os totais seguem o mês todo).
  const termo = busca.trim().toLowerCase();
  const vendasVisiveis = termo
    ? vendas.filter((v) => (v.email_lead ?? '').toLowerCase().includes(termo))
    : vendas;
  const total = confirmadas.reduce((s, v) => s + v.valor, 0);
  const totalComissao = confirmadas.reduce((s, v) => s + comissao(v), 0);
  // Regra no título: upsell é percentual; infoproduto passou a valor fixo
  // por faixa de valor em 14/12/2026 (o mês da virada mostra as duas).
  const pctTexto = (p: number) => `${Math.round(p * 1000) / 10}%`;
  const fixoTexto = `${moeda(COMISSAO_FIXA_INFOPRODUTO)} abaixo de ${moeda(LIMITE_COMISSAO_FIXA_INFOPRODUTO)}, ${pctTexto(PERCENTUAL_INFOPRODUTO_ACIMA_LIMITE)} acima`;
  const mesVirada = INICIO_COMISSAO_FIXA_INFOPRODUTO.slice(0, 7);
  const regraComissao = upsell
    ? pctTexto(PERCENTUAL_UPSELL)
    : mes.slice(0, 7) > mesVirada
      ? fixoTexto
      : mes.slice(0, 7) < mesVirada
        ? pctTexto(percentual)
        : `${pctTexto(percentual)} até 13/12, depois ${fixoTexto}`;
  const agrupar = (chave: (v: VendaInfoproduto) => string) => {
    const mapa = new Map<string, { nome: string; qtd: number; valor: number }>();
    for (const v of confirmadas) {
      const k = chave(v);
      const atual = mapa.get(k) ?? { nome: k, qtd: 0, valor: 0 };
      atual.qtd++;
      atual.valor += v.valor;
      mapa.set(k, atual);
    }
    return [...mapa.values()].sort((a, b) => b.valor - a.valor);
  };

  return (
    <div className="space-y-6">
      <div className="inline-flex rounded-lg bg-slate-100 p-1">
        {(
          [
            ['infoproduto', 'Infoprodutos'],
            ['upsell', 'Upsell'],
          ] as const
        ).map(([id, rotulo]) => (
          <button
            key={id}
            onClick={() => {
              setTipo(id);
              setEditando(null);
            }}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
              tipo === id ? 'bg-white text-tinta shadow-sm' : 'text-slate-500 hover:text-tinta'
            }`}
          >
            {rotulo}
            {pendentesPorTipo(id) > 0 && (
              <span className="ml-1.5 rounded-full bg-amber-500 px-1.5 text-xs text-white">{pendentesPorTipo(id)}</span>
            )}
          </button>
        ))}
      </div>

      {!upsell && (
        <SecaoRecolhivel
          titulo="Valores do formulário"
          descricao="Ligue, desligue ou crie os botões de valor (cupons) que os operadores veem"
          padraoAberta={false}
        >
          <ValoresInfoprodutosEditor />
        </SecaoRecolhivel>
      )}

      <div className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="font-display font-semibold text-tinta">
          {editando ? 'Editar venda' : upsell ? 'Lançar upsell' : 'Lançar venda'}
        </h2>
        <FormularioVenda
          key={`${tipo}-${editando?.id ?? 'nova'}`}
          upsell={upsell}
          inicial={editando}
          mes={mes}
          operadores={operadores}
          processando={info.processando}
          onCancelar={editando ? () => setEditando(null) : undefined}
          onSalvar={async (v) => {
            // Data em outro mês: a venda sai desta lista — o aviso diz para onde foi.
            const outroMes = v.data.slice(0, 7) !== mes.slice(0, 7);
            const ondeFoi = outroMes ? ` Ela está agora em ${v.data.slice(5, 7)}/${v.data.slice(0, 4)}.` : '';
            const ok = await depois(
              editando ? await info.atualizar(editando.id, v) : await info.adicionar(v),
              (editando ? 'Venda atualizada.' : 'Venda lançada.') + ondeFoi
            );
            if (ok) setEditando(null);
            return ok;
          }}
        />
      </div>

      {info.erro && <p className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">{info.erro}</p>}

      {info.pendentesEmOutrosMeses.length > 0 && (
        <p className="rounded-md bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Também há vendas aguardando conferência em:{' '}
          {info.pendentesEmOutrosMeses.map((m) => `${m.slice(5)}/${m.slice(0, 4)}`).join(', ')}. Troque o mês acima para
          conferir.
        </p>
      )}

      {pendentes.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-semibold text-tinta">
                {pendentes.length} venda(s) registrada(s) pelos operadores aguardando conferência
              </h2>
              <p className="text-xs text-slate-600">Só entram na comissão depois de confirmadas.</p>
            </div>
            <button
              onClick={() => handleConferir(pendentes.map((v) => v.id), 'confirmada')}
              disabled={info.processando}
              className="rounded-md bg-esmeralda px-4 py-2 text-sm font-medium text-white hover:bg-esmeralda-dark disabled:opacity-60"
            >
              Confirmar todas
            </button>
          </div>
          <ul className="mt-3 divide-y divide-amber-200 text-sm">
            {pendentes.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="text-tinta">
                  {dataBr(v.data)} · <span className="font-medium">{v.operador}</span> · {v.produto} ·{' '}
                  {moeda(v.valor)}
                  {v.email_lead && <span className="text-slate-500"> · {v.email_lead}</span>}
                </span>
                <span className="flex gap-3">
                  <button
                    onClick={() => handleConferir([v.id], 'confirmada')}
                    disabled={info.processando}
                    className="text-sm font-medium text-esmeralda-dark hover:underline"
                  >
                    Confirmar
                  </button>
                  <button
                    onClick={() => handleConferir([v.id], 'recusada')}
                    disabled={info.processando}
                    className="text-sm font-medium text-red-600 hover:underline"
                  >
                    Recusar
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {recusadas.length > 0 && (
        <p className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
          {recusadas.length} venda(s) recusada(s) neste mês, fora da comissão:{' '}
          {recusadas.map((v) => `${dataBr(v.data)} · ${v.operador} · ${v.produto} · ${moeda(v.valor)}`).join('; ')}. Se
          foi engano, use "Confirmar" na tabela abaixo.
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Cartao titulo="Vendas confirmadas" valor={String(confirmadas.length)} />
        <Cartao titulo="Total vendido" valor={moeda(total)} />
        <Cartao titulo={`Comissão (${regraComissao})`} valor={moeda(totalComissao)} />
      </div>

      {confirmadas.length > 0 && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Resumo titulo="Por produto" linhas={agrupar((v) => v.produto)} />
          <Resumo titulo="Por operador" linhas={agrupar((v) => v.operador)} />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar pelo e-mail do lead"
          aria-label="Buscar pelo e-mail do lead"
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-tinta focus:border-esmeralda focus:outline-none focus:ring-1 focus:ring-esmeralda sm:max-w-sm"
        />
        {termo && (
          <span className="text-sm text-slate-500">
            {vendasVisiveis.length} venda(s) encontrada(s) neste mês
          </span>
        )}
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
            <tr>
              {['Data', 'Produto', 'E-mail do lead', 'Operador', 'Valor', 'Comissão', ''].map((t) => (
                <th key={t} className="whitespace-nowrap px-3 py-2 font-medium">
                  {t}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {info.carregando ? (
              <tr>
                <td colSpan={7} className="px-3 py-4 text-slate-400">
                  Carregando...
                </td>
              </tr>
            ) : vendasVisiveis.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-3 py-6 text-center text-slate-400">
                  {termo ? 'Nenhuma venda deste mês com esse e-mail.' : 'Nenhuma venda lançada neste mês.'}
                </td>
              </tr>
            ) : (
              vendasVisiveis.map((v) => (
                <tr key={v.id} className={v.status === 'confirmada' ? '' : 'text-slate-400'}>
                  <td className="whitespace-nowrap px-3 py-2">
                    {dataBr(v.data)}
                    {v.status !== 'confirmada' && (
                      <span
                        className={`ml-1 rounded-full px-2 py-0.5 text-[11px] ${
                          v.status === 'pendente' ? 'bg-amber-100 text-amber-800' : 'bg-red-50 text-red-700'
                        }`}
                      >
                        {v.status === 'pendente' ? 'pendente' : 'recusada'}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2">{v.produto}</td>
                  <td className="px-3 py-2 text-slate-500">{v.email_lead ?? '—'}</td>
                  <td className="whitespace-nowrap px-3 py-2">
                    {v.operador}
                    {!operadores.some((o) => o.trim().toLowerCase() === v.operador.trim().toLowerCase()) && (
                      <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] text-amber-800">
                        não reconhecido
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">{moeda(v.valor)}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-slate-600">
                    {v.status === 'confirmada' ? moeda(comissao(v)) : '—'}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-right">
                    {/* Recusada por engano (ou corrigida depois): volta a valer. */}
                    {v.status === 'recusada' && (
                      <button
                        onClick={() => handleConferir([v.id], 'confirmada')}
                        disabled={info.processando}
                        className="mr-3 text-sm font-medium text-esmeralda-dark hover:underline"
                      >
                        Confirmar
                      </button>
                    )}
                    <button onClick={() => setEditando(v)} className="mr-3 text-sm font-medium text-ceruleo hover:underline">
                      Editar
                    </button>
                    <button onClick={() => handleExcluir(v)} className="text-sm font-medium text-red-600 hover:text-red-700">
                      Excluir
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {excluidas.length > 0 && (
        <SecaoRecolhivel
          titulo={`Vendas excluídas (${excluidas.length})`}
          padraoAberta={false}
          descricao="Vendas deste mês que foram excluídas. Nada se perde: restaure se a exclusão foi por engano."
        >
          <ul className="divide-y divide-slate-100 text-sm">
            {excluidas.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  <span className="text-tinta">
                    {dataBr(v.data)} · <span className="font-medium">{v.operador}</span> · {v.produto} · {moeda(v.valor)}
                    {v.email_lead && <span className="text-slate-500"> · {v.email_lead}</span>}
                  </span>
                  <span className="block text-xs text-slate-400">
                    {v.status === 'confirmada' ? 'Confirmada' : v.status === 'pendente' ? 'Pendente' : 'Recusada'} ·
                    excluída em {new Date(v.excluido_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
                    {v.excluido_por && ` por ${v.excluido_por}`}
                  </span>
                </span>
                <button
                  onClick={() => handleRestaurar(v)}
                  disabled={info.processando}
                  className="text-sm font-medium text-esmeralda-dark hover:underline disabled:opacity-50"
                >
                  Restaurar
                </button>
              </li>
            ))}
          </ul>
        </SecaoRecolhivel>
      )}

      {upsell ? (
        <p className="text-xs text-slate-500">
          A comissão do upsell ({Math.round(PERCENTUAL_UPSELL * 100)}% do valor) fica inteira com quem vendeu, sem
          divisão com a equipe. Entra no fechamento na coluna de infoprodutos.
        </p>
      ) : (
      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
        <input ref={entradaArquivo} type="file" accept=".xlsx,.xlsm,.xls" onChange={handleImportar} className="hidden" />
        <button
          onClick={() => entradaArquivo.current?.click()}
          disabled={info.processando}
          className="rounded-md border border-slate-300 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-60"
        >
          📥 Importar da planilha (uma vez)
        </button>
        <span>
          Traz as vendas da aba "Vendas Infoprodutos" do Excel. A comissão de cada venda é dividida entre todos da
          equipe do operador (no fim de semana, só entre ele e quem da equipe estava na escala do dia); operador externo (ex.: João) fica com ela inteira.
        </span>
      </div>
      )}
    </div>
  );
}

function FormularioVenda({
  upsell,
  inicial,
  mes,
  operadores,
  processando,
  onSalvar,
  onCancelar,
}: {
  upsell: boolean;
  inicial: VendaInfoproduto | null;
  mes: string;
  operadores: string[];
  processando: boolean;
  onSalvar: (v: NovaVendaInfoproduto) => Promise<boolean>;
  onCancelar?: () => void;
}) {
  const vazio: NovaVendaInfoproduto = { data: mes, produto: '', email_lead: '', operador: '', valor: 0 };
  const [venda, setVenda] = useState<NovaVendaInfoproduto>(inicial ?? vazio);
  const [valorTexto, setValorTexto] = useState(inicial ? String(inicial.valor) : '');
  const produtos = upsell ? PLANOS_UPSELL.map((p) => p.produto) : produtosInfoprodutos();

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const valor = Number(valorTexto.replace(',', '.'));
    if (!venda.produto.trim() || !venda.operador.trim() || !Number.isFinite(valor) || valor <= 0) return;
    const ok = await onSalvar({ ...venda, valor });
    if (ok && !inicial) {
      setVenda({ ...vazio, data: venda.data });
      setValorTexto('');
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
      <label className="text-sm text-slate-700">
        Data
        <input
          type="date"
          required
          value={venda.data}
          onChange={(e) => setVenda({ ...venda, data: e.target.value })}
          className={classeCampo}
        />
      </label>
      <label className="text-sm text-slate-700 lg:col-span-2">
        Produto
        <select
          required
          value={venda.produto}
          onChange={(e) => {
            setVenda({ ...venda, produto: e.target.value });
            // Upsell: o valor vem do plano.
            const plano = PLANOS_UPSELL.find((p) => p.produto === e.target.value);
            if (upsell && plano) setValorTexto(String(plano.valor));
          }}
          className={classeCampo}
        >
          <option value="">Selecione</option>
          {produtos.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
          {venda.produto && !produtos.includes(venda.produto) && (
            <option value={venda.produto}>{venda.produto}</option>
          )}
        </select>
      </label>
      <label className="text-sm text-slate-700">
        Operador
        <select
          required
          value={venda.operador}
          onChange={(e) => setVenda({ ...venda, operador: e.target.value })}
          className={classeCampo}
        >
          <option value="">Selecione</option>
          {operadores.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
          {venda.operador && !operadores.includes(venda.operador) && <option value={venda.operador}>{venda.operador}</option>}
        </select>
      </label>
      <label className="text-sm text-slate-700">
        Valor (US$)
        <input
          inputMode="decimal"
          required
          value={valorTexto}
          onChange={(e) => setValorTexto(e.target.value)}
          className={classeCampo}
        />
      </label>
      <label className="text-sm text-slate-700">
        E-mail do lead
        <input
          type="email"
          value={venda.email_lead ?? ''}
          onChange={(e) => setVenda({ ...venda, email_lead: e.target.value })}
          className={classeCampo}
        />
      </label>
      <div className="flex items-end gap-3 sm:col-span-2 lg:col-span-6">
        <button
          type="submit"
          disabled={processando}
          className="rounded-md bg-esmeralda px-4 py-2 text-sm font-medium text-white hover:bg-esmeralda-dark disabled:opacity-60"
        >
          {inicial ? 'Salvar alterações' : upsell ? 'Lançar upsell' : 'Lançar venda'}
        </button>
        {onCancelar && (
          <button type="button" onClick={onCancelar} className="text-sm font-medium text-slate-500 hover:text-tinta">
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}

function Cartao({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-400">{titulo}</p>
      <p className="mt-1 font-display text-2xl font-semibold text-tinta">{valor}</p>
    </div>
  );
}

function Resumo({ titulo, linhas }: { titulo: string; linhas: { nome: string; qtd: number; valor: number }[] }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <p className="text-sm font-medium text-tinta">{titulo}</p>
      <table className="mt-2 w-full text-sm">
        <tbody className="divide-y divide-slate-100">
          {linhas.map((l) => (
            <tr key={l.nome}>
              <td className="py-1.5 pr-2 text-slate-700">{l.nome}</td>
              <td className="py-1.5 pr-2 text-right text-slate-500">{l.qtd} venda(s)</td>
              <td className="py-1.5 text-right font-medium text-tinta">{moeda(l.valor)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
