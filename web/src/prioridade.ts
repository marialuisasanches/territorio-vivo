// Regras de prioridade, ESPELHO EXATO de api/lib/prioridade.php (quem calcula de verdade é o servidor).
// Aqui elas servem para explicar a prioridade na tela e para comparar visitas antigas entre si.
// Se mudar uma regra no PHP, mude aqui também: a tela "Como funciona a prioridade?" lê esta lista.

export type FatoresPrioridade = {
  idade: number | null
  mora_sozinho: boolean
  sem_medicamento: boolean
  sintoma: string
  vacina_atrasada: boolean
}

export type Regra = {
  id: string
  pontos: number
  rotulo: string
  explicacao: string
  aplica: (f: FatoresPrioridade, diasSemVisita: number) => boolean
}

export const LIMITE_DIAS_PRIORIDADE = 30

export const REGRAS: Regra[] = [
  {
    id: 'sozinho',
    pontos: 2,
    rotulo: 'Mora sozinho(a)',
    explicacao: 'Quem mora sozinho tem menos gente por perto para perceber uma piora ou ajudar com remédios e consultas.',
    aplica: (f) => f.mora_sozinho,
  },
  {
    id: 'idoso_sozinho',
    pontos: 1,
    rotulo: 'Pessoa idosa vivendo sem companhia',
    explicacao: 'Ponto extra quando quem mora sozinho tem 60 anos ou mais. Só vale junto com "mora sozinho(a)".',
    aplica: (f) => f.mora_sozinho && (f.idade ?? 0) >= 60,
  },
  {
    id: 'medicamento',
    pontos: 3,
    rotulo: 'Sem acesso a medicamento de uso contínuo',
    explicacao: 'É o fator de maior peso: interromper remédio de uso contínuo (pressão, diabetes) pode descompensar uma condição já conhecida.',
    aplica: (f) => f.sem_medicamento,
  },
  {
    id: 'sintoma',
    pontos: 2,
    rotulo: 'Sintoma recente relatado',
    explicacao: 'Qualquer sintoma relatado na visita. O sistema não avalia a gravidade do sintoma: isso é papel da equipe de saúde.',
    aplica: (f) => f.sintoma.trim() !== '',
  },
  {
    id: 'vacina',
    pontos: 2,
    rotulo: 'Vacinação atrasada',
    explicacao: 'Vacina atrasada relatada pela família ou vista no cartão de vacinação.',
    aplica: (f) => f.vacina_atrasada,
  },
  {
    id: 'tempo',
    pontos: 1,
    rotulo: `Sem visita há ${LIMITE_DIAS_PRIORIDADE} dias ou mais`,
    explicacao: 'O tempo sem visita soma 1 ponto a partir de 30 dias. Ele também coloca a família nas Zonas de Silêncio e na busca ativa.',
    aplica: (_f, dias) => dias >= LIMITE_DIAS_PRIORIDADE,
  },
]

export const NIVEIS_PRIORIDADE = [
  { nivel: 'alto', rotulo: 'Alta', regra: '5 pontos ou mais', minimo: 5 },
  { nivel: 'medio', rotulo: 'Média', regra: '3 ou 4 pontos', minimo: 3 },
  { nivel: 'baixo', rotulo: 'Baixa', regra: '0 a 2 pontos', minimo: 0 },
] as const

export type Nivel = (typeof NIVEIS_PRIORIDADE)[number]['nivel']

export function nivelPorPontos(pontos: number): Nivel {
  return pontos >= 5 ? 'alto' : pontos >= 3 ? 'medio' : 'baixo'
}

export function pontuar(f: FatoresPrioridade, diasSemVisita: number) {
  const aplicadas = REGRAS.filter((r) => r.aplica(f, diasSemVisita))
  const pontos = aplicadas.reduce((s, r) => s + r.pontos, 0)
  return { pontos, nivel: nivelPorPontos(pontos), aplicadas }
}
