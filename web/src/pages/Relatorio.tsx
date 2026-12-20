// Relatório do território: cobertura, resumo do período, pendências, bairros e sugestões.
// Tudo calculado na hora a partir das famílias e visitas do banco (fictício). Nenhum número é estimado.
// Imprimir / salvar em PDF usa a impressão do próprio navegador (sem biblioteca extra).
import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, Lightbulb, Printer } from 'lucide-react'
import { listarFamilias, type Familia } from '../api'
import { cobertura, comparar, completude, evolucaoCobertura, hojeDoServidor, visitasNoPeriodo } from '../acompanhamento'
import { COR_CLASSE, MINIMO_FAMILIAS, indicadoresPorBairro } from '../mapaBairros'
import { buscaAtiva } from '../radar'
import { LIMITE_SILENCIO, padroesDoTerritorio } from '../territorio'
import { dataCurta } from '../formato'
import { Cabecalho, Carregando, Erro } from '../ui'

type Props = { aoVerBairro: (b: string) => void; aoAbrirFamilia: (id: number) => void }

const PERIODOS = [
  { dias: 7, rotulo: 'Últimos 7 dias' },
  { dias: 30, rotulo: 'Últimos 30 dias' },
] as const

const pct = (x: number) => `${Math.round(x * 100)}%`
const dataLonga = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/')

export default function Relatorio({ aoVerBairro, aoAbrirFamilia }: Props) {
  const [familias, setFamilias] = useState<Familia[]>([])
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(true)
  const [dias, setDias] = useState<number>(7)

  useEffect(() => {
    listarFamilias()
      .then(setFamilias)
      .catch((e) => setErro(e.message))
      .finally(() => setCarregando(false))
  }, [])

  const dados = useMemo(() => {
    if (!familias.length) return null
    const hoje = hojeDoServidor(familias)
    const cob = cobertura(familias, dias)
    const vis = visitasNoPeriodo(familias, dias)
    const busca = buscaAtiva(familias)
    const niveis = { alto: 0, medio: 0, baixo: 0 }
    for (const f of familias) niveis[f.nivel]++
    const atencao = familias.filter((f) => comparar(f).atencaoCrescente)
    const cadastro = familias.filter((f) => completude(f).estado !== 'completo')
    const pendencias = [
      { rotulo: 'Sem medicamento de uso contínuo', n: familias.filter((f) => f.sem_medicamento).length },
      { rotulo: 'Sintoma relatado na última visita', n: familias.filter((f) => f.sintoma.trim()).length },
      { rotulo: 'Vacinação atrasada', n: familias.filter((f) => f.vacina_atrasada).length },
      { rotulo: 'Pessoa idosa morando sozinha', n: familias.filter((f) => f.mora_sozinho && (f.idade ?? 0) >= 60).length },
      { rotulo: 'Atenção crescente entre visitas', n: atencao.length },
      { rotulo: 'Cadastro a completar', n: cadastro.length },
    ].sort((a, b) => b.n - a.n)
    const ind = [...indicadoresPorBairro(familias, '30').values()]
    const bairros = ind.filter((i) => i.suficiente).sort((a, b) => b.proporcao - a.proporcao || b.total - a.total)
    const insuficientes = ind.filter((i) => !i.suficiente).length
    const semBairro = familias.filter((f) => !f.bairro).length
    const atencaoBairros = bairros.filter((b) => b.classe !== 'baixa')
    const visitadasPorBairro = new Map<string, number>()
    for (const f of familias) if (f.bairro && f.dias_sem_visita < dias) visitadasPorBairro.set(f.bairro, (visitadasPorBairro.get(f.bairro) ?? 0) + 1)
    const evolucao = evolucaoCobertura(familias)
    const padroes = padroesDoTerritorio(familias)

    // Sugestões por regras, a partir dos números acima.
    const sug: string[] = []
    const altaBusca = busca.filter((f) => f.nivel === 'alto').length
    if (busca.length)
      sug.push(`Priorizar a busca ativa das ${busca.length} famílias sem visita há ${LIMITE_SILENCIO} dias ou mais${altaBusca ? `, começando pelas ${altaBusca} com prioridade alta` : ''}.`)
    const criticos = bairros.filter((b) => b.classe === 'alta').map((b) => b.bairro)
    if (criticos.length) sug.push(`Concentrar visitas em ${criticos.slice(0, 3).join(', ')}: mais da metade das famílias sem visita recente.`)
    const semMed = familias.filter((f) => f.sem_medicamento).length
    if (semMed >= 3) sug.push(`Levar à equipe a falta de medicamento relatada por ${semMed} famílias: pode ser questão de abastecimento da farmácia da UBS.`)
    const vac = familias.filter((f) => f.vacina_atrasada).length
    if (vac) sug.push(`Combinar com a sala de vacina a atualização de ${vac} ${vac === 1 ? 'caderneta' : 'cadernetas'}.`)
    if (atencao.length) sug.push(`Rever as ${atencao.length} famílias com atenção crescente (Painel, filtro "Atenção crescente").`)
    if (cadastro.length) sug.push(`Completar ${cadastro.length} cadastros nas próximas visitas (principalmente idade e bairro).`)
    for (const p of padroes.slice(0, 2)) sug.push(`${p.rua}: ${p.familias.length} famílias com ${p.tema}. ${p.hipotese}`)

    return { hoje, cob, vis, busca, niveis, pendencias, bairros, insuficientes, semBairro, atencaoBairros, visitadasPorBairro, evolucao, sug }
  }, [familias, dias])

  const periodo = PERIODOS.find((p) => p.dias === dias)!.rotulo.toLowerCase()

  return (
    <>
      <Cabecalho
        titulo="Relatório do território"
        descricao="Cobertura, pendências e bairros que merecem atenção, calculados agora a partir das visitas registradas. Dados fictícios de demonstração."
        acao={
          dados ? (
            <div className="nao-imprimir flex flex-wrap items-center gap-2">
              <div role="radiogroup" aria-label="Período" className="flex gap-1.5">
                {PERIODOS.map((p) => (
                  <button
                    key={p.dias}
                    role="radio"
                    aria-checked={dias === p.dias}
                    onClick={() => setDias(p.dias)}
                    className={`min-h-10 rounded-full px-3.5 text-sm font-semibold ring-1 ${
                      dias === p.dias ? 'bg-floresta text-marfim ring-floresta' : 'bg-white text-tinta ring-linha hover:ring-verde/50'
                    }`}
                  >
                    {p.rotulo}
                  </button>
                ))}
              </div>
              <button
                onClick={() => window.print()}
                className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-floresta px-4 text-sm font-semibold text-marfim hover:bg-verde"
              >
                <Printer className="size-4" aria-hidden="true" />
                Imprimir ou salvar em PDF
              </button>
            </div>
          ) : undefined
        }
      />
      {erro && <Erro texto={erro} />}
      {carregando && <Carregando />}
      {!carregando && !erro && !dados && (
        <p className="rounded-2xl bg-white p-6 text-sm text-tinta-suave ring-1 ring-linha">Nenhuma família registrada ainda.</p>
      )}
      {dados && (
        <>
          <p className="mb-5 text-sm text-tinta-suave">
            Período: <strong className="font-semibold text-tinta">{periodo}</strong>, até {dataLonga(dados.hoje)}. Gerado em{' '}
            {dataLonga(dados.hoje)} pelo Território Vivo.
          </p>

          {/* Cobertura */}
          <section aria-labelledby="t-cob" className="rounded-3xl bg-floresta p-5 text-marfim sm:p-7">
            <h2 id="t-cob" className="text-lg font-bold">Cobertura territorial</h2>
            <p className="mt-1 text-sm text-marfim/75">Famílias com pelo menos uma visita nos {periodo}.</p>
            <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:items-end">
              <div>
                <p className="flex flex-wrap items-end gap-x-3 gap-y-1">
                  <span className="num text-6xl leading-none font-bold tracking-[-0.04em]">{pct(dados.cob.proporcao)}</span>
                  <span className="pb-1 text-sm text-marfim/85">
                    <span className="num font-bold text-marfim">{dados.cob.visitadas}</span> de{' '}
                    <span className="num font-bold text-marfim">{dados.cob.total}</span> famílias visitadas
                  </span>
                </p>
                <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-white/15" aria-hidden="true">
                  <div className="h-full rounded-full bg-marfim" style={{ width: pct(dados.cob.proporcao) }} />
                </div>
                <p className="mt-3 text-sm text-marfim/85">
                  <span className="num font-bold text-marfim">{dados.cob.pendentes}</span> famílias ainda precisam de visita neste período.
                </p>
              </div>
              {dados.evolucao && <Evolucao pontos={dados.evolucao} />}
            </div>
          </section>

          {/* Resumo do período */}
          <section aria-labelledby="t-periodo" className="mt-6 rounded-3xl bg-white shadow-cartao p-5 ring-1 ring-linha sm:p-7">
            <h2 id="t-periodo" className="text-lg font-bold text-floresta">Resumo dos {periodo}</h2>
            <dl className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Kpi valor={dados.cob.total} rotulo="famílias cadastradas" />
              <Kpi valor={dados.vis.visitas} rotulo={`visitas registradas nos ${periodo}`} nota={dados.vis.exato ? undefined : 'Sem histórico no banco: conta só a última visita de cada família.'} />
              <Kpi valor={dados.busca.length} rotulo={`continuam sem visita há ${LIMITE_SILENCIO}+ dias`} destaque={dados.busca.length > 0} />
              <Kpi valor={dados.niveis.alto} rotulo="com prioridade alta" />
            </dl>

            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div>
                <h3 className="text-sm font-bold text-floresta">Distribuição das prioridades</h3>
                <div className="mt-3 flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
                  {(['alto', 'medio', 'baixo'] as const).map((n) =>
                    dados.niveis[n] ? (
                      <div key={n} className={n === 'alto' ? 'bg-alerta' : n === 'medio' ? 'bg-mostarda' : 'bg-verde'} style={{ flexGrow: dados.niveis[n] }} />
                    ) : null,
                  )}
                </div>
                <ul className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                  {(
                    [
                      ['alto', 'alta', 'bg-alerta'],
                      ['medio', 'média', 'bg-mostarda'],
                      ['baixo', 'baixa', 'bg-verde'],
                    ] as const
                  ).map(([n, r, cor]) => (
                    <li key={n} className="flex items-center gap-2">
                      <span className={`size-2.5 rounded-full ${cor}`} aria-hidden="true" />
                      <span className="num font-bold">{dados.niveis[n]}</span> prioridade {r}
                      <span className="num text-tinta-suave">({pct(dados.niveis[n] / dados.cob.total)})</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-sm font-bold text-floresta">Principais pendências (situação na última visita)</h3>
                <ul className="mt-3 space-y-2">
                  {dados.pendencias.map((p) => (
                    <li key={p.rotulo} className="grid grid-cols-[minmax(0,1fr)_2.5rem] items-center gap-x-3 text-sm">
                      <span>{p.rotulo}</span>
                      <span className="num text-right font-bold">{p.n}</span>
                      <span className="col-span-2 mt-1 h-1.5 overflow-hidden rounded-full bg-marfim" aria-hidden="true">
                        <span className="block h-full rounded-full bg-verde" style={{ width: pct(p.n / dados.cob.total) }} />
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div>
                <h3 className="text-sm font-bold text-floresta">Bairros que merecem atenção</h3>
                {dados.atencaoBairros.length === 0 ? (
                  <p className="mt-2 text-sm text-tinta-suave">Nenhum bairro com 25% ou mais das famílias sem visita recente.</p>
                ) : (
                  <ul className="mt-2 space-y-1">
                    {dados.atencaoBairros.map((b) => (
                      <li key={b.bairro}>
                        <button
                          onClick={() => aoVerBairro(b.bairro)}
                          className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm hover:bg-marfim"
                        >
                          <span className="flex min-w-0 items-start gap-2">
                            <span className="mt-1.5 size-2.5 shrink-0 rounded-full" style={{ background: COR_CLASSE[b.classe] }} aria-hidden="true" />
                            <span className="min-w-0">
                              {b.bairro}
                              <span className="block text-xs text-tinta-suave">{b.classe === 'alta' ? 'alta concentração' : 'concentração moderada'}</span>
                            </span>
                          </span>
                          <span className="num shrink-0 font-semibold whitespace-nowrap">
                            {b.semVisita30} de {b.total} sem visita
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <h3 className="flex items-center gap-1.5 text-sm font-bold text-floresta">
                  <Lightbulb className="size-4" aria-hidden="true" />
                  Sugestões de ações para o ACS
                </h3>
                <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm leading-snug">
                  {dados.sug.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
                <p className="mt-2 text-xs text-tinta-suave">Geradas por regras a partir dos números acima. A decisão é da equipe de saúde.</p>
              </div>
            </div>

            {dados.busca.length > 0 && (
              <div className="mt-6">
                <h3 className="text-sm font-bold text-floresta">Famílias que continuam sem acompanhamento (as 10 há mais tempo)</h3>
                <ol className="mt-2 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                  {dados.busca.slice(0, 10).map((f) => (
                    <li key={f.id}>
                      <button onClick={() => aoAbrirFamilia(f.id)} className="flex w-full justify-between gap-3 rounded-lg px-2 py-1 text-left hover:bg-marfim">
                        <span>
                          {f.nome_ficticio} <span className="text-tinta-suave">({f.bairro || 'sem bairro'})</span>
                        </span>
                        <span className="num shrink-0 font-semibold whitespace-nowrap">{f.dias_sem_visita} dias</span>
                      </button>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </section>

          {/* Comparativo entre bairros */}
          <section aria-labelledby="t-comp" className="quebra-antes mt-6 rounded-3xl bg-white shadow-cartao p-5 ring-1 ring-linha sm:p-7">
            <h2 id="t-comp" className="text-lg font-bold text-floresta">Comparativo entre bairros</h2>
            <p className="mt-1 text-sm text-tinta-suave">
              Ordenado pela proporção de famílias sem visita há {LIMITE_SILENCIO} dias ou mais. Só entram bairros com{' '}
              {MINIMO_FAMILIAS} ou mais famílias, para não expor famílias nem tirar conclusão de amostra pequena
              {dados.insuficientes ? ` (${dados.insuficientes} ${dados.insuficientes === 1 ? 'bairro ficou' : 'bairros ficaram'} de fora)` : ''}
              {dados.semBairro ? `; ${dados.semBairro} ${dados.semBairro === 1 ? 'família está' : 'famílias estão'} sem bairro` : ''}.
            </p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[40rem] text-left text-sm">
                <thead>
                  <tr className="border-b border-linha text-xs text-tinta-suave">
                    <th scope="col" className="py-2 pr-3 font-semibold">Bairro</th>
                    <th scope="col" className="num py-2 pr-3 text-right font-semibold">Famílias</th>
                    <th scope="col" className="num py-2 pr-3 text-right font-semibold">Visitadas ({dias} dias)</th>
                    <th scope="col" className="num py-2 pr-3 text-right font-semibold">Sem visita 30+</th>
                    <th scope="col" className="py-2 pr-3 font-semibold">% sem acompanhamento</th>
                    <th scope="col" className="num py-2 text-right font-semibold">Prioridade alta</th>
                  </tr>
                </thead>
                <tbody>
                  {dados.bairros.map((b) => (
                    <tr key={b.bairro} className="border-b border-linha last:border-0">
                      <th scope="row" className="py-2 pr-3 font-semibold">
                        <button onClick={() => aoVerBairro(b.bairro)} className="text-left hover:underline">
                          {b.bairro}
                        </button>
                      </th>
                      <td className="num py-2 pr-3 text-right">{b.total}</td>
                      <td className="num py-2 pr-3 text-right">{dados.visitadasPorBairro.get(b.bairro) ?? 0}</td>
                      <td className="num py-2 pr-3 text-right">{b.semVisita30}</td>
                      <td className="py-2 pr-3">
                        <span className="flex items-center gap-2" title={`${b.semVisita30} de ${b.total} famílias sem visita há 30+ dias`}>
                          <span className="h-2 w-28 shrink-0 overflow-hidden rounded-full bg-marfim" aria-hidden="true">
                            <span className="block h-full rounded-full bg-floresta" style={{ width: pct(b.proporcao) }} />
                          </span>
                          <span className="num font-semibold">{pct(b.proporcao)}</span>
                        </span>
                      </td>
                      <td className="num py-2 text-right">{b.prioridadeAlta}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {dados.bairros.length === 0 && (
              <p className="mt-3 text-sm text-tinta-suave">Nenhum bairro tem {MINIMO_FAMILIAS} ou mais famílias ainda.</p>
            )}
            <p className="mt-3 text-xs text-tinta-suave">
              A evolução por bairro ao longo do tempo ainda não aparece: o histórico só existe a partir das visitas registradas
              depois da ativação, e as poucas semanas de dados levariam a conclusões enganosas.
            </p>
          </section>
          <button
            onClick={() => aoVerBairro('')}
            className="nao-imprimir mt-4 inline-flex items-center gap-1 text-sm font-semibold text-verde hover:underline"
          >
            Ir para o Painel <ArrowRight className="size-3.5" aria-hidden="true" />
          </button>
        </>
      )}
    </>
  )
}

function Kpi({ valor, rotulo, nota, destaque = false }: { valor: number; rotulo: string; nota?: string; destaque?: boolean }) {
  return (
    <div className={`flex flex-col-reverse justify-end rounded-2xl p-4 ${destaque ? 'bg-alerta-claro' : 'bg-marfim'}`}>
      <dt className="mt-0.5 text-sm leading-snug text-tinta-suave">
        {rotulo}
        {nota && <span className="mt-1 block text-xs">{nota}</span>}
      </dt>
      <dd className={`num text-3xl font-bold ${destaque ? 'text-alerta' : 'text-floresta'}`}>{valor}</dd>
    </div>
  )
}

// Evolução da cobertura de 30 dias, semana a semana, reconstruída pelo histórico de visitas.
function Evolucao({ pontos }: { pontos: { ate: string; proporcao: number; cobertas: number; total: number }[] }) {
  return (
    <figure>
      <figcaption className="text-sm font-semibold">Cobertura de 30 dias, semana a semana</figcaption>
      <div className="mt-3 flex h-32 items-end gap-2" role="img" aria-label={`Cobertura de 30 dias nas últimas ${pontos.length} semanas: ${pontos.map((p) => `${dataCurta(p.ate)} ${pct(p.proporcao)}`).join(', ')}`}>
        {pontos.map((p, i) => (
          <div key={p.ate} className="group flex h-full flex-1 flex-col items-center justify-end" title={`Até ${dataCurta(p.ate)}: ${p.cobertas} de ${p.total} famílias (${pct(p.proporcao)})`}>
            {(i === pontos.length - 1 || i === 0) && <span className="num mb-1 text-xs font-semibold">{pct(p.proporcao)}</span>}
            <div
              className={`w-full max-w-10 rounded-t-[4px] ${i === pontos.length - 1 ? 'bg-marfim' : 'bg-marfim/45 group-hover:bg-marfim/70'}`}
              style={{ height: `${Math.max(2, p.proporcao * 100)}%` }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex gap-2 text-[0.7rem] text-marfim/70" aria-hidden="true">
        {pontos.map((p, i) => (
          <span key={p.ate} className={`num min-w-0 flex-1 text-center ${i % 2 === (pontos.length - 1) % 2 ? '' : 'invisible sm:visible'}`}>
            {dataCurta(p.ate)}
          </span>
        ))}
      </div>
      <details className="nao-imprimir mt-2 text-xs text-marfim/80">
        <summary className="cursor-pointer font-semibold">Ver como tabela</summary>
        <table className="mt-1.5 w-full text-left">
          <thead>
            <tr>
              <th scope="col" className="py-0.5 font-semibold">Semana até</th>
              <th scope="col" className="py-0.5 text-right font-semibold">Famílias visitadas em 30 dias</th>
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
      <p className="mt-2 text-xs text-marfim/65">Só contam famílias que já tinham visita registrada em cada data.</p>
    </figure>
  )
}
