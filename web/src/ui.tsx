// Peças visuais compartilhadas: marca, curvas de nível, selos de prioridade e estados de carregamento.
import { AlertCircle, LoaderCircle } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Familia } from './api'
import { curva } from './formato'

// Marca: curvas de nível (território) em torno de um ponto (a pessoa cuidada).
export function Marca({ className = 'size-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <rect width="40" height="40" rx="12" fill="#2D8063" />
      {[15, 10.5, 6].map((r, i) => (
        <path key={r} d={curva(20, 20.5, r, i * 0.6)} fill="none" stroke="#F6F4EC" strokeOpacity={0.5 + i * 0.25} strokeWidth="1.6" />
      ))}
      <circle cx="20" cy="20.5" r="2.6" fill="#D9A85B" />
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
  baixo: { rotulo: 'Prioridade baixa', classe: 'bg-salvia text-floresta ring-floresta/10' },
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
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-2xl">
        <h1 className="text-[1.75rem] leading-tight font-bold tracking-[-0.02em] text-floresta sm:text-[2rem]">{titulo}</h1>
        <p className="mt-1.5 text-[0.95rem] leading-relaxed text-tinta-suave">{descricao}</p>
      </div>
      {acao}
    </header>
  )
}
