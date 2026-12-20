// Em producao a API PHP fica na mesma hospedagem, na pasta /api
const BASE = import.meta.env.VITE_API_BASE ?? './api'

export type Ficha = {
  nome_ficticio: string
  idade: number | null
  rua: string
  bairro?: string | null // bairro oficial do Rio (IPP); ausente/null = não atribuído
  mora_sozinho: boolean
  sem_medicamento: boolean
  sintoma: string
  vacina_atrasada: boolean
  resumo: string
}

// Uma visita confirmada pelo ACS (tabela visitas). Nunca é sobrescrita.
export type Visita = {
  id: number
  data: string
  idade: number | null
  mora_sozinho: boolean
  sem_medicamento: boolean
  sintoma: string
  vacina_atrasada: boolean
  resumo: string
}

export type Familia = Ficha & {
  id: number
  ultima_visita: string
  dias_sem_visita: number
  prioridade: number
  nivel: 'alto' | 'medio' | 'baixo'
  motivos: string[]
  visitas: Visita[] | null // da mais recente para a mais antiga; null = banco ainda sem a migração do histórico
  checklist: string[] // chaves marcadas pelo ACS no checklist da visita mais recente
}

// Erro da API com o código HTTP e o corpo da resposta (ex.: 409 traz as famílias candidatas).
export class ErroApi extends Error {
  status: number
  dados: any
  constructor(mensagem: string, status: number, dados: any) {
    super(mensagem)
    this.status = status
    this.dados = dados
  }
}

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(`${BASE}/${path}`, init)
  const data = await r.json().catch(() => ({}))
  if (!r.ok) throw new ErroApi(data.erro ?? `Erro ${r.status}`, r.status, data)
  return data as T
}

export const extrairFicha = (texto: string) =>
  req<Ficha>('extrair.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ texto }),
  })

// Para onde vai a visita: família existente (familia_id) ou família nova confirmada pelo ACS.
export type Destino = { familia_id: number } | { nova_familia: true } | Record<string, never>

export const salvarFamilia = (f: Ficha, destino: Destino = {}) =>
  req<{ id: number; acao: 'criada' | 'atualizada' }>('salvar.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...f, ...destino }),
  })

export const listarFamilias = () => req<Familia[]>('listar.php')

// Atribui (ou remove, com bairro vazio) o bairro oficial de uma família. Não altera a última visita.
export const atribuirBairro = (id: number, bairro: string) =>
  req<{ id: number; bairro: string | null }>('bairro.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, bairro }),
  })

// Resumo do território feito a partir de indicadores agregados (sem nomes).
// fonte 'ia': texto escrito pela IA e conferido no servidor; 'regras': texto montado sem IA.
export type Resumo = { fonte: 'ia' | 'regras'; texto: string; aviso: string; indicadores: Record<string, unknown> }
export const resumoTerritorio = () => req<Resumo>('resumo.php')

// O ACS marca (ou desmarca) um item do checklist da próxima visita. Nada é marcado automaticamente.
export const marcarChecklist = (visita_id: number, chave: string, concluido: boolean) =>
  req<{ visita_id: number; chave: string; concluido: boolean }>('checklist.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ visita_id, chave, concluido }),
  })

// Assistente Territorial: a pergunta vira uma consulta pré-definida no banco (somente leitura).
// A IA só interpreta a pergunta; números, nomes e textos da resposta vêm da consulta.
export type AcaoAssistente =
  | { tipo: 'rota'; rotulo: string; ids: number[]; origem: string }
  | { tipo: 'painel' | 'mapa'; rotulo: string; bairro: string }
  | { tipo: 'silencio' | 'relatorio' | 'prioridade'; rotulo: string }

export type ItemAssistente = { id: number; nome: string; rua: string; bairro: string | null; dias: number; nivel: Familia['nivel']; motivo: string }

export type RespostaAssistente = {
  intencao: string
  interpretacao: 'ia' | 'regras'
  entendi: string
  texto: string
  itens: ItemAssistente[]
  total: number | null
  indicadores: { rotulo: string; valor: number | string; detalhe?: string; tom?: 'alerta' | 'atencao' | 'neutro'; bairro?: string }[]
  acoes: AcaoAssistente[]
  notas: string[]
  data_referencia: string
}

export const perguntarAssistente = (pergunta: string) =>
  req<RespostaAssistente>('assistente.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pergunta }),
  })
