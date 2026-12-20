// Assistente Territorial: perguntas em linguagem natural sobre os dados do território.
// O servidor transforma a pergunta numa consulta pré-definida (somente leitura) e monta a resposta
// com os números do banco. A IA só ajuda a entender a pergunta. Nada aqui é decisão clínica.
import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Bot, Info, LoaderCircle, MapPin, Pill, Route, SendHorizontal, ShieldCheck, Trash2, UserRound, UsersRound } from 'lucide-react'
import { listarFamilias, perguntarAssistente, type AcaoAssistente, type RespostaAssistente } from '../api'
import { hojeDoServidor } from '../acompanhamento'
import { novoRoteiro, organizar, salvarRoteiro, useRoteiro } from '../roteiro'
import { irPara } from '../rotas'
import { textoDias } from '../formato'
import { Cabecalho, SeloNivel } from '../ui'
import { CHAVE_PERGUNTA } from './Inicio'

type Mensagem =
  | { de: 'acs'; texto: string }
  | { de: 'assistente'; resposta: RespostaAssistente }
  | { de: 'erro'; texto: string }

// Perguntas em destaque na conversa vazia (cartões com ícone).
const INICIO = [
  { pergunta: 'Quais famílias precisam de retorno?', Icone: UsersRound },
  { pergunta: 'Monte uma rota para as famílias prioritárias.', Icone: Route },
  { pergunta: 'Qual bairro concentra mais pendências?', Icone: MapPin },
  { pergunta: 'Quais famílias estão com medicamentos em falta?', Icone: Pill },
]

const SUGESTOES = [
  'Quem está há mais tempo sem visita?',
  'Onde estão as maiores necessidades?',
  'Quais famílias precisam de retorno?',
  'Monte uma rota para as famílias prioritárias.',
  'Como está a cobertura do território?',
  'Qual bairro concentra mais pendências?',
  'Quais famílias estão com medicamentos em falta?',
  'Quantas famílias foram acompanhadas neste mês?',
]

const CHAVE = 'tv-assistente'
const dataLonga = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/')

function lerConversa(): Mensagem[] {
  try {
    const m = JSON.parse(sessionStorage.getItem(CHAVE) ?? '[]')
    return Array.isArray(m) ? m : []
  } catch {
    return []
  }
}

export default function Assistente({ aoAbrirFamilia }: { aoAbrirFamilia: (id: number) => void }) {
  const [conversa, setConversa] = useState<Mensagem[]>(lerConversa)
  const [texto, setTexto] = useState('')
  const [carregando, setCarregando] = useState(false)
  const fim = useRef<HTMLDivElement>(null)
  const roteiro = useRoteiro()

  // Pergunta feita no Início: responde assim que a tela abre.
  useEffect(() => {
    const pendente = sessionStorage.getItem(CHAVE_PERGUNTA)
    if (!pendente) return
    sessionStorage.removeItem(CHAVE_PERGUNTA)
    perguntar(pendente)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    sessionStorage.setItem(CHAVE, JSON.stringify(conversa.slice(-30)))
    fim.current?.scrollIntoView({ block: 'end', behavior: conversa.length > 1 ? 'smooth' : 'auto' })
  }, [conversa, carregando])

  async function perguntar(p: string) {
    const pergunta = p.trim()
    if (!pergunta || carregando) return
    setTexto('')
    setConversa((c) => [...c, { de: 'acs', texto: pergunta }])
    setCarregando(true)
    try {
      const resposta = await perguntarAssistente(pergunta)
      setConversa((c) => [...c, { de: 'assistente', resposta }])
    } catch (e) {
      setConversa((c) => [...c, { de: 'erro', texto: e instanceof Error ? e.message : 'Não foi possível consultar agora.' }])
    } finally {
      setCarregando(false)
    }
  }

  async function executar(a: AcaoAssistente) {
    if (a.tipo === 'painel') return irPara({ tela: 'painel', bairro: a.bairro })
    if (a.tipo === 'mapa') return irPara({ tela: 'silencio', bairro: a.bairro })
    if (a.tipo === 'silencio') return irPara({ tela: 'silencio', bairro: null })
    if (a.tipo === 'relatorio') return irPara({ tela: 'relatorio' })
    if (a.tipo === 'prioridade') return irPara({ tela: 'prioridade' })
    if (a.tipo !== 'rota') return
    // Rota: busca as famílias de novo (dados do momento) e organiza a ordem sugerida.
    if (roteiro && !confirm('Já existe um roteiro salvo neste aparelho. Substituir pelo novo?')) return
    try {
      const familias = await listarFamilias()
      const ids = new Set(a.ids)
      const escolhidas = familias.filter((f) => ids.has(f.id))
      salvarRoteiro(novoRoteiro(organizar(escolhidas), hojeDoServidor(familias), a.origem))
      irPara({ tela: 'rota' })
    } catch (e) {
      setConversa((c) => [...c, { de: 'erro', texto: e instanceof Error ? e.message : 'Não foi possível criar a rota.' }])
    }
  }

  return (
    <>
      <Cabecalho
        titulo="Assistente Territorial"
        descricao="Pergunte sobre o território com suas palavras. As respostas vêm direto do banco de dados; a IA só ajuda a entender a pergunta."
        acao={
          conversa.length > 0 ? (
            <button
              onClick={() => setConversa([])}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-tinta-suave hover:bg-white hover:text-alerta"
            >
              <Trash2 className="size-4" aria-hidden="true" />
              Limpar conversa
            </button>
          ) : undefined
        }
      />

      <div className="flex min-h-[28rem] flex-col rounded-3xl bg-white shadow-cartao ring-1 ring-linha">
        <div className="flex-1 space-y-4 p-4 sm:p-6" aria-live="polite" aria-busy={carregando}>
          {conversa.length === 0 && (
            <div className="py-1">
              <div className="flex gap-2.5">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-floresta text-marfim" aria-hidden="true">
                  <Bot className="size-5" />
                </span>
                <div className="rounded-2xl rounded-tl-md bg-salvia-claro px-4 py-3">
                  <p className="font-bold text-floresta">Olá! Como posso ajudar hoje?</p>
                  <p className="mt-0.5 text-sm text-tinta-suave">Pergunte sobre o território. Dá para citar um bairro: "Quem está sem visita em Madureira?"</p>
                </div>
              </div>
              <ul className="mt-4 grid gap-2.5 sm:grid-cols-2" aria-label="Perguntas para começar">
                {INICIO.map(({ pergunta, Icone }) => (
                  <li key={pergunta}>
                    <button
                      onClick={() => perguntar(pergunta)}
                      disabled={carregando}
                      className="flex w-full items-center gap-3 rounded-2xl bg-white p-3.5 text-left text-[0.95rem] font-semibold text-floresta shadow-cartao ring-1 ring-linha transition-colors hover:ring-verde/50 disabled:opacity-50"
                    >
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-salvia text-floresta" aria-hidden="true">
                        <Icone className="size-5" />
                      </span>
                      <span className="flex-1">{pergunta}</span>
                      <ArrowRight className="size-4 shrink-0 text-verde" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {conversa.map((m, i) =>
            m.de === 'acs' ? (
              <div key={i} className="flex justify-end">
                <p className="flex max-w-[85%] items-start gap-2 rounded-2xl rounded-br-md bg-floresta px-4 py-2.5 text-[0.95rem] text-marfim">
                  <span className="sr-only">Você perguntou: </span>
                  {m.texto}
                  <UserRound className="mt-0.5 size-4 shrink-0 text-marfim/60" aria-hidden="true" />
                </p>
              </div>
            ) : m.de === 'erro' ? (
              <p key={i} role="alert" className="max-w-[92%] rounded-2xl rounded-bl-md bg-alerta-claro px-4 py-3 text-sm text-alerta">
                {m.texto} <span className="text-tinta-suave">Tente de novo em instantes.</span>
              </p>
            ) : (
              <Resposta key={i} r={m.resposta} aoAbrirFamilia={aoAbrirFamilia} aoExecutar={executar} />
            ),
          )}

          {carregando && (
            <p role="status" className="flex items-center gap-2 text-sm text-tinta-suave">
              <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
              Consultando os dados do território…
            </p>
          )}
          <div ref={fim} />
        </div>

        <div className="border-t border-linha p-3 sm:p-4">
          <div className="-mx-1 mb-3 flex gap-2 overflow-x-auto px-1 pb-1" aria-label="Sugestões de perguntas">
            {SUGESTOES.map((s) => (
              <button
                key={s}
                onClick={() => perguntar(s)}
                disabled={carregando}
                className="shrink-0 rounded-full bg-white px-3.5 py-2 text-sm font-semibold text-floresta ring-1 ring-linha hover:ring-verde/50 disabled:opacity-50"
              >
                {s}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              perguntar(texto)
            }}
            className="flex gap-2"
          >
            <label htmlFor="pergunta" className="sr-only">
              Sua pergunta
            </label>
            <input
              id="pergunta"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              maxLength={300}
              autoComplete="off"
              placeholder="Ex.: Quais famílias de Madureira estão há mais de 45 dias sem visita?"
              className="min-h-12 min-w-0 flex-1 rounded-full bg-marfim px-5 text-[0.95rem] ring-1 ring-linha focus:outline-2 focus:outline-verde"
            />
            <button
              type="submit"
              disabled={carregando || !texto.trim()}
              className="inline-flex min-h-12 min-w-12 items-center justify-center gap-1.5 rounded-full bg-floresta px-4 font-semibold text-marfim hover:bg-verde disabled:opacity-50"
            >
              <SendHorizontal className="size-4.5" aria-hidden="true" />
              <span className="hidden sm:inline">Perguntar</span>
              <span className="sr-only sm:hidden">Perguntar</span>
            </button>
          </form>
        </div>
      </div>

      <p className="mt-3 flex gap-2 text-xs leading-relaxed text-tinta-suave">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-verde" aria-hidden="true" />
        Somente leitura: o assistente não altera nem apaga registros. Ele responde com consultas fixas ao banco, não envia
        nomes nem relatos à IA e não faz diagnóstico. Totais por bairro só aparecem para bairros com 5 ou mais famílias.
      </p>
    </>
  )
}

const TOM = {
  alerta: 'bg-alerta-claro text-alerta',
  atencao: 'bg-mostarda-claro text-mostarda-texto',
  neutro: 'bg-marfim text-floresta',
} as const

function Resposta({
  r,
  aoAbrirFamilia,
  aoExecutar,
}: {
  r: RespostaAssistente
  aoAbrirFamilia: (id: number) => void
  aoExecutar: (a: AcaoAssistente) => void
}) {
  const resto = (r.total ?? 0) - r.itens.length
  return (
    <div className="flex gap-2.5">
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-salvia text-floresta" aria-hidden="true">
        <Bot className="size-4.5" />
      </span>
      <div className="min-w-0 max-w-[92%] flex-1 rounded-2xl rounded-tl-md bg-marfim px-4 py-3">
        <p className="sr-only">O assistente respondeu:</p>
        {r.entendi && <p className="text-xs text-tinta-suave">Entendi: {r.entendi}</p>}
        <p className="mt-1 text-[0.95rem] leading-relaxed text-tinta">{r.texto}</p>

        {r.indicadores.length > 0 && (
          <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {r.indicadores.map((k) => (
              <div key={k.rotulo} className={`flex flex-col-reverse rounded-xl px-3 py-2 ${k.tom ? TOM[k.tom] : 'bg-white text-floresta'}`}>
                <dt className="text-xs leading-snug text-tinta-suave">
                  {k.rotulo}
                  {k.detalhe && <span className="block">{k.detalhe}</span>}
                </dt>
                <dd className="num text-lg font-bold">{k.valor}</dd>
              </div>
            ))}
          </dl>
        )}

        {r.itens.length > 0 && (
          <ol className="mt-3 space-y-1.5">
            {r.itens.map((f, i) => (
              <li key={f.id}>
                <button
                  onClick={() => aoAbrirFamilia(f.id)}
                  className="group flex w-full items-start gap-3 rounded-xl bg-white px-3 py-2.5 text-left ring-1 ring-linha hover:ring-verde/50"
                >
                  <span className="num mt-0.5 w-5 shrink-0 text-sm font-bold text-tinta-suave">{i + 1}.</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-tinta">{f.nome}</span>
                      <SeloNivel nivel={f.nivel} curto />
                    </span>
                    <span className="mt-0.5 block text-sm text-tinta-suave">
                      {f.rua || 'Rua não informada'} · {f.bairro ?? 'sem bairro'} · última visita {textoDias(f.dias)}
                    </span>
                    <span className="mt-0.5 block text-xs text-tinta-suave">{f.motivo}</span>
                  </span>
                  <ArrowRight className="mt-1 size-4 shrink-0 text-verde opacity-60 group-hover:opacity-100" aria-label="Ver acompanhamento" />
                </button>
              </li>
            ))}
          </ol>
        )}
        {resto > 0 && r.itens.length > 0 && (
          <p className="mt-1.5 text-xs text-tinta-suave">
            E mais {resto} {resto === 1 ? 'família' : 'famílias'} com o mesmo critério{r.acoes.some((a) => a.tipo === 'rota') ? ' (entram na rota)' : ''}.
          </p>
        )}

        {r.acoes.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {r.acoes.map((a) => (
              <button
                key={a.rotulo}
                onClick={() => aoExecutar(a)}
                className={`inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold ${
                  a.tipo === 'rota' ? 'bg-floresta text-marfim hover:bg-verde' : 'bg-white text-floresta ring-1 ring-linha hover:ring-verde/50'
                }`}
              >
                {a.tipo === 'rota' && <Route className="size-4" aria-hidden="true" />}
                {a.rotulo}
              </button>
            ))}
          </div>
        )}

        {r.notas.map((n) => (
          <p key={n} className="mt-3 flex gap-1.5 text-xs leading-relaxed text-tinta-suave">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            {n}
          </p>
        ))}
        <p className="mt-3 border-t border-linha pt-2 text-[0.7rem] text-tinta-suave">
          Dados de {dataLonga(r.data_referencia)} · pergunta interpretada {r.interpretacao === 'ia' ? 'pela IA' : 'por palavras-chave'} · números do banco
        </p>
      </div>
    </div>
  )
}
