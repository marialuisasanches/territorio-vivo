import { useState } from 'react'
import { Bot, FileBarChart, HelpCircle, House, LayoutDashboard, Menu, Mic, Route, ShieldCheck, Waves } from 'lucide-react'
import Inicio from './pages/Inicio'
import Registrar from './pages/Registrar'
import Painel from './pages/Painel'
import Silencio from './pages/Silencio'
import FamiliaDetalhe from './pages/Familia'
import Prioridade from './pages/Prioridade'
import Relatorio from './pages/Relatorio'
import RotaInteligente from './pages/Rota'
import Assistente from './pages/Assistente'
import { Marca } from './ui'
import type { Familia } from './api'
import { irPara, useRota, type Rota } from './rotas'

const ABAS = [
  { id: 'inicio', nome: 'Início', curto: 'Início', Icone: House },
  { id: 'registrar', nome: 'Registrar visita', curto: 'Registrar', Icone: Mic },
  { id: 'painel', nome: 'Painel', curto: 'Painel', Icone: LayoutDashboard },
  { id: 'rota', nome: 'Rota Inteligente', curto: 'Rota', Icone: Route },
  { id: 'assistente', nome: 'Assistente Territorial', curto: 'Assistente', Icone: Bot },
  { id: 'silencio', nome: 'Zonas de Silêncio', curto: 'Silêncio', Icone: Waves },
  { id: 'relatorio', nome: 'Relatório do território', curto: 'Relatório', Icone: FileBarChart },
] as const

type Aba = (typeof ABAS)[number]['id']

// Aba destacada na navegação para cada tela (a página da família pertence ao Painel).
const abaDa = (r: Rota): Aba | null =>
  r.tela === 'familia' ? 'painel' : r.tela === 'prioridade' ? null : r.tela

const AVISO = 'Protótipo com dados 100% fictícios. A IA organiza e sugere; a decisão é sempre da equipe de saúde.'

export default function App() {
  const rota = useRota()
  const aba = abaDa(rota)
  const [alvo, setAlvo] = useState<Familia | null>(null) // família escolhida para registrar visita
  // Menu lateral do desktop: aberto ou recolhido (só ícones). A escolha fica salva no aparelho.
  const [recolhido, setRecolhido] = useState(() => localStorage.getItem('tv-menu') === 'recolhido')
  function alternarMenu() {
    setRecolhido((r) => {
      localStorage.setItem('tv-menu', r ? 'aberto' : 'recolhido')
      return !r
    })
  }

  // Pela navegação principal, o registro começa sem família escolhida.
  function ir(id: Aba) {
    setAlvo(null)
    irPara(id === 'painel' || id === 'silencio' ? { tela: id, bairro: null } : { tela: id })
  }
  function registrarPara(f: Familia) {
    irPara({ tela: 'registrar' })
    setAlvo(f)
  }
  const abrirFamilia = (id: number) => irPara({ tela: 'familia', id })

  return (
    <div className={`min-h-dvh transition-[padding] ${recolhido ? 'lg:pl-20' : 'lg:pl-68'}`}>
      {/* Navegação lateral (desktop), recolhível pelo botão de menu */}
      <aside
        className={`nao-imprimir sem-barra fixed inset-y-0 left-0 z-20 hidden flex-col overflow-x-hidden overflow-y-auto bg-floresta text-marfim transition-[width] lg:flex ${
          recolhido ? 'w-20' : 'w-68'
        }`}
      >
        {/* Topo do menu: o botão fica alinhado com a coluna de ícones, aberto ou recolhido */}
        <div className="px-3 pt-4 pb-6">
          <button
            onClick={alternarMenu}
            aria-expanded={!recolhido}
            aria-label={recolhido ? 'Abrir menu' : 'Recolher menu'}
            title={recolhido ? 'Abrir menu' : 'Recolher menu'}
            className={`flex size-10 items-center justify-center rounded-xl text-marfim/85 hover:bg-white/10 hover:text-marfim ${recolhido ? 'mx-auto' : 'ml-1'}`}
          >
            <Menu className="size-5" aria-hidden="true" />
          </button>
          <div className={`mt-4 flex items-center gap-3 ${recolhido ? 'justify-center' : 'px-2'}`}>
            <Marca className={`shrink-0 ${recolhido ? 'size-10' : 'size-11'}`} sobreEscuro />
            {!recolhido && (
              <div className="min-w-0">
                <p className="text-[1.1rem] font-extrabold tracking-[-0.02em] whitespace-nowrap">Território <span className="text-bemestar">Vivo</span></p>
                <p className="text-[0.66rem] font-semibold tracking-[0.08em] whitespace-nowrap text-marfim/65 uppercase">Cuidando do território</p>
              </div>
            )}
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
                aria-label={recolhido ? nome : undefined}
                title={recolhido ? nome : undefined}
                className={`flex items-center gap-3 rounded-xl py-3 text-left text-[0.95rem] font-semibold whitespace-nowrap transition-colors ${
                  recolhido ? 'justify-center px-0' : 'px-3.5'
                } ${ativa ? 'bg-salvia text-floresta' : 'text-marfim/80 hover:bg-white/8 hover:text-marfim'}`}
              >
                <Icone className="size-5 shrink-0" strokeWidth={ativa ? 2.3 : 1.9} aria-hidden="true" />
                {!recolhido && nome}
              </button>
            )
          })}
        </nav>
        <div className="mt-6 flex flex-col gap-1 border-t border-white/12 px-3 pt-4">
          <button
            onClick={() => irPara({ tela: 'prioridade' })}
            aria-current={rota.tela === 'prioridade' ? 'page' : undefined}
            aria-label={recolhido ? 'Como funciona a prioridade?' : undefined}
            title={recolhido ? 'Como funciona a prioridade?' : undefined}
            className={`flex items-center gap-3 rounded-xl py-2.5 text-left text-sm font-semibold transition-colors ${recolhido ? 'justify-center px-0' : 'px-3.5'} ${
              rota.tela === 'prioridade' ? 'bg-salvia text-floresta' : 'text-marfim/75 hover:bg-white/8 hover:text-marfim'
            }`}
          >
            <HelpCircle className="size-4.5 shrink-0" aria-hidden="true" />
            {!recolhido && 'Como funciona a prioridade?'}
          </button>
        </div>
        <div className={`mt-auto px-6 pb-7 ${recolhido ? 'hidden' : ''}`}>
          <p className="text-[0.95rem] leading-snug font-semibold text-marfim">
            Conectando pessoas, cuidando do território.
          </p>
          <p className="mt-1 text-sm leading-snug text-marfim/70">
            Inteligência para enxergar quem o sistema de saúde não está vendo.
          </p>
          <p className="mt-5 flex gap-2 border-t border-white/12 pt-4 text-xs leading-relaxed text-marfim/65">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-bemestar" aria-hidden="true" />
            {AVISO}
          </p>
        </div>
      </aside>

      {/* Topo (celular e tablet) */}
      <header className="nao-imprimir px-4 pt-[max(1rem,env(safe-area-inset-top))] sm:px-6 lg:hidden">
        <div className="flex items-center gap-3">
          <Marca className="size-11 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-[1.15rem] leading-tight font-extrabold tracking-[-0.02em] text-floresta">Território <span className="text-verde">Vivo</span></p>
            <p className="text-[0.66rem] font-semibold tracking-[0.08em] text-tinta-suave uppercase">Cuidando do território</p>
          </div>
          <button
            onClick={() => irPara({ tela: 'prioridade' })}
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white text-floresta shadow-cartao ring-1 ring-linha hover:bg-salvia-claro"
            aria-label="Como funciona a prioridade?"
          >
            <HelpCircle className="size-5" aria-hidden="true" />
          </button>
        </div>
        <p className="mt-3 flex items-start gap-1.5 rounded-2xl bg-salvia-claro px-3 py-2 text-[0.72rem] leading-snug text-floresta/80">
          <ShieldCheck className="mt-px size-3.5 shrink-0 text-verde" aria-hidden="true" />
          {AVISO}
        </p>
      </header>

      <main className="mx-auto max-w-[72rem] px-4 pt-5 pb-[calc(7.5rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-10 lg:pt-10 lg:pb-16">
        {rota.tela === 'inicio' && <Inicio aoAbrirFamilia={abrirFamilia} />}
        {rota.tela === 'registrar' && <Registrar alvo={alvo} aoTerminarAlvo={() => setAlvo(null)} />}
        {rota.tela === 'painel' && (
          <Painel
            bairro={rota.bairro}
            aoFiltrarBairro={(b) => irPara({ tela: 'painel', bairro: b })}
            aoRegistrarVisita={registrarPara}
            aoAbrirFamilia={abrirFamilia}
          />
        )}
        {rota.tela === 'silencio' && <Silencio key={rota.bairro ?? ''} bairro={rota.bairro} aoVerBairro={(b) => irPara({ tela: 'painel', bairro: b })} />}
        {rota.tela === 'rota' && (
          <RotaInteligente aoAbrirFamilia={abrirFamilia} aoRegistrarVisita={registrarPara} aoVerBairro={(b) => irPara({ tela: 'silencio', bairro: b })} />
        )}
        {rota.tela === 'assistente' && <Assistente aoAbrirFamilia={abrirFamilia} />}
        {rota.tela === 'relatorio' && <Relatorio aoVerBairro={(b) => irPara({ tela: 'painel', bairro: b })} aoAbrirFamilia={abrirFamilia} />}
        {rota.tela === 'prioridade' && <Prioridade aoAbrirFamilia={abrirFamilia} />}
        {rota.tela === 'familia' && (
          <FamiliaDetalhe key={rota.id} id={rota.id} aoVoltar={() => (history.length > 1 ? history.back() : irPara({ tela: 'painel', bairro: null }))} aoRegistrarVisita={registrarPara} />
        )}
      </main>

      {/* Navegação inferior flutuante (celular e tablet) */}
      <nav
        aria-label="Principal"
        className="nao-imprimir fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 lg:hidden"
      >
        <div className="mx-auto grid max-w-xl grid-cols-6 rounded-[1.75rem] bg-white/95 p-1.5 shadow-flutuante ring-1 ring-linha backdrop-blur">
          {ABAS.filter((a) => a.id !== 'relatorio').map(({ id, curto, Icone }) => {
            const ativa = aba === id
            return (
              <button
                key={id}
                onClick={() => ir(id)}
                aria-current={ativa ? 'page' : undefined}
                className={`flex min-h-15 min-w-0 flex-col items-center justify-center gap-0.5 rounded-[1.35rem] text-[0.6rem] font-bold tracking-[-0.01em] min-[400px]:text-[0.66rem] sm:text-xs ${
                  ativa ? 'text-floresta' : 'text-tinta-suave'
                }`}
              >
                <span
                  className={`flex size-9 items-center justify-center rounded-full transition-colors ${
                    ativa ? 'bg-floresta text-marfim shadow-[0_6px_14px_-6px_rgba(29,74,53,0.7)]' : ''
                  }`}
                >
                  <Icone className="size-[1.2rem]" strokeWidth={ativa ? 2.2 : 1.9} aria-hidden="true" />
                </span>
                <span className="max-w-full truncate">{curto}</span>
              </button>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
