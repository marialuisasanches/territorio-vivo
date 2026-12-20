import { useEffect, useState } from 'react'
import { listarFamilias, type Familia } from '../api'
import { LIMITE_SILENCIO, emSilencio, falar, ruasEmSilencio, textoDevolutiva } from '../territorio'

const COR_NIVEL = {
  alto: 'bg-red-100 text-red-800',
  medio: 'bg-amber-100 text-amber-800',
  baixo: 'bg-emerald-100 text-emerald-800',
}

export default function Silencio() {
  const [familias, setFamilias] = useState<Familia[]>([])
  const [erro, setErro] = useState('')
  const [falando, setFalando] = useState(false)

  useEffect(() => {
    listarFamilias().then(setFamilias).catch((e) => setErro(e.message))
    return () => window.speechSynthesis?.cancel()
  }, [])

  if (erro) return <p className="text-sm text-red-700">{erro}</p>

  const silenciosas = familias.filter(emSilencio)
  const ruas = ruasEmSilencio(familias)
  const altoRisco = silenciosas.filter((f) => f.nivel === 'alto').length

  function ouvir() {
    if (falando) {
      window.speechSynthesis.cancel()
      setFalando(false)
      return
    }
    if (falar(textoDevolutiva(familias), () => setFalando(false))) setFalando(true)
    else setErro('Este navegador não tem síntese de voz.')
  }

  return (
    <section className="space-y-6">
      <div className="rounded-2xl bg-stone-900 p-5 text-white">
        <h2 className="text-lg font-semibold">Zonas de Silêncio</h2>
        <p className="mt-1 text-sm text-stone-300">
          O mais perigoso não é o que está no sistema: é o que não aparece nos dados.
        </p>
        <div className="mt-4 grid grid-cols-3 gap-3 text-center">
          <div>
            <p className="text-2xl font-semibold">{silenciosas.length}</p>
            <p className="text-xs text-stone-300">de {familias.length} famílias sem visita há {LIMITE_SILENCIO}+ dias</p>
          </div>
          <div>
            <p className="text-2xl font-semibold">{altoRisco}</p>
            <p className="text-xs text-stone-300">delas com prioridade alta</p>
          </div>
          <div>
            <p className="text-2xl font-semibold">{ruas.length}</p>
            <p className="text-xs text-stone-300">ruas com famílias em silêncio</p>
          </div>
        </div>
        <button
          onClick={ouvir}
          disabled={!familias.length}
          className="mt-4 rounded-full bg-white px-4 py-2 text-sm font-medium text-stone-900 disabled:opacity-40"
        >
          {falando ? '■ Parar' : '🔊 Ouvir resumo para o ACS'}
        </button>
      </div>

      <div className="space-y-3">
        <h3 className="font-medium">Onde o silêncio se concentra</h3>
        {ruas.map((r) => {
          const pct = Math.round((r.silenciosas.length / r.total) * 100)
          return (
            <article key={r.rua} className="rounded-2xl bg-white p-4 ring-1 ring-stone-200">
              <div className="flex items-baseline justify-between gap-3">
                <h4 className="font-medium">{r.rua}</h4>
                <span className="text-xs text-stone-500">
                  {r.silenciosas.length} de {r.total} famílias
                </span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-stone-100">
                <div className="h-full rounded-full bg-stone-900" style={{ width: `${pct}%` }} />
              </div>
              <ul className="mt-3 space-y-2">
                {r.silenciosas.map((f) => (
                  <li key={f.id} className="flex items-start justify-between gap-3 text-sm">
                    <div>
                      <span className="font-medium">{f.nome_ficticio}</span>
                      {f.idade ? <span className="text-stone-500">, {f.idade}</span> : null}
                      <p className="text-xs text-stone-500">{f.motivos.filter((m) => !m.startsWith('Sem visita')).join(' · ')}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className={`rounded-full px-2 py-0.5 text-xs ${COR_NIVEL[f.nivel]}`}>{f.nivel}</span>
                      <span className="rounded-full bg-stone-900 px-2 py-0.5 text-xs text-white">{f.dias_sem_visita} dias</span>
                    </div>
                  </li>
                ))}
              </ul>
            </article>
          )
        })}
        {ruas.length === 0 && <p className="text-sm text-stone-500">Nenhuma família em silêncio.</p>}
      </div>
    </section>
  )
}
