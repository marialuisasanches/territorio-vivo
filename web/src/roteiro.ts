// Rota Inteligente: seleção das famílias, ordem sugerida das visitas e o roteiro do dia.
//
// O cadastro não tem coordenadas das casas, só rua e bairro. Por isso:
// - A ordem é aproximada: bairro a bairro e, dentro do bairro, rua a rua.
// - Os bairros são encadeados pelo centro oficial de cada um (limites do IPP), que não é o endereço de ninguém.
// - Nenhuma distância ou tempo de deslocamento é calculado ou mostrado.
// - Nada sai do navegador: o roteiro fica salvo só neste aparelho (localStorage).
//
// A necessidade vem antes da distância: bairros com família de prioridade alta entram primeiro,
// e dentro de cada bairro a rua com a família mais urgente vem antes.
import { useSyncExternalStore } from 'react'
import type { Familia } from './api'
import { CENTROIDES } from './centroides'
import { LIMITE_SILENCIO, chaveRua, rotuloRua } from './territorio'

// ---------------------------------------------------------------- seleção
export type Situacao = 'pendentes' | 'alta' | '30' | '45' | '60' | 'todas'

export const SITUACOES_ROTA: { id: Situacao; rotulo: string; descricao: string }[] = [
  { id: 'pendentes', rotulo: 'Visitas pendentes', descricao: `sem visita há ${LIMITE_SILENCIO}+ dias ou com prioridade alta` },
  { id: 'alta', rotulo: 'Prioridade alta', descricao: 'com prioridade alta' },
  { id: '30', rotulo: '30+ dias', descricao: 'sem visita há 30 dias ou mais' },
  { id: '45', rotulo: '45+ dias', descricao: 'sem visita há 45 dias ou mais' },
  { id: '60', rotulo: '60+ dias', descricao: 'sem visita há 60 dias ou mais' },
  { id: 'todas', rotulo: 'Todas', descricao: 'de qualquer situação' },
]

const PASSA: Record<Situacao, (f: Familia) => boolean> = {
  pendentes: (f) => f.dias_sem_visita >= LIMITE_SILENCIO || f.nivel === 'alto',
  alta: (f) => f.nivel === 'alto',
  '30': (f) => f.dias_sem_visita >= 30,
  '45': (f) => f.dias_sem_visita >= 45,
  '60': (f) => f.dias_sem_visita >= 60,
  todas: () => true,
}

// Uma rua é o nome normalizado + o bairro ("Rua C" da Tijuca não é a da Penha).
export const idRua = (f: Familia) => `${chaveRua(f.rua) || '?'}|${f.bairro ?? ''}`

export type Criterio = { bairro: string | null; rua: string | null; situacao: Situacao }

export function selecionar(familias: Familia[], c: Criterio): Familia[] {
  return familias.filter(
    (f) => (!c.bairro || f.bairro === c.bairro) && (!c.rua || idRua(f) === c.rua) && PASSA[c.situacao](f),
  )
}

// Ruas disponíveis para o filtro (no bairro escolhido, ou em todos).
export function ruasDisponiveis(familias: Familia[], bairro: string | null) {
  const m = new Map<string, { id: string; rotulo: string; n: number }>()
  for (const f of familias) {
    if (bairro && f.bairro !== bairro) continue
    const id = idRua(f)
    const r = m.get(id) ?? { id, rotulo: bairro ? f.rua.trim() || 'Rua não informada' : rotuloRua(f), n: 0 }
    r.n++
    m.set(id, r)
  }
  return [...m.values()].sort((a, b) => a.rotulo.localeCompare(b.rotulo, 'pt-BR'))
}

// ---------------------------------------------------------------- ordem sugerida
const PESO_NIVEL = { alto: 2, medio: 1, baixo: 0 } as const

// Mais urgente primeiro: nível, depois pontos, depois tempo sem visita.
export const maisUrgente = (a: Familia, b: Familia) =>
  PESO_NIVEL[b.nivel] - PESO_NIVEL[a.nivel] || b.prioridade - a.prioridade || b.dias_sem_visita - a.dias_sem_visita

// Distância aproximada entre centros de bairro, só para comparar (nunca é mostrada).
function distancia(a: readonly [number, number], b: readonly [number, number]) {
  const dx = (a[1] - b[1]) * Math.cos(((a[0] + b[0]) / 2) * (Math.PI / 180))
  const dy = a[0] - b[0]
  return dx * dx + dy * dy
}

type GrupoBairro = { bairro: string | null; familias: Familia[]; temAlta: boolean; topo: Familia }

// Encadeia os bairros pelo vizinho mais próximo, a partir de `de`.
function encadear(grupos: GrupoBairro[], de: readonly [number, number] | null): GrupoBairro[] {
  const resto = [...grupos]
  const saida: GrupoBairro[] = []
  let atual = de
  while (resto.length) {
    let i = 0
    if (atual) {
      let melhor = Infinity
      resto.forEach((g, k) => {
        const c = g.bairro ? CENTROIDES[g.bairro] : undefined
        const d = c ? distancia(atual!, c) : Infinity
        if (d < melhor || (d === melhor && maisUrgente(g.topo, resto[i].topo) < 0)) {
          melhor = d
          i = k
        }
      })
    }
    const [g] = resto.splice(i, 1)
    saida.push(g)
    atual = (g.bairro && CENTROIDES[g.bairro]) || atual
  }
  return saida
}

// Ordena as famílias: bairros com prioridade alta primeiro (começando pelo da família mais urgente
// e seguindo pelo bairro mais próximo), depois os demais bairros pelo mais próximo, e por fim as
// famílias sem bairro. Dentro do bairro, rua a rua (a rua da família mais urgente primeiro) e, na
// rua, da família mais urgente para a menos.
export function organizar(familias: Familia[]): Familia[] {
  const porBairro = new Map<string, Familia[]>()
  for (const f of familias) {
    const b = f.bairro?.trim() || ''
    porBairro.set(b, [...(porBairro.get(b) ?? []), f])
  }
  const grupos: GrupoBairro[] = [...porBairro.entries()].map(([b, fs]) => {
    const ordenadas = ordenarRuas(fs)
    return { bairro: b || null, familias: ordenadas, temAlta: fs.some((f) => f.nivel === 'alto'), topo: [...fs].sort(maisUrgente)[0] }
  })
  const semBairro = grupos.filter((g) => !g.bairro)
  const comAlta = grupos.filter((g) => g.bairro && g.temAlta).sort((a, b) => maisUrgente(a.topo, b.topo))
  const outros = grupos.filter((g) => g.bairro && !g.temAlta).sort((a, b) => maisUrgente(a.topo, b.topo))

  const primeiro = comAlta[0] ?? outros[0]
  const inicio = primeiro?.bairro ? CENTROIDES[primeiro.bairro] ?? null : null
  const parte1 = encadear(comAlta, inicio)
  const ultimo = parte1.at(-1)?.bairro
  const parte2 = encadear(outros, (ultimo && CENTROIDES[ultimo]) || inicio)
  return [...parte1, ...parte2, ...semBairro].flatMap((g) => g.familias)
}

function ordenarRuas(fs: Familia[]): Familia[] {
  const ruas = new Map<string, Familia[]>()
  for (const f of fs) ruas.set(idRua(f), [...(ruas.get(idRua(f)) ?? []), f])
  return [...ruas.values()]
    .map((r) => r.sort(maisUrgente))
    .sort((a, b) => maisUrgente(a[0], b[0]))
    .flat()
}

// Por que a família está na rota, em texto curto (a partir dos mesmos fatores da prioridade).
export function motivoNaRota(f: Familia): string {
  const m: string[] = []
  if (f.nivel === 'alto') m.push('prioridade alta')
  if (f.dias_sem_visita >= LIMITE_SILENCIO) m.push(`${f.dias_sem_visita} dias sem visita`)
  if (f.sem_medicamento) m.push('sem medicamento')
  if (f.vacina_atrasada) m.push('vacina atrasada')
  if (f.sintoma.trim()) m.push('sintoma relatado')
  if (f.mora_sozinho && (f.idade ?? 0) >= 60) m.push('idoso(a) morando só')
  if (!m.length) return 'acompanhamento de rotina'
  const t = m.join(', ')
  return t[0].toUpperCase() + t.slice(1)
}

// ---------------------------------------------------------------- roteiro salvo no aparelho
export type Roteiro = {
  criado_em: string // data do servidor (AAAA-MM-DD) em que o roteiro foi montado
  origem: string // como foi montado (filtro ou pergunta ao assistente)
  ids: number[] // ordem das visitas
  feitas: number[] // marcadas como feitas pelo ACS neste roteiro
  base: Record<string, string> // última visita de cada família quando o roteiro foi montado
}

export const novoRoteiro = (familias: Familia[], criado_em: string, origem: string): Roteiro => ({
  criado_em,
  origem,
  ids: familias.map((f) => f.id),
  feitas: [],
  base: Object.fromEntries(familias.map((f) => [f.id, f.ultima_visita.slice(0, 10)])),
})

const CHAVE = 'tv-roteiro'
const EVENTO = 'tv-roteiro'
let cache: { bruto: string | null; valor: Roteiro | null } = { bruto: null, valor: null }

function ler(): Roteiro | null {
  const bruto = localStorage.getItem(CHAVE)
  if (bruto === cache.bruto) return cache.valor
  let valor: Roteiro | null = null
  try {
    const r = bruto ? JSON.parse(bruto) : null
    if (r && Array.isArray(r.ids) && Array.isArray(r.feitas) && typeof r.criado_em === 'string') {
      valor = {
        criado_em: r.criado_em,
        origem: String(r.origem ?? ''),
        ids: r.ids.filter(Number.isInteger),
        feitas: r.feitas.filter(Number.isInteger),
        base: r.base && typeof r.base === 'object' ? r.base : {},
      }
    }
  } catch {
    valor = null
  }
  cache = { bruto, valor }
  return valor
}

export function salvarRoteiro(r: Roteiro | null) {
  if (r) localStorage.setItem(CHAVE, JSON.stringify(r))
  else localStorage.removeItem(CHAVE)
  window.dispatchEvent(new Event(EVENTO))
}

function assinar(aviso: () => void) {
  window.addEventListener(EVENTO, aviso)
  window.addEventListener('storage', aviso)
  return () => {
    window.removeEventListener(EVENTO, aviso)
    window.removeEventListener('storage', aviso)
  }
}

export const useRoteiro = () => useSyncExternalStore(assinar, ler, () => null)

// Visita registrada no sistema depois que o roteiro foi montado (a última visita mudou).
export const registradaNoSistema = (r: Roteiro, f: Familia) => {
  const antes = r.base[String(f.id)]
  return antes !== undefined && f.ultima_visita.slice(0, 10) > antes
}
// Visita feita: marcada pelo ACS no roteiro, ou registrada no sistema.
export const visitaFeita = (r: Roteiro, f: Familia) => r.feitas.includes(f.id) || registradaNoSistema(r, f)
