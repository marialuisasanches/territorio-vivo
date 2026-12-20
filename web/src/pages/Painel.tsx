import { useEffect, useState } from 'react'
import { CalendarClock, Check, Lightbulb, LoaderCircle, Map as IconeMapa, MapPin, Users } from 'lucide-react'
import { atribuirBairro, listarFamilias, type Familia } from '../api'
import { BAIRROS_RIO } from '../bairros'
import { LIMITE_SILENCIO, emSilencio, padroesDoTerritorio } from '../territorio'
import { dataCurta, textoDias } from '../formato'
import { Cabecalho, Carregando, Erro, SeloNivel } from '../ui'

const NIVEIS = [
  { id: 'alto', titulo: 'Prioridade alta', barra: 'bg-alerta', trilho: 'before:bg-alerta' },
  { id: 'medio', titulo: 'Prioridade média', barra: 'bg-mostarda', trilho: 'before:bg-mostarda' },
  { id: 'baixo', titulo: 'Prioridade baixa', barra: 'bg-verde', trilho: 'before:bg-verde' },
] as const

export default function Painel() {
  const [itens, setItens] = useState<Familia[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')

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
    />
  )

  if (erro) return <>{cabecalho}<Erro texto={erro} /></>
  if (carregando) return <>{cabecalho}<Carregando /></>

  const padroes = padroesDoTerritorio(itens)
  const contagem = { alto: 0, medio: 0, baixo: 0 }
  for (const f of itens) contagem[f.nivel]++
  const silenciosas = itens.filter(emSilencio).length
  const ruas = new Set(itens.map((f) => f.rua.trim() || 'Rua não informada')).size

  return (
    <>
      {cabecalho}

      {/* Indicadores */}
      <section aria-label="Indicadores do território" className="grid gap-3 lg:grid-cols-[1.35fr_1fr]">
        <div className="rounded-3xl bg-white p-5 ring-1 ring-linha sm:p-6">
          <div className="flex items-baseline gap-3">
            <p className="num text-5xl font-bold tracking-[-0.03em] text-floresta">{itens.length}</p>
            <p className="text-[0.95rem] leading-snug text-tinta-suave">
              famílias acompanhadas em <strong className="font-semibold text-tinta">{ruas} ruas</strong>
            </p>
          </div>
          {itens.length > 0 && (
            <>
              <div className="mt-5 flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
                {NIVEIS.map((n) =>
                  contagem[n.id] ? (
                    <div key={n.id} className={n.barra} style={{ flexGrow: contagem[n.id] }} />
                  ) : null,
                )}
              </div>
              <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
                {NIVEIS.map((n) => (
                  <li key={n.id} className="flex items-center gap-2">
                    <span className={`size-2.5 rounded-full ${n.barra}`} aria-hidden="true" />
                    <span className="num font-bold">{contagem[n.id]}</span>
                    <span className="text-tinta-suave">{n.titulo.replace('Prioridade ', 'prioridade ')}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-3xl bg-floresta p-5 text-marfim">
            <p className="num text-4xl font-bold tracking-[-0.03em]">{silenciosas}</p>
            <p className="mt-1 text-sm leading-snug text-marfim/75">
              sem visita há {LIMITE_SILENCIO} dias ou mais
            </p>
          </div>
          <div className="rounded-3xl bg-mostarda-claro p-5 ring-1 ring-mostarda/30">
            <p className="num text-4xl font-bold tracking-[-0.03em] text-mostarda-texto">{padroes.length}</p>
            <p className="mt-1 text-sm leading-snug text-mostarda-texto/90">
              {padroes.length === 1 ? 'padrão coletivo percebido' : 'padrões coletivos percebidos'}
            </p>
          </div>
        </div>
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
            const grupo = itens.filter((f) => f.nivel === n.id)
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
                      aoMudarBairro={(bairro) => setItens((xs) => xs.map((x) => (x.id === f.id ? { ...x, bairro } : x)))}
                    />
                  ))}
                </ul>
              </section>
            )
          })}
          {itens.length === 0 && (
            <p className="rounded-2xl bg-white p-6 text-sm text-tinta-suave ring-1 ring-linha">
              Nenhuma família registrada ainda. Registre a primeira visita para começar o acompanhamento.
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

function CartaoFamilia({ f, trilho, aoMudarBairro }: { f: Familia; trilho: string; aoMudarBairro: (b: string | null) => void }) {
  const silencio = emSilencio(f)
  return (
    <li
      className={`relative overflow-hidden rounded-2xl bg-white p-4 pl-5 ring-1 ring-linha before:absolute before:inset-y-0 before:left-0 before:w-1 sm:p-5 sm:pl-6 ${trilho}`}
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
        <SeloNivel nivel={f.nivel} />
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
        <SeletorBairro f={f} aoMudar={aoMudarBairro} />
      </div>
    </li>
  )
}
