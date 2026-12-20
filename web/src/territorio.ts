// Análises do território feitas no navegador, com regras simples e explicáveis (sem IA).
import type { Familia, Ficha } from './api'

export const LIMITE_SILENCIO = 30

export const emSilencio = (f: Familia) => f.dias_sem_visita >= LIMITE_SILENCIO

// Uma rua é identificada pelo nome E pelo bairro: "Rua C" da Tijuca não é a "Rua C" da Penha.
export const rotuloRua = (f: Familia) => {
  const rua = f.rua.trim() || 'Rua não informada'
  return f.bairro ? `${rua} (${f.bairro})` : rua
}

export type Rua = {
  rua: string
  total: number
  silenciosas: Familia[]
  altoRisco: number // famílias em silêncio com prioridade alta
  maiorSilencio: number
}

// Agrupa por rua e ordena das ruas mais "silenciosas" para as menos.
export function ruasEmSilencio(familias: Familia[]): Rua[] {
  const mapa = new Map<string, Familia[]>()
  for (const f of familias) {
    const rua = rotuloRua(f)
    mapa.set(rua, [...(mapa.get(rua) ?? []), f])
  }
  return [...mapa.entries()]
    .map(([rua, fs]) => {
      const silenciosas = fs.filter(emSilencio).sort((a, b) => b.dias_sem_visita - a.dias_sem_visita)
      return {
        rua,
        total: fs.length,
        silenciosas,
        altoRisco: silenciosas.filter((f) => f.nivel === 'alto').length,
        maiorSilencio: silenciosas[0]?.dias_sem_visita ?? 0,
      }
    })
    .filter((r) => r.silenciosas.length > 0)
    .sort(
      (a, b) =>
        b.silenciosas.length / b.total - a.silenciosas.length / a.total ||
        b.altoRisco - a.altoRisco ||
        b.maiorSilencio - a.maiorSilencio,
    )
}

export type Padrao = { rua: string; tema: string; familias: Familia[]; hipotese: string }

// Mesmo problema em 2+ famílias da mesma rua sugere causa coletiva, não caso isolado.
const TEMAS: { tema: string; hipotese: string; testa: (f: Familia) => boolean }[] = [
  {
    tema: 'falta de medicamento de uso contínuo',
    hipotese: 'Verificar abastecimento da farmácia da UBS e renovação de receitas na área.',
    testa: (f) => f.sem_medicamento,
  },
  {
    tema: 'vacinação atrasada',
    hipotese: 'Avaliar busca ativa e horário da sala de vacina para essas famílias.',
    testa: (f) => f.vacina_atrasada,
  },
  {
    tema: 'pessoas idosas morando sozinhas',
    hipotese: 'Considerar rede de apoio comunitário e visitas mais frequentes na rua.',
    testa: (f) => f.mora_sozinho && (f.idade ?? 0) >= 60,
  },
  {
    tema: 'sintomas gastrointestinais ou febre',
    hipotese: 'Checar condições de água, esgoto e focos de água parada na vizinhança.',
    testa: (f) => /diarr|v[oô]mito|febre/i.test(f.sintoma + ' ' + f.resumo),
  },
]

export function padroesDoTerritorio(familias: Familia[]): Padrao[] {
  const saida: Padrao[] = []
  const porRua = new Map<string, Familia[]>()
  for (const f of familias) porRua.set(rotuloRua(f), [...(porRua.get(rotuloRua(f)) ?? []), f])
  for (const [rua, fs] of porRua) {
    for (const t of TEMAS) {
      const casos = fs.filter(t.testa)
      if (casos.length >= 2) saida.push({ rua, tema: t.tema, familias: casos, hipotese: t.hipotese })
    }
  }
  return saida.sort((a, b) => b.familias.length - a.familias.length)
}

// Texto da devolutiva falada para o ACS.
export function textoDevolutiva(familias: Familia[]): string {
  const silenciosas = familias.filter(emSilencio)
  const ruas = ruasEmSilencio(familias)
  const padroes = padroesDoTerritorio(familias)
  const prioridade = [...silenciosas].sort((a, b) => b.prioridade - a.prioridade).slice(0, 3)

  const partes = [
    `Resumo do território. ${silenciosas.length} de ${familias.length} famílias estão sem visita há ${LIMITE_SILENCIO} dias ou mais.`,
  ]
  if (ruas[0]) {
    const r = ruas[0]
    partes.push(
      `A área mais silenciosa é ${r.rua}: ${r.silenciosas.length} de ${r.total} famílias sem visita recente.`,
    )
  }
  if (prioridade.length) {
    partes.push(
      `Sugestão de próximas visitas: ${prioridade.map((f) => `${f.nome_ficticio}, ${f.dias_sem_visita} dias sem visita`).join('; ')}.`,
    )
  }
  if (padroes[0]) {
    const p = padroes[0]
    partes.push(`Padrão percebido: ${p.familias.length} famílias em ${p.rua} com ${p.tema}. ${p.hipotese}`)
  }
  partes.push('Lembrando: são sugestões. A decisão é da equipe de saúde.')
  return partes.join(' ')
}

// Fala o texto com a voz do navegador (pt-BR). Devolve false se o navegador não suportar.
export function falar(texto: string, aoTerminar?: () => void): boolean {
  if (!('speechSynthesis' in window)) return false
  window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(texto)
  u.lang = 'pt-BR'
  u.rate = 1.05
  const voz = window.speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith('pt-br'))
  if (voz) u.voice = voz
  u.onend = () => aoTerminar?.()
  u.onerror = () => aoTerminar?.()
  window.speechSynthesis.speak(u)
  return true
}

// ---------------------------------------------------------------------------
// Identificação de famílias já cadastradas (mesmas regras de api/lib/identidade.php).
// O sistema só sugere candidatas; quem confirma se é a mesma família é o ACS.

const semAcentos = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

const PALAVRAS_RUA = new Set(['rua', 'r', 'avenida', 'av', 'travessa', 'tv', 'trav', 'beco', 'alameda', 'al',
  'estrada', 'est', 'praca', 'largo', 'vila', 'viela', 'rodovia', 'da', 'das', 'do', 'dos', 'de', 'e'])
const PALAVRAS_NOME = new Set(['dona', 'seu', 'sr', 'sra', 'senhor', 'senhora', 'familia', 'da', 'das', 'do', 'dos', 'de'])

const palavras = (s: string, permitido: RegExp, ignorar: Set<string>) =>
  semAcentos(s).replace(permitido, ' ').split(' ').filter((p) => p && !ignorar.has(p))

// "Rua Das Flores" -> "flores"
export const chaveRua = (rua: string) => palavras(rua, /[^a-z0-9 ]+/g, PALAVRAS_RUA).join(' ')

// "Tereza Cristina" -> "teresa"; "Não informado" -> "" (sem comparação por nome)
export function chaveNome(nome: string): string {
  const [p] = palavras(nome, /[^a-z ]+/g, PALAVRAS_NOME)
  if (!p || p === 'nao') return ''
  return p
    .replace(/ph/g, 'f').replace(/y/g, 'i').replace(/w/g, 'v').replace(/z/g, 's')
    .replace(/(?<![cln])h/g, '') // h mudo
    .replace(/(.)\1+/g, '$1') // letras dobradas
}

export type Candidata = { familia: Familia; mesmaRua: boolean }

// Famílias com o mesmo nome; as da mesma rua aparecem primeiro.
export function candidatasPara(ficha: Ficha, familias: Familia[]): Candidata[] {
  const kn = chaveNome(ficha.nome_ficticio)
  if (!kn) return []
  const kr = chaveRua(ficha.rua)
  return familias
    .filter((f) => chaveNome(f.nome_ficticio) === kn)
    .map((f) => ({ familia: f, mesmaRua: kr !== '' && chaveRua(f.rua) === kr }))
    .sort((a, b) => Number(b.mesmaRua) - Number(a.mesmaRua) || a.familia.dias_sem_visita - b.familia.dias_sem_visita)
}
