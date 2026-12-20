// Página da família: linha do tempo das visitas, o que mudou desde a visita anterior,
// checklist da próxima visita, cadastro e por que está nesta prioridade.
import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, CalendarClock, HelpCircle, History, Info, MapPin, Mic, TrendingUp } from 'lucide-react'
import { listarFamilias, type Familia } from '../api'
import { comparar, completude, diasEntre, historico, historicoDisponivel, pontosDaFicha, situacoes, ROTULO_COMPLETUDE } from '../acompanhamento'
import { ChecklistVisita, SeloAtencao, SeloCadastro } from '../acompanhamentoUI'
import { dataCurta, textoDias } from '../formato'
import { irPara } from '../rotas'
import { emSilencio } from '../territorio'
import { Carregando, Erro, SeloNivel } from '../ui'

type Props = { id: number; aoVoltar: () => void; aoRegistrarVisita: (f: Familia) => void }

const dataLonga = (iso: string) => {
  const [a, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}/${a}`
}

export default function FamiliaDetalhe({ id, aoVoltar, aoRegistrarVisita }: Props) {
  const [f, setF] = useState<Familia | null>(null)
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(true)

  useEffect(() => {
    listarFamilias()
      .then((xs) => {
        const achada = xs.find((x) => x.id === id)
        if (achada) setF(achada)
        else setErro('Família não encontrada. Ela pode ter sido removida; volte ao Painel.')
      })
      .catch((e) => setErro(e.message))
      .finally(() => setCarregando(false))
  }, [id])

  const voltar = (
    <button
      onClick={aoVoltar}
      className="nao-imprimir mb-4 inline-flex min-h-10 items-center gap-1.5 rounded-xl px-2 py-1.5 text-sm font-semibold text-verde hover:underline focus-visible:outline-2 focus-visible:outline-verde"
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      Voltar
    </button>
  )
  if (erro) return <>{voltar}<Erro texto={erro} /></>
  if (carregando || !f) return <>{voltar}<Carregando texto="Carregando a família…" /></>

  const visitas = historico(f)
  const comp = comparar(f)
  const cad = completude(f)
  const silencio = emSilencio(f)

  return (
    <>
      {voltar}

      {/* Cabeçalho da família */}
      <header className="rounded-3xl bg-white shadow-cartao p-5 ring-1 ring-linha sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-tinta-suave">Acompanhamento da família</p>
            <h1 className="mt-0.5 text-[1.75rem] leading-tight font-bold tracking-[-0.02em] text-floresta sm:text-[2rem]">
              {f.nome_ficticio}
              {f.idade !== null && <span className="font-semibold text-tinta-suave">, {f.idade} anos</span>}
            </h1>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-tinta-suave">
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-4" aria-hidden="true" />
                {f.rua || 'Rua não informada'}
                {f.bairro ? `, ${f.bairro}` : ', bairro não atribuído'}
              </span>
              <span className={`inline-flex items-center gap-1 ${silencio ? 'font-semibold text-floresta' : ''}`}>
                <CalendarClock className="size-4" aria-hidden="true" />
                Última visita {textoDias(f.dias_sem_visita)} ({dataLonga(f.ultima_visita)})
              </span>
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <SeloNivel nivel={f.nivel} />
              {comp.atencaoCrescente && <SeloAtencao />}
              <SeloCadastro f={f} mostrarCompleto />
            </div>
          </div>
          <button
            onClick={() => aoRegistrarVisita(f)}
            className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-floresta px-5 text-sm font-bold text-marfim hover:bg-verde focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-verde"
          >
            <Mic className="size-4.5" aria-hidden="true" />
            Registrar nova visita
          </button>
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ['Visitas registradas', historicoDisponivel(f) ? String(visitas.length) : '—'],
            ['Dias sem visita', String(f.dias_sem_visita)],
            ['Pontos de prioridade', String(f.prioridade)],
            ['Cadastro', ROTULO_COMPLETUDE[cad.estado].replace('Cadastro ', '')],
          ].map(([k, v]) => (
            <div key={k} className="flex flex-col-reverse rounded-2xl bg-marfim px-4 py-3">
              <dt className="text-xs text-tinta-suave">{k}</dt>
              <dd className="num text-2xl font-bold text-floresta first-letter:uppercase">{v}</dd>
            </div>
          ))}
        </dl>
      </header>

      {!historicoDisponivel(f) && (
        <p className="mt-4 flex gap-2 rounded-2xl bg-mostarda-claro p-4 text-sm text-mostarda-texto">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          O histórico de visitas ainda não está ativado no banco. Por enquanto aparece só a ficha mais recente.
        </p>
      )}

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          {/* O que mudou */}
          <section aria-labelledby="t-mudou" className="rounded-3xl bg-white shadow-cartao p-5 ring-1 ring-linha sm:p-6">
            <h2 id="t-mudou" className="flex items-center gap-2 text-lg font-bold text-floresta">
              <TrendingUp className="size-5" aria-hidden="true" />
              O que mudou desde a visita anterior
            </h2>
            {!comp.anterior ? (
              <p className="mt-2 text-sm text-tinta-suave">
                Só existe uma visita registrada. A comparação aparece a partir da segunda visita.
              </p>
            ) : (
              <>
                <p className="mt-1 text-sm text-tinta-suave">
                  Comparação entre a visita de {dataCurta(comp.anterior.data)} e a de {dataCurta(comp.atual.data)}, por regras
                  fixas sobre o que foi relatado. Não é diagnóstico.
                </p>
                {comp.pontosAntes !== null && comp.pontosAntes !== comp.pontosAgora && (
                  <p className="mt-3 text-sm">
                    Pontos da ficha (sem contar o tempo sem visita):{' '}
                    <span className="num font-bold">{comp.pontosAntes}</span>
                    <ArrowRight className="mx-1 inline size-3.5" aria-label="para" />
                    <span className={`num font-bold ${comp.pontosAgora > comp.pontosAntes ? 'text-alerta' : 'text-verde'}`}>{comp.pontosAgora}</span>
                  </p>
                )}
                {comp.mudancas.length === 0 ? (
                  <p className="mt-3 rounded-xl bg-salvia-claro p-3 text-sm text-floresta">
                    Nenhuma mudança nas situações relatadas entre as duas visitas.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2.5">
                    {comp.mudancas.map((m) => (
                      <li
                        key={m.chave}
                        className={`rounded-2xl p-4 ring-1 ${m.atencao ? 'bg-alerta-claro/60 ring-alerta/20' : 'bg-marfim ring-linha'}`}
                      >
                        <p className={`flex items-center gap-2 font-semibold ${m.atencao ? 'text-alerta' : 'text-tinta'}`}>
                          {m.atencao ? <TrendingUp className="size-4 shrink-0" aria-hidden="true" /> : <Info className="size-4 shrink-0" aria-hidden="true" />}
                          {m.titulo}
                          <span className="sr-only">{m.atencao ? '(merece atenção)' : '(informativo)'}</span>
                        </p>
                        <dl className="mt-2 grid gap-1.5 text-sm sm:grid-cols-2">
                          <div>
                            <dt className="text-xs font-semibold text-tinta-suave">Antes</dt>
                            <dd>{m.antes}</dd>
                          </div>
                          <div>
                            <dt className="text-xs font-semibold text-tinta-suave">Agora</dt>
                            <dd>{m.agora}</dd>
                          </div>
                        </dl>
                        <p className="mt-2 text-sm text-tinta-suave">
                          <span className="font-semibold text-tinta">Por que importa:</span> {m.porque}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </section>

          {/* Linha do tempo */}
          <section aria-labelledby="t-linha" className="rounded-3xl bg-white shadow-cartao p-5 ring-1 ring-linha sm:p-6">
            <h2 id="t-linha" className="flex items-center gap-2 text-lg font-bold text-floresta">
              <History className="size-5" aria-hidden="true" />
              Linha do tempo das visitas
            </h2>
            <p className="mt-1 text-sm text-tinta-suave">Da mais recente para a mais antiga. Cada visita fica guardada como foi registrada.</p>
            <ol className="mt-4">
              {visitas.map((v, i) => {
                const prox = visitas[i + 1]
                const sit = situacoes(v)
                return (
                  <li key={v.id || v.data} className="relative pb-6 pl-8 last:pb-0">
                    {i < visitas.length - 1 && <span className="absolute top-3 bottom-0 left-[0.6rem] w-0.5 bg-linha" aria-hidden="true" />}
                    <span
                      className={`absolute top-1 left-0 size-5 rounded-full ring-4 ring-white ${i === 0 ? 'bg-floresta' : 'bg-salvia'}`}
                      aria-hidden="true"
                    />
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <h3 className="num font-bold">{dataLonga(v.data)}</h3>
                      {i === 0 && <span className="rounded-full bg-floresta px-2 py-0.5 text-xs font-semibold text-marfim">Mais recente</span>}
                      {prox && <span className="text-xs text-tinta-suave">{diasEntre(prox.data, v.data)} dias depois da visita anterior</span>}
                    </div>
                    <ul className="mt-1.5 flex flex-wrap gap-1.5">
                      {sit.length ? (
                        sit.map((s) => (
                          <li key={s} className="rounded-lg bg-salvia-claro px-2.5 py-1 text-xs text-floresta">
                            {s}
                          </li>
                        ))
                      ) : (
                        <li className="rounded-lg bg-marfim px-2.5 py-1 text-xs text-tinta-suave">Nenhuma situação relatada</li>
                      )}
                      <li className="num rounded-lg px-2.5 py-1 text-xs text-tinta-suave ring-1 ring-linha">{pontosDaFicha(v)} pontos na ficha</li>
                    </ul>
                    {v.resumo && <p className="mt-2 max-w-[68ch] text-sm leading-relaxed">{v.resumo}</p>}
                  </li>
                )
              })}
            </ol>
          </section>
        </div>

        <div className="space-y-6 lg:sticky lg:top-10">
          <section aria-label="Checklist da próxima visita" className="rounded-3xl bg-white shadow-cartao p-5 ring-2 ring-verde/30 sm:p-6">
            <ChecklistVisita f={f} />
          </section>

          {/* Cadastro */}
          <section aria-labelledby="t-cadastro" className="rounded-3xl bg-white shadow-cartao p-5 ring-1 ring-linha sm:p-6">
            <h2 id="t-cadastro" className="text-lg font-bold text-floresta">{ROTULO_COMPLETUDE[cad.estado]}</h2>
            {cad.faltando.length === 0 ? (
              <p className="mt-1 text-sm text-tinta-suave">Nome, idade, rua, bairro e resumo estão preenchidos.</p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {cad.faltando.map((c) => (
                  <li key={c.campo} className="rounded-xl bg-marfim p-3 text-sm">
                    <p className="font-semibold">Falta: {c.campo.toLowerCase()}</p>
                    <p className="mt-0.5 text-tinta-suave">{c.porque}</p>
                    <p className="mt-1 text-floresta">
                      <span className="font-semibold">Na próxima visita:</span> {c.sugestao}
                    </p>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs leading-relaxed text-tinta-suave">
              Situações como morar sozinho, falta de medicamento e vacina atrasada só ficam marcadas quando são relatadas.
              Desmarcado quer dizer "não relatado", não "não tem".
            </p>
          </section>

          {/* Prioridade */}
          <section aria-labelledby="t-motivos" className="rounded-3xl bg-white shadow-cartao p-5 ring-1 ring-linha sm:p-6">
            <h2 id="t-motivos" className="text-lg font-bold text-floresta">
              Por que está em prioridade {f.nivel === 'alto' ? 'alta' : f.nivel === 'medio' ? 'média' : 'baixa'}
            </h2>
            <p className="num mt-1 text-sm text-tinta-suave">{f.prioridade} pontos hoje</p>
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {f.motivos.map((m) => (
                <li key={m} className="rounded-lg bg-salvia-claro px-2.5 py-1 text-xs text-floresta">
                  {m}
                </li>
              ))}
            </ul>
            <button
              onClick={() => irPara({ tela: 'prioridade' })}
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-verde hover:underline"
            >
              <HelpCircle className="size-4" aria-hidden="true" />
              Como funciona a prioridade?
            </button>
          </section>
        </div>
      </div>
    </>
  )
}
