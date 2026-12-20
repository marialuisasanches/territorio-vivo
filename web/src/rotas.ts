// Rotas na URL (#/...), para o botão Voltar do navegador funcionar e o filtro sobreviver ao recarregar.
import { useEffect, useState } from 'react'

export type Rota =
  | { tela: 'inicio' }
  | { tela: 'registrar' }
  | { tela: 'painel'; bairro: string | null }
  | { tela: 'silencio'; bairro: string | null }
  | { tela: 'rota' }
  | { tela: 'assistente' }
  | { tela: 'relatorio' }
  | { tela: 'prioridade' }
  | { tela: 'familia'; id: number }

export function lerRota(hash = window.location.hash): Rota {
  const [caminho, busca = ''] = hash.replace(/^#\/?/, '').split('?')
  const partes = caminho.split('/').filter(Boolean)
  const q = new URLSearchParams(busca)
  switch (partes[0]) {
    case 'painel':
      return { tela: 'painel', bairro: q.get('bairro') || null }
    case 'silencio':
      return { tela: 'silencio', bairro: q.get('bairro') || null }
    case 'registrar':
      return { tela: 'registrar' }
    case 'rota':
    case 'assistente':
    case 'relatorio':
    case 'prioridade':
      return { tela: partes[0] }
    case 'familia': {
      const id = Number(partes[1])
      return Number.isInteger(id) && id > 0 ? { tela: 'familia', id } : { tela: 'painel', bairro: null }
    }
    default:
      return { tela: 'inicio' }
  }
}

export function hashDe(r: Rota): string {
  if (r.tela === 'painel') return r.bairro ? `#/painel?bairro=${encodeURIComponent(r.bairro)}` : '#/painel'
  if (r.tela === 'silencio') return r.bairro ? `#/silencio?bairro=${encodeURIComponent(r.bairro)}` : '#/silencio'
  if (r.tela === 'familia') return `#/familia/${r.id}`
  return `#/${r.tela}`
}

export function irPara(r: Rota) {
  const h = hashDe(r)
  if (window.location.hash !== h) window.location.hash = h
  window.scrollTo({ top: 0 })
}

export function useRota(): Rota {
  const [rota, setRota] = useState(lerRota)
  useEffect(() => {
    const ao = () => setRota(lerRota())
    window.addEventListener('hashchange', ao)
    return () => window.removeEventListener('hashchange', ao)
  }, [])
  return rota
}
