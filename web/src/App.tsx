import { useEffect, useState } from 'react'
import { FileBarChart, HelpCircle, LayoutDashboard, Mic, Presentation, ShieldCheck, Waves } from 'lucide-react'
import Registrar from './pages/Registrar'
import Painel from './pages/Painel'
import Silencio from './pages/Silencio'
import FamiliaDetalhe from './pages/Familia'
import Prioridade from './pages/Prioridade'
import Relatorio from './pages/Relatorio'
import { Marca } from './ui'
import type { Familia } from './api'
import { irPara, useRota, type Rota } from './rotas'

const ABAS = [
  { id: 'registrar', nome: 'Registrar visita', curto: 'Registrar', Icone: Mic },
  { id: 'painel', nome: 'Painel', curto: 'Painel', Icone: LayoutDashboard },
  { id: 'silencio', nome: 'Zonas de Silêncio', curto: 'Silêncio', Icone: Waves },
  { id: 'relatorio', nome: 'Relatório do território', curto: 'Relatório', Icone: FileBarChart },
] as const

type Aba = (typeof ABAS)[number]['id']

// Aba destacada na navegação para cada tela (a página da família pertence ao Painel).
const abaDa = (r: Rota): Aba | null =>
  r.tela === 'familia' ? 'painel' : r.tela === 'prioridade' ? null : r.tela

// Modo apresentação: letras maiores para projetar em telão. Fica salvo no navegador.
function useApresentacao() {
  const [ativo, setAtivo] = useState(() => localStorage.getItem('tv-apresentacao') === '1')
  useEffect(() => {
    document.documentElement.classList.toggle('apresentacao', ativo)
    localStorage.setItem('tv-apresentacao', ativo ? '1' : '0')
  }, [ativo])
  return [ativo, () => setAtivo((a) => !a)] as const
}

const AVISO = 'Protótipo com dados 100% fictícios. A IA organiza e sugere; a decisão é sempre da equipe de saúde.'

export default function App() {
  const rota = useRota()
  const aba = abaDa(rota)
  const [alvo, setAlvo] = useState<Familia | null>(null) // família escolhida para registrar visita
  const [apresentacao, alternarApresentacao] = useApresentacao()

  // Pela navegação principal, o registro começa sem família escolhida.
  function ir(id: Aba) {
    setAlvo(null)
    irPara(id === 'painel' ? { tela: 'painel', bairro: null } : { tela: id })
  }
  function registrarPara(f: Familia) {
    irPara({ tela: 'registrar' })
    setAlvo(f)
  }
  const abrirFamilia = (id: number) => irPara({ tela: 'familia', id })

  return (
    <div className="min-h-dvh lg:pl-68">
      {/* Navegação lateral (desktop) */}
      <aside className="nao-imprimir fixed inset-y-0 left-0 z-20 hidden w-68 flex-col bg-floresta text-marfim lg:flex">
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
        <div className="mt-6 flex flex-col gap-1 border-t border-white/12 px-3 pt-4">
          <button
            onClick={() => irPara({ tela: 'prioridade' })}
            aria-current={rota.tela === 'prioridade' ? 'page' : undefined}
            className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold transition-colors ${
              rota.tela === 'prioridade' ? 'bg-marfim text-floresta' : 'text-marfim/75 hover:bg-white/8 hover:text-marfim'
            }`}
          >
            <HelpCircle className="size-4.5" aria-hidden="true" />
            Como funciona a prioridade?
          </button>
          <button
            onClick={alternarApresentacao}
            aria-pressed={apresentacao}
            className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold text-marfim/75 transition-colors hover:bg-white/8 hover:text-marfim"
          >
            <Presentation className="size-4.5" aria-hidden="true" />
            {apresentacao ? 'Sair do modo apresentação' : 'Modo apresentação'}
          </button>
        </div>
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
      <header className="nao-imprimir bg-floresta px-4 pt-[max(0.9rem,env(safe-area-inset-top))] pb-3.5 text-marfim lg:hidden">
        <div className="flex items-center gap-2.5">
          <Marca className="size-8" />
          <div className="min-w-0 flex-1">
            <p className="font-bold leading-tight">Território Vivo</p>
            <p className="text-xs leading-snug text-marfim/70">
              Inteligência para enxergar quem o sistema de saúde não está vendo.
            </p>
          </div>
          <button
            onClick={() => irPara({ tela: 'prioridade' })}
            className="flex size-10 shrink-0 items-center justify-center rounded-full text-marfim/85 hover:bg-white/10"
            aria-label="Como funciona a prioridade?"
          >
            <HelpCircle className="size-5" aria-hidden="true" />
          </button>
        </div>
        <p className="mt-2.5 flex gap-1.5 text-[0.7rem] leading-snug text-marfim/65">
          <ShieldCheck className="size-3.5 shrink-0 text-mostarda" aria-hidden="true" />
          {AVISO}
        </p>
      </header>

      <main className="mx-auto max-w-[72rem] px-4 pt-6 pb-[calc(6.5rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-10 lg:pt-10 lg:pb-16">
        {rota.tela === 'registrar' && <Registrar alvo={alvo} aoTerminarAlvo={() => setAlvo(null)} />}
        {rota.tela === 'painel' && (
          <Painel
            bairro={rota.bairro}
            aoFiltrarBairro={(b) => irPara({ tela: 'painel', bairro: b })}
            aoRegistrarVisita={registrarPara}
            aoAbrirFamilia={abrirFamilia}
          />
        )}
        {rota.tela === 'silencio' && <Silencio aoVerBairro={(b) => irPara({ tela: 'painel', bairro: b })} />}
        {rota.tela === 'relatorio' && <Relatorio aoVerBairro={(b) => irPara({ tela: 'painel', bairro: b })} aoAbrirFamilia={abrirFamilia} />}
        {rota.tela === 'prioridade' && <Prioridade aoAbrirFamilia={abrirFamilia} />}
        {rota.tela === 'familia' && (
          <FamiliaDetalhe key={rota.id} id={rota.id} aoVoltar={() => (history.length > 1 ? history.back() : irPara({ tela: 'painel', bairro: null }))} aoRegistrarVisita={registrarPara} />
        )}
      </main>

      {/* Navegação inferior (celular e tablet) */}
      <nav
        aria-label="Principal"
        className="nao-imprimir fixed inset-x-0 bottom-0 z-20 border-t border-linha bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_24px_rgba(23,76,59,0.08)] backdrop-blur lg:hidden"
      >
        <div className="mx-auto grid max-w-lg grid-cols-4">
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
