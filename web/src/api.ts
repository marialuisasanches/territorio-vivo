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

export type Familia = Ficha & {
  id: number
  ultima_visita: string
  dias_sem_visita: number
  prioridade: number
  nivel: 'alto' | 'medio' | 'baixo'
  motivos: string[]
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
