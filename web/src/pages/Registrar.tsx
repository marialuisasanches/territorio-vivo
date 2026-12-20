import { useRef, useState } from 'react'
import { Check, CheckCircle2, ClipboardList, Info, LoaderCircle, Mic, Square } from 'lucide-react'
import { extrairFicha, salvarFamilia, type Ficha } from '../api'
import { Cabecalho } from '../ui'

// Web Speech API: transcricao feita no navegador, sem custo e sem enviar audio ao servidor
const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition

const ETAPAS = ['Conte a visita', 'Revise a ficha', 'Salve no território']

export default function Registrar() {
  const [texto, setTexto] = useState('')
  const [ouvindo, setOuvindo] = useState(false)
  const [ficha, setFicha] = useState<Ficha | null>(null)
  const [carregando, setCarregando] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [msg, setMsg] = useState('')
  const [sucesso, setSucesso] = useState(false)
  const rec = useRef<any>(null)
  const refFicha = useRef<HTMLElement>(null)

  function avisar(m: string, ok = false) {
    setMsg(m)
    setSucesso(ok)
  }

  function alternarGravacao() {
    if (!SpeechRec) {
      avisar('Este navegador não transcreve voz. Digite o relato no campo abaixo.')
      return
    }
    if (ouvindo) {
      rec.current?.stop()
      return
    }
    // O Brave expõe a API de voz, mas bloqueia o serviço de transcrição: avisamos antes de tentar.
    if ((navigator as any).brave) {
      avisar('O Brave bloqueia a transcrição de voz. Use Edge ou Chrome para falar, ou digite o relato no campo abaixo.')
      return
    }
    const r = new SpeechRec()
    r.lang = 'pt-BR'
    r.continuous = true
    r.interimResults = true // mostra o texto enquanto a pessoa fala
    const antes = texto.trim() // não apaga o que já estava escrito
    r.onresult = (e: any) => {
      const novo = Array.from(e.results).map((x: any) => x[0].transcript).join(' ')
      setTexto(antes ? `${antes} ${novo}` : novo)
    }
    r.onend = () => setOuvindo(false)
    r.onerror = (e: any) => {
      setOuvindo(false)
      const motivo: Record<string, string> = {
        'not-allowed': 'O microfone foi bloqueado. Permita o acesso ao microfone no cadeado da barra de endereço.',
        'service-not-allowed': 'O microfone foi bloqueado. Permita o acesso ao microfone no cadeado da barra de endereço.',
        network: 'Este navegador não conseguiu transcrever a voz (o Brave, por exemplo, bloqueia esse recurso). Use Chrome ou Edge, ou digite o relato.',
        'no-speech': 'Não ouvi nada. Tente falar mais perto do microfone.',
        'audio-capture': 'Nenhum microfone encontrado.',
      }
      avisar(motivo[e.error] ?? 'Não foi possível transcrever a voz. Digite o relato no campo abaixo.')
    }
    rec.current = r
    r.start()
    setOuvindo(true)
    avisar('')
  }

  async function organizar() {
    setCarregando(true)
    avisar('')
    try {
      setFicha(await extrairFicha(texto))
      // No celular a ficha fica abaixo do relato: leva a pessoa até ela.
      requestAnimationFrame(() => refFicha.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
    } catch (e) {
      avisar((e as Error).message)
    } finally {
      setCarregando(false)
    }
  }

  async function salvar() {
    if (!ficha) return
    setSalvando(true)
    try {
      await salvarFamilia(ficha)
      avisar('Ficha salva. Veja no Painel.', true)
      setFicha(null)
      setTexto('')
    } catch (e) {
      avisar((e as Error).message)
    } finally {
      setSalvando(false)
    }
  }

  const etapa = ficha ? 1 : sucesso ? 2 : 0
  const campo =
    'mt-1.5 w-full rounded-xl border border-linha bg-white px-3.5 py-3 text-base text-tinta outline-none transition-colors placeholder:text-tinta-suave/60 hover:border-verde/50 focus:border-verde focus:ring-3 focus:ring-verde/15'
  const rotulo = 'block text-sm font-semibold text-tinta'

  return (
    <>
      <Cabecalho
        titulo="Registrar visita"
        descricao="Fale ou escreva como foi a visita. A IA organiza a ficha e você revisa antes de salvar."
      />

      {/* Etapas: o fluxo é de fato sequencial */}
      <ol className="mb-6 flex flex-wrap gap-x-5 gap-y-2 text-sm" aria-label="Etapas do registro">
        {ETAPAS.map((nome, i) => {
          const feita = i < etapa || (i === 2 && sucesso)
          const atual = i === etapa && !feita
          return (
            <li key={nome} className={`flex items-center gap-2 ${atual || feita ? 'text-floresta' : 'text-tinta-suave'}`} aria-current={atual ? 'step' : undefined}>
              <span
                className={`num flex size-6 items-center justify-center rounded-full text-xs font-bold ${
                  feita ? 'bg-verde text-white' : atual ? 'bg-floresta text-marfim' : 'bg-white text-tinta-suave ring-1 ring-linha'
                }`}
              >
                {feita ? <Check className="size-3.5" strokeWidth={3} aria-hidden="true" /> : i + 1}
              </span>
              <span className={atual ? 'font-semibold' : ''}>{nome}</span>
            </li>
          )
        })}
      </ol>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        {/* Relato */}
        <section aria-labelledby="t-relato" className="rounded-3xl bg-white p-5 ring-1 ring-linha sm:p-7">
          <h2 id="t-relato" className="text-lg font-bold text-floresta">Conte a visita com suas palavras</h2>

          <div className="mt-5 flex flex-col items-center gap-3 rounded-2xl bg-salvia-claro px-4 py-6">
            <div className="relative">
              {ouvindo && <span className="anel-ouvindo absolute inset-0 rounded-full bg-alerta" aria-hidden="true" />}
              <button
                onClick={alternarGravacao}
                aria-pressed={ouvindo}
                aria-label={ouvindo ? 'Parar gravação' : 'Falar: gravar o relato por voz'}
                className={`relative flex size-28 items-center justify-center rounded-full text-white shadow-[0_10px_30px_-8px_rgba(23,76,59,0.55)] transition-[transform,background-color] active:scale-95 ${
                  ouvindo ? 'bg-alerta' : 'bg-verde hover:bg-floresta'
                }`}
              >
                {ouvindo ? (
                  <Square className="size-9" fill="currentColor" aria-hidden="true" />
                ) : (
                  <Mic className="size-11" strokeWidth={2} aria-hidden="true" />
                )}
              </button>
            </div>
            <p className="text-center text-[0.95rem] font-semibold text-floresta" aria-live="polite">
              {ouvindo ? 'Ouvindo… toque para parar gravação' : 'Toque para falar'}
            </p>
            <p className="text-center text-xs text-tinta-suave">A voz é transcrita no próprio navegador.</p>
          </div>

          <label htmlFor="relato" className={`${rotulo} mt-5`}>
            Transcrição do relato
          </label>
          <textarea
            id="relato"
            className={`${campo} min-h-40 resize-y leading-relaxed`}
            rows={6}
            placeholder="Ex.: Visitei uma senhora de 78 anos que mora sozinha na Rua das Flores. Está sem o remédio de pressão há uma semana e teve tontura ontem."
            value={texto}
            onChange={(e) => {
              setTexto(e.target.value)
              if (sucesso) avisar('')
            }}
          />
          <button
            disabled={!texto.trim() || carregando}
            onClick={organizar}
            className="mt-4 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-floresta px-5 text-base font-bold text-marfim transition-colors hover:bg-floresta-escuro disabled:cursor-not-allowed disabled:opacity-40"
          >
            {carregando ? (
              <LoaderCircle className="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            ) : (
              <ClipboardList className="size-5" aria-hidden="true" />
            )}
            {carregando ? 'Organizando…' : 'Organizar ficha'}
          </button>
        </section>

        {/* Ficha organizada */}
        <div className="space-y-4 lg:sticky lg:top-10">
          {msg && (
            <p
              role={sucesso ? 'status' : 'alert'}
              className={`flex items-start gap-2.5 rounded-2xl p-4 text-[0.95rem] leading-snug ${
                sucesso ? 'bg-salvia text-floresta' : 'bg-mostarda-claro text-mostarda-texto'
              }`}
            >
              {sucesso ? (
                <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              ) : (
                <Info className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              )}
              {msg}
            </p>
          )}

          {ficha ? (
            <section ref={refFicha} aria-labelledby="t-ficha" className="scroll-mt-4 space-y-4 rounded-3xl bg-white p-5 ring-2 ring-verde/30 sm:p-7">
              <div>
                <h2 id="t-ficha" className="text-lg font-bold text-floresta">Revise a ficha</h2>
                <p className="mt-1 text-sm text-tinta-suave">Corrija o que for preciso. Nada é salvo antes da sua confirmação.</p>
              </div>
              <label className={rotulo}>
                Nome (fictício)
                <input className={campo} value={ficha.nome_ficticio} onChange={(e) => setFicha({ ...ficha, nome_ficticio: e.target.value })} />
              </label>
              <div className="grid grid-cols-[7rem_1fr] gap-3">
                <label className={rotulo}>
                  Idade
                  <input type="number" inputMode="numeric" className={campo} value={ficha.idade ?? ''} onChange={(e) => setFicha({ ...ficha, idade: e.target.value ? Number(e.target.value) : null })} />
                </label>
                <label className={rotulo}>
                  Rua
                  <input className={campo} value={ficha.rua} onChange={(e) => setFicha({ ...ficha, rua: e.target.value })} />
                </label>
              </div>
              <label className={rotulo}>
                Sintoma relatado
                <input className={campo} value={ficha.sintoma} onChange={(e) => setFicha({ ...ficha, sintoma: e.target.value })} />
              </label>
              <fieldset>
                <legend className={rotulo}>Situações identificadas</legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(
                    [
                      ['mora_sozinho', 'Mora sozinho(a)'],
                      ['sem_medicamento', 'Sem medicamento'],
                      ['vacina_atrasada', 'Vacina atrasada'],
                    ] as const
                  ).map(([k, rotuloK]) => (
                    <label
                      key={k}
                      className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-4 text-sm font-semibold ring-1 transition-colors has-focus-visible:outline-3 has-focus-visible:outline-mostarda ${
                        ficha[k] ? 'bg-floresta text-marfim ring-floresta' : 'bg-white text-tinta ring-linha hover:ring-verde/50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={ficha[k]}
                        onChange={(e) => setFicha({ ...ficha, [k]: e.target.checked })}
                      />
                      <span
                        className={`flex size-4.5 items-center justify-center rounded-md ${ficha[k] ? 'bg-mostarda text-floresta-escuro' : 'ring-1 ring-tinta-suave/40'}`}
                        aria-hidden="true"
                      >
                        {ficha[k] && <Check className="size-3" strokeWidth={3.5} />}
                      </span>
                      {rotuloK}
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className={rotulo}>
                Resumo da visita
                <textarea
                  className={`${campo} resize-y leading-relaxed`}
                  rows={3}
                  value={ficha.resumo}
                  onChange={(e) => setFicha({ ...ficha, resumo: e.target.value })}
                />
              </label>
              <button
                onClick={salvar}
                disabled={salvando}
                className="flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-verde px-5 text-base font-bold text-white transition-colors hover:bg-floresta disabled:opacity-50"
              >
                {salvando ? (
                  <LoaderCircle className="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                ) : (
                  <Check className="size-5" strokeWidth={2.6} aria-hidden="true" />
                )}
                Confirmar e salvar
              </button>
            </section>
          ) : (
            <div className="hidden rounded-3xl border-2 border-dashed border-linha p-7 text-center lg:block">
              <ClipboardList className="mx-auto size-8 text-verde/60" aria-hidden="true" />
              <p className="mt-3 font-semibold text-floresta">A ficha organizada aparece aqui</p>
              <p className="mx-auto mt-1 max-w-xs text-sm text-tinta-suave">
                Grave ou digite o relato e toque em Organizar ficha. Você revisa cada campo antes de salvar.
              </p>
            </div>
          )}
        </div>
      </div>
    </>
  )
}
