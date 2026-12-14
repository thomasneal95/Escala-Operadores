import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  useMinhasVendasInfoprodutos,
  type MinhaVendaInfoproduto,
  type NovaVenda,
} from '../../features/ganhos/useMinhasVendasInfoprodutos';
import { useConfirm, useToast } from '../../components/FeedbackProvider';
import { dataBr, mesAtual, moeda, tituloDoMes } from '../../lib/formatoPortal';
import { SeletorMes } from '../../components/SeletorMes';
import {
  academyAtiva,
  INICIO_ACADEMY,
  PERCENTUAL_UPSELL,
  PLANOS_UPSELL,
  PRODUTO_ACADEMY,
  produtosInfoprodutos,
  VALOR_PADRAO,
} from '../../lib/produtosInfoprodutos';
import { useValoresInfoprodutos } from '../../features/ganhos/useValoresInfoprodutos';

function hoje() {
  const h = new Date();
  return `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, '0')}-${String(h.getDate()).padStart(2, '0')}`;
}

// Venda nova: sempre o acesso à Academy, na data de hoje e no valor padrão
// (antes do formulário novo valer, começa em branco).
const vazio = (): NovaVenda =>
  academyAtiva()
    ? { data: hoje(), produto: PRODUTO_ACADEMY, email_lead: '', valor: VALOR_PADRAO }
    : { data: hoje(), produto: '', email_lead: '', valor: 0 };

const etiqueta: Record<MinhaVendaInfoproduto['status'], { texto: string; classe: string }> = {
  pendente: { texto: 'Aguardando conferência', classe: 'bg-amber-50 text-amber-800' },
  confirmada: { texto: 'Confirmada', classe: 'bg-esmeralda-light text-esmeralda-dark' },
  recusada: { texto: 'Recusada', classe: 'bg-red-50 text-red-700' },
};

const campo =
  'mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-tinta focus:border-esmeralda focus:outline-none focus:ring-1 focus:ring-esmeralda';

// Aba "Infoprodutos": o operador registra as próprias vendas, que ficam
// aguardando a conferência do administrador. Só as confirmadas entram na
// comissão do mês.
export function InfoprodutosOperadorPage() {
  const [mes, setMes] = useState(mesAtual());
  const { vendas, carregando, processando, registrar, editar, excluir } =
    useMinhasVendasInfoprodutos(`${mes}-01`);
  const [form, setForm] = useState<NovaVenda>(vazio);
  const [editando, setEditando] = useState<string | null>(null);
  const toast = useToast();
  const confirmar = useConfirm();
  // Botões de valor liberados pelo admin (tela Comissionamento → Infoprodutos).
  const { valores: todosValores, ativos } = useValoresInfoprodutos();
  const [novo, setNovo] = useState(academyAtiva);
  const [tipo, setTipo] = useState<'infoproduto' | 'upsell'>('infoproduto');
  const upsell = tipo === 'upsell';
  // Upsell novo começa sem plano escolhido.
  const vazioDoTipo = (t: 'infoproduto' | 'upsell'): NovaVenda =>
    t === 'upsell' ? { data: hoje(), produto: '', email_lead: '', valor: 0 } : vazio();

  // Quem está com a página aberta na hora da virada passa para o formulário
  // novo sem precisar recarregar.
  useEffect(() => {
    if (novo) return;
    const espera = setTimeout(() => {
      setNovo(true);
      if (!editando && !upsell) setForm(vazio());
    }, Math.min(INICIO_ACADEMY - Date.now() + 1000, 2_000_000_000));
    return () => clearTimeout(espera);
  }, [novo, editando, upsell]);

  async function salvar(e: FormEvent) {
    e.preventDefault();
    // O valor padrão pode ter sido desligado pelo admin.
    const valorForaDaLista = novo && !upsell && !editando && !ativos.some((v) => v.valor === form.valor);
    if (!(form.valor > 0) || valorForaDaLista || !form.produto.trim() || !form.data) {
      toast(
        upsell ? 'Escolha o plano vendido.' : novo ? 'Escolha o valor da venda.' : 'Preencha a data, o produto e o valor.',
        'erro'
      );
      return;
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email_lead.trim())) {
      toast(form.email_lead.trim() ? 'Confira o e-mail do lead: parece estar incompleto.' : 'Informe o e-mail do lead.', 'erro');
      return;
    }
    const { erro } = editando ? await editar(editando, form) : await registrar(form);
    if (erro) {
      toast(erro, 'erro');
      return;
    }
    toast(editando ? 'Venda atualizada.' : 'Venda registrada! Ela entra na comissão depois da conferência.');
    setForm(vazioDoTipo(tipo));
    setEditando(null);
    if (form.data.slice(0, 7) !== mes) setMes(form.data.slice(0, 7));
  }

  function trocarTipo(t: 'infoproduto' | 'upsell') {
    setTipo(t);
    setEditando(null);
    setForm(vazioDoTipo(t));
  }

  function comecarEdicao(v: MinhaVendaInfoproduto) {
    setTipo(v.tipo);
    setEditando(v.id);
    setForm({ data: v.data, produto: v.produto, email_lead: v.email_lead ?? '', valor: v.valor });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function remover(v: MinhaVendaInfoproduto) {
    const ok = await confirmar({
      titulo: 'Excluir venda',
      mensagem: `Excluir a venda de ${v.produto} (${moeda(v.valor)}) de ${dataBr(v.data)}?`,
      textoConfirmar: 'Excluir',
      perigoso: true,
    });
    if (!ok) return;
    const { erro } = await excluir(v.id);
    toast(erro ?? 'Venda excluída.', erro ? 'erro' : 'sucesso');
    if (editando === v.id) {
      setEditando(null);
      setForm(vazioDoTipo(tipo));
    }
  }

  const doTipo = vendas.filter((v) => v.tipo === tipo);
  const totalConfirmado = doTipo.filter((v) => v.status === 'confirmada').reduce((s, v) => s + v.valor, 0);
  const pendentes = doTipo.filter((v) => v.status === 'pendente').length;

  return (
    <div className="space-y-6">
      <div>
        <p className="font-mono text-xs font-medium uppercase tracking-widest text-ceruleo">Infoprodutos</p>
        <h1 className="mt-1 font-display text-2xl font-semibold text-tinta">Minhas vendas de infoprodutos</h1>
        <p className="mt-1 text-sm text-slate-500">
          Registre aqui cada venda. Ela fica aguardando a conferência do administrador e, depois de confirmada, entra na
          comissão do mês.
        </p>
      </div>

      <div className="inline-flex rounded-lg bg-slate-100 p-1">
        {(
          [
            ['infoproduto', 'Infoprodutos'],
            ['upsell', 'Upsell'],
          ] as const
        ).map(([id, rotulo]) => (
          <button
            key={id}
            type="button"
            onClick={() => trocarTipo(id)}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
              tipo === id ? 'bg-white text-tinta shadow-sm' : 'text-slate-500 hover:text-tinta'
            }`}
          >
            {rotulo}
          </button>
        ))}
      </div>

      <form onSubmit={salvar} className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
        <p className="font-display font-semibold text-tinta">
          {editando ? 'Editar venda' : upsell ? 'Registrar upsell' : 'Registrar venda'}
        </p>
        {upsell ? (
          <>
            <div className="text-sm text-slate-700">
              Plano
              <div className="mt-1 grid gap-2 sm:grid-cols-3">
                {PLANOS_UPSELL.map((plano) => {
                  const escolhido = form.produto === plano.produto;
                  return (
                    <button
                      key={plano.produto}
                      type="button"
                      onClick={() => setForm({ ...form, produto: plano.produto, valor: plano.valor })}
                      className={`rounded-md border px-4 py-2 text-left transition ${
                        escolhido
                          ? 'border-esmeralda bg-esmeralda text-white'
                          : 'border-slate-300 bg-white text-tinta hover:bg-slate-50'
                      }`}
                    >
                      <span className="block font-medium">{plano.produto}</span>
                      <span className={`text-sm tabular-nums ${escolhido ? 'text-white/80' : 'text-slate-500'}`}>
                        {moeda(plano.valor)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            <label className="block text-sm text-slate-700 sm:max-w-xs">
              Data da venda
              <input
                type="date"
                required
                max={hoje()}
                value={form.data}
                onChange={(e) => setForm({ ...form, data: e.target.value })}
                className={campo}
              />
            </label>
            <p className="text-xs text-slate-500">
              A comissão do upsell é de {Math.round(PERCENTUAL_UPSELL * 100)}% do valor e fica inteira com você.
            </p>
          </>
        ) : novo ? (
          <>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="text-sm text-slate-700">
            Produto
            <p className="mt-1 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-tinta">{form.produto}</p>
          </div>
          <div className="text-sm text-slate-700">
            Data da venda
            <p className="mt-1 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-tinta">
              {dataBr(form.data)}
              {form.data === hoje() && <span className="text-slate-400"> (hoje)</span>}
            </p>
          </div>
        </div>
        <div>
          <div className="flex items-baseline justify-between">
            <span className="font-mono text-[11px] font-medium uppercase tracking-widest text-slate-500">
              Valor da venda
            </span>
            <span className="font-display text-sm font-medium tabular-nums text-tinta">{moeda(form.valor)}</span>
          </div>
          {/* 4 valores por linha; a última linha fica centralizada. */}
          <div className="mt-3 flex flex-wrap justify-center gap-3">
            {[...new Set([...ativos.map((v) => v.valor), ...(editando ? [form.valor] : [])])]
              .sort((a, b) => a - b)
              .map((valor) => {
                const escolhido = form.valor === valor;
                const cupom = !!todosValores.find((v) => v.valor === valor)?.cupom;
                const [inteiro, centavos] = valor.toFixed(2).split('.');
                return (
                  <button
                    key={valor}
                    type="button"
                    onClick={() => setForm({ ...form, valor })}
                    aria-pressed={escolhido}
                    aria-label={`${moeda(valor)}${cupom ? ' com cupom' : ''}`}
                    className={`relative flex h-[76px] w-[calc(25%-0.5625rem)] flex-col items-center justify-center rounded-xl border transition-all duration-200 ease-suave focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-esmeralda focus-visible:ring-offset-2 ${
                      escolhido
                        ? 'border-esmeralda/60 bg-gradient-to-br from-tinta-light to-tinta-950 text-white shadow-[0_10px_30px_-12px_rgba(52,232,160,0.55)]'
                        : cupom
                            ? 'border-dashed border-ceruleo/60 bg-ceruleo-light/40 text-tinta hover:-translate-y-0.5 hover:border-ceruleo hover:shadow-md'
                            : 'border-slate-200 bg-white text-tinta hover:-translate-y-0.5 hover:border-tinta/25 hover:shadow-md'
                    }`}
                  >
                    {escolhido && (
                      <span className="absolute right-1.5 top-1.5 grid h-4 w-4 place-items-center rounded-full bg-esmeralda">
                        <svg viewBox="0 0 12 12" className="h-2.5 w-2.5" fill="none" aria-hidden="true">
                          <path d="M2.5 6.2 5 8.5l4.5-5" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </span>
                    )}
                    <span className="font-numero text-[21px] font-light leading-none tracking-[-0.03em] tabular-nums sm:text-[24px]">
                      <span className="mr-0.5 align-[0.7em] text-[11px] font-normal opacity-50">$</span>
                      {inteiro}
                      {centavos !== '00' && <span className="text-sm opacity-70 sm:text-base">,{centavos}</span>}
                    </span>
                    {cupom && (
                      <span
                        className={`mt-1.5 font-mono text-[9px] font-medium uppercase tracking-[0.2em] ${
                          escolhido ? 'text-esmeralda' : 'text-ceruleo'
                        }`}
                      >
                        cupom
                      </span>
                    )}
                  </button>
                );
              })}
          </div>
        </div>
          </>
        ) : (
          <>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm text-slate-700">
            Data da venda
            <input
              type="date"
              required
              max={hoje()}
              value={form.data}
              onChange={(e) => setForm({ ...form, data: e.target.value })}
              className={campo}
            />
          </label>
          <label className="block text-sm text-slate-700">
            Valor (US$)
            <input
              type="number"
              required
              min="0.01"
              step="0.01"
              inputMode="decimal"
              value={form.valor || ''}
              onChange={(e) => setForm({ ...form, valor: Number(e.target.value) })}
              className={campo}
            />
          </label>
        </div>
        <label className="block text-sm text-slate-700">
          Produto
          <select
            required
            value={form.produto}
            onChange={(e) => setForm({ ...form, produto: e.target.value })}
            className={campo}
          >
            <option value="">Selecione</option>
            {produtosInfoprodutos().map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
            {form.produto && !produtosInfoprodutos().includes(form.produto) && (
              <option value={form.produto}>{form.produto}</option>
            )}
          </select>
        </label>
          </>
        )}
        <label className="block text-sm text-slate-700">
          E-mail do lead
          <input
            type="email"
            required
            value={form.email_lead}
            onChange={(e) => setForm({ ...form, email_lead: e.target.value })}
            className={campo}
          />
        </label>
        <div className="flex gap-3">
          <button
            type="submit"
            disabled={processando}
            className="rounded-md bg-esmeralda px-4 py-2 text-sm font-medium text-white hover:bg-esmeralda-dark disabled:opacity-50"
          >
            {editando ? 'Salvar alteração' : 'Registrar venda'}
          </button>
          {editando && (
            <button
              type="button"
              onClick={() => {
                setEditando(null);
                setForm(vazio());
              }}
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Cancelar
            </button>
          )}
        </div>
      </form>

      <SeletorMes valor={mes} onMudar={setMes} max={mesAtual()} />

      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display font-semibold text-tinta">{tituloDoMes(mes)}</h2>
          <p className="text-sm text-slate-500">
            Confirmado: <span className="font-medium text-tinta">{moeda(totalConfirmado)}</span>
            {pendentes > 0 && ` · ${pendentes} aguardando`}
          </p>
        </div>
        {carregando ? (
          <p className="mt-3 text-sm text-slate-400">Carregando...</p>
        ) : doTipo.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">{upsell ? 'Nenhum upsell neste mês.' : 'Nenhuma venda neste mês.'}</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100">
            {doTipo.map((v) => (
              <li key={v.id} className="py-3 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-tinta">{v.produto}</p>
                    <p className="truncate text-xs text-slate-500">
                      {dataBr(v.data)}
                      {v.email_lead ? ` · ${v.email_lead}` : ''}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="tabular-nums text-tinta">{moeda(v.valor)}</p>
                    <span className={`mt-1 inline-block rounded px-1.5 py-0.5 text-[11px] ${etiqueta[v.status].classe}`}>
                      {etiqueta[v.status].texto}
                    </span>
                  </div>
                </div>
                {v.status === 'pendente' && (
                  <div className="mt-1 flex gap-4 text-xs">
                    <button onClick={() => comecarEdicao(v)} className="font-medium text-ceruleo hover:underline">
                      Editar
                    </button>
                    <button onClick={() => remover(v)} className="font-medium text-red-600 hover:underline">
                      Excluir
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
