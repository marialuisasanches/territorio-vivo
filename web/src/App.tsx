import { useState } from 'react'
import { LayoutDashboard, Mic, ShieldCheck, Waves } from 'lucide-react'
import Registrar from './pages/Registrar'
import Painel from './pages/Painel'
import Silencio from './pages/Silencio'
import { Marca } from './ui'
import type { Familia } from './api'

const ABAS = [
  { id: 'registrar', nome: 'Registrar visita', curto: 'Registrar', Icone: Mic },
  { id: 'painel', nome: 'Painel', curto: 'Painel', Icone: LayoutDashboard },
  { id: 'silencio', nome: 'Zonas de Silêncio', curto: 'Silêncio', Icone: Waves },
] as const

type Aba = (typeof ABAS)[number]['id']

const AVISO = 'Protótipo com dados 100% fictícios. A IA organiza e sugere; a decisão é sempre da equipe de saúde.'

export default function App() {
  const [aba, setAba] = useState<Aba>('registrar')
  const [alvo, setAlvo] = useState<Familia | null>(null) // família escolhida no Painel para registrar visita

  function ir(id: Aba, familia: Familia | null = null) {
    setAlvo(familia)
    setAba(id)
    window.scrollTo({ top: 0 })
  }

  return (
    <div className="min-h-dvh lg:pl-68">
      {/* Navegação lateral (desktop) */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-68 flex-col bg-floresta text-marfim lg:flex">
        <div className="flex items-center gap-3 px-6 pt-7 pb-8">
          <Marca className="size-10" />
          <div>
            <p className="text-[1.05rem] font-bold tracking-[-0.01em]">Território Vivo</p>
            <p className="text-xs text-marfim/65">Inteligência territorial</p>
          </div>
        </div>
        <nav aria-label="Principal" className="flex flex-col gap-1 px-3">
          {ABAS.map(({ id, nome, Icone }) => {
            const ativa = aba === id
            return (
              <button
                key={id}
                onClick={() => ir(id)}
                aria-current={ativa ? 'page' : undefined}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-3 text-left text-[0.95rem] font-semibold transition-colors ${
                  ativa ? 'bg-marfim text-floresta' : 'text-marfim/80 hover:bg-white/8 hover:text-marfim'
                }`}
              >
                <Icone className="size-5" strokeWidth={ativa ? 2.3 : 1.9} aria-hidden="true" />
                {nome}
              </button>
            )
          })}
        </nav>
        <div className="mt-auto px-6 pb-7">
          <p className="text-[0.95rem] leading-snug font-semibold text-marfim">
            Tecnologia com humanidade.
          </p>
          <p className="mt-1 text-sm leading-snug text-marfim/70">
            Inteligência para enxergar quem o sistema de saúde não está vendo.
          </p>
          <p className="mt-5 flex gap-2 border-t border-white/12 pt-4 text-xs leading-relaxed text-marfim/65">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-mostarda" aria-hidden="true" />
            {AVISO}
          </p>
        </div>
      </aside>

      {/* Topo (celular e tablet) */}
      <header className="bg-floresta px-4 pt-[max(0.9rem,env(safe-area-inset-top))] pb-3.5 text-marfim lg:hidden">
        <div className="flex items-center gap-2.5">
          <Marca className="size-8" />
          <div className="min-w-0">
            <p className="font-bold leading-tight">Território Vivo</p>
            <p className="text-xs leading-snug text-marfim/70">
              Inteligência para enxergar quem o sistema de saúde não está vendo.
            </p>
          </div>
        </div>
        <p className="mt-2.5 flex gap-1.5 text-[0.7rem] leading-snug text-marfim/65">
          <ShieldCheck className="size-3.5 shrink-0 text-mostarda" aria-hidden="true" />
          {AVISO}
        </p>
      </header>

      <main className="mx-auto max-w-[72rem] px-4 pt-6 pb-[calc(6.5rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-10 lg:pt-10 lg:pb-16">
        {aba === 'registrar' && <Registrar alvo={alvo} aoTerminarAlvo={() => setAlvo(null)} />}
        {aba === 'painel' && <Painel aoRegistrarVisita={(f) => ir('registrar', f)} />}
        {aba === 'silencio' && <Silencio />}
      </main>

      {/* Navegação inferior (celular e tablet) */}
      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-linha bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_24px_rgba(23,76,59,0.08)] backdrop-blur lg:hidden"
      >
        <div className="mx-auto grid max-w-lg grid-cols-3">
          {ABAS.map(({ id, curto, Icone }) => {
            const ativa = aba === id
            return (
              <button
                key={id}
                onClick={() => ir(id)}
                aria-current={ativa ? 'page' : undefined}
                className={`flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-semibold ${
                  ativa ? 'text-floresta' : 'text-tinta-suave'
                }`}
              >
                <span
                  className={`flex h-8 w-14 items-center justify-center rounded-full transition-colors ${
                    ativa ? 'bg-salvia' : ''
                  }`}
                >
                  <Icone className="size-5" strokeWidth={ativa ? 2.3 : 1.9} aria-hidden="true" />
                </span>
                {curto}
              </button>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
