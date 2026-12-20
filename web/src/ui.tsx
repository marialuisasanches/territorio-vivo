// Peças visuais compartilhadas: marca, curvas de nível, selos de prioridade e estados de carregamento.
import { AlertCircle, LoaderCircle } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Familia } from './api'
import { curva } from './formato'

// Marca: mapa do território (contorno orgânico) com pin, caminho, árvore e pessoas da comunidade.
// sobreEscuro: versão para fundos verde-escuros (menu lateral): o símbolo vai dentro de um selo creme.
export function Marca({ className = 'size-9', sobreEscuro = false }: { className?: string; sobreEscuro?: boolean }) {
  // sobreEscuro: versão branca de traço, para o menu verde-escuro (mesmo estilo dos ícones do menu).
  if (sobreEscuro) {
    const branco = '#FBF6EC'
    const pessoa = (x: number, y: number) => (
      <g fill={branco}>
        <circle cx={x} cy={y} r="2.3" />
        <path d={`M${x - 3.4} ${y + 6.4}a3.4 3.4 0 0 1 6.8 0z`} />
      </g>
    )
    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
        <path
          d="M6.5 22c0-6.6 4.4-10 9.6-10.4 3.8-.3 6.2 1.4 10 .4 4.6-1.2 8.4-2.4 11.8.4 3.2 2.6 3.4 6.4 2.2 9.6-1 2.8.4 4.8.2 8-.4 5.6-5 9.4-11 9.6-4.6.2-6.8-1.8-11-1.6-4.4.2-8.2-.6-9.8-4.2-1.4-3.2.6-5.6-.6-8.6-.8-1.8-1.4-1.8-1.4-3.2z"
          fill="none"
          stroke={branco}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path d="M9.5 33c5-1.2 7.6-6.6 13-7.4 5.6-.8 8.6 3 16.4-1" fill="none" stroke={branco} strokeOpacity="0.55" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="0.1 4.2" />
        {pessoa(24.5, 16.6)}
        {pessoa(33.4, 20.4)}
        {pessoa(29.6, 29.2)}
        {pessoa(19.6, 31.4)}
        <path d="M16 2.2a5.6 5.6 0 0 0-5.6 5.6c0 4.2 5.6 10 5.6 10s5.6-5.8 5.6-10A5.6 5.6 0 0 0 16 2.2z" fill={branco} />
        <circle cx="16" cy="7.8" r="2" fill="#1E3B30" />
      </svg>
    )
  }
  const contorno = '#1E3B30'
  const pessoa = (x: number, y: number, cor: string) => (
    <g fill={cor}>
      <circle cx={x} cy={y} r="2.3" />
      <path d={`M${x - 3.4} ${y + 6.4}a3.4 3.4 0 0 1 6.8 0z`} />
    </g>
  )
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path
        d="M6.5 22c0-6.6 4.4-10 9.6-10.4 3.8-.3 6.2 1.4 10 .4 4.6-1.2 8.4-2.4 11.8.4 3.2 2.6 3.4 6.4 2.2 9.6-1 2.8.4 4.8.2 8-.4 5.6-5 9.4-11 9.6-4.6.2-6.8-1.8-11-1.6-4.4.2-8.2-.6-9.8-4.2-1.4-3.2.6-5.6-.6-8.6-.8-1.8-1.4-1.8-1.4-3.2z"
        fill="#FBF6EC"
        stroke={contorno}
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <path d="M9.5 33c5-1.2 7.6-6.6 13-7.4 5.6-.8 8.6 3 16.4-1" fill="none" stroke="#B7D3A8" strokeWidth="3" strokeLinecap="round" />
      <rect x="12.4" y="25" width="1.4" height="4.4" rx=".7" fill="#1E3B30" />
      <circle cx="13.1" cy="23.6" r="2.7" fill="#2F7D5B" />
      {pessoa(24.5, 16.6, '#D9693F')}
      {pessoa(33.4, 20.4, '#2F7D5B')}
      {pessoa(29.6, 29.2, '#D9693F')}
      {pessoa(19.6, 31.4, '#D9693F')}
      <path d="M16 2.2a5.6 5.6 0 0 0-5.6 5.6c0 4.2 5.6 10 5.6 10s5.6-5.8 5.6-10A5.6 5.6 0 0 0 16 2.2z" fill={contorno} />
      <circle cx="16" cy="7.8" r="2" fill="#FBF6EC" />
    </svg>
  )
}

// Paisagem do território: morros, casinhas e árvores (decorativa).
export function Paisagem({ className = '' }: { className?: string }) {
  // Os morros esticam na largura toda; casas e árvores mantêm a proporção, ancoradas embaixo à direita.
  return (
    <div className={`overflow-hidden ${className}`} aria-hidden="true">
      <div className="relative size-full">
        <svg viewBox="0 0 320 120" preserveAspectRatio="none" className="absolute inset-0 size-full">
          <path d="M0 92C46 70 92 64 140 74s96 8 180-20v66H0z" fill="#D9E4CB" />
        </svg>
        <svg viewBox="160 44 160 76" preserveAspectRatio="xMaxYMax meet" className="absolute right-0 bottom-0 h-full max-w-full" style={{ aspectRatio: '160 / 76' }}>
          <rect x="196" y="62" width="34" height="26" rx="2" fill="#F5F1E8" />
          <path d="M191 65l22-17 22 17z" fill="#2F7D5B" />
          <rect x="208" y="73" width="9" height="15" rx="1.5" fill="#1E3B30" />
          <rect x="221" y="70" width="6" height="6" rx="1" fill="#B7D3A8" />
          <rect x="244" y="70" width="26" height="20" rx="2" fill="#ffffff" />
          <path d="M240 73l17-13 17 13z" fill="#1E3B30" />
          <rect x="253" y="79" width="7" height="11" rx="1.2" fill="#2F7D5B" />
          <rect x="284" y="68" width="3" height="20" rx="1.5" fill="#5b4a33" />
          <circle cx="285.5" cy="62" r="11" fill="#2F7D5B" />
          <circle cx="292" cy="68" r="7" fill="#1E3B30" />
          <rect x="176" y="74" width="2.6" height="16" rx="1.3" fill="#5b4a33" />
          <circle cx="177.3" cy="70" r="8" fill="#1E3B30" />
          <circle cx="306" cy="78" r="6" fill="#B7D3A8" />
        </svg>
        <svg viewBox="0 0 320 120" preserveAspectRatio="none" className="absolute inset-0 size-full">
          <path d="M0 106c60-18 120-24 190-12 50 8 90 6 130-6v32H0z" fill="#B7D3A8" />
          <path d="M150 120c10-10 26-16 40-18" fill="none" stroke="#F5F1E8" strokeWidth="3" strokeLinecap="round" strokeDasharray="1 7" vectorEffect="non-scaling-stroke" />
        </svg>
      </div>
    </div>
  )
}

// Fundo de curvas de nível para o painel de destaque.
export function Curvas({ className = '' }: { className?: string }) {
  const aneis = [30, 62, 94, 126, 158, 190, 222, 254]
  return (
    <svg viewBox="0 0 600 400" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="1.2">
        {aneis.map((r, i) => (
          <path key={'a' + r} d={curva(470, 120, r, i * 0.35)} strokeOpacity={0.55 - i * 0.05} />
        ))}
        {aneis.slice(0, 5).map((r, i) => (
          <path key={'b' + r} d={curva(90, 380, r * 0.8, 2 + i * 0.3)} strokeOpacity={0.35 - i * 0.05} />
        ))}
      </g>
    </svg>
  )
}

const NIVEL = {
  alto: { rotulo: 'Prioridade alta', classe: 'bg-alerta-claro text-alerta ring-alerta/20' },
  medio: { rotulo: 'Prioridade média', classe: 'bg-mostarda-claro text-mostarda-texto ring-mostarda/30' },
  baixo: { rotulo: 'Prioridade baixa', classe: 'bg-salvia-claro text-floresta ring-floresta/10' },
} as const

export function SeloNivel({ nivel, curto = false }: { nivel: Familia['nivel']; curto?: boolean }) {
  const n = NIVEL[nivel]
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${n.classe}`}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {curto ? n.rotulo.replace('Prioridade ', '') : n.rotulo}
    </span>
  )
}

export function Carregando({ texto = 'Carregando famílias do território…' }: { texto?: string }) {
  return (
    <p role="status" className="flex items-center gap-2 py-10 text-sm text-tinta-suave">
      <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
      {texto}
    </p>
  )
}

export function Erro({ texto }: { texto: string }) {
  return (
    <p role="alert" className="flex items-start gap-2 rounded-2xl bg-alerta-claro p-4 text-sm text-alerta">
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>
        {texto}
        <span className="block text-tinta-suave">Confira a conexão e recarregue a página.</span>
      </span>
    </p>
  )
}

export function Cabecalho({ titulo, descricao, acao }: { titulo: string; descricao: string; acao?: ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-4 sm:mb-6">
      <div className="max-w-2xl">
        <h1 className="text-[1.6rem] leading-tight font-extrabold tracking-[-0.025em] text-floresta sm:text-[2rem]">{titulo}</h1>
        <p className="mt-1 text-[0.92rem] leading-relaxed text-tinta-suave sm:mt-1.5 sm:text-[0.95rem]">{descricao}</p>
      </div>
      {acao}
    </header>
  )
}
