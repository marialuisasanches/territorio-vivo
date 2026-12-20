// "Como funciona a prioridade?": as regras vêm de web/src/prioridade.ts, espelho de api/lib/prioridade.php.
// Os exemplos são famílias fictícias do banco, e cada soma é conferida com a pontuação calculada no servidor.
import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, Calculator, CircleAlert } from 'lucide-react'
import { listarFamilias, type Familia } from '../api'
import { LIMITE_DIAS_PRIORIDADE, NIVEIS_PRIORIDADE, REGRAS, pontuar } from '../prioridade'
import { Cabecalho, Carregando, Erro, SeloNivel } from '../ui'

type Props = { aoAbrirFamilia: (id: number) => void }

export default function Prioridade({ aoAbrirFamilia }: Props) {
  const [familias, setFamilias] = useState<Familia[]>([])
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(true)
  const [escolhida, setEscolhida] = useState<number | null>(null)

  useEffect(() => {
    listarFamilias()
      .then(setFamilias)
      .catch((e) => setErro(e.message))
      .finally(() => setCarregando(false))
  }, [])

  // Um exemplo de cada nível, preferindo famílias com mais fatores diferentes.
  const exemplos = useMemo(() => {
    const porNivel = NIVEIS_PRIORIDADE.map((n) =>
      familias
        .filter((f) => f.nivel === n.nivel)
        .sort((a, b) => pontuar(b, b.dias_sem_visita).aplicadas.length - pontuar(a, a.dias_sem_visita).aplicadas.length)[0],
    )
    return porNivel.filter(Boolean) as Familia[]
  }, [familias])

  const ordenadas = useMemo(() => [...familias].sort((a, b) => a.nome_ficticio.localeCompare(b.nome_ficticio, 'pt-BR')), [familias])
  const escolhidaF = familias.find((f) => f.id === escolhida) ?? null

  return (
    <>
      <Cabecalho
        titulo="Como funciona a prioridade?"
        descricao="A prioridade é uma soma de pontos com regras fixas e públicas. A IA não participa do cálculo: ela só organiza o relato em ficha, e o ACS revisa antes de salvar."
      />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <section aria-labelledby="t-regras" className="rounded-3xl bg-white shadow-cartao p-5 ring-1 ring-linha sm:p-6">
          <h2 id="t-regras" className="text-lg font-bold text-floresta">1. O que soma pontos</h2>
          <p className="mt-1 text-sm text-tinta-suave">Cada situação relatada na ficha soma pontos. Os pontos se acumulam.</p>
          <table className="mt-4 w-full text-left text-sm">
            <thead>
              <tr className="border-b border-linha text-xs text-tinta-suave">
                <th scope="col" className="py-2 pr-3 font-semibold">Situação</th>
                <th scope="col" className="py-2 text-right font-semibold">Pontos</th>
              </tr>
            </thead>
            <tbody>
              {REGRAS.map((r) => (
                <tr key={r.id} className="border-b border-linha last:border-0 align-top">
                  <td className="py-3 pr-3">
                    <p className="font-semibold">{r.rotulo}</p>
                    <p className="mt-0.5 text-tinta-suave">{r.explicacao}</p>
                  </td>
                  <td className="num py-3 text-right text-lg font-bold text-floresta">+{r.pontos}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <div className="space-y-6">
          <section aria-labelledby="t-niveis" className="rounded-3xl bg-white shadow-cartao p-5 ring-1 ring-linha sm:p-6">
            <h2 id="t-niveis" className="text-lg font-bold text-floresta">2. Como a soma vira nível</h2>
            <ul className="mt-3 space-y-2">
              {NIVEIS_PRIORIDADE.map((n) => (
                <li key={n.nivel} className="flex items-center justify-between gap-3 rounded-xl bg-marfim px-3 py-2.5">
                  <SeloNivel nivel={n.nivel} />
                  <span className="num text-sm font-semibold">{n.regra}</span>
                </li>
              ))}
            </ul>
          </section>
          <section aria-labelledby="t-tempo" className="rounded-3xl bg-white shadow-cartao p-5 ring-1 ring-linha sm:p-6">
            <h2 id="t-tempo" className="text-lg font-bold text-floresta">3. E o tempo sem visita?</h2>
            <p className="mt-2 text-sm leading-relaxed">
              A partir de <strong>{LIMITE_DIAS_PRIORIDADE} dias</strong> sem visita, a família ganha <strong>+1 ponto</strong>. Isso
              pode subir o nível: uma família com 4 pontos passa para prioridade alta se ficar {LIMITE_DIAS_PRIORIDADE} dias sem
              visita. O mesmo limite coloca a família nas Zonas de Silêncio e na busca ativa.
            </p>
            <p className="mt-2 text-sm leading-relaxed text-tinta-suave">
              Quando uma visita é registrada, a contagem de dias volta a zero e o ponto do tempo sai da soma.
            </p>
          </section>
          <section className="rounded-3xl bg-mostarda-claro p-5 text-sm leading-relaxed text-mostarda-texto sm:p-6">
            <p className="font-semibold">O que a prioridade não é</p>
            <p className="mt-1">
              Não é diagnóstico nem avaliação de gravidade. Ela ajuda a decidir a ordem das próximas visitas. Situações não
              relatadas não somam pontos. A decisão é sempre do ACS e da equipe de saúde.
            </p>
          </section>
        </div>
      </div>

      {erro && <div className="mt-6"><Erro texto={erro} /></div>}
      {carregando && <Carregando />}
      {!carregando && !erro && familias.length > 0 && (
        <>
          <section aria-labelledby="t-exemplos" className="mt-8">
            <h2 id="t-exemplos" className="text-lg font-bold text-floresta">4. Exemplos com famílias fictícias do território</h2>
            <p className="mt-1 text-sm text-tinta-suave">A conta abaixo é a mesma que o servidor fez para cada família.</p>
            <ul className="mt-4 grid gap-4 md:grid-cols-3">
              {exemplos.map((f) => (
                <li key={f.id}>
                  <Conta f={f} aoAbrir={() => aoAbrirFamilia(f.id)} />
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="t-qualquer" className="mt-8 rounded-3xl bg-white shadow-cartao p-5 ring-1 ring-linha sm:p-6">
            <h2 id="t-qualquer" className="flex items-center gap-2 text-lg font-bold text-floresta">
              <Calculator className="size-5" aria-hidden="true" />
              Por que uma família recebeu esta classificação?
            </h2>
            <label className="mt-3 block text-sm font-semibold">
              <span className="block">Escolha uma família</span>
              <select
                className="mt-2 block w-full max-w-md rounded-xl border border-linha bg-white px-3 py-2.5 text-sm font-normal"
                value={escolhida ?? ''}
                onChange={(e) => setEscolhida(e.target.value ? Number(e.target.value) : null)}
              >
                <option value="">Selecione…</option>
                {ordenadas.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.nome_ficticio}
                    {f.idade !== null ? `, ${f.idade}` : ''} ({f.bairro || f.rua || 'sem endereço'})
                  </option>
                ))}
              </select>
            </label>
            {escolhidaF && (
              <div className="mt-4 max-w-md">
                <Conta f={escolhidaF} aoAbrir={() => aoAbrirFamilia(escolhidaF.id)} />
              </div>
            )}
          </section>
        </>
      )}
    </>
  )
}

function Conta({ f, aoAbrir }: { f: Familia; aoAbrir: () => void }) {
  const c = pontuar(f, f.dias_sem_visita)
  const confere = c.pontos === f.prioridade && c.nivel === f.nivel
  return (
    <div className="h-full rounded-3xl bg-white shadow-cartao p-5 ring-1 ring-linha">
      <div className="flex items-start justify-between gap-2">
        <p className="font-bold leading-snug">
          {f.nome_ficticio}
          {f.idade !== null && <span className="font-medium text-tinta-suave">, {f.idade} anos</span>}
        </p>
        <SeloNivel nivel={f.nivel} curto />
      </div>
      <ul className="mt-3 space-y-1 text-sm">
        {c.aplicadas.length === 0 && <li className="text-tinta-suave">Nenhuma situação que some pontos.</li>}
        {c.aplicadas.map((r) => (
          <li key={r.id} className="flex justify-between gap-3">
            <span>{r.id === 'tempo' ? `Sem visita há ${f.dias_sem_visita} dias` : r.rotulo}</span>
            <span className="num font-semibold">+{r.pontos}</span>
          </li>
        ))}
        <li className="flex justify-between gap-3 border-t border-linha pt-1.5 font-bold">
          <span>Total</span>
          <span className="num">{c.pontos} pontos</span>
        </li>
      </ul>
      {!confere && (
        <p role="alert" className="mt-2 flex gap-1.5 text-xs text-alerta">
          <CircleAlert className="size-3.5 shrink-0" aria-hidden="true" />
          A conta da tela ({c.pontos}) difere da do servidor ({f.prioridade}). Vale conferir as regras.
        </p>
      )}
      <button onClick={aoAbrir} className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-verde hover:underline">
        Ver acompanhamento <ArrowRight className="size-3.5" aria-hidden="true" />
      </button>
    </div>
  )
}
