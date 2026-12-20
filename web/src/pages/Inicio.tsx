// Início: visão do dia do território em uma tela. Tudo vem dos dados das famílias (nada inventado):
// números do território, próximas visitas do roteiro, mapa por bairro, assistente, cobertura e situação.
import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {
  ArrowRight,
  Bot,
  CalendarCheck,
  CalendarDays,
  ChevronRight,
  HeartPulse,
  MapPin,
  MapPinned,
  Pill,
  Route,
  SendHorizontal,
  TrendingUp,
  UsersRound,
  Waves,
} from 'lucide-react'
import { listarFamilias, type Familia } from '../api'
import { cobertura, evolucaoCobertura, hojeDoServidor, visitasNoPeriodo, type PontoCobertura } from '../acompanhamento'
import { COR_CLASSE, indicadoresPorBairro, type Classe } from '../mapaBairros'
import { organizar, selecionar, useRoteiro, visitaFeita } from '../roteiro'
import { emSilencio } from '../territorio'
import { irPara } from '../rotas'
import { dataCurta, textoDias } from '../formato'
import { Carregando, Erro, Paisagem, SeloNivel } from '../ui'

// Pergunta escolhida aqui e respondida na tela do Assistente.
export const CHAVE_PERGUNTA = 'tv-pergunta-pendente'
function perguntarNoAssistente(p: string) {
  if (!p.trim()) return
  sessionStorage.setItem(CHAVE_PERGUNTA, p.trim())
  irPara({ tela: 'assistente' })
}

const pct = (x: number) => `${Math.round(x * 100)}%`
const cartao = 'rounded-3xl bg-white p-5 shadow-cartao ring-1 ring-linha sm:p-6'

function dataPorExtenso(iso: string) {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00Z`)
  return new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(d)
}

export default function Inicio({ aoAbrirFamilia }: { aoAbrirFamilia: (id: number) => void }) {
  const [familias, setFamilias] = useState<Familia[] | null>(null)
  const [erro, setErro] = useState('')

  useEffect(() => {
    listarFamilias()
      .then(setFamilias)
      .catch((e) => setErro(e instanceof Error ? e.message : 'Não foi possível carregar as famílias.'))
  }, [])

  return (
    <>
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3 sm:mb-6">
        <div>
          <h1 className="text-[1.6rem] leading-tight font-extrabold tracking-[-0.025em] text-floresta sm:text-[2rem]">
            Olá!
          </h1>
          <p className="mt-0.5 text-[0.95rem] text-tinta-suave">Boas-vindas ao Território Vivo. Veja como está o território hoje.</p>
        </div>
        {familias && familias.length > 0 && (
          <p className="flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-floresta shadow-cartao ring-1 ring-linha">
            <CalendarDays className="size-4 text-verde" aria-hidden="true" />
            <span className="first-letter:uppercase">{dataPorExtenso(hojeDoServidor(familias))}</span>
          </p>
        )}
      </header>

      {erro && <Erro texto={erro} />}
      {!erro && !familias && <Carregando />}
      {familias && <Conteudo familias={familias} aoAbrirFamilia={aoAbrirFamilia} />}
    </>
  )
}

function Conteudo({ familias, aoAbrirFamilia }: { familias: Familia[]; aoAbrirFamilia: (id: number) => void }) {
  const dados = useMemo(() => {
    const bairros = new Set(familias.map((f) => f.bairro).filter(Boolean)).size
    return {
      bairros,
      semana: visitasNoPeriodo(familias, 7),
      alta: familias.filter((f) => f.nivel === 'alto').length,
      silencio: familias.filter(emSilencio).length,
      cob: cobertura(familias, 30),
      evolucao: evolucaoCobertura(familias),
    }
  }, [familias])

  return (
    <>
      {/* Números do território */}
      <dl className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Numero Icone={UsersRound} valor={familias.length} rotulo="Famílias no território" nota={`em ${dados.bairros} bairros`} />
        <Numero
          Icone={CalendarCheck}
          valor={dados.semana.visitas}
          rotulo="Visitas nos últimos 7 dias"
          nota={dados.semana.exato ? undefined : 'conta só a última visita'}
        />
        <Numero Icone={HeartPulse} valor={dados.alta} rotulo="Com prioridade alta" nota="regras transparentes" />
        <button
          onClick={() => irPara({ tela: 'silencio', bairro: null })}
          className="group flex items-center gap-3 rounded-3xl bg-gradient-to-br from-salvia to-salvia-claro p-4 text-left shadow-cartao ring-1 ring-bemestar/50 transition-colors hover:ring-verde/50 sm:p-5"
        >
          <span className="hidden size-11 shrink-0 items-center justify-center rounded-2xl bg-white/70 text-floresta sm:flex" aria-hidden="true">
            <MapPin className="size-5.5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="num block text-[1.75rem] leading-none font-extrabold text-floresta">{dados.silencio}</span>
            <span className="mt-1 block text-sm leading-snug font-semibold text-floresta/85">Em silêncio</span>
            <span className="block text-xs text-floresta/70">30+ dias sem visita</span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-floresta transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </button>
      </dl>

      {/* Blocos: no celular, a ordem segue o que o ACS usa primeiro */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <MiniMapa familias={familias} className="order-3 lg:order-none lg:col-span-5" />
        <ProximasVisitas familias={familias} aoAbrirFamilia={aoAbrirFamilia} className="order-1 lg:order-none lg:col-span-4" />
        <AssistenteResumo className="order-2 lg:order-none lg:col-span-3" />
        <Evolucao pontos={dados.evolucao} className="order-5 lg:order-none lg:col-span-5" />
        <Situacao cob={dados.cob} className="order-4 lg:order-none lg:col-span-4" />
        <BannerRelatorio className="order-6 lg:order-none lg:col-span-3" />
      </div>
    </>
  )
}

function Numero({ Icone, valor, rotulo, nota }: { Icone: typeof UsersRound; valor: number; rotulo: string; nota?: string }) {
  return (
    <div className="flex items-center gap-3 rounded-3xl bg-white p-4 shadow-cartao ring-1 ring-linha sm:p-5">
      <span className="hidden size-11 shrink-0 items-center justify-center rounded-2xl bg-salvia text-floresta sm:flex" aria-hidden="true">
        <Icone className="size-5.5" />
      </span>
      <div className="flex min-w-0 flex-col-reverse">
        <dt className="mt-1 text-sm leading-snug font-semibold text-tinta-suave">
          {rotulo}
          {nota && <span className="block text-xs font-normal">{nota}</span>}
        </dt>
        <dd className="num text-[1.75rem] leading-none font-extrabold text-floresta">{valor}</dd>
      </div>
    </div>
  )
}

function TituloBloco({ id, Icone, titulo, acao }: { id: string; Icone: typeof UsersRound; titulo: string; acao?: { rotulo: string; ir: () => void } }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 id={id} className="flex items-center gap-2 text-[1.05rem] font-bold text-floresta">
        <Icone className="size-5 text-verde" aria-hidden="true" />
        {titulo}
      </h2>
      {acao && (
        <button
          onClick={acao.ir}
          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-salvia-claro px-3 py-1.5 text-xs font-bold text-floresta hover:bg-salvia"
        >
          {acao.rotulo}
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  )
}

// ---------------------------------------------------------------- próximas visitas
function ProximasVisitas({ familias, aoAbrirFamilia, className = '' }: { familias: Familia[]; aoAbrirFamilia: (id: number) => void; className?: string }) {
  const roteiro = useRoteiro()
  const porId = useMemo(() => new Map(familias.map((f) => [f.id, f])), [familias])

  const doRoteiro = roteiro
    ? roteiro.ids.map((id) => porId.get(id)).filter((f): f is Familia => !!f && !visitaFeita(roteiro, f))
    : []
  const sugestao = doRoteiro.length === 0
  const lista = (sugestao ? organizar(selecionar(familias, { bairro: null, rua: null, situacao: 'pendentes' })) : doRoteiro).slice(0, 3)
  const restantes = sugestao ? 0 : doRoteiro.length - lista.length

  return (
    <section aria-labelledby="t-proximas" className={`relative flex flex-col overflow-hidden ${cartao} ${className}`}>
      <TituloBloco id="t-proximas" Icone={CalendarCheck} titulo="Próximas visitas" acao={{ rotulo: sugestao ? 'Montar roteiro' : 'Ver roteiro', ir: () => irPara({ tela: 'rota' }) }} />
      <p className="-mt-2 mb-3 text-xs text-tinta-suave">
        {sugestao ? 'Sugestão: quem mais precisa de acompanhamento, na ordem da rota.' : `Do seu roteiro salvo${restantes > 0 ? ` (mais ${restantes} depois destas)` : ''}.`}
      </p>
      {lista.length === 0 ? (
        <p className="rounded-2xl bg-salvia-claro p-4 text-sm text-floresta">Nenhuma visita pendente agora. Bom trabalho!</p>
      ) : (
        <ol className="relative space-y-2">
          <span className="absolute top-5 bottom-5 left-[0.95rem] w-px bg-linha" aria-hidden="true" />
          {lista.map((f, i) => (
            <li key={f.id}>
              <button
                onClick={() => aoAbrirFamilia(f.id)}
                className={`group relative flex w-full items-center gap-3 rounded-2xl p-2.5 text-left transition-colors ${i === 0 ? 'bg-salvia-claro' : 'hover:bg-marfim'}`}
              >
                <span
                  className={`num z-10 flex size-[1.4rem] shrink-0 items-center justify-center rounded-full text-[0.7rem] font-bold ring-4 ${
                    i === 0 ? 'bg-floresta text-marfim ring-salvia-claro' : 'bg-white text-floresta ring-white outline-1 outline-linha'
                  }`}
                >
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className={`font-bold ${i === 0 ? 'text-verde' : 'text-tinta'}`}>{f.nome_ficticio}</span>
                    {f.nivel === 'alto' && <SeloNivel nivel={f.nivel} curto />}
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-tinta-suave">
                    {[f.rua, f.bairro].filter(Boolean).join(', ') || 'Endereço não informado'} · sem visita {textoDias(f.dias_sem_visita)}
                  </span>
                </span>
                <ChevronRight className="size-4.5 shrink-0 text-tinta-suave group-hover:text-floresta" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ol>
      )}
      <Paisagem className="pointer-events-none mt-auto -mx-5 -mb-5 h-16 w-[calc(100%+2.5rem)] max-w-none pt-3 sm:-mx-6 sm:-mb-6 sm:w-[calc(100%+3rem)]" />
    </section>
  )
}

// ---------------------------------------------------------------- assistente
const SUGESTOES = [
  { p: 'Quais famílias precisam de retorno?', Icone: UsersRound },
  { p: 'Monte uma rota para as famílias prioritárias.', Icone: Route },
  { p: 'Qual bairro concentra mais pendências?', Icone: MapPin },
  { p: 'Quais famílias estão com medicamentos em falta?', Icone: Pill },
]

function AssistenteResumo({ className = '' }: { className?: string }) {
  const [texto, setTexto] = useState('')
  return (
    <section aria-labelledby="t-assist" className={`flex flex-col bg-gradient-to-b from-white to-salvia-claro ${cartao} ${className}`}>
      <h2 id="t-assist" className="mb-4 flex items-center gap-2 text-[1.05rem] font-bold text-floresta">
        <Bot className="size-5 text-verde" aria-hidden="true" />
        Assistente do Território
      </h2>
      <div className="flex gap-2.5">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-floresta text-marfim" aria-hidden="true">
          <Bot className="size-4.5" />
        </span>
        <p className="rounded-2xl rounded-tl-md bg-white px-3.5 py-2.5 text-sm font-semibold text-floresta shadow-cartao">Olá! Como posso ajudar hoje?</p>
      </div>
      <ul className="mt-3 space-y-2">
        {SUGESTOES.map(({ p, Icone }) => (
          <li key={p}>
            <button
              onClick={() => perguntarNoAssistente(p)}
              className="flex w-full items-center gap-2.5 rounded-2xl bg-white px-3 py-2.5 text-left text-[0.82rem] leading-snug font-semibold text-floresta ring-1 ring-linha hover:ring-verde/50"
            >
              <Icone className="size-4 shrink-0 text-verde" aria-hidden="true" />
              {p}
            </button>
          </li>
        ))}
      </ul>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          perguntarNoAssistente(texto)
        }}
        className="mt-auto flex gap-2 pt-3"
      >
        <label htmlFor="pergunta-inicio" className="sr-only">
          Sua pergunta ao assistente
        </label>
        <input
          id="pergunta-inicio"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          maxLength={300}
          autoComplete="off"
          placeholder="Digite sua pergunta…"
          className="min-h-11 min-w-0 flex-1 rounded-full bg-white px-4 text-sm ring-1 ring-linha focus:outline-2 focus:outline-verde"
        />
        <button
          type="submit"
          disabled={!texto.trim()}
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-floresta text-marfim hover:bg-verde disabled:opacity-50"
          aria-label="Perguntar"
        >
          <SendHorizontal className="size-4.5" aria-hidden="true" />
        </button>
      </form>
    </section>
  )
}

// ---------------------------------------------------------------- mapa resumido
const LEGENDA: { classe: Classe; rotulo: string }[] = [
  { classe: 'baixa', rotulo: 'Menos de 25% sem visita' },
  { classe: 'moderada', rotulo: '25% a 50%' },
  { classe: 'alta', rotulo: 'Mais de 50%' },
  { classe: 'insuficiente', rotulo: 'Poucas famílias' },
]

function MiniMapa({ familias, className = '' }: { familias: Familia[]; className?: string }) {
  const el = useRef<HTMLDivElement>(null)
  const [erroMapa, setErroMapa] = useState('')
  const indicadores = useMemo(() => indicadoresPorBairro(familias, '30'), [familias])

  useEffect(() => {
    if (!el.current) return
    const mapa = L.map(el.current, { scrollWheelZoom: false, dragging: !L.Browser.mobile, zoomSnap: 0.25, attributionControl: true })
    mapa.fitBounds([[-23.083, -43.796], [-22.746, -43.099]])
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> | <a href="https://www.data.rio/">IPP</a>',
    }).addTo(mapa)
    let cancelado = false
    fetch('./bairros-rio.geojson')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((geo) => {
        if (cancelado) return
        const comDados = L.featureGroup()
        L.geoJSON(geo, {
          style: (ft) => {
            const ind = indicadores.get(ft?.properties.nome)
            if (!ind) return { color: '#75847E', weight: 0.3, fillOpacity: 0, opacity: 0.35 }
            return { color: '#FFFFFF', weight: 1, fillColor: COR_CLASSE[ind.classe], fillOpacity: ind.classe === 'insuficiente' ? 0.4 : 0.7 }
          },
          onEachFeature: (ft, layer) => {
            const nome: string = ft.properties.nome
            const ind = indicadores.get(nome)
            if (!ind) return
            comDados.addLayer(layer)
            layer.bindTooltip(
              ind.suficiente ? `${nome}: ${ind.semVisita30} de ${ind.total} sem visita há 30+ dias` : `${nome}: menos de 5 famílias`,
              { sticky: true, direction: 'top', className: 'tooltip-bairro' },
            )
            layer.on('click', () => irPara({ tela: 'silencio', bairro: nome }))
          },
        }).addTo(mapa)
        mapa.invalidateSize()
        if (comDados.getLayers().length) mapa.fitBounds(comDados.getBounds(), { padding: [12, 12] })
      })
      .catch(() => setErroMapa('Não foi possível carregar o mapa dos bairros.'))
    return () => {
      cancelado = true
      mapa.remove()
    }
  }, [indicadores])

  return (
    <section aria-labelledby="t-mapa-inicio" className={`flex flex-col ${cartao} ${className}`}>
      <TituloBloco id="t-mapa-inicio" Icone={MapPinned} titulo="Seu território" acao={{ rotulo: 'Ver mapa completo', ir: () => irPara({ tela: 'silencio', bairro: null }) }} />
      <div className="relative isolate flex-1 overflow-hidden rounded-2xl ring-1 ring-linha">
        <div
          ref={el}
          className="mapa-territorio h-72 w-full bg-salvia-claro lg:h-full lg:min-h-[18rem]"
          role="region"
          aria-label="Mapa dos bairros com a proporção de famílias sem visita há 30 dias ou mais. Os números estão na tela Zonas de Silêncio."
        />
        <ul className="pointer-events-none absolute top-2 right-2 z-[500] space-y-0.5 rounded-xl bg-white/90 px-2 py-1.5 text-[0.62rem] font-semibold text-tinta shadow-cartao sm:space-y-1 sm:px-2.5 sm:py-2 sm:text-[0.68rem]">
          {LEGENDA.map((l) => (
            <li key={l.classe} className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-[3px]" style={{ background: COR_CLASSE[l.classe] }} aria-hidden="true" />
              {l.rotulo}
            </li>
          ))}
        </ul>
        {erroMapa && <p role="alert" className="absolute inset-x-2 top-2 z-[500] rounded-xl bg-alerta-claro p-2 text-xs text-alerta">{erroMapa}</p>}
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- cobertura semana a semana (linha)
function Evolucao({ pontos, className = '' }: { pontos: PontoCobertura[] | null; className?: string }) {
  const caixa = useRef<HTMLDivElement>(null)
  const [larg, setLarg] = useState(320)
  const [foco, setFoco] = useState<number | null>(null)

  useEffect(() => {
    if (!caixa.current) return
    const ro = new ResizeObserver(([e]) => setLarg(Math.max(240, e.contentRect.width)))
    ro.observe(caixa.current)
    return () => ro.disconnect()
  }, [])

  const A = 170
  const m = { t: 14, r: 14, b: 24, l: 34 }
  const w = larg - m.l - m.r
  const h = A - m.t - m.b
  const n = pontos?.length ?? 0
  const x = (i: number) => m.l + (n > 1 ? (i / (n - 1)) * w : w / 2)
  const y = (p: number) => m.t + (1 - p) * h
  const linha = pontos?.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.proporcao).toFixed(1)}`).join('') ?? ''
  const area = pontos && n ? `${linha}L${x(n - 1)},${y(0)}L${x(0)},${y(0)}Z` : ''
  const passo = larg < 420 ? 2 : 1 // no celular, rótulo de data a cada duas semanas
  const ultimo = pontos?.[n - 1]

  function mover(clienteX: number) {
    if (!caixa.current || !n) return
    const r = caixa.current.getBoundingClientRect()
    const i = Math.round(((clienteX - r.left - m.l) / w) * (n - 1))
    setFoco(Math.min(n - 1, Math.max(0, i)))
  }

  return (
    <section aria-labelledby="t-evol" className={`${cartao} ${className}`}>
      <TituloBloco id="t-evol" Icone={TrendingUp} titulo="Cobertura de visitas" />
      <p className="-mt-2 text-xs text-tinta-suave">Famílias visitadas nos últimos 30 dias, semana a semana.</p>
      {!pontos ? (
        <p className="mt-4 rounded-2xl bg-marfim p-4 text-sm text-tinta-suave">O histórico de visitas ainda não está disponível no banco.</p>
      ) : (
        <>
          <div
            ref={caixa}
            className="relative mt-3 touch-pan-y"
            onPointerMove={(e) => mover(e.clientX)}
            onPointerDown={(e) => mover(e.clientX)}
            onPointerLeave={() => setFoco(null)}
          >
            <svg width={larg} height={A} className="block" role="img" aria-label={`Cobertura de 30 dias: de ${pct(pontos[0].proporcao)} em ${dataCurta(pontos[0].ate)} para ${pct(ultimo!.proporcao)} em ${dataCurta(ultimo!.ate)}. Tabela abaixo.`}>
              <defs>
                <linearGradient id="g-area" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#2F7D5B" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#2F7D5B" stopOpacity="0" />
                </linearGradient>
              </defs>
              {[0, 0.25, 0.5, 0.75, 1].map((t) => (
                <g key={t}>
                  <line x1={m.l} x2={larg - m.r} y1={y(t)} y2={y(t)} stroke="#DEDED6" strokeWidth="1" />
                  <text x={m.l - 8} y={y(t)} dy="0.32em" textAnchor="end" className="num fill-tinta-suave text-[10px]">
                    {t * 100}%
                  </text>
                </g>
              ))}
              {pontos.map((p, i) =>
                i % passo === (n - 1) % passo ? (
                  <text key={p.ate} x={x(i)} y={A - 6} textAnchor="middle" className="num fill-tinta-suave text-[10px]">
                    {dataCurta(p.ate)}
                  </text>
                ) : null,
              )}
              <path d={area} fill="url(#g-area)" />
              <path d={linha} fill="none" stroke="#2F7D5B" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
              {foco !== null && <line x1={x(foco)} x2={x(foco)} y1={m.t} y2={y(0)} stroke="#566A62" strokeWidth="1" strokeDasharray="3 3" />}
              {pontos.map((p, i) => (
                <circle key={p.ate} cx={x(i)} cy={y(p.proporcao)} r={foco === i ? 5 : 4} fill="#2F7D5B" stroke="#fff" strokeWidth="2" />
              ))}
              {foco === null && (
                <text x={x(n - 1)} y={y(ultimo!.proporcao) - 10} textAnchor="end" className="num fill-floresta text-[12px] font-bold">
                  {pct(ultimo!.proporcao)}
                </text>
              )}
            </svg>
            {foco !== null && (
              <div
                className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-xl bg-floresta px-2.5 py-1.5 text-xs whitespace-nowrap text-marfim shadow-flutuante"
                style={{ left: Math.min(larg - 70, Math.max(70, x(foco))) }}
                role="status"
              >
                <span className="font-bold">Até {dataCurta(pontos[foco].ate)}: {pct(pontos[foco].proporcao)}</span>
                <span className="block text-marfim/75">{pontos[foco].cobertas} de {pontos[foco].total} famílias</span>
              </div>
            )}
          </div>
          <details className="mt-1 text-xs text-tinta-suave">
            <summary className="cursor-pointer font-semibold text-floresta">Ver como tabela</summary>
            <table className="mt-1.5 w-full text-left">
              <thead>
                <tr>
                  <th scope="col" className="py-0.5 font-semibold">Semana até</th>
                  <th scope="col" className="py-0.5 text-right font-semibold">Visitadas em 30 dias</th>
                  <th scope="col" className="py-0.5 text-right font-semibold">Cobertura</th>
                </tr>
              </thead>
              <tbody>
                {pontos.map((p) => (
                  <tr key={p.ate}>
                    <td className="num py-0.5">{dataCurta(p.ate)}</td>
                    <td className="num py-0.5 text-right">{p.cobertas} de {p.total}</td>
                    <td className="num py-0.5 text-right">{pct(p.proporcao)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}
    </section>
  )
}

// ---------------------------------------------------------------- situação (anel de progresso)
function Situacao({ cob, className = '' }: { cob: ReturnType<typeof cobertura>; className?: string }) {
  const r = 46
  const c = 2 * Math.PI * r
  return (
    <section aria-labelledby="t-situacao" className={`${cartao} ${className}`}>
      <TituloBloco id="t-situacao" Icone={Waves} titulo="Situação do território" />
      <div className="flex items-center gap-5">
        <div className="relative size-28 shrink-0 sm:size-32">
          <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden="true">
            <circle cx="60" cy="60" r={r} fill="none" stroke="#DEDED6" strokeWidth="13" />
            <circle cx="60" cy="60" r={r} fill="none" stroke="#2F7D5B" strokeWidth="13" strokeLinecap="round" strokeDasharray={`${c * cob.proporcao} ${c}`} />
          </svg>
          <p className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="num text-[1.6rem] leading-none font-extrabold text-floresta">{pct(cob.proporcao)}</span>
            <span className="mt-0.5 text-[0.65rem] font-semibold text-tinta-suave">acompanhadas</span>
          </p>
        </div>
        <dl className="min-w-0 space-y-3 text-sm">
          <div className="flex gap-2">
            <span className="mt-1 size-2.5 shrink-0 rounded-full bg-verde" aria-hidden="true" />
            <div className="flex flex-col-reverse">
              <dt className="text-xs text-tinta-suave">visitadas nos últimos 30 dias</dt>
              <dd className="font-bold text-tinta"><span className="num">{cob.visitadas}</span> famílias acompanhadas</dd>
            </div>
          </div>
          <div className="flex gap-2">
            <span className="mt-1 size-2.5 shrink-0 rounded-full bg-linha ring-1 ring-tinta-suave/30" aria-hidden="true" />
            <div className="flex flex-col-reverse">
              <dt className="text-xs text-tinta-suave">sem visita há 30 dias ou mais</dt>
              <dd className="font-bold text-tinta"><span className="num">{cob.pendentes}</span> famílias pendentes</dd>
            </div>
          </div>
          <button onClick={() => irPara({ tela: 'painel', bairro: null })} className="inline-flex items-center gap-1 text-xs font-bold text-verde hover:text-floresta">
            Ver busca ativa <ArrowRight className="size-3.5" aria-hidden="true" />
          </button>
        </dl>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- relatório
function BannerRelatorio({ className = '' }: { className?: string }) {
  return (
    <section className={`relative flex min-h-52 flex-col overflow-hidden rounded-3xl bg-gradient-to-br from-salvia via-salvia-claro to-white p-5 shadow-cartao ring-1 ring-bemestar/40 sm:p-6 ${className}`}>
      <div className="relative z-10 max-w-[16rem]">
        <h2 className="text-[1.3rem] leading-tight font-extrabold tracking-[-0.02em] text-floresta">Relatório do território</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-tinta/75">Números, bairros que pedem atenção e sugestões para a reunião de equipe.</p>
        <button
          onClick={() => irPara({ tela: 'relatorio' })}
          className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-floresta px-5 text-sm font-bold text-marfim hover:bg-verde"
        >
          Abrir relatório
          <ArrowRight className="size-4" aria-hidden="true" />
        </button>
      </div>
      <Paisagem className="pointer-events-none absolute right-0 bottom-0 h-24 w-full" />
    </section>
  )
}
