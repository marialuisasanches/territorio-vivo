import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, CheckCircle2, ClipboardList, Info, LoaderCircle, Mic, Square, Users } from 'lucide-react'
import { ErroApi, extrairFicha, listarFamilias, salvarFamilia, type Destino, type Familia, type Ficha } from '../api'
import { candidatasPara, emSilencio } from '../territorio'
import { BAIRROS_RIO } from '../bairros'
import { dataCurta, textoDias } from '../formato'
import { Paisagem } from '../ui'
import { ChecklistVisita } from '../acompanhamentoUI'
import { historicoDisponivel } from '../acompanhamento'

// Web Speech API: transcrição feita no navegador, sem custo e sem enviar áudio ao servidor
const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition

const ETAPAS = ['Conte a visita', 'Revise a ficha', 'Salve no território']

const BAIRROS_ORDENADOS = [...BAIRROS_RIO].sort((a, b) => a.localeCompare(b, 'pt-BR'))

// alvo: família escolhida no Painel (botão "Registrar visita"); a ficha já vai para o cadastro dela.
type Props = { alvo?: Familia | null; aoTerminarAlvo?: () => void }

export default function Registrar({ alvo = null, aoTerminarAlvo }: Props) {
  const [texto, setTexto] = useState('')
  const [ouvindo, setOuvindo] = useState(false)
  const [ficha, setFicha] = useState<Ficha | null>(null)
  const [carregando, setCarregando] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [msg, setMsg] = useState('')
  const [sucesso, setSucesso] = useState(false)
  const rec = useRef<any>(null)
  const refFicha = useRef<HTMLElement>(null)

  // Identificação da família: o sistema sugere, o ACS escolhe.
  const [familias, setFamilias] = useState<Familia[]>([])
  const [extraida, setExtraida] = useState<Ficha | null>(null) // ficha como a IA organizou
  const [destino, setDestino] = useState<number | 'nova' | null>(null) // id da família existente ou 'nova'

  useEffect(() => {
    listarFamilias().then(setFamilias).catch(() => setFamilias([]))
  }, [])

  const candidatas = useMemo(() => (ficha ? candidatasPara(ficha, familias) : []), [ficha, familias])
  const escolhida = typeof destino === 'number' ? familias.find((f) => f.id === destino) : undefined
  const precisaEscolher = candidatas.length > 0 && destino === null

  // Ao escolher uma família existente, nome e rua passam a ser os do cadastro (evita "Rua Das Flores" x "Flores").
  function escolher(d: number | 'nova') {
    if (!ficha) return
    if (d === 'nova') {
      setFicha({ ...ficha, nome_ficticio: extraida?.nome_ficticio ?? ficha.nome_ficticio, rua: extraida?.rua ?? ficha.rua })
    } else {
      const fam = familias.find((f) => f.id === d)
      if (!fam) return
      setFicha({ ...ficha, nome_ficticio: fam.nome_ficticio, rua: fam.rua || ficha.rua, idade: ficha.idade ?? fam.idade, bairro: ficha.bairro || fam.bairro || null })
    }
    setDestino(d)
  }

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
      const nova = await extrairFicha(texto)
      setExtraida(nova)
      if (alvo) {
        // Mesma regra de escolher(): nome e rua do cadastro; o ACS ainda pode trocar a família na ficha.
        setFicha({ ...nova, nome_ficticio: alvo.nome_ficticio, rua: alvo.rua || nova.rua, idade: nova.idade ?? alvo.idade, bairro: nova.bairro || alvo.bairro || null })
        setDestino(alvo.id)
      } else {
        setFicha(nova)
        setDestino(null)
      }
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
    const alvo: Destino = typeof destino === 'number' ? { familia_id: destino } : destino === 'nova' ? { nova_familia: true } : {}
    const antes = escolhida
    try {
      const r = await salvarFamilia(ficha, alvo)
      if (r.acao === 'atualizada') {
        const saiu = antes && emSilencio(antes) ? ` Estava ${textoDias(antes.dias_sem_visita)} sem visita e saiu da Zona de Silêncio.` : ''
        avisar(`Visita registrada para ${ficha.nome_ficticio}. A última visita agora é hoje.${saiu}`, true)
      } else {
        avisar('Nova família cadastrada. Veja no Painel.', true)
      }
      setFicha(null)
      setExtraida(null)
      setDestino(null)
      setTexto('')
      aoTerminarAlvo?.()
      listarFamilias().then(setFamilias).catch(() => {})
    } catch (e) {
      if (e instanceof ErroApi && e.status === 409) {
        // O servidor achou uma provável duplicata: recarrega a lista para mostrar as candidatas.
        setFamilias(await listarFamilias().catch(() => familias))
        setDestino(null)
      }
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
      <header className="relative mb-5 overflow-hidden rounded-3xl bg-gradient-to-br from-salvia via-salvia-claro to-white px-5 pt-5 pb-20 shadow-cartao ring-1 ring-bemestar/40 sm:mb-6 sm:px-7 sm:pt-7 sm:pb-7 lg:pr-[22rem]">
        <p className="text-sm font-semibold text-verde">Olá! Como foi a visita de hoje?</p>
        <h1 className="mt-1 text-[1.6rem] leading-tight font-extrabold tracking-[-0.025em] text-floresta sm:text-[2rem]">Registrar visita</h1>
        <p className="mt-1.5 max-w-md text-[0.92rem] leading-relaxed text-tinta/75 sm:text-[0.95rem]">
          Fale ou escreva como foi. A IA organiza a ficha e você revisa antes de salvar.
        </p>
        <Paisagem className="pointer-events-none absolute right-0 bottom-0 h-20 w-full sm:h-full sm:w-[22rem] sm:max-w-[55%]" />
      </header>

      {alvo && (
        <div role="status" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-salvia-claro p-4 ring-1 ring-verde/25">
          <p className="text-[0.95rem] leading-snug text-floresta">
            Visita para <strong className="font-semibold">{alvo.nome_ficticio}</strong>
            {alvo.rua ? `, ${alvo.rua}` : ''}, sem visita {textoDias(alvo.dias_sem_visita)}. Conte como foi: a ficha vai para o
            cadastro dessa família.
          </p>
          <button
            onClick={() => aoTerminarAlvo?.()}
            className="rounded-xl px-3 py-2 text-sm font-semibold text-floresta ring-1 ring-verde/30 hover:bg-white focus-visible:outline-2 focus-visible:outline-verde"
          >
            Não é essa família
          </button>
        </div>
      )}

      {/* Preparação da visita: checklist gerado a partir do histórico da família escolhida */}
      {alvo && (
        <details open className="group mb-6 rounded-3xl bg-white shadow-cartao p-5 ring-1 ring-linha sm:p-6">
          <summary className="cursor-pointer text-sm font-semibold text-verde">Preparar a visita: checklist de {alvo.nome_ficticio}</summary>
          <div className="mt-3">
            <ChecklistVisita key={alvo.id} f={alvo} compacto />
          </div>
        </details>
      )}

      {/* Etapas: o fluxo é de fato sequencial */}
      <ol className="mb-5 grid grid-cols-3 gap-2 text-[0.78rem] sm:mb-6 sm:text-sm" aria-label="Etapas do registro">
        {ETAPAS.map((nome, i) => {
          const feita = i < etapa || (i === 2 && sucesso)
          const atual = i === etapa && !feita
          return (
            <li key={nome} className={`flex flex-col gap-1.5 ${atual || feita ? 'text-floresta' : 'text-tinta-suave'}`} aria-current={atual ? 'step' : undefined}>
              <span className={`h-1.5 rounded-full ${feita ? 'bg-verde' : atual ? 'bg-floresta' : 'bg-linha'}`} aria-hidden="true" />
              <span className="flex items-center gap-1.5 leading-tight">
              <span
                className={`num flex size-5 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  feita ? 'bg-verde text-white' : atual ? 'bg-floresta text-marfim' : 'bg-white text-tinta-suave ring-1 ring-linha'
                }`}
              >
                {feita ? <Check className="size-3.5" strokeWidth={3} aria-hidden="true" /> : i + 1}
              </span>
              <span className={atual ? 'font-bold' : 'font-medium'}>{nome}</span>
              </span>
            </li>
          )
        })}
      </ol>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        {/* Relato */}
        <section aria-labelledby="t-relato" className="rounded-3xl bg-white shadow-cartao p-5 ring-1 ring-linha sm:p-7">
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
            <section ref={refFicha} aria-labelledby="t-ficha" className="scroll-mt-4 space-y-4 rounded-3xl bg-white shadow-cartao p-5 ring-2 ring-verde/30 sm:p-7">
              <div>
                <h2 id="t-ficha" className="text-lg font-bold text-floresta">Revise a ficha</h2>
                <p className="mt-1 text-sm text-tinta-suave">Corrija o que for preciso. Nada é salvo antes da sua confirmação.</p>
              </div>

              {/* Identificação: família já cadastrada ou nova */}
              <div role="radiogroup" aria-labelledby="t-familia" className="rounded-2xl bg-salvia-claro p-4">
                <p id="t-familia" className="flex items-center gap-2 font-bold text-floresta">
                  <Users className="size-4.5" aria-hidden="true" />
                  {candidatas.length ? 'Esta família já está cadastrada?' : 'Família visitada'}
                </p>
                <p className="mt-1 text-sm text-tinta-suave">
                  {candidatas.length
                    ? `Encontramos ${candidatas.length === 1 ? '1 cadastro' : `${candidatas.length} cadastros`} com nome parecido. Confira idade e rua: pode ser outra pessoa com o mesmo nome.`
                    : escolhida
                      ? 'A visita será registrada na família escolhida.'
                      : 'Nenhum cadastro com esse nome. Ao salvar, será criada uma família nova.'}
                </p>

                {candidatas.length > 0 && (
                  <div className="mt-3 space-y-2">
                    {candidatas.map(({ familia: f, mesmaRua }) => (
                      <label
                        key={f.id}
                        className={`flex cursor-pointer gap-3 rounded-xl bg-white p-3 ring-1 transition-colors ${destino === f.id ? 'ring-2 ring-verde' : 'ring-linha hover:ring-verde/50'}`}
                      >
                        <input type="radio" name="familia" className="mt-1 size-4 shrink-0 accent-verde" checked={destino === f.id} onChange={() => escolher(f.id)} />
                        <span className="min-w-0 text-sm">
                          <span className="font-semibold text-tinta">
                            {f.nome_ficticio}
                            {f.idade ? `, ${f.idade} anos` : ''}
                          </span>
                          <span className="block text-tinta-suave">
                            {f.rua || 'Rua não informada'}
                            {mesmaRua ? ' (mesma rua)' : ' (outra rua)'} · última visita {textoDias(f.dias_sem_visita)}
                            {emSilencio(f) && <span className="font-semibold text-alerta"> · em silêncio</span>}
                          </span>
                          {f.resumo && <span className="mt-0.5 block truncate text-xs text-tinta-suave">{f.resumo}</span>}
                        </span>
                      </label>
                    ))}
                    <label
                      className={`flex cursor-pointer items-center gap-3 rounded-xl bg-white p-3 text-sm font-semibold ring-1 transition-colors ${destino === 'nova' ? 'ring-2 ring-verde' : 'ring-linha hover:ring-verde/50'}`}
                    >
                      <input type="radio" name="familia" className="size-4 shrink-0 accent-verde" checked={destino === 'nova'} onChange={() => escolher('nova')} />
                      Não é nenhuma destas: é uma família nova
                    </label>
                  </div>
                )}

                {familias.length > 0 && (
                  <label className="mt-3 block text-sm text-tinta-suave">
                    {candidatas.length ? 'Ou escolha outra família cadastrada' : 'A família já é cadastrada com outro nome? Escolha aqui'}
                    <select
                      className="mt-1 w-full rounded-xl border border-linha bg-white px-3 py-2.5 text-sm text-tinta"
                      value={typeof destino === 'number' && !candidatas.some((c) => c.familia.id === destino) ? destino : ''}
                      onChange={(e) => (e.target.value ? escolher(Number(e.target.value)) : escolher('nova'))}
                    >
                      <option value="">{candidatas.length ? 'Selecione…' : 'Família nova'}</option>
                      {[...familias]
                        .sort((a, b) => a.nome_ficticio.localeCompare(b.nome_ficticio, 'pt-BR'))
                        .map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.nome_ficticio}
                            {f.idade ? `, ${f.idade}` : ''} ({f.rua || 'sem rua'})
                          </option>
                        ))}
                    </select>
                  </label>
                )}

                {escolhida && (
                  <p className="mt-3 rounded-xl bg-white p-3 text-xs leading-relaxed text-tinta-suave ring-1 ring-linha">
                    <span className="font-semibold text-tinta">Ficha anterior ({dataCurta(escolhida.ultima_visita)}):</span>{' '}
                    {[
                      escolhida.mora_sozinho && 'mora sozinho(a)',
                      escolhida.sem_medicamento && 'sem medicamento',
                      escolhida.vacina_atrasada && 'vacina atrasada',
                      escolhida.sintoma && `sintoma: ${escolhida.sintoma}`,
                    ]
                      .filter(Boolean)
                      .join(', ') || 'nenhuma situação marcada'}
                    . {escolhida.resumo}{' '}
                    {historicoDisponivel(escolhida)
                      ? 'A ficha anterior continua guardada no histórico da família; esta visita entra como um registro novo.'
                      : 'Os dados revisados abaixo substituem a ficha anterior.'}
                  </p>
                )}
              </div>
              <label className={rotulo}>
                Nome (fictício)
                <input className={campo} value={ficha.nome_ficticio} onChange={(e) => setFicha({ ...ficha, nome_ficticio: e.target.value })} />
              </label>
              <div className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3">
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
                Bairro <span className="font-normal text-tinta-suave">(Rio de Janeiro, opcional)</span>
                <select
                  className={`${campo} appearance-auto`}
                  value={ficha.bairro ?? ''}
                  onChange={(e) => setFicha({ ...ficha, bairro: e.target.value || null })}
                >
                  <option value="">Não informado</option>
                  {BAIRROS_ORDENADOS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
                <span className="mt-1 block text-xs font-normal text-tinta-suave">
                  Lista oficial do Instituto Pereira Passos. Usado só no mapa agregado por bairro.
                </span>
              </label>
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
              {precisaEscolher && (
                <p className="text-sm font-semibold text-mostarda-texto">Escolha acima se é uma família já cadastrada ou uma família nova.</p>
              )}
              <button
                onClick={salvar}
                disabled={salvando || precisaEscolher}
                className="flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-verde px-5 text-base font-bold text-white transition-colors hover:bg-floresta disabled:opacity-50"
              >
                {salvando ? (
                  <LoaderCircle className="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                ) : (
                  <Check className="size-5" strokeWidth={2.6} aria-hidden="true" />
                )}
                {escolhida ? 'Confirmar visita nesta família' : 'Confirmar e salvar'}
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
