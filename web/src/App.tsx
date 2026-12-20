import { useState } from 'react'
import Registrar from './pages/Registrar'
import Painel from './pages/Painel'
import Silencio from './pages/Silencio'

const ABAS = [
  { id: 'registrar', nome: 'Registrar visita' },
  { id: 'painel', nome: 'Painel' },
  { id: 'silencio', nome: 'Zonas de Silêncio' },
] as const

export default function App() {
  const [aba, setAba] = useState<(typeof ABAS)[number]['id']>('registrar')

  return (
    <div className="mx-auto max-w-3xl px-4 pb-16">
      <header className="py-6">
        <h1 className="text-2xl font-semibold tracking-tight">Território Vivo</h1>
        <p className="text-sm text-stone-600">
          Inteligência para enxergar quem o sistema de saúde não está vendo.
        </p>
        <p className="mt-1 text-xs text-stone-500">
          Protótipo com dados 100% fictícios. A IA organiza e sugere; a decisão é sempre da equipe de saúde.
        </p>
      </header>

      <nav className="mb-6 flex gap-2 overflow-x-auto">
        {ABAS.map((a) => (
          <button
            key={a.id}
            onClick={() => setAba(a.id)}
            className={`whitespace-nowrap rounded-full px-4 py-2 text-sm ${
              aba === a.id ? 'bg-stone-900 text-white' : 'bg-white text-stone-700 ring-1 ring-stone-200'
            }`}
          >
            {a.nome}
          </button>
        ))}
      </nav>

      {aba === 'registrar' && <Registrar />}
      {aba === 'painel' && <Painel />}
      {aba === 'silencio' && <Silencio />}
    </div>
  )
}
