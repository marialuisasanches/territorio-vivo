// Peças visuais compartilhadas: marca, curvas de nível, selos de prioridade e estados de carregamento.
import { AlertCircle, LoaderCircle } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Familia } from './api'
import { curva } from './formato'

// Marca: coração (cuidado) com três pessoas (comunidade) e uma folha (território vivo).
// sobreEscuro: versão para fundos verde-escuros (menu lateral).
export function Marca({ className = 'size-9', sobreEscuro = false }: { className?: string; sobreEscuro?: boolean }) {
  const contorno = sobreEscuro ? '#dcebd0' : '#1d4a35'
  const pessoas = sobreEscuro ? '#f6f5ee' : '#3c7a4f'
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path
        d="M24 41.5C13.5 34.6 4.5 27.4 4.5 17.6 4.5 11.5 9.2 6.8 15 6.8c3.9 0 7 2 9 5.2 2-3.2 5.1-5.2 9-5.2 5.8 0 10.5 4.7 10.5 10.8 0 2.7-.7 5.2-1.9 7.5"
        fill="none"
        stroke={contorno}
        strokeWidth="3.6"
        strokeLinecap="round"
      />
      <g fill={pessoas}>
        <circle cx="15.6" cy="19.2" r="3.1" />
        <circle cx="32.4" cy="19.2" r="3.1" />
        <circle cx="24" cy="16.6" r="3.6" />
        <path d="M10 30.6c0-3.6 2.6-6.4 5.6-6.4 1.6 0 3 .7 4 1.9-1.1 1.5-1.8 3.3-1.8 5.4v.6h-7.8z" />
        <path d="M38 30.6c0-3.6-2.6-6.4-5.6-6.4-1.6 0-3 .7-4 1.9 1.1 1.5 1.8 3.3 1.8 5.4v.6H38z" />
        <path d="M17.2 32.2c0-4.4 3-7.8 6.8-7.8s6.8 3.4 6.8 7.8v1.3H17.2z" />
      </g>
      <path d="M24.5 41.8c2.2-7.6 8.6-12.6 19-12.4-1.2 8.4-8.4 13.6-19 12.4z" fill="#a7c79c" />
      <path d="M25.8 40.6c4.4-4.4 9.4-7.2 15-8.6" fill="none" stroke={sobreEscuro ? '#1d4a35' : '#f6f5ee'} strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  )
}

// Paisagem do território: morros, casinhas e árvores (decorativa).
export function Paisagem({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 320 120" preserveAspectRatio="xMaxYMax slice" className={className} aria-hidden="true">
      <path d="M0 92C46 70 92 64 140 74s96 8 180-20v66H0z" fill="#dcebd0" />
      <path d="M0 108c60-20 120-26 190-14 50 8 90 6 130-6v32H0z" fill="#a7c79c" />
      <g>
        <rect x="196" y="62" width="34" height="26" rx="2" fill="#f6f5ee" />
        <path d="M191 65l22-17 22 17z" fill="#3c7a4f" />
        <rect x="208" y="73" width="9" height="15" rx="1.5" fill="#1d4a35" />
        <rect x="221" y="70" width="6" height="6" rx="1" fill="#a7c79c" />
        <rect x="244" y="70" width="26" height="20" rx="2" fill="#ffffff" />
        <path d="M240 73l17-13 17 13z" fill="#1d4a35" />
        <rect x="253" y="79" width="7" height="11" rx="1.2" fill="#3c7a4f" />
      </g>
      <g>
        <rect x="284" y="68" width="3" height="20" rx="1.5" fill="#5b4a33" />
        <circle cx="285.5" cy="62" r="11" fill="#3c7a4f" />
        <circle cx="292" cy="68" r="7" fill="#1d4a35" />
        <rect x="176" y="74" width="2.6" height="16" rx="1.3" fill="#5b4a33" />
        <circle cx="177.3" cy="70" r="8" fill="#1d4a35" />
        <circle cx="306" cy="78" r="6" fill="#a7c79c" />
      </g>
      <path d="M150 120c10-10 26-16 40-18" fill="none" stroke="#f6f5ee" strokeWidth="3" strokeLinecap="round" strokeDasharray="1 7" />
    </svg>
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
