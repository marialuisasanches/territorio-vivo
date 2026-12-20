// Radar de atenção, busca ativa e próximas ações sugeridas.
// Tudo calculado a partir das famílias vindas do banco (listar.php), com regras simples e explicáveis.
// Nada aqui altera a pontuação de prioridade, que continua em api/lib/prioridade.php.
import type { Familia } from './api'
import { indicadoresPorBairro } from './mapaBairros'
import { LIMITE_SILENCIO, chaveRua, emSilencio, rotuloRua } from './territorio'

// Família "em atenção": sem visita recente ou com prioridade alta.
export const emAtencao = (f: Familia) => emSilencio(f) || f.nivel === 'alto'

export type Radar = {
  semVisita: number
  prioridadeAlta: number
  altaSemVisita: number
  ruas: string[] // ruas com 2+ famílias em atenção
  bairros: string[] // bairros em concentração moderada ou alta no mapa (mesmo critério)
}

export function radarDoTerritorio(familias: Familia[]): Radar {
  const porRua = new Map<string, { nome: string; n: number }>()
  for (const f of familias.filter(emAtencao)) {
    const k = chaveRua(f.rua)
    if (!k) continue
    const chave = `${k}|${f.bairro ?? ''}` // mesma rua = mesmo nome no mesmo bairro
    const r = porRua.get(chave) ?? { nome: rotuloRua(f), n: 0 }
    r.n++
    porRua.set(chave, r)
  }
  const bairros = [...indicadoresPorBairro(familias, '30').values()]
    .filter((b) => b.classe === 'alta' || b.classe === 'moderada')
    .sort((a, b) => b.proporcao - a.proporcao)
    .map((b) => b.bairro)
  return {
    semVisita: familias.filter(emSilencio).length,
    prioridadeAlta: familias.filter((f) => f.nivel === 'alto').length,
    altaSemVisita: familias.filter((f) => emSilencio(f) && f.nivel === 'alto').length,
    ruas: [...porRua.values()].filter((r) => r.n >= 2).sort((a, b) => b.n - a.n).map((r) => r.nome),
    bairros,
  }
}

// Busca ativa: famílias sem visita há LIMITE_SILENCIO dias ou mais, das que estão há mais tempo para as outras.
export const buscaAtiva = (familias: Familia[]) =>
  familias
    .filter(emSilencio)
    .sort((a, b) => b.dias_sem_visita - a.dias_sem_visita || b.prioridade - a.prioridade)

// Próximas ações: sugestões operacionais a partir dos mesmos fatores da pontuação.
// Não são diagnóstico, prescrição nem decisão clínica: a equipe avalia.
export function proximasAcoes(f: Familia): string[] {
  const a: string[] = []
  if (f.dias_sem_visita >= LIMITE_SILENCIO) a.push(`Avaliar a necessidade de nova visita (a última foi há ${f.dias_sem_visita} dias).`)
  if (f.sem_medicamento) a.push('Conferir com a equipe se o acesso ao medicamento de uso contínuo foi resolvido.')
  if (f.sintoma.trim()) a.push('Verificar na próxima visita se o sintoma relatado continua e repassar à equipe.')
  if (f.vacina_atrasada) a.push('Conferir a caderneta de vacinação e o agendamento na sala de vacina.')
  if (f.mora_sozinho && (f.idade ?? 0) >= 60) a.push('Verificar se a pessoa idosa tem rede de apoio (familiares ou vizinhos).')
  else if (f.mora_sozinho) a.push('Verificar se a pessoa tem com quem contar em caso de necessidade.')
  if (!a.length) a.push('Manter o acompanhamento de rotina e atualizar as informações na próxima visita.')
  return a
}
