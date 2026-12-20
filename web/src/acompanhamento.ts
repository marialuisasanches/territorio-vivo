// Acompanhamento das famílias ao longo do tempo: histórico, comparação entre visitas,
// checklist da próxima visita, completude do cadastro e cobertura do território.
// Tudo por regras simples e explicáveis, sem IA e sem diagnóstico: o sistema aponta
// o que mudou nos relatos; quem avalia é o ACS e a equipe de saúde.
import type { Familia, Visita } from './api'
import { dataCurta } from './formato'
import { pontuar } from './prioridade'

// ---------------------------------------------------------------- datas
const diaUTC = (iso: string) => {
  const [a, m, d] = iso.slice(0, 10).split('-').map(Number)
  return Date.UTC(a, m - 1, d) / 86400000
}
const isoDe = (dia: number) => new Date(dia * 86400000).toISOString().slice(0, 10)
export const diasEntre = (de: string, ate: string) => diaUTC(ate) - diaUTC(de)

// "Hoje" do servidor (CURDATE), derivado dos próprios dados: evita diferença de fuso do navegador.
export function hojeDoServidor(familias: Familia[]): string {
  const f = familias[0]
  return f ? isoDe(diaUTC(f.ultima_visita) + f.dias_sem_visita) : new Date().toISOString().slice(0, 10)
}

// ---------------------------------------------------------------- histórico
// Visitas da família, da mais recente para a mais antiga. Sem a migração do histórico,
// a ficha atual faz o papel de única visita conhecida (id 0: não dá para guardar checklist).
export function historico(f: Familia): Visita[] {
  if (f.visitas && f.visitas.length) return f.visitas
  return [{ id: 0, data: f.ultima_visita, idade: f.idade, mora_sozinho: f.mora_sozinho, sem_medicamento: f.sem_medicamento, sintoma: f.sintoma, vacina_atrasada: f.vacina_atrasada, resumo: f.resumo }]
}

export const historicoDisponivel = (f: Familia) => f.visitas !== null

// Pontos que a ficha de uma visita somava naquele dia, sem contar o tempo sem visita.
export const pontosDaFicha = (v: Visita) => pontuar(v, 0).pontos

// Situações relatadas numa visita, em texto curto.
export function situacoes(v: Visita): string[] {
  return [
    v.mora_sozinho && 'Mora sozinho(a)',
    v.sem_medicamento && 'Sem medicamento',
    v.vacina_atrasada && 'Vacina atrasada',
    v.sintoma.trim() && `Sintoma: ${v.sintoma.trim()}`,
  ].filter(Boolean) as string[]
}

// ---------------------------------------------------------------- comparação entre visitas
export type Mudanca = {
  chave: string
  titulo: string
  antes: string // o que dizia a visita anterior
  agora: string // o que diz a visita mais recente (ou o tempo atual)
  porque: string
  atencao: boolean // true = merece atenção; false = só informativo
}

const normal = (s: string) => s.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

const NOVO_OU_PIOR = new Set(['medicamento-novo', 'sintoma-novo', 'sintoma-outro', 'vacina-nova', 'sozinho-novo'])

export type Comparacao = {
  anterior: Visita | null
  atual: Visita
  mudancas: Mudanca[]
  atencaoCrescente: boolean
  pontosAntes: number | null
  pontosAgora: number
}

// Compara a visita mais recente com a anterior. Só fala do que foi relatado:
// "deixou de relatar" não quer dizer "resolvido".
export function comparar(f: Familia): Comparacao {
  const [atual, anterior = null] = historico(f)
  const m: Mudanca[] = []
  const pontosAgora = pontosDaFicha(atual)
  if (!anterior) return { anterior: null, atual, mudancas: m, atencaoCrescente: false, pontosAntes: null, pontosAgora }

  const em = (v: Visita) => `Visita de ${dataCurta(v.data)}`
  const A = em(anterior)
  const B = em(atual)

  // Medicamento
  if (!anterior.sem_medicamento && atual.sem_medicamento) {
    m.push({ chave: 'medicamento-novo', titulo: 'Passou a relatar falta de medicamento', antes: `${A}: medicamento em dia ou não relatado`, agora: `${B}: sem medicamento de uso contínuo`, porque: 'Interromper remédio de uso contínuo pode descompensar uma condição já conhecida. Vale confirmar receita e estoque na UBS.', atencao: true })
  } else if (anterior.sem_medicamento && atual.sem_medicamento) {
    m.push({ chave: 'medicamento-persiste', titulo: 'Falta de medicamento continua', antes: `${A}: sem medicamento`, agora: `${B}: ainda sem medicamento`, porque: 'O problema foi relatado em duas visitas seguidas: a orientação anterior pode não ter sido suficiente.', atencao: true })
  } else if (anterior.sem_medicamento && !atual.sem_medicamento) {
    m.push({ chave: 'medicamento-saiu', titulo: 'Não relatou mais falta de medicamento', antes: `${A}: sem medicamento`, agora: `${B}: falta não relatada`, porque: 'Informativo. Confirme na próxima visita se o medicamento foi de fato obtido.', atencao: false })
  }

  // Sintoma
  const sa = anterior.sintoma.trim()
  const sb = atual.sintoma.trim()
  if (!sa && sb) {
    m.push({ chave: 'sintoma-novo', titulo: 'Novo sintoma relatado', antes: `${A}: nenhum sintoma relatado`, agora: `${B}: ${sb}`, porque: 'Sintoma que não aparecia antes. O sistema não avalia gravidade: isso cabe à equipe de saúde.', atencao: true })
  } else if (sa && sb && normal(sa) === normal(sb)) {
    m.push({ chave: 'sintoma-persiste', titulo: 'Sintoma continua', antes: `${A}: ${sa}`, agora: `${B}: ${sb}`, porque: 'O mesmo sintoma em duas visitas seguidas pode indicar que ainda não houve atendimento.', atencao: true })
  } else if (sa && sb) {
    m.push({ chave: 'sintoma-outro', titulo: 'Sintoma diferente relatado', antes: `${A}: ${sa}`, agora: `${B}: ${sb}`, porque: 'Um sintoma novo apareceu no lugar do anterior. Vale perguntar sobre os dois.', atencao: true })
  } else if (sa && !sb) {
    m.push({ chave: 'sintoma-saiu', titulo: 'Não relatou mais o sintoma anterior', antes: `${A}: ${sa}`, agora: `${B}: nenhum sintoma relatado`, porque: 'Informativo. Não relatar não quer dizer que melhorou: vale perguntar diretamente.', atencao: false })
  }

  // Vacina
  if (!anterior.vacina_atrasada && atual.vacina_atrasada) {
    m.push({ chave: 'vacina-nova', titulo: 'Vacina atrasada identificada', antes: `${A}: atraso não relatado`, agora: `${B}: vacina atrasada`, porque: 'Pendência nova no cartão de vacinação.', atencao: true })
  } else if (anterior.vacina_atrasada && atual.vacina_atrasada) {
    m.push({ chave: 'vacina-persiste', titulo: 'Vacina continua atrasada', antes: `${A}: vacina atrasada`, agora: `${B}: ainda atrasada`, porque: 'A pendência foi registrada em duas visitas seguidas.', atencao: true })
  } else if (anterior.vacina_atrasada && !atual.vacina_atrasada) {
    m.push({ chave: 'vacina-saiu', titulo: 'Atraso de vacina não relatado', antes: `${A}: vacina atrasada`, agora: `${B}: atraso não relatado`, porque: 'Informativo. Confira o cartão de vacinação para confirmar.', atencao: false })
  }

  // Morar sozinho
  if (!anterior.mora_sozinho && atual.mora_sozinho) {
    m.push({ chave: 'sozinho-novo', titulo: 'Passou a morar sozinho(a)', antes: `${A}: morava com alguém`, agora: `${B}: mora sozinho(a)`, porque: 'Menos gente por perto para perceber uma piora ou ajudar com remédios e consultas.', atencao: true })
  }

  // Tempo sem acompanhamento
  const intervalo = diasEntre(anterior.data, atual.data)
  if (f.dias_sem_visita >= 30 && f.dias_sem_visita > intervalo) {
    m.push({ chave: 'tempo', titulo: 'Tempo sem acompanhamento aumentou', antes: `Entre as duas últimas visitas: ${intervalo} dias`, agora: `Hoje: ${f.dias_sem_visita} dias sem visita`, porque: 'A família está há mais tempo sem visita do que no intervalo anterior.', atencao: true })
  }

  const pontosAntes = pontosDaFicha(anterior)
  // Atenção CRESCENTE = apareceu algo novo ou pior. Persistência e tempo sem visita aparecem
  // na página da família como "merece atenção", mas sozinhos não acendem o selo.
  const novoOuPior = m.some((x) => NOVO_OU_PIOR.has(x.chave)) || pontosAgora > pontosAntes
  return { anterior, atual, mudancas: m, atencaoCrescente: novoOuPior, pontosAntes, pontosAgora }
}

// ---------------------------------------------------------------- cadastro
export type CampoFaltando = { campo: string; porque: string; sugestao: string }
export type Completude = { estado: 'completo' | 'parcial' | 'incompleto'; faltando: CampoFaltando[] }

export function completude(f: Familia): Completude {
  const falta: CampoFaltando[] = []
  const nome = f.nome_ficticio.trim()
  if (!nome || /^n[aã]o informado$/i.test(nome))
    falta.push({ campo: 'Nome', porque: 'Sem nome não dá para reconhecer a família nem evitar cadastro duplicado.', sugestao: 'Perguntar como a família prefere ser chamada.' })
  if (f.idade === null)
    falta.push({ campo: 'Idade', porque: 'A idade muda a prioridade (pessoa idosa morando sozinha) e o calendário de vacinas.', sugestao: 'Confirmar a idade ou a data de nascimento.' })
  if (!f.rua.trim())
    falta.push({ campo: 'Rua', porque: 'Sem rua a família não entra nos padrões por rua nem nas Zonas de Silêncio por rua.', sugestao: 'Anotar a rua (e um ponto de referência).' })
  if (!f.bairro)
    falta.push({ campo: 'Bairro', porque: 'Sem bairro a família não aparece no mapa nem no comparativo entre bairros.', sugestao: 'Escolher o bairro oficial no Painel ou na próxima visita.' })
  if (!f.resumo.trim())
    falta.push({ campo: 'Resumo da visita', porque: 'O resumo ajuda quem fizer a próxima visita a entender o contexto.', sugestao: 'Registrar um resumo curto do que foi conversado.' })
  const estado = falta.length === 0 ? 'completo' : falta.length <= 2 ? 'parcial' : 'incompleto'
  return { estado, faltando: falta }
}

export const ROTULO_COMPLETUDE = { completo: 'Cadastro completo', parcial: 'Cadastro parcial', incompleto: 'Cadastro incompleto' } as const

// ---------------------------------------------------------------- checklist da próxima visita
export type ItemChecklist = { chave: string; texto: string; porque: string }

// Gerado a partir da visita mais recente e do cadastro. O ACS marca o que conferiu;
// nada é dado como resolvido automaticamente. Chaves estáveis: [a-z0-9_:-].
export function checklistPara(f: Familia): ItemChecklist[] {
  const [v, anterior] = historico(f)
  const quando = `na visita de ${dataCurta(v.data)}`
  const itens: ItemChecklist[] = []
  if (v.sem_medicamento)
    itens.push({ chave: 'medicamento', texto: 'Verificar se o medicamento em falta foi obtido', porque: `Falta de medicamento de uso contínuo relatada ${quando}${anterior?.sem_medicamento ? ', e também na visita anterior' : ''}.` })
  if (v.vacina_atrasada)
    itens.push({ chave: 'vacina', texto: 'Conferir o cartão de vacinação', porque: `Vacina atrasada registrada ${quando}.` })
  if (v.sintoma.trim())
    itens.push({ chave: 'sintoma', texto: `Perguntar se "${v.sintoma.trim()}" continua e se houve atendimento`, porque: `Sintoma relatado ${quando}.` })
  if (v.mora_sozinho && (v.idade ?? f.idade ?? 0) >= 60)
    itens.push({ chave: 'apoio', texto: 'Verificar quem ajuda com remédios, consultas e compras', porque: 'Pessoa idosa morando sozinha.' })
  if (anterior && anterior.sintoma.trim() && !v.sintoma.trim())
    itens.push({ chave: 'sintoma-anterior', texto: `Perguntar sobre "${anterior.sintoma.trim()}", relatado em ${dataCurta(anterior.data)}`, porque: 'O sintoma não foi relatado na última visita; não relatar não quer dizer que melhorou.' })
  for (const c of completude(f).faltando)
    itens.push({ chave: `cadastro:${normal(c.campo).replace(/[^a-z]+/g, '-')}`, texto: `Atualizar cadastro: ${c.campo.toLowerCase()}`, porque: c.porque })
  if (!itens.length)
    itens.push({ chave: 'rotina', texto: 'Perguntar se surgiu alguma necessidade nova desde a última visita', porque: 'Nenhuma pendência registrada: visita de rotina.' })
  return itens
}

// ---------------------------------------------------------------- cobertura do território
// Coberta = família com pelo menos uma visita nos últimos `dias` dias (contando hoje).
export const coberta = (f: Familia, dias: number) => f.dias_sem_visita < dias

export function cobertura(familias: Familia[], dias: number) {
  const visitadas = familias.filter((f) => coberta(f, dias)).length
  return { total: familias.length, visitadas, pendentes: familias.length - visitadas, proporcao: familias.length ? visitadas / familias.length : 0 }
}

// Visitas registradas nos últimos `dias` dias. Sem histórico no banco, conta só a última visita de cada família.
export function visitasNoPeriodo(familias: Familia[], dias: number): { visitas: number; exato: boolean } {
  const hoje = hojeDoServidor(familias)
  const exato = familias.every(historicoDisponivel)
  let n = 0
  for (const f of familias) for (const v of historico(f)) if (diasEntre(v.data, hoje) < dias) n++
  return { visitas: n, exato }
}

export type PontoCobertura = { ate: string; proporcao: number; cobertas: number; total: number }

// Cobertura de 30 dias no fim de cada uma das últimas `semanas` semanas, reconstruída pelo histórico.
// Só conta famílias que já tinham alguma visita registrada naquela data. Sem histórico: null.
export function evolucaoCobertura(familias: Familia[], semanas = 8, janela = 30): PontoCobertura[] | null {
  if (!familias.length || !familias.every(historicoDisponivel)) return null
  const hoje = diaUTC(hojeDoServidor(familias))
  const saida: PontoCobertura[] = []
  for (let k = semanas - 1; k >= 0; k--) {
    const ate = hoje - 7 * k
    let total = 0
    let cobertas = 0
    for (const f of familias) {
      const dias = historico(f).map((v) => diaUTC(v.data)).filter((d) => d <= ate)
      if (!dias.length) continue
      total++
      if (ate - Math.max(...dias) < janela) cobertas++
    }
    saida.push({ ate: isoDe(ate), proporcao: total ? cobertas / total : 0, cobertas, total })
  }
  return saida
}
