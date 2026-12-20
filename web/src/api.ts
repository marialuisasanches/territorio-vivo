// Em producao a API PHP fica na mesma hospedagem, na pasta /api
const BASE = import.meta.env.VITE_API_BASE ?? './api'

export type Ficha = {
  nome_ficticio: string
  idade: number | null
  rua: string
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

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(`${BASE}/${path}`, init)
  const data = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(data.erro ?? `Erro ${r.status}`)
  return data as T
}

export const extrairFicha = (texto: string) =>
  req<Ficha>('extrair.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ texto }),
  })

export const salvarFamilia = (f: Ficha) =>
  req<{ id: number }>('salvar.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(f),
  })

export const listarFamilias = () => req<Familia[]>('listar.php')
