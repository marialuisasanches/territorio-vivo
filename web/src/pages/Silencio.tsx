import { Suspense, lazy, useEffect, useState } from 'react'
import { CalendarClock, ChevronDown, Square, TriangleAlert, Volume2 } from 'lucide-react'
import { listarFamilias, type Familia } from '../api'
import { LIMITE_SILENCIO, emSilencio, falar, rotuloRua, ruasEmSilencio, textoDevolutiva, type Rua } from '../territorio'
import { Carregando, Curvas, Erro, SeloNivel } from '../ui'

// O mapa (Leaflet + limites dos bairros) só é baixado quando esta tela abre.
const MapaBairros = lazy(() => import('./MapaBairros'))

// Cores por estado (silêncio com prioridade alta, silêncio, visita recente), em fundo claro ou escuro.
const TONS = {
  claro: ['bg-alerta', 'bg-floresta', 'bg-salvia'],
  escuro: ['bg-[#EE8C76]', 'bg-marfim', 'bg-white/22'],
}

// Um segmento por família real da rua (ou do território).
function Segmentos({ familias, className = 'h-3', escuro = false }: { familias: Familia[]; className?: string; escuro?: boolean }) {
  const ordem = (f: Familia) => (emSilencio(f) ? (f.nivel === 'alto' ? 0 : 1) : 2)
  const lista = [...familias].sort((a, b) => ordem(a) - ordem(b))
  return (
    <div className={`flex gap-1 ${className}`} aria-hidden="true">
      {lista.map((f) => (
        <span
          key={f.id}
          className={`flex-1 rounded-full ${TONS[escuro ? 'escuro' : 'claro'][ordem(f)]}`}
        />
      ))}
    </div>
  )
}

function Legenda({ claro = false }: { claro?: boolean }) {
  const t = TONS[claro ? 'escuro' : 'claro']
  const itens = [
    [t[0], 'Em silêncio, prioridade alta'],
    [t[1], 'Em silêncio'],
    [t[2], 'Visita recente'],
  ]
  return (
    <ul className={`flex flex-wrap gap-x-4 gap-y-1 text-xs ${claro ? 'text-marfim/75' : 'text-tinta-suave'}`}>
      {itens.map(([cor, nome]) => (
        <li key={nome} className="flex items-center gap-1.5">
          <span className={`h-2 w-4 rounded-full ${cor}`} aria-hidden="true" />
          {nome}
        </li>
      ))}
    </ul>
  )
}

export default function Silencio({ aoVerBairro, bairro }: { aoVerBairro?: (bairro: string) => void; bairro?: string | null }) {
  const [familias, setFamilias] = useState<Familia[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [erroVoz, setErroVoz] = useState('')
  const [falando, setFalando] = useState(false)

  useEffect(() => {
    listarFamilias()
      .then(setFamilias)
      .catch((e) => setErro(e.message))
      .finally(() => setCarregando(false))
    return () => window.speechSynthesis?.cancel()
  }, [])

  if (erro) return <Erro texto={erro} />
  if (carregando) return <Carregando />

  const silenciosas = familias.filter(emSilencio)
  const ruas = ruasEmSilencio(familias)
  const altoRisco = silenciosas.filter((f) => f.nivel === 'alto').length
  const devolutiva = textoDevolutiva(familias)
  const porRua = new Map<string, Familia[]>()
  for (const f of familias) {
    const rua = rotuloRua(f)
    porRua.set(rua, [...(porRua.get(rua) ?? []), f])
  }

  function ouvir() {
    if (falando) {
      window.speechSynthesis.cancel()
      setFalando(false)
      return
    }
    if (falar(devolutiva, () => setFalando(false))) setFalando(true)
    else setErroVoz('Este navegador não tem síntese de voz. Leia o resumo logo abaixo do botão.')
  }

  return (
    <>
      {/* Destaque: indicadores e devolutiva falada */}
      <section aria-labelledby="t-silencio" className="relative isolate overflow-hidden rounded-[1.75rem] bg-floresta text-marfim">
        <Curvas className="absolute inset-0 -z-10 size-full text-salvia/40" />
        <div className="grid grid-cols-1 gap-6 p-5 sm:p-8 lg:grid-cols-[1.25fr_1fr] lg:gap-10 lg:p-10">
          <div>
            <h1 id="t-silencio" className="text-[1.75rem] leading-tight font-bold tracking-[-0.02em] sm:text-[2.25rem]">
              Zonas de Silêncio
            </h1>
            <p className="mt-2 max-w-md text-[0.95rem] leading-relaxed text-marfim/80">
              O mais perigoso não é o que está no sistema: é o que não aparece nos dados.
            </p>

            <div className="mt-7 flex items-end gap-3">
              <p className="num text-6xl leading-none font-bold tracking-[-0.04em] sm:text-7xl">{silenciosas.length}</p>
              <p className="pb-1 text-[0.95rem] leading-snug text-marfim/85">
                de <span className="num font-bold text-marfim">{familias.length}</span> famílias
                <br />
                sem visita há {LIMITE_SILENCIO}+ dias
              </p>
            </div>
            {familias.length > 0 && (
              <div className="mt-4 max-w-md space-y-2.5">
                <Segmentos familias={familias} className="h-2.5" escuro />
                <Legenda claro />
              </div>
            )}

            <dl className="mt-6 grid max-w-md grid-cols-2 gap-3">
              <div className="rounded-2xl bg-white/8 p-4 ring-1 ring-white/12">
                <dt className="sr-only">Famílias em silêncio com prioridade alta</dt>
                <dd className="flex items-center gap-2 text-3xl font-bold">
                  <span className="num">{altoRisco}</span>
                  {altoRisco > 0 && <TriangleAlert className="size-5 text-[#EE8C76]" aria-hidden="true" />}
                </dd>
                <dd className="mt-0.5 text-sm text-marfim/75">delas com prioridade alta</dd>
              </div>
              <div className="rounded-2xl bg-white/8 p-4 ring-1 ring-white/12">
                <dt className="sr-only">Ruas com famílias em silêncio</dt>
                <dd className="num text-3xl font-bold">{ruas.length}</dd>
                <dd className="mt-0.5 text-sm text-marfim/75">ruas com famílias em silêncio</dd>
              </div>
            </dl>
          </div>

          {/* Devolutiva falada */}
          <div className="self-end rounded-3xl bg-marfim p-5 text-tinta sm:p-6">
            <h2 className="text-lg font-bold text-floresta">Devolutiva falada</h2>
            <p className="mt-1 text-sm leading-relaxed text-tinta-suave">
              Um resumo em voz do território, para ouvir entre uma visita e outra.
            </p>
            <button
              onClick={ouvir}
              disabled={!familias.length}
              aria-pressed={falando}
              className={`mt-4 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl px-4 text-[0.95rem] leading-tight font-bold sm:gap-3 sm:px-5 sm:text-base transition-colors disabled:opacity-40 ${
                falando ? 'bg-floresta text-marfim' : 'bg-mostarda text-floresta-escuro hover:bg-[#C3633D]'
              }`}
            >
              {falando ? (
                <>
                  <span className="onda flex h-5 items-center gap-0.5" aria-hidden="true">
                    {[0, 1, 2, 3].map((i) => (
                      <span key={i} className="h-full w-1 rounded-full bg-mostarda" />
                    ))}
                  </span>
                  <Square className="size-4" fill="currentColor" aria-hidden="true" />
                  Parar
                </>
              ) : (
                <>
                  <Volume2 className="size-5" aria-hidden="true" />
                  Ouvir resumo para o ACS
                </>
              )}
            </button>
            {erroVoz && <p role="alert" className="mt-3 text-sm text-alerta">{erroVoz}</p>}
            <details className="group mt-4 border-t border-linha pt-3" open={!!erroVoz || undefined}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold text-floresta [&::-webkit-details-marker]:hidden">
                Ler o texto do resumo
                <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <p className="mt-2 text-sm leading-relaxed text-tinta-suave">{devolutiva}</p>
            </details>
          </div>
        </div>
      </section>

      <Suspense fallback={<Carregando texto="Carregando o mapa dos bairros…" />}>
        <MapaBairros familias={familias} aoVerBairro={aoVerBairro} inicial={bairro ?? null} />
      </Suspense>

      {/* Ruas */}
      <section aria-labelledby="t-ruas" className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="t-ruas" className="text-xl font-bold text-floresta">Onde o silêncio se concentra</h2>
            <p className="mt-1 text-sm text-tinta-suave">
              Ruas ordenadas pela proporção de famílias sem visita há {LIMITE_SILENCIO} dias ou mais.
            </p>
          </div>
          {ruas.length > 0 && <Legenda />}
        </div>

        <ol className="mt-5 space-y-4">
          {ruas.map((r, i) => (
            <CartaoRua key={r.rua} r={r} posicao={i + 1} familias={porRua.get(r.rua) ?? r.silenciosas} />
          ))}
        </ol>
        {ruas.length === 0 && (
          <p className="mt-5 rounded-2xl bg-white p-6 text-sm text-tinta-suave ring-1 ring-linha">
            Nenhuma família em silêncio. Todas tiveram visita nos últimos {LIMITE_SILENCIO} dias.
          </p>
        )}
      </section>
    </>
  )
}

function CartaoRua({ r, posicao, familias }: { r: Rua; posicao: number; familias: Familia[] }) {
  const pct = Math.round((r.silenciosas.length / r.total) * 100)
  const destaque = posicao === 1
  return (
    <li className={`rounded-3xl bg-white shadow-cartao p-5 sm:p-6 ${destaque ? 'ring-2 ring-floresta' : 'ring-1 ring-linha'}`}>
      <div className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] md:gap-8">
        <div>
          <div className="flex items-start gap-3">
            <span
              className={`num flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                destaque ? 'bg-floresta text-marfim' : 'bg-salvia text-floresta'
              }`}
              aria-label={`${posicao}ª rua mais silenciosa`}
            >
              {posicao}
            </span>
            <h3 className="pt-0.5 text-lg leading-snug font-bold">{r.rua}</h3>
          </div>
          <p className="mt-4 flex items-baseline gap-2">
            <span className="num text-4xl font-bold tracking-[-0.03em] text-floresta">{pct}%</span>
            <span className="text-sm text-tinta-suave">
              <span className="num font-semibold text-tinta">{r.silenciosas.length} de {r.total}</span> famílias sem visita recente
            </span>
          </p>
          <Segmentos familias={familias} className="mt-3 h-3" />
          <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
            <div className="rounded-xl bg-marfim px-3 py-2">
              <dt className="text-xs text-tinta-suave">Maior silêncio</dt>
              <dd className="num font-bold">{r.maiorSilencio} dias</dd>
            </div>
            <div className={`rounded-xl px-3 py-2 ${r.altoRisco ? 'bg-alerta-claro text-alerta' : 'bg-marfim'}`}>
              <dt className={`text-xs ${r.altoRisco ? '' : 'text-tinta-suave'}`}>Prioridade alta</dt>
              <dd className="num font-bold">{r.altoRisco}</dd>
            </div>
          </dl>
        </div>

        <ul className="divide-y divide-linha md:border-l md:border-linha md:pl-8">
          {r.silenciosas.map((f) => {
            const motivos = f.motivos.filter((m) => !m.startsWith('Sem visita'))
            return (
              <li key={f.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0 flex-1 basis-56">
                  <p className="font-semibold">
                    {f.nome_ficticio}
                    {f.idade ? <span className="font-medium text-tinta-suave">, {f.idade}</span> : null}
                  </p>
                  {motivos.length > 0 && (
                    <ul className="mt-1.5 flex flex-wrap gap-1.5">
                      {motivos.map((m) => (
                        <li key={m} className="rounded-lg bg-salvia-claro px-2 py-0.5 text-xs text-floresta">
                          {m}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <SeloNivel nivel={f.nivel} curto />
                  <span className="num inline-flex items-center gap-1 rounded-full bg-floresta px-2.5 py-1 text-xs font-bold text-marfim">
                    <CalendarClock className="size-3.5" aria-hidden="true" />
                    {f.dias_sem_visita} dias
                  </span>
                </div>
              </li>
            )
          })}
        </ul>
      </div>
    </li>
  )
}
