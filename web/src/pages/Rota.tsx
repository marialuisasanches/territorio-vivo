// Rota Inteligente: o ACS escolhe as famílias e recebe uma ordem sugerida de visitas,
// bairro a bairro e rua a rua, com a necessidade de acompanhamento à frente da distância.
// Sem coordenadas das casas no cadastro: nada de distância ou tempo inventados.
import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Circle,
  Download,
  Info,
  ListChecks,
  MapPinned,
  Plus,
  Printer,
  RotateCcw,
  Route,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { listarFamilias, type Familia } from '../api'
import { hojeDoServidor } from '../acompanhamento'
import { CENTROIDES } from '../centroides'
import { dataCurta, textoDias } from '../formato'
import {
  SITUACOES_ROTA,
  idRua,
  maisUrgente,
  motivoNaRota,
  novoRoteiro,
  organizar,
  registradaNoSistema,
  ruasDisponiveis,
  salvarRoteiro,
  selecionar,
  useRoteiro,
  visitaFeita,
  type Criterio,
  type Roteiro,
} from '../roteiro'
import { Cabecalho, Carregando, Erro, SeloNivel } from '../ui'

type Props = {
  aoAbrirFamilia: (id: number) => void
  aoRegistrarVisita: (f: Familia) => void
  aoVerBairro: (b: string) => void
}

const btn =
  'inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-verde'
const btnPrincipal = `${btn} bg-floresta text-marfim hover:bg-verde disabled:opacity-50`
const btnSecundario = `${btn} bg-white text-floresta ring-1 ring-linha hover:ring-verde/50`

export default function Rota({ aoAbrirFamilia, aoRegistrarVisita, aoVerBairro }: Props) {
  const [familias, setFamilias] = useState<Familia[]>([])
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(true)
  const roteiro = useRoteiro()
  const [montando, setMontando] = useState(false)

  useEffect(() => {
    listarFamilias()
      .then(setFamilias)
      .catch((e) => setErro(e.message))
      .finally(() => setCarregando(false))
  }, [])

  return (
    <>
      <Cabecalho
        titulo="Rota Inteligente"
        descricao="Escolha as famílias e receba uma ordem sugerida de visitas: bairro a bairro, rua a rua, com quem mais precisa de acompanhamento na frente."
      />
      {carregando && <Carregando />}
      {erro && <Erro texto={erro} />}
      {!carregando && !erro && (
        roteiro && !montando ? (
          <MeuRoteiro
            roteiro={roteiro}
            familias={familias}
            aoNovo={() => setMontando(true)}
            aoAbrirFamilia={aoAbrirFamilia}
            aoRegistrarVisita={aoRegistrarVisita}
            aoVerBairro={aoVerBairro}
          />
        ) : (
          <Montar
            familias={familias}
            substitui={!!roteiro}
            aoCancelar={roteiro ? () => setMontando(false) : undefined}
            aoCriar={(r) => {
              salvarRoteiro(r)
              setMontando(false)
              window.scrollTo({ top: 0 })
            }}
          />
        )
      )}
    </>
  )
}

// ================================================================= montar o roteiro
function Montar({
  familias,
  substitui,
  aoCancelar,
  aoCriar,
}: {
  familias: Familia[]
  substitui: boolean
  aoCancelar?: () => void
  aoCriar: (r: Roteiro) => void
}) {
  const [c, setC] = useState<Criterio>({ bairro: null, rua: null, situacao: 'pendentes' })
  const [desmarcadas, setDesmarcadas] = useState<Set<number>>(new Set())
  const [extras, setExtras] = useState<number[]>([])
  const [busca, setBusca] = useState('')

  const bairros = useMemo(() => {
    const m = new Map<string, number>()
    for (const f of familias) if (f.bairro) m.set(f.bairro, (m.get(f.bairro) ?? 0) + 1)
    return [...m.entries()].sort(([a], [b]) => a.localeCompare(b, 'pt-BR'))
  }, [familias])
  const ruas = useMemo(() => ruasDisponiveis(familias, c.bairro), [familias, c.bairro])
  const encontradas = useMemo(() => selecionar(familias, c).sort(maisUrgente), [familias, c])
  const idsEncontradas = new Set(encontradas.map((f) => f.id))
  const extrasFam = extras.map((id) => familias.find((f) => f.id === id)).filter((f): f is Familia => !!f && !idsEncontradas.has(f.id))
  const lista = [...encontradas, ...extrasFam]
  const escolhidas = lista.filter((f) => !desmarcadas.has(f.id))

  const termo = busca.trim().toLowerCase()
  const sugestoes = termo.length < 2 ? [] : familias.filter((f) => !lista.some((l) => l.id === f.id) && f.nome_ficticio.toLowerCase().includes(termo)).slice(0, 6)

  const alternar = (id: number) =>
    setDesmarcadas((d) => {
      const n = new Set(d)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  const mudar = (novo: Partial<Criterio>) => {
    setC((a) => ({ ...a, ...novo }))
    setDesmarcadas(new Set())
  }

  const situacao = SITUACOES_ROTA.find((s) => s.id === c.situacao)!
  const origem = [
    `Famílias ${situacao.descricao}`,
    c.bairro && `em ${c.bairro}`,
    c.rua && `na ${ruas.find((r) => r.id === c.rua)?.rotulo ?? 'rua escolhida'}`,
  ].filter(Boolean).join(' ')

  return (
    <section aria-labelledby="t-montar" className="space-y-5">
      <div className="rounded-3xl bg-white shadow-cartao p-5 ring-1 ring-linha sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="t-montar" className="flex items-center gap-2 text-lg font-bold text-floresta">
            <ListChecks className="size-5 text-verde" aria-hidden="true" />
            Quem entra no roteiro
          </h2>
          {aoCancelar && (
            <button onClick={aoCancelar} className={btnSecundario}>
              <X className="size-4" aria-hidden="true" />
              Voltar ao roteiro atual
            </button>
          )}
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-semibold text-tinta">
            Bairro
            <select
              value={c.bairro ?? ''}
              onChange={(e) => mudar({ bairro: e.target.value || null, rua: null })}
              className="mt-1 block min-h-11 w-full rounded-xl bg-marfim px-3 text-sm font-normal ring-1 ring-linha focus:outline-2 focus:outline-verde"
            >
              <option value="">Todos os bairros</option>
              {bairros.map(([b, n]) => (
                <option key={b} value={b}>
                  {b} ({n})
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-semibold text-tinta">
            Rua
            <select
              value={c.rua ?? ''}
              onChange={(e) => mudar({ rua: e.target.value || null })}
              className="mt-1 block min-h-11 w-full rounded-xl bg-marfim px-3 text-sm font-normal ring-1 ring-linha focus:outline-2 focus:outline-verde"
            >
              <option value="">Todas as ruas</option>
              {ruas.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.rotulo} ({r.n})
                </option>
              ))}
            </select>
          </label>
        </div>

        <div role="radiogroup" aria-label="Situação das famílias" className="mt-4 flex flex-wrap gap-2">
          {SITUACOES_ROTA.map((s) => (
            <button
              key={s.id}
              role="radio"
              aria-checked={c.situacao === s.id}
              onClick={() => mudar({ situacao: s.id })}
              className={`min-h-10 rounded-full px-4 text-sm font-semibold ring-1 transition-colors ${
                c.situacao === s.id ? 'bg-floresta text-marfim ring-floresta' : 'bg-white text-tinta ring-linha hover:ring-verde/50'
              }`}
            >
              {s.rotulo}
            </button>
          ))}
        </div>
        <p className="mt-2 text-sm text-tinta-suave">{origem}.</p>
      </div>

      <div className="rounded-3xl bg-white shadow-cartao p-5 ring-1 ring-linha sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-tinta">
            <strong className="num text-lg text-floresta">{escolhidas.length}</strong> de {lista.length}{' '}
            {lista.length === 1 ? 'família selecionada' : 'famílias selecionadas'}
          </p>
          {lista.length > 0 && (
            <div className="flex gap-2 text-sm">
              <button onClick={() => setDesmarcadas(new Set())} className="font-semibold text-verde hover:underline">
                Marcar todas
              </button>
              <span className="text-linha" aria-hidden="true">|</span>
              <button onClick={() => setDesmarcadas(new Set(lista.map((f) => f.id)))} className="font-semibold text-verde hover:underline">
                Desmarcar todas
              </button>
            </div>
          )}
        </div>

        {lista.length === 0 ? (
          <p className="mt-3 rounded-2xl bg-marfim p-4 text-sm text-tinta-suave">
            Nenhuma família {situacao.descricao}
            {c.bairro ? ` em ${c.bairro}` : ''} nos registros. Mude o filtro ou inclua famílias pelo nome abaixo.
          </p>
        ) : (
          <ul className="mt-3 max-h-[26rem] divide-y divide-linha overflow-y-auto rounded-2xl ring-1 ring-linha">
            {lista.map((f) => {
              const marcada = !desmarcadas.has(f.id)
              return (
                <li key={f.id}>
                  <label className="flex cursor-pointer items-start gap-3 px-3.5 py-3 hover:bg-marfim">
                    <input type="checkbox" checked={marcada} onChange={() => alternar(f.id)} className="mt-1 size-4.5 accent-[#1E3B30]" />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-tinta">{f.nome_ficticio}</span>
                        <SeloNivel nivel={f.nivel} curto />
                        {extras.includes(f.id) && !idsEncontradas.has(f.id) && (
                          <span className="rounded-full bg-salvia px-2 py-0.5 text-xs font-semibold text-floresta">incluída à mão</span>
                        )}
                      </span>
                      <span className="mt-0.5 block text-sm text-tinta-suave">
                        {f.rua || 'Rua não informada'}
                        {f.bairro ? ` · ${f.bairro}` : ' · sem bairro'} · última visita {textoDias(f.dias_sem_visita)}
                      </span>
                      <span className="mt-0.5 block text-xs text-tinta-suave">{motivoNaRota(f)}</span>
                    </span>
                  </label>
                </li>
              )
            })}
          </ul>
        )}

        <div className="mt-4">
          <label htmlFor="incluir" className="text-sm font-semibold text-tinta">
            Incluir outra família pelo nome
          </label>
          <div className="relative mt-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-tinta-suave" aria-hidden="true" />
            <input
              id="incluir"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Digite ao menos 2 letras"
              className="min-h-11 w-full rounded-xl bg-marfim pl-9 pr-3 text-sm ring-1 ring-linha focus:outline-2 focus:outline-verde"
            />
          </div>
          {sugestoes.length > 0 && (
            <ul className="mt-2 space-y-1">
              {sugestoes.map((f) => (
                <li key={f.id}>
                  <button
                    onClick={() => {
                      setExtras((e) => [...e, f.id])
                      setBusca('')
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm hover:bg-marfim"
                  >
                    <span>
                      <span className="font-semibold">{f.nome_ficticio}</span>
                      <span className="text-tinta-suave"> · {f.rua}{f.bairro ? ` · ${f.bairro}` : ''}</span>
                    </span>
                    <Plus className="size-4 shrink-0 text-verde" aria-label="Incluir" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {termo.length >= 2 && sugestoes.length === 0 && <p className="mt-2 text-sm text-tinta-suave">Nenhuma outra família com esse nome.</p>}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-linha pt-4">
          <button
            disabled={!escolhidas.length}
            onClick={() => aoCriar(novoRoteiro(organizar(escolhidas), hojeDoServidor(familias), origem))}
            className={btnPrincipal}
          >
            <Route className="size-4" aria-hidden="true" />
            Organizar rota com {escolhidas.length} {escolhidas.length === 1 ? 'família' : 'famílias'}
          </button>
          {substitui && <p className="text-xs text-tinta-suave">O roteiro atual será substituído.</p>}
          {escolhidas.length > 15 && (
            <p className="text-xs text-tinta-suave">Roteiro longo: se não couber em um dia, monte mais de um, por bairro ou rua.</p>
          )}
        </div>
      </div>
      <ComoOrdena />
    </section>
  )
}

function ComoOrdena() {
  return (
    <details className="rounded-3xl bg-salvia-claro p-5 text-sm leading-relaxed text-tinta ring-1 ring-linha">
      <summary className="cursor-pointer font-bold text-floresta">Como a ordem é sugerida</summary>
      <ol className="mt-3 list-decimal space-y-1.5 pl-5">
        <li>
          <strong>A necessidade vem primeiro.</strong> Bairros com alguma família de prioridade alta entram antes dos outros,
          começando pelo bairro da família mais urgente.
        </li>
        <li>
          <strong>Depois, a proximidade.</strong> De um bairro, a rota segue para o bairro mais próximo, usando o centro oficial de
          cada bairro (limites do IPP).
        </li>
        <li>
          <strong>Dentro do bairro, rua a rua.</strong> Famílias da mesma rua ficam juntas; a rua da família mais urgente vem
          primeiro e, na rua, da mais para a menos urgente.
        </li>
        <li>Famílias sem bairro atribuído ficam no fim.</li>
      </ol>
      <p className="mt-3">
        O cadastro não tem a localização das casas, só rua e bairro. Por isso a ordem é aproximada e o sistema{' '}
        <strong>não calcula distância nem tempo de deslocamento</strong>. Nenhum endereço é enviado a serviços de rota: o
        roteiro fica salvo só neste aparelho. Você pode reorganizar a ordem à mão.
      </p>
    </details>
  )
}

// ================================================================= meu roteiro de visitas
function MeuRoteiro({
  roteiro,
  familias,
  aoNovo,
  aoAbrirFamilia,
  aoRegistrarVisita,
  aoVerBairro,
}: {
  roteiro: Roteiro
  familias: Familia[]
  aoNovo: () => void
  aoAbrirFamilia: (id: number) => void
  aoRegistrarVisita: (f: Familia) => void
  aoVerBairro: (b: string) => void
}) {
  const [aberta, setAberta] = useState<number | null>(null)
  const porId = useMemo(() => new Map(familias.map((f) => [f.id, f])), [familias])
  const itens = roteiro.ids.map((id) => porId.get(id)).filter((f): f is Familia => !!f)
  const sumidas = roteiro.ids.length - itens.length
  const feitas = itens.filter((f) => visitaFeita(roteiro, f)).length
  const prioritarias = itens.filter((f) => f.nivel === 'alto').length
  const progresso = itens.length ? feitas / itens.length : 0

  const distribuicao = useMemo(() => {
    const m = new Map<string, number>()
    for (const f of itens) m.set(f.bairro ?? 'Sem bairro', (m.get(f.bairro ?? 'Sem bairro') ?? 0) + 1)
    return [...m.entries()]
  }, [itens])

  const atualizar = (r: Partial<Roteiro>) => salvarRoteiro({ ...roteiro, ...r })
  const mover = (i: number, d: -1 | 1) => {
    const ids = itens.map((f) => f.id)
    const j = i + d
    if (j < 0 || j >= ids.length) return
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
    atualizar({ ids })
  }
  const alternarFeita = (f: Familia) =>
    atualizar({ feitas: roteiro.feitas.includes(f.id) ? roteiro.feitas.filter((x) => x !== f.id) : [...roteiro.feitas, f.id] })
  const remover = (f: Familia) => atualizar({ ids: roteiro.ids.filter((x) => x !== f.id), feitas: roteiro.feitas.filter((x) => x !== f.id) })
  const reorganizar = () => atualizar({ ids: organizar(itens).map((f) => f.id) })

  function exportar() {
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`
    const linhas = [
      ['Ordem', 'Família', 'Rua', 'Bairro', 'Prioridade', 'Dias sem visita', 'Motivo', 'Feita'],
      ...itens.map((f, i) => [i + 1, f.nome_ficticio, f.rua, f.bairro ?? '', f.nivel === 'alto' ? 'Alta' : f.nivel === 'medio' ? 'Média' : 'Baixa', f.dias_sem_visita, motivoNaRota(f), visitaFeita(roteiro, f) ? 'Sim' : 'Não']),
    ]
    const csv = '﻿' + linhas.map((l) => l.map(esc).join(';')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `roteiro-${roteiro.criado_em}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  // Corridas de bairro e rua consecutivas, para os cabeçalhos da lista.
  const cabecalhos = itens.map((f, i) => ({
    bairro: i === 0 || itens[i - 1].bairro !== f.bairro ? f.bairro ?? 'Sem bairro' : null,
    rua: i === 0 || idRua(itens[i - 1]) !== idRua(f) ? f.rua.trim() || 'Rua não informada' : null,
  }))

  return (
    <section aria-labelledby="t-roteiro" className="space-y-5">
      <div className="so-imprimir hidden">
        <p className="text-sm">Território Vivo · Roteiro de visitas montado em {dataCurta(roteiro.criado_em)} · dados fictícios</p>
      </div>

      <div className="rounded-3xl bg-floresta p-5 text-marfim sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="t-roteiro" className="text-xl font-bold">Meu roteiro de visitas</h2>
            <p className="mt-1 text-sm text-marfim/75">
              Montado em {dataCurta(roteiro.criado_em)} · {roteiro.origem || 'seleção manual'}
            </p>
          </div>
          <div className="nao-imprimir flex flex-wrap gap-2">
            <button onClick={() => window.print()} className={`${btn} bg-white/10 text-marfim hover:bg-white/20`}>
              <Printer className="size-4" aria-hidden="true" />
              Imprimir
            </button>
            <button onClick={exportar} className={`${btn} bg-white/10 text-marfim hover:bg-white/20`}>
              <Download className="size-4" aria-hidden="true" />
              Exportar planilha
            </button>
          </div>
        </div>
        <dl className="mt-5 grid grid-cols-3 gap-3">
          {[
            ['famílias planejadas', itens.length],
            ['com prioridade alta', prioritarias],
            ['visitas feitas', `${feitas} de ${itens.length}`],
          ].map(([k, v]) => (
            <div key={k} className="flex flex-col-reverse rounded-2xl bg-white/8 p-3.5">
              <dt className="mt-0.5 text-xs leading-snug text-marfim/75 sm:text-sm">{k}</dt>
              <dd className="num text-2xl font-bold">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-4">
          <div
            className="h-2.5 overflow-hidden rounded-full bg-white/15"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={itens.length}
            aria-valuenow={feitas}
            aria-label="Progresso do roteiro"
          >
            <div className="h-full rounded-full bg-mostarda transition-[width]" style={{ width: `${progresso * 100}%` }} />
          </div>
          <p className="mt-1.5 text-sm text-marfim/80">
            {feitas === itens.length && itens.length ? 'Roteiro concluído.' : `${Math.round(progresso * 100)}% do roteiro feito`}
          </p>
        </div>
        <div className="mt-4 flex flex-wrap gap-1.5">
          {distribuicao.map(([b, n]) => (
            <span key={b} className="rounded-full bg-white/10 px-3 py-1 text-sm">
              {b} <strong className="num">{n}</strong>
            </span>
          ))}
        </div>
      </div>

      {sumidas > 0 && (
        <p className="flex gap-2 rounded-2xl bg-mostarda-claro p-3.5 text-sm text-tinta">
          <Info className="mt-0.5 size-4 shrink-0 text-mostarda-texto" aria-hidden="true" />
          {sumidas === 1 ? '1 família do roteiro não está mais' : `${sumidas} famílias do roteiro não estão mais`} no cadastro e
          {sumidas === 1 ? ' saiu' : ' saíram'} da lista.
        </p>
      )}

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div className="nao-imprimir space-y-2 lg:sticky lg:top-6">
          <MapaRota itens={itens} aoSelecionarBairro={(b) => setAberta(itens.find((f) => f.bairro === b)?.id ?? null)} />
          <p className="text-xs leading-relaxed text-tinta-suave">
            Cada marcador fica no centro do bairro e mostra os números das visitas ali. O cadastro não tem a localização das
            casas: a linha mostra só a ordem dos bairros, não o caminho, e nenhuma distância é calculada.
          </p>
        </div>

        <div>
          <ol className="space-y-2" aria-label="Sequência sugerida de visitas">
            {itens.map((f, i) => {
              const feita = visitaFeita(roteiro, f)
              const noSistema = registradaNoSistema(roteiro, f)
              const h = cabecalhos[i]
              const exp = aberta === f.id
              return (
                <li key={f.id}>
                  {h.bairro && (
                    <p className="mt-4 mb-1 flex items-center gap-2 text-sm font-bold text-floresta first:mt-0">
                      <MapPinned className="size-4 text-verde" aria-hidden="true" />
                      {h.bairro}
                    </p>
                  )}
                  {h.rua && <p className="mb-1 pl-6 text-xs font-semibold tracking-wide text-tinta-suave uppercase">{h.rua}</p>}
                  <div className={`rounded-2xl ring-1 ${feita ? 'bg-marfim ring-linha' : 'bg-white ring-linha'} ${exp ? 'ring-verde/50' : ''}`}>
                    <div className="flex items-start gap-3 p-3.5">
                      <span
                        className={`num flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                          feita ? 'bg-salvia text-floresta' : 'bg-floresta text-marfim'
                        }`}
                        aria-hidden="true"
                      >
                        {i + 1}
                      </span>
                      <button onClick={() => setAberta(exp ? null : f.id)} aria-expanded={exp} className="min-w-0 flex-1 text-left">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className={`font-semibold ${feita ? 'text-tinta-suave line-through decoration-1' : 'text-tinta'}`}>
                            <span className="sr-only">Visita {i + 1}: </span>
                            {f.nome_ficticio}
                          </span>
                          <SeloNivel nivel={f.nivel} curto />
                          {feita && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-verde">
                              <CheckCircle2 className="size-3.5" aria-hidden="true" />
                              {noSistema ? 'visita registrada' : 'feita'}
                            </span>
                          )}
                        </span>
                        <span className="mt-0.5 block text-sm text-tinta-suave">
                          {f.rua || 'Rua não informada'} · {f.bairro ?? 'sem bairro'} · última visita {textoDias(f.dias_sem_visita)}
                        </span>
                        <span className="mt-0.5 block text-xs text-tinta-suave">{motivoNaRota(f)}</span>
                      </button>
                      <span className="so-imprimir hidden text-lg" aria-hidden="true">☐</span>
                      <div className="nao-imprimir flex shrink-0 flex-col gap-1">
                        <button onClick={() => mover(i, -1)} disabled={i === 0} className="rounded-lg p-1.5 text-tinta-suave hover:bg-marfim disabled:opacity-30" aria-label={`Subir ${f.nome_ficticio}`}>
                          <ArrowUp className="size-4" aria-hidden="true" />
                        </button>
                        <button onClick={() => mover(i, 1)} disabled={i === itens.length - 1} className="rounded-lg p-1.5 text-tinta-suave hover:bg-marfim disabled:opacity-30" aria-label={`Descer ${f.nome_ficticio}`}>
                          <ArrowDown className="size-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                    {exp && (
                      <div className="nao-imprimir border-t border-linha px-3.5 pt-3 pb-3.5 text-sm">
                        <p className="font-semibold text-tinta">Por que entrou na rota</p>
                        <ul className="mt-1 list-disc space-y-0.5 pl-5 text-tinta-suave">
                          {f.motivos.map((m) => (
                            <li key={m}>{m}</li>
                          ))}
                        </ul>
                        <p className="mt-2 text-tinta-suave">
                          Última visita em {dataCurta(f.ultima_visita)} ({textoDias(f.dias_sem_visita)}).
                          {f.idade !== null && ` Idade: ${f.idade} anos.`}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {!noSistema && (
                            <button onClick={() => alternarFeita(f)} className={feita ? btnSecundario : btnPrincipal}>
                              {feita ? <Circle className="size-4" aria-hidden="true" /> : <CheckCircle2 className="size-4" aria-hidden="true" />}
                              {feita ? 'Desmarcar' : 'Marcar como feita'}
                            </button>
                          )}
                          <button onClick={() => aoRegistrarVisita(f)} className={btnSecundario}>
                            Registrar visita
                          </button>
                          <button onClick={() => aoAbrirFamilia(f.id)} className={btnSecundario}>
                            Ver acompanhamento
                          </button>
                          {f.bairro && (
                            <button onClick={() => aoVerBairro(f.bairro!)} className={btnSecundario}>
                              Bairro no mapa
                            </button>
                          )}
                          <button onClick={() => remover(f)} className={`${btn} text-alerta hover:bg-alerta-claro`}>
                            <Trash2 className="size-4" aria-hidden="true" />
                            Tirar da rota
                          </button>
                        </div>
                        {!noSistema && (
                          <p className="mt-2 text-xs text-tinta-suave">
                            "Marcar como feita" só atualiza este roteiro. Para guardar o que foi visto, use Registrar visita.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </li>
              )
            })}
          </ol>
          {itens.length === 0 && <p className="rounded-2xl bg-marfim p-4 text-sm text-tinta-suave">O roteiro está vazio.</p>}

          <div className="nao-imprimir mt-5 flex flex-wrap gap-2">
            <button onClick={reorganizar} className={btnSecundario}>
              <RotateCcw className="size-4" aria-hidden="true" />
              Reorganizar automaticamente
            </button>
            <button onClick={aoNovo} className={btnSecundario}>
              <Plus className="size-4" aria-hidden="true" />
              Novo roteiro
            </button>
            <button
              onClick={() => {
                if (confirm('Descartar este roteiro? As marcações de "feita" também serão apagadas.')) salvarRoteiro(null)
              }}
              className={`${btn} text-alerta hover:bg-alerta-claro`}
            >
              <Trash2 className="size-4" aria-hidden="true" />
              Descartar roteiro
            </button>
          </div>
        </div>
      </div>
      <div className="nao-imprimir">
        <ComoOrdena />
      </div>
    </section>
  )
}

// ================================================================= mapa da rota
// Um marcador por trecho de bairro, no centro oficial do bairro, com os números das visitas.
function MapaRota({ itens, aoSelecionarBairro }: { itens: Familia[]; aoSelecionarBairro: (b: string) => void }) {
  const el = useRef<HTMLDivElement>(null)
  const mapa = useRef<L.Map | null>(null)
  const camada = useRef<L.LayerGroup | null>(null)
  const geo = useRef<unknown>(null)
  const [erroMapa, setErroMapa] = useState('')
  const aoSel = useRef(aoSelecionarBairro)
  useEffect(() => {
    aoSel.current = aoSelecionarBairro
  })

  // Trechos: bairros consecutivos na ordem do roteiro.
  const trechos = useMemo(() => {
    const t: { bairro: string; numeros: number[] }[] = []
    itens.forEach((f, i) => {
      if (!f.bairro || !CENTROIDES[f.bairro]) return
      const ult = t.at(-1)
      if (ult && ult.bairro === f.bairro) ult.numeros.push(i + 1)
      else t.push({ bairro: f.bairro, numeros: [i + 1] })
    })
    return t
  }, [itens])
  const chave = trechos.map((t) => `${t.bairro}:${t.numeros.join(',')}`).join('|')

  function desenhar() {
    const m = mapa.current
    if (!m) return
    camada.current?.remove()
    const g = L.layerGroup().addTo(m)
    camada.current = g
    const nomes = new Set(trechos.map((t) => t.bairro))
    if (geo.current) {
      L.geoJSON(geo.current as GeoJSON.FeatureCollection, {
        filter: (ft) => nomes.has(ft.properties?.nome),
        style: { color: '#1E3B30', weight: 1.5, fillColor: '#2F7D5B', fillOpacity: 0.12 },
        interactive: false,
      }).addTo(g)
    }
    const pontos = trechos.map((t) => CENTROIDES[t.bairro] as [number, number])
    if (pontos.length > 1) L.polyline(pontos, { color: '#1E3B30', weight: 2, dashArray: '6 6', opacity: 0.7, interactive: false }).addTo(g)
    trechos.forEach((t, k) => {
      const ini = t.numeros[0]
      const fim = t.numeros.at(-1)!
      const rotulo = ini === fim ? `${ini}` : `${ini}–${fim}`
      const icone = L.divIcon({
        className: '',
        html: `<span class="marcador-rota">${rotulo}</span>`,
        iconSize: [0, 0],
      })
      L.marker(pontos[k], { icon: icone, title: `${t.bairro}: visitas ${rotulo}`, keyboard: true })
        .bindTooltip(`${t.bairro}: ${t.numeros.length === 1 ? 'visita' : 'visitas'} ${rotulo}`, { direction: 'top', offset: [0, -14] })
        .on('click', () => aoSel.current(t.bairro))
        .addTo(g)
    })
    if (pontos.length) m.fitBounds(L.latLngBounds(pontos).pad(0.35), { maxZoom: 14 })
    else m.fitBounds([[-23.083, -43.796], [-22.746, -43.099]])
  }

  useEffect(() => {
    if (!el.current) return
    const m = L.map(el.current, { scrollWheelZoom: false, zoomSnap: 0.25 })
    mapa.current = m
    m.fitBounds([[-23.083, -43.796], [-22.746, -43.099]])
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> | Bairros: <a href="https://www.data.rio/">IPP/Prefeitura do Rio</a>',
    }).addTo(m)
    let cancelado = false
    fetch('./bairros-rio.geojson')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((g) => {
        if (cancelado) return
        geo.current = g
        desenhar()
      })
      .catch(() => setErroMapa('Não foi possível carregar os limites dos bairros. A lista ao lado continua valendo.'))
    desenhar()
    return () => {
      cancelado = true
      m.remove()
      mapa.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    desenhar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave])

  return (
    <div className="relative isolate overflow-hidden rounded-3xl ring-1 ring-linha">
      <div
        ref={el}
        className="mapa-territorio h-[18rem] w-full bg-salvia-claro sm:h-[26rem]"
        role="region"
        aria-label="Mapa com a ordem dos bairros do roteiro; a mesma ordem está na lista de visitas"
      />
      {erroMapa && (
        <p role="alert" className="absolute left-14 right-3 top-3 z-[500] rounded-2xl bg-alerta-claro p-3 text-sm text-alerta">
          {erroMapa}
        </p>
      )}
    </div>
  )
}
