import { useEffect, useState } from 'react'
import { listarFamilias, type Familia } from '../api'
import { padroesDoTerritorio } from '../territorio'

const COR = {
  alto: 'bg-red-100 text-red-800',
  medio: 'bg-amber-100 text-amber-800',
  baixo: 'bg-emerald-100 text-emerald-800',
}

export default function Painel() {
  const [itens, setItens] = useState<Familia[]>([])
  const [erro, setErro] = useState('')

  useEffect(() => {
    listarFamilias().then(setItens).catch((e) => setErro(e.message))
  }, [])

  if (erro) return <p className="text-sm text-red-700">{erro}</p>

  const padroes = padroesDoTerritorio(itens)

  return (
    <section className="space-y-3">
      <h2 className="font-medium">Acompanhamentos por prioridade</h2>
      <p className="text-xs text-stone-500">
        Prioridade calculada por regras transparentes. A equipe de saúde revisa e decide.
      </p>
      {padroes.length > 0 && (
        <div className="rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-200">
          <h3 className="font-medium text-amber-950">Padrões do território</h3>
          <p className="text-xs text-amber-900">
            O mesmo problema em várias famílias da mesma rua pode ter causa coletiva, não individual.
          </p>
          <ul className="mt-3 space-y-3">
            {padroes.map((p) => (
              <li key={p.rua + p.tema} className="text-sm">
                <p>
                  <strong>{p.familias.length} famílias</strong> em <strong>{p.rua}</strong> com {p.tema}
                  <span className="text-stone-600"> ({p.familias.map((f) => f.nome_ficticio).join(', ')})</span>
                </p>
                <p className="text-xs text-amber-900">Sugestão: {p.hipotese}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
      {itens.map((f) => (
        <article key={f.id} className="rounded-2xl bg-white p-4 ring-1 ring-stone-200">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-medium">
                {f.nome_ficticio}
                {f.idade ? `, ${f.idade}` : ''}
              </h3>
              <p className="text-sm text-stone-600">{f.rua}</p>
            </div>
            <span className={`rounded-full px-3 py-1 text-xs ${COR[f.nivel]}`}>{f.nivel}</span>
          </div>
          <p className="mt-2 text-sm">{f.resumo}</p>
          <ul className="mt-2 list-disc pl-5 text-xs text-stone-600">
            {f.motivos.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </article>
      ))}
    </section>
  )
}
