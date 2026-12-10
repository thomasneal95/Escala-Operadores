import { useState, type FormEvent } from 'react';
import { useAuth } from '../features/auth/AuthContext';

// Motivo devolvido pelo Supabase Auth → mensagem para quem está entrando.
function mensagemDeErro(codigo: string) {
  switch (codigo) {
    case 'invalid_credentials':
      return 'E-mail ou senha incorretos.';
    case 'user_banned':
      return 'Seu acesso está bloqueado. Fale com o administrador.';
    case 'email_not_confirmed':
      return 'Seu e-mail ainda não foi confirmado. Fale com o administrador.';
    case 'over_request_rate_limit':
    case 'over_email_send_rate_limit':
      return 'Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.';
    case 'sem_conexao':
      return 'Sem conexão com o servidor. Verifique a internet e tente de novo.';
    default:
      return `Não foi possível entrar (${codigo}). Fale com o administrador.`;
  }
}

// Eclipse: disco escuro com um anel de luz girando e um texto em volta.
// É a peça central da identidade visual (fica atrás do formulário).
function Eclipse() {
  return (
    <div
      className="pointer-events-none absolute left-1/2 top-1/2 aspect-square w-[min(860px,135vmin)] -translate-x-1/2 -translate-y-1/2"
      aria-hidden
    >
      {/* Brilho difuso girando */}
      <div
        className="eclipse-giro absolute inset-[6%] rounded-full opacity-60 blur-[70px]"
        style={{
          background:
            'conic-gradient(from 0deg, transparent 0deg, transparent 200deg, var(--color-esmeralda) 280deg, var(--color-ceruleo) 318deg, transparent 350deg)',
        }}
      />
      {/* Anel fino de luz */}
      <div
        className="eclipse-giro eclipse-anel absolute inset-0 rounded-full"
        style={{
          background:
            'conic-gradient(from 0deg, transparent 0deg, transparent 180deg, rgb(52 232 160 / 0.2) 240deg, var(--color-esmeralda) 300deg, #ffffff 330deg, transparent 336deg)',
        }}
      />
      <div className="absolute inset-0 rounded-full border border-white/[0.06]" />
      {/* Disco */}
      <div
        className="absolute inset-[15%] rounded-full border border-white/[0.06]"
        style={{ background: 'radial-gradient(circle at 50% 120%, #0A1A16 0%, #020306 62%)' }}
      />
      {/* Texto em volta */}
      <svg viewBox="0 0 100 100" className="eclipse-giro-lento absolute inset-0 h-full w-full overflow-visible">
        <defs>
          <path id="eclipse-trilha" d="M50,50 m-41.5,0 a41.5,41.5 0 1,1 83,0 a41.5,41.5 0 1,1 -83,0" />
        </defs>
        <text fontFamily="JetBrains Mono, monospace" fontSize="1.45" letterSpacing="0.85" fill="rgb(232 238 246 / 0.34)">
          <textPath href="#eclipse-trilha">
            BEM-VINDO(A) DE VOLTA ✦ JORNADA 360 ✦ ESCALA ✦ TROCAS ✦ GANHOS ✦ INFOPRODUTOS ✦ QUALIDADE ✦ BEM-VINDO(A) DE VOLTA ✦ JORNADA 360 ✦
          </textPath>
        </text>
      </svg>
    </div>
  );
}

export function LoginPage() {
  const { entrar } = useAuth();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setErro(null);
    setEnviando(true);

    const { erro: erroLogin } = await entrar(email, senha);

    setEnviando(false);

    if (erroLogin) {
      setErro(mensagemDeErro(erroLogin));
    }
  }

  const classeCampo =
    'h-12 w-full rounded-full border border-white/10 bg-vacuo/80 pl-11 pr-4 text-[15px] text-tinta placeholder:text-slate-400';

  return (
    <div className="fundo-app relative flex min-h-screen items-center justify-center overflow-hidden p-5">
      <Eclipse />

      {/* Marcações nos cantos */}
      <div className="animate-fade-in absolute left-6 top-6 flex items-center gap-3 topo-seguro sm:left-10 sm:top-9">
        <img src="/favicon.svg" alt="" className="h-7 w-7" />
        <span className="font-mono text-[11px] uppercase tracking-[0.28em] text-slate-400">Jornada 360</span>
      </div>
      <p className="absolute bottom-6 left-6 hidden max-w-sm font-titulo text-3xl font-extralight leading-[1.05] tracking-[-0.05em] text-tinta/90 lg:block xl:bottom-10 xl:left-10 xl:text-[40px]">
        Sua escala,
        <br />
        seus <span className="italic text-transparent [-webkit-text-stroke:1px_var(--color-esmeralda)]">ganhos.</span>
      </p>
      <p className="absolute bottom-6 right-6 hidden font-mono text-[10px] uppercase tracking-[0.24em] text-slate-500 sm:block xl:bottom-10 xl:right-10">
        © {new Date().getFullYear()} Jornada 360
      </p>

      {/* Formulário, dentro do disco do eclipse */}
      <div className="animate-fade-in-up relative z-10 w-full max-w-[340px]">
          <div className="relative text-center">
            <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-esmeralda">Acesso</p>
            <h1 className="mt-3 font-titulo text-[26px] font-light tracking-[-0.04em] text-tinta">
              Acesse sua conta
            </h1>
            <p className="mt-1.5 text-sm text-slate-400">Entre com seu e-mail e senha.</p>

            <form onSubmit={handleSubmit} className="mt-7 space-y-4 text-left">
              <div>
                <label htmlFor="email" className="pl-4 font-mono text-[10px] uppercase tracking-[0.22em] text-slate-400">
                  E-mail
                </label>
                <div className="relative mt-1.5">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400">
                    <rect x="3" y="5" width="18" height="14" rx="2.5" />
                    <path d="m4 7 8 6 8-6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <input
                    id="email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={classeCampo}
                    placeholder="voce@empresa.com"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="senha" className="pl-4 font-mono text-[10px] uppercase tracking-[0.22em] text-slate-400">
                  Senha
                </label>
                <div className="relative mt-1.5">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400">
                    <rect x="5" y="10.5" width="14" height="9.5" rx="2" />
                    <path d="M8 10.5V7a4 4 0 0 1 8 0v3.5" strokeLinecap="round" />
                  </svg>
                  <input
                    id="senha"
                    type={mostrarSenha ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={senha}
                    onChange={(e) => setSenha(e.target.value)}
                    className={`${classeCampo} pr-12`}
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setMostrarSenha((atual) => !atual)}
                    className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 transition hover:bg-white/[0.06] hover:text-tinta"
                    aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
                  >
                    {mostrarSenha ? (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-[18px] w-[18px]">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M3 3l18 18M10.58 10.58a2 2 0 002.83 2.83M9.88 4.24A9.77 9.77 0 0112 4c5 0 9 4 10 8-.31 1.06-.82 2.07-1.5 3M6.1 6.1C3.9 7.5 2.3 9.6 2 12c1 4 5 8 10 8 1.13 0 2.22-.18 3.24-.52"
                        />
                      </svg>
                    ) : (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-[18px] w-[18px]">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M2 12c1-4 5-8 10-8s9 4 10 8c-1 4-5 8-10 8s-9-4-10-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              {erro && (
                <p className="animate-fade-in flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="mt-0.5 h-4 w-4 shrink-0">
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 7.5v5M12 16h.01" strokeLinecap="round" />
                  </svg>
                  {erro}
                </p>
              )}

              <button
                type="submit"
                disabled={enviando}
                className="group/botao relative !mt-6 flex h-12 w-full items-center justify-center gap-2 overflow-hidden rounded-full bg-esmeralda font-semibold text-white shadow-[0_10px_40px_-10px_rgb(52_232_160/0.7)] transition hover:bg-esmeralda-dark disabled:cursor-not-allowed disabled:opacity-70"
              >
                {enviando ? (
                  <>
                    <span className="animate-orbita h-4 w-4 rounded-full border-2 border-vacuo/30 border-t-vacuo" />
                    Entrando...
                  </>
                ) : (
                  <>
                    Entrar
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4 transition-transform duration-300 group-hover/botao:translate-x-1">
                      <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </>
                )}
              </button>
            </form>

            <p className="mt-6 text-center text-xs text-slate-500">
              Esqueceu sua senha? Fale com o administrador da sua equipe.
            </p>
          </div>
      </div>
    </div>
  );
}
