// Indicadores agregados por bairro para o mapa das Zonas de Silêncio.
// Critérios documentados (sem IA, sem dados inventados):
// - Só entram famílias com bairro atribuído pelo ACS (nunca deduzido pela rua).
// - "Sem visita" usa o mesmo limite das Zonas de Silêncio: dias_sem_visita >= limite.
// - Privacidade: bairro com menos de MINIMO_FAMILIAS famílias mostra só "Dados insuficientes".
// - Cor pela proporção: verde < 25%; amarelo de 25% a 50%; vermelho > 50%; cinza = dados insuficientes.
import type { Familia } from './api'
import { LIMITE_SILENCIO } from './territorio'

export const MINIMO_FAMILIAS = 5

export type Filtro = '30' | '45' | '60' | 'alta'

export const FILTROS: { id: Filtro; rotulo: string; descricao: string }[] = [
  { id: '30', rotulo: '30+ dias', descricao: `sem visita há ${LIMITE_SILENCIO} dias ou mais` },
  { id: '45', rotulo: '45+ dias', descricao: 'sem visita há 45 dias ou mais' },
  { id: '60', rotulo: '60+ dias', descricao: 'sem visita há 60 dias ou mais' },
  { id: 'alta', rotulo: 'Prioridade alta', descricao: `com prioridade alta e sem visita há ${LIMITE_SILENCIO} dias ou mais` },
]

// Famílias que contam no numerador da proporção, para cada filtro.
export const CONTA: Record<Filtro, (f: Familia) => boolean> = {
  '30': (f) => f.dias_sem_visita >= LIMITE_SILENCIO,
  '45': (f) => f.dias_sem_visita >= 45,
  '60': (f) => f.dias_sem_visita >= 60,
  alta: (f) => f.dias_sem_visita >= LIMITE_SILENCIO && f.nivel === 'alto',
}

export type Classe = 'baixa' | 'moderada' | 'alta' | 'insuficiente'

export type IndicadorBairro = {
  bairro: string
  total: number
  suficiente: boolean // total >= MINIMO_FAMILIAS
  semVisita30: number
  semVisita60: number
  prioridadeAlta: number
  filtradas: number // numerador do filtro escolhido
  proporcao: number // filtradas / total (0 a 1)
  classe: Classe
}

export function classificar(proporcao: number, suficiente: boolean): Classe {
  if (!suficiente) return 'insuficiente'
  if (proporcao > 0.5) return 'alta'
  if (proporcao >= 0.25) return 'moderada'
  return 'baixa'
}

export function indicadoresPorBairro(familias: Familia[], filtro: Filtro): Map<string, IndicadorBairro> {
  const grupos = new Map<string, Familia[]>()
  for (const f of familias) {
    const b = f.bairro?.trim()
    if (b) grupos.set(b, [...(grupos.get(b) ?? []), f])
  }
  const saida = new Map<string, IndicadorBairro>()
  for (const [bairro, fs] of grupos) {
    const total = fs.length
    const suficiente = total >= MINIMO_FAMILIAS
    const filtradas = fs.filter(CONTA[filtro]).length
    const proporcao = filtradas / total
    saida.set(bairro, {
      bairro,
      total,
      suficiente,
      semVisita30: fs.filter(CONTA['30']).length,
      semVisita60: fs.filter(CONTA['60']).length,
      prioridadeAlta: fs.filter((f) => f.nivel === 'alto').length,
      filtradas,
      proporcao,
      classe: classificar(proporcao, suficiente),
    })
  }
  return saida
}

export const COR_CLASSE: Record<Classe, string> = {
  baixa: '#2D8063',
  moderada: '#D9A85B',
  alta: '#B3432F',
  insuficiente: '#A7AEA8',
}

export const ROTULO_CLASSE: Record<Classe, string> = {
  baixa: 'Baixa concentração (menos de 25%)',
  moderada: 'Concentração moderada (25% a 50%)',
  alta: 'Alta concentração (mais de 50%)',
  insuficiente: `Dados insuficientes (menos de ${MINIMO_FAMILIAS} famílias)`,
}
