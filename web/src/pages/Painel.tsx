import { useEffect, useState } from 'react'
import { CalendarClock, Check, ClipboardList, FileText, Filter, History, Lightbulb, LoaderCircle, Map as IconeMapa, MapPin, Mic, Square, Users, Volume2, X } from 'lucide-react'
import { comparar, completude } from '../acompanhamento'
import { SeloAtencao, SeloCadastro } from '../acompanhamentoUI'
import { CONTA } from '../mapaBairros'
import { atribuirBairro, listarFamilias, resumoTerritorio, type Familia, type Resumo } from '../api'
import { BAIRROS_RIO } from '../bairros'
import { LIMITE_SILENCIO, emSilencio, falar, padroesDoTerritorio, rotuloRua } from '../territorio'
import { buscaAtiva, proximasAcoes, radarDoTerritorio } from '../radar'
import { dataCurta, textoDias } from '../formato'
import { Cabecalho, Carregando, Erro, SeloNivel } from '../ui'

const NIVEIS = [
  { id: 'alto', titulo: 'Prioridade alta', barra: 'bg-alerta', barraEscura: 'bg-[#EE8C76]', trilho: 'before:bg-alerta' },
  { id: 'medio', titulo: 'Prioridade média', barra: 'bg-mostarda', barraEscura: 'bg-mostarda', trilho: 'before:bg-mostarda' },
  { id: 'baixo', titulo: 'Prioridade baixa', barra: 'bg-verde', barraEscura: 'bg-salvia', trilho: 'before:bg-verde' },
] as const

// Filtros por situação. Os de tempo e prioridade alta usam exatamente os critérios do mapa (CONTA).
const SITUACOES = [
  { id: 'todas', rotulo: 'Todas', testa: () => true },
  { id: '30', rotulo: 'Sem visita 30+ dias', testa: CONTA['30'] },
  { id: '45', rotulo: '45+ dias', testa: CONTA['45'] },
  { id: '60', rotulo: '60+ dias', testa: CONTA['60'] },
  { id: 'alta', rotulo: 'Prioridade alta sem visita', testa: CONTA.alta },
  { id: 'atencao', rotulo: 'Atenção crescente', testa: (f: Familia) => comparar(f).atencaoCrescente },
  { id: 'cadastro', rotulo: 'Cadastro a completar', testa: (f: Familia) => completude(f).estado !== 'completo' },
] as const
type Situacao = (typeof SITUACOES)[number]['id']

type Props = {
  bairro?: string | null
  aoFiltrarBairro?: (b: string | null) => void
  aoRegistrarVisita?: (f: Familia) => void
  aoAbrirFamilia?: (id: number) => void
}

export default function Painel({ bairro = null, aoFiltrarBairro, aoRegistrarVisita, aoAbrirFamilia }: Props) {
  const [situacao, setSituacao] = useState<Situacao>('todas')
  const [itens, setItens] = useState<Familia[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [resumo, setResumo] = useState<Resumo | null>(null)
  const [gerando, setGerando] = useState(false)
  const [erroResumo, setErroResumo] = useState('')
  const [falando, setFalando] = useState(false)
  const [todasBusca, setTodasBusca] = useState(false)

  async function gerarResumo() {
    setGerando(true)
    setErroResumo('')
    try {
      setResumo(await resumoTerritorio())
    } catch (e) {
      setErroResumo((e as Error).message)
    } finally {
      setGerando(false)
    }
  }

  function ouvirResumo() {
    if (!resumo) return
    if (falando) {
      window.speechSynthesis.cancel()
      setFalando(false)
      return
    }
    if (falar(resumo.texto, () => setFalando(false))) setFalando(true)
  }

  useEffect(() => {
    listarFamilias()
      .then(setItens)
      .catch((e) => setErro(e.message))
      .finally(() => setCarregando(false))
  }, [])

  const cabecalho = (
    <Cabecalho
      titulo="Painel do território"
      descricao="Acompanhamentos por prioridade. Prioridade calculada por regras transparentes. A equipe de saúde revisa e decide."
      acao={
        !erro && !carregando && itens.length > 0 ? (
          <button
            onClick={gerarResumo}
            disabled={gerando}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-floresta px-4 py-2.5 text-sm font-semibold text-marfim transition-colors hover:bg-verde focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-verde disabled:opacity-60"
          >
            {gerando ? (
              <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            ) : (
              <FileText className="size-4" aria-hidden="true" />
            )}
            {gerando ? 'Gerando resumo…' : 'Gerar resumo do território'}
          </button>
        ) : undefined
      }
    />
  )

  if (erro) return <>{cabecalho}<Erro texto={erro} /></>
  if (carregando) return <>{cabecalho}<Carregando /></>

  // Filtro ativo: bairro (vindo do mapa ou do seletor) e situação. Tudo abaixo é recalculado só com as visíveis.
  const testa = SITUACOES.find((x) => x.id === situacao)!.testa
  const todas = itens
  const visiveis = todas.filter((f) => (!bairro || f.bairro === bairro) && testa(f))
  const filtrando = !!bairro || situacao !== 'todas'
  const bairrosComFamilias = [...new Set(todas.map((f) => f.bairro).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, 'pt-BR'))
  const rotuloSituacao = SITUACOES.find((x) => x.id === situacao)!.rotulo

  const padroes = padroesDoTerritorio(visiveis)
  const contagem = { alto: 0, medio: 0, baixo: 0 }
  for (const f of visiveis) contagem[f.nivel]++
  const ruas = new Set(visiveis.map(rotuloRua)).size
  const radar = radarDoTerritorio(visiveis)
  const busca = buscaAtiva(visiveis)

  return (
    <>
      {cabecalho}

      {/* Filtros: bairro (integrado ao mapa) e situação */}
      <section aria-label="Filtros do painel" className="nao-imprimir mb-5 rounded-3xl bg-white shadow-cartao p-4 ring-1 ring-linha sm:p-5">
        <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
          <label className="text-sm font-semibold">
            <span className="flex items-center gap-1.5">
              <IconeMapa className="size-4 text-verde" aria-hidden="true" />
              Bairro
            </span>
            <select
              value={bairro ?? ''}
              onChange={(e) => aoFiltrarBairro?.(e.target.value || null)}
              className="mt-1.5 w-full min-w-[14rem] rounded-xl border border-linha bg-white px-3 py-2.5 text-sm font-normal focus:border-verde"
            >
              <option value="">Todos os bairros</option>
              {bairrosComFamilias.map((b) => (
                <option key={b} value={b}>
                  {b} ({todas.filter((f) => f.bairro === b).length})
                </option>
              ))}
            </select>
          </label>
          <div role="radiogroup" aria-label="Situação" className="flex flex-wrap gap-1.5">
            {SITUACOES.map((x) => (
              <button
                key={x.id}
                role="radio"
                aria-checked={situacao === x.id}
                onClick={() => setSituacao(x.id)}
                className={`min-h-10 rounded-full px-3.5 text-sm font-semibold ring-1 transition-colors ${
                  situacao === x.id ? 'bg-floresta text-marfim ring-floresta' : 'bg-white text-tinta ring-linha hover:ring-verde/50'
                }`}
              >
                {x.rotulo}
              </button>
            ))}
          </div>
        </div>
        {filtrando && (
          <div role="status" className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-salvia-claro px-3.5 py-2.5 text-sm text-floresta">
            <p className="flex items-center gap-2">
              <Filter className="size-4 shrink-0" aria-hidden="true" />
              <span>
                Filtro ativo: {bairro && <strong className="font-semibold">{bairro}</strong>}
                {bairro && situacao !== 'todas' && ' · '}
                {situacao !== 'todas' && <strong className="font-semibold">{rotuloSituacao}</strong>}. Mostrando{' '}
                <span className="num font-bold">{visiveis.length}</span> de <span className="num">{todas.length}</span> famílias.
              </span>
            </p>
            <button
              onClick={() => {
                setSituacao('todas')
                aoFiltrarBairro?.(null)
              }}
              className="inline-flex min-h-9 items-center gap-1 rounded-xl px-3 font-semibold ring-1 ring-verde/30 hover:bg-white"
            >
              <X className="size-4" aria-hidden="true" />
              Remover filtros
            </button>
          </div>
        )}
      </section>

      {/* Radar de atenção: tudo contado a partir das famílias do banco */}
      <section aria-labelledby="t-radar" className="rounded-3xl bg-floresta p-5 text-marfim sm:p-6">
        <h2 id="t-radar" className="text-lg font-bold">
          Radar de atenção {bairro ? `· ${bairro}` : 'do território'}
        </h2>
        <p className="mt-1 text-sm leading-snug text-marfim/75">
          {visiveis.length} famílias {filtrando ? 'no filtro atual' : 'acompanhadas'} em {ruas} ruas. Atenção = sem visita há {LIMITE_SILENCIO} dias ou mais, ou prioridade alta.
        </p>
        <dl className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Indicador valor={radar.semVisita} rotulo={`sem visita há ${LIMITE_SILENCIO} dias ou mais`} />
          <Indicador
            valor={radar.prioridadeAlta}
            rotulo="com prioridade alta"
            detalhe={radar.prioridadeAlta ? `${radar.altaSemVisita} também sem visita recente` : undefined}
          />
          <Indicador
            valor={radar.ruas.length}
            rotulo={radar.ruas.length === 1 ? 'rua com 2 ou mais famílias em atenção' : 'ruas com 2 ou mais famílias em atenção'}
            detalhe={radar.ruas.join(', ') || undefined}
          />
          <Indicador
            valor={radar.bairros.length}
            rotulo={radar.bairros.length === 1 ? 'bairro com 25% ou mais sem visita' : 'bairros com 25% ou mais sem visita'}
            detalhe={radar.bairros.join(', ') || 'Mesmo critério do mapa (mínimo de 5 famílias por bairro).'}
          />
        </dl>
        {visiveis.length > 0 && (
          <div className="mt-5">
            <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
              {NIVEIS.map((n) =>
                contagem[n.id] ? <div key={n.id} className={n.barraEscura} style={{ flexGrow: contagem[n.id] }} /> : null,
              )}
            </div>
            <ul className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-sm">
              {NIVEIS.map((n) => (
                <li key={n.id} className="flex items-center gap-2">
                  <span className={`size-2.5 rounded-full ${n.barraEscura}`} aria-hidden="true" />
                  <span className="num font-bold">{contagem[n.id]}</span>
                  <span className="text-marfim/75">{n.titulo.replace('Prioridade ', 'prioridade ')}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {erroResumo && (
        <p role="alert" className="mt-4 rounded-2xl bg-alerta-claro p-4 text-sm text-alerta">
          {erroResumo}
        </p>
      )}
      {resumo && (
        <section aria-labelledby="t-resumo" className="mt-4 rounded-3xl bg-white shadow-cartao p-5 ring-1 ring-linha sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="t-resumo" className="text-lg font-bold text-floresta">Resumo do território</h2>
              <p className="mt-0.5 text-xs text-tinta-suave">
                {filtrando && 'Resumo do território inteiro (o filtro não se aplica). '}
                {resumo.fonte === 'ia'
                  ? 'Escrito pela IA só com números agregados (sem nomes) e conferido pelo sistema: todo número citado existe nos dados.'
                  : 'Montado por regras, sem IA, com os números atuais do banco.'}
              </p>
            </div>
            <button
              onClick={ouvirResumo}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-floresta ring-1 ring-linha hover:bg-salvia-claro focus-visible:outline-2 focus-visible:outline-verde"
            >
              {falando ? <Square className="size-4" aria-hidden="true" /> : <Volume2 className="size-4" aria-hidden="true" />}
              {falando ? 'Parar' : 'Ouvir'}
            </button>
          </div>
          {resumo.aviso && <p className="mt-3 text-sm text-mostarda-texto">{resumo.aviso}</p>}
          <p aria-live="polite" className="mt-3 max-w-[72ch] text-[0.95rem] leading-relaxed">
            {resumo.texto}
          </p>
          <p className="mt-3 text-xs text-tinta-suave">São informações para a equipe avaliar. Não substituem a avaliação profissional.</p>
        </section>
      )}

      {/* Busca ativa: quem está há mais tempo sem visita */}
      <section aria-labelledby="t-busca" className="mt-8">
        <h2 id="t-busca" className="flex items-center gap-2 text-lg font-bold text-floresta">
          <ClipboardList className="size-5" aria-hidden="true" />
          Busca ativa
          <span className="num text-sm font-semibold text-tinta-suave">({busca.length})</span>
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-tinta-suave">
          Famílias sem visita há {LIMITE_SILENCIO} dias ou mais, da que está há mais tempo sem visita para as demais.
        </p>
        {busca.length === 0 ? (
          <p className="mt-3 rounded-2xl bg-white p-5 text-sm text-tinta-suave ring-1 ring-linha">
            Nenhuma família está sem visita há {LIMITE_SILENCIO} dias ou mais.
          </p>
        ) : (
          <ol className="mt-3 divide-y divide-linha overflow-hidden rounded-2xl bg-white ring-1 ring-linha">
            {(todasBusca ? busca : busca.slice(0, 5)).map((f) => (
              <LinhaBusca key={f.id} f={f} aoRegistrarVisita={aoRegistrarVisita} aoAbrirFamilia={aoAbrirFamilia} />
            ))}
          </ol>
        )}
        {busca.length > 5 && (
          <button
            onClick={() => setTodasBusca((v) => !v)}
            className="mt-2 rounded-lg px-2 py-1.5 text-sm font-semibold text-verde hover:underline focus-visible:outline-2 focus-visible:outline-verde"
          >
            {todasBusca ? 'Mostrar só as 5 primeiras' : `Mostrar todas as ${busca.length}`}
          </button>
        )}
      </section>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        {/* Padrões do território: no celular vêm primeiro; no desktop ficam fixos ao lado */}
        {padroes.length > 0 && (
          <section aria-labelledby="t-padroes" className="lg:sticky lg:top-10 lg:order-2">
            <h2 id="t-padroes" className="text-lg font-bold text-floresta">Padrões do território</h2>
            <p className="mt-1 text-sm leading-relaxed text-tinta-suave">
              O mesmo problema em várias famílias da mesma rua pode ter causa coletiva, não individual.
            </p>
            <ul className="mt-4 space-y-3">
              {padroes.map((p) => (
                <li key={p.rua + p.tema} className="rounded-2xl bg-white p-4 ring-1 ring-mostarda/40">
                  <div className="flex gap-3.5">
                    <span className="num flex size-11 shrink-0 items-center justify-center rounded-xl bg-mostarda text-lg font-bold text-floresta-escuro">
                      {p.familias.length}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[0.95rem] leading-snug">
                        <strong className="font-semibold">famílias</strong> em{' '}
                        <strong className="font-semibold">{p.rua}</strong> com {p.tema}
                      </p>
                      <p className="mt-1 flex items-start gap-1.5 text-xs text-tinta-suave">
                        <Users className="mt-px size-3.5 shrink-0" aria-hidden="true" />
                        {p.familias.map((f) => f.nome_ficticio).join(', ')}
                      </p>
                    </div>
                  </div>
                  <p className="mt-3 flex gap-2 rounded-xl bg-mostarda-claro px-3 py-2.5 text-sm leading-snug text-mostarda-texto">
                    <Lightbulb className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    <span>
                      <span className="font-semibold">Sugestão:</span> {p.hipotese}
                    </span>
                  </p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Acompanhamentos agrupados por nível, mantendo a ordem de prioridade da API */}
        <div className="space-y-8 lg:order-1">
          {NIVEIS.map((n) => {
            const grupo = visiveis.filter((f) => f.nivel === n.id)
            if (!grupo.length) return null
            return (
              <section key={n.id} aria-labelledby={`t-${n.id}`}>
                <h2 id={`t-${n.id}`} className="flex items-center gap-2.5 text-lg font-bold text-floresta">
                  <span className={`size-2.5 rounded-full ${n.barra}`} aria-hidden="true" />
                  {n.titulo}
                  <span className="num text-sm font-semibold text-tinta-suave">({grupo.length})</span>
                </h2>
                <ul className="mt-3 space-y-3">
                  {grupo.map((f) => (
                    <CartaoFamilia
                      key={f.id}
                      f={f}
                      trilho={n.trilho}
                      aoRegistrarVisita={aoRegistrarVisita}
                      aoAbrirFamilia={aoAbrirFamilia}
                      aoMudarBairro={(bairro) => setItens((xs) => xs.map((x) => (x.id === f.id ? { ...x, bairro } : x)))}
                    />
                  ))}
                </ul>
              </section>
            )
          })}
          {todas.length === 0 && (
            <p className="rounded-2xl bg-white p-6 text-sm text-tinta-suave ring-1 ring-linha">
              Nenhuma família registrada ainda. Registre a primeira visita para começar o acompanhamento.
            </p>
          )}
          {todas.length > 0 && visiveis.length === 0 && (
            <p className="rounded-2xl bg-white p-6 text-sm text-tinta-suave ring-1 ring-linha">
              Nenhuma família neste filtro. Remova os filtros para ver o território inteiro.
            </p>
          )}
        </div>
      </div>
    </>
  )
}

const BAIRROS_ORDENADOS = [...BAIRROS_RIO].sort((a, b) => a.localeCompare(b, 'pt-BR'))

// Atribuição manual do bairro oficial (para o mapa). Não altera a data da última visita.
function SeletorBairro({ f, aoMudar }: { f: Familia; aoMudar: (b: string | null) => void }) {
  const [estado, setEstado] = useState<'' | 'salvando' | 'salvo'>('')
  const [erro, setErro] = useState('')
  async function mudar(valor: string) {
    setEstado('salvando')
    setErro('')
    try {
      const r = await atribuirBairro(f.id, valor)
      aoMudar(r.bairro)
      setEstado('salvo')
    } catch (e) {
      setErro((e as Error).message)
      setEstado('')
    }
  }
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <label className="flex items-center gap-2 text-xs font-semibold text-tinta-suave">
        <IconeMapa className="size-3.5" aria-hidden="true" />
        Bairro
        <select
          value={f.bairro ?? ''}
          disabled={estado === 'salvando'}
          onChange={(e) => mudar(e.target.value)}
          className="max-w-[14rem] rounded-lg border border-linha bg-white px-2 py-1.5 text-sm font-medium text-tinta focus:border-verde disabled:opacity-60"
        >
          <option value="">Não atribuído</option>
          {BAIRROS_ORDENADOS.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
      </label>
      <span aria-live="polite" className="text-xs">
        {estado === 'salvando' && <LoaderCircle className="size-3.5 animate-spin text-verde motion-reduce:animate-none" aria-label="Salvando" />}
        {estado === 'salvo' && (
          <span className="inline-flex items-center gap-1 text-verde">
            <Check className="size-3.5" aria-hidden="true" /> Bairro salvo
          </span>
        )}
        {erro && <span className="text-alerta">{erro}</span>}
      </span>
    </div>
  )
}

function CartaoFamilia({
  f,
  trilho,
  aoMudarBairro,
  aoRegistrarVisita,
  aoAbrirFamilia,
}: {
  f: Familia
  trilho: string
  aoMudarBairro: (b: string | null) => void
  aoRegistrarVisita?: (f: Familia) => void
  aoAbrirFamilia?: (id: number) => void
}) {
  const silencio = emSilencio(f)
  const atencao = comparar(f).atencaoCrescente
  return (
    <li
      id={`familia-${f.id}`}
      tabIndex={-1}
      className={`relative scroll-mt-6 overflow-hidden rounded-2xl bg-white p-4 pl-5 ring-1 ring-linha outline-none before:absolute before:inset-y-0 before:left-0 before:w-1 focus:ring-2 focus:ring-verde sm:p-5 sm:pl-6 ${trilho}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div className="min-w-0">
          <h3 className="text-[1.05rem] font-bold leading-snug">
            {f.nome_ficticio}
            {f.idade ? <span className="font-medium text-tinta-suave">, {f.idade} anos</span> : ''}
          </h3>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-tinta-suave">
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5" aria-hidden="true" />
              {f.rua}
            </span>
            <span className={`inline-flex items-center gap-1 ${silencio ? 'font-semibold text-floresta' : ''}`}>
              <CalendarClock className="size-3.5" aria-hidden="true" />
              Última visita {textoDias(f.dias_sem_visita)}
              {f.ultima_visita ? <span className="num font-normal text-tinta-suave">({dataCurta(f.ultima_visita)})</span> : null}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <SeloNivel nivel={f.nivel} />
          {atencao && <SeloAtencao />}
          <SeloCadastro f={f} />
        </div>
      </div>
      <p className="mt-3 max-w-[68ch] text-[0.95rem] leading-relaxed">{f.resumo}</p>
      <div className="mt-3 border-t border-linha pt-3">
        <p className="text-xs font-semibold text-tinta-suave">
          Por que está nesta prioridade <span className="num font-normal">({f.prioridade} pontos)</span>
        </p>
        <ul className="mt-1.5 flex flex-wrap gap-1.5">
          {f.motivos.map((m) => (
            <li key={m} className="rounded-lg bg-salvia-claro px-2.5 py-1 text-xs text-floresta">
              {m}
            </li>
          ))}
        </ul>
        {f.nivel !== 'baixo' && <ProximasAcoes f={f} />}
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
          <SeletorBairro f={f} aoMudar={aoMudarBairro} />
          <div className="flex flex-wrap gap-2">
            {aoAbrirFamilia && <BotaoAcompanhamento f={f} aoAbrir={aoAbrirFamilia} />}
            {aoRegistrarVisita && <BotaoVisita f={f} aoRegistrarVisita={aoRegistrarVisita} />}
          </div>
        </div>
      </div>
    </li>
  )
}

function Indicador({ valor, rotulo, detalhe }: { valor: number; rotulo: string; detalhe?: string }) {
  return (
    <div className="flex flex-col-reverse justify-end rounded-2xl bg-white/8 p-4">
      <dt className="mt-1 text-sm leading-snug text-marfim/80">
        {rotulo}
        {detalhe && <span className="mt-1 block text-xs text-marfim/60">{detalhe}</span>}
      </dt>
      <dd className="num text-4xl font-bold tracking-[-0.03em]">{valor}</dd>
    </div>
  )
}

// Sugestões operacionais a partir dos fatores da família. A equipe avalia; não é conduta clínica.
function ProximasAcoes({ f }: { f: Familia }) {
  return (
    <div className="mt-3 rounded-xl bg-mostarda-claro px-3 py-2.5 text-mostarda-texto">
      <p className="flex items-center gap-1.5 text-xs font-semibold">
        <Lightbulb className="size-3.5 shrink-0" aria-hidden="true" />
        Próxima ação sugerida, para avaliação do ACS e da equipe
      </p>
      <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-sm leading-snug">
        {proximasAcoes(f).map((a) => (
          <li key={a}>{a}</li>
        ))}
      </ul>
    </div>
  )
}

function BotaoVisita({ f, aoRegistrarVisita }: { f: Familia; aoRegistrarVisita: (f: Familia) => void }) {
  return (
    <button
      onClick={() => aoRegistrarVisita(f)}
      className="mt-3 inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-salvia px-3 py-2 text-sm font-semibold text-floresta hover:bg-salvia-claro focus-visible:outline-2 focus-visible:outline-verde"
    >
      <Mic className="size-4" aria-hidden="true" />
      Registrar visita<span className="sr-only"> para {f.nome_ficticio}</span>
    </button>
  )
}

function BotaoAcompanhamento({ f, aoAbrir }: { f: Familia; aoAbrir: (id: number) => void }) {
  return (
    <button
      onClick={() => aoAbrir(f.id)}
      className="mt-3 inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold text-floresta ring-1 ring-linha hover:bg-salvia-claro focus-visible:outline-2 focus-visible:outline-verde"
    >
      <History className="size-4" aria-hidden="true" />
      Histórico e checklist<span className="sr-only"> de {f.nome_ficticio}</span>
    </button>
  )
}

function LinhaBusca({
  f,
  aoRegistrarVisita,
  aoAbrirFamilia,
}: {
  f: Familia
  aoRegistrarVisita?: (f: Familia) => void
  aoAbrirFamilia?: (id: number) => void
}) {
  return (
    <li className="grid gap-3 p-4 sm:grid-cols-[4.5rem_minmax(0,1fr)_auto] sm:items-start sm:gap-4">
      <p className="flex items-baseline gap-1.5 sm:flex-col sm:gap-0">
        <span className="num text-3xl font-bold leading-none tracking-[-0.03em] text-floresta">{f.dias_sem_visita}</span>
        <span className="text-xs text-tinta-suave">dias sem visita</span>
      </p>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <h3 className="font-bold leading-snug">{f.nome_ficticio}</h3>
          <SeloNivel nivel={f.nivel} />
        </div>
        <p className="mt-0.5 text-sm text-tinta-suave">
          {f.bairro || 'Bairro não atribuído'}, {f.rua || 'rua não informada'}. Última visita em{' '}
          <span className="num">{dataCurta(f.ultima_visita)}</span>.
        </p>
        <details className="group mt-1.5">
          <summary className="cursor-pointer text-sm font-semibold text-verde hover:underline">
            Motivos da prioridade ({f.prioridade} pontos)
          </summary>
          <ul className="mt-1.5 flex flex-wrap gap-1.5">
            {f.motivos.map((m) => (
              <li key={m} className="rounded-lg bg-salvia-claro px-2.5 py-1 text-xs text-floresta">
                {m}
              </li>
            ))}
          </ul>
        </details>
      </div>
      <div className="flex flex-wrap gap-2 sm:flex-col sm:items-stretch">
        {aoAbrirFamilia && (
          <button
            onClick={() => aoAbrirFamilia(f.id)}
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold text-floresta ring-1 ring-linha hover:bg-salvia-claro focus-visible:outline-2 focus-visible:outline-verde"
          >
            <History className="size-4" aria-hidden="true" />
            Ver acompanhamento<span className="sr-only"> de {f.nome_ficticio}</span>
          </button>
        )}
        {aoRegistrarVisita && (
          <button
            onClick={() => aoRegistrarVisita(f)}
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-floresta px-3 py-2 text-sm font-semibold text-marfim hover:bg-verde focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-verde"
          >
            <Mic className="size-4" aria-hidden="true" />
            Registrar visita<span className="sr-only"> para {f.nome_ficticio}</span>
          </button>
        )}
      </div>
    </li>
  )
}
