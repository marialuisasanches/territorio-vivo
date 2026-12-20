import { useRef, useState } from 'react'
import { extrairFicha, salvarFamilia, type Ficha } from '../api'

// Web Speech API: transcricao feita no navegador, sem custo e sem enviar audio ao servidor
const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition

export default function Registrar() {
  const [texto, setTexto] = useState('')
  const [ouvindo, setOuvindo] = useState(false)
  const [ficha, setFicha] = useState<Ficha | null>(null)
  const [carregando, setCarregando] = useState(false)
  const [msg, setMsg] = useState('')
  const rec = useRef<any>(null)

  function alternarGravacao() {
    if (!SpeechRec) {
      setMsg('Este navegador não transcreve voz. Digite o relato no campo abaixo.')
      return
    }
    if (ouvindo) {
      rec.current?.stop()
      return
    }
    // O Brave expõe a API de voz, mas bloqueia o serviço de transcrição: avisamos antes de tentar.
    if ((navigator as any).brave) {
      setMsg('O Brave bloqueia a transcrição de voz. Use Edge ou Chrome para falar, ou digite o relato no campo abaixo.')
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
      setMsg(motivo[e.error] ?? 'Não foi possível transcrever a voz. Digite o relato no campo abaixo.')
    }
    rec.current = r
    r.start()
    setOuvindo(true)
    setMsg('')
  }

  async function organizar() {
    setCarregando(true)
    setMsg('')
    try {
      setFicha(await extrairFicha(texto))
    } catch (e) {
      setMsg((e as Error).message)
    } finally {
      setCarregando(false)
    }
  }

  async function salvar() {
    if (!ficha) return
    try {
      await salvarFamilia(ficha)
      setMsg('Ficha salva. Veja no Painel.')
      setFicha(null)
      setTexto('')
    } catch (e) {
      setMsg((e as Error).message)
    }
  }

  const campo = 'w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm'

  return (
    <section className="space-y-4">
      <div className="rounded-2xl bg-white p-4 ring-1 ring-stone-200">
        <h2 className="mb-2 font-medium">Conte a visita com suas palavras</h2>
        <button
          onClick={alternarGravacao}
          className={`mb-3 rounded-full px-4 py-2 text-sm text-white ${ouvindo ? 'bg-red-600' : 'bg-emerald-700'}`}
        >
          {ouvindo ? '■ Parar gravação' : '🎤 Falar'}
        </button>
        <textarea
          className={campo}
          rows={5}
          placeholder="Ex.: Visitei uma senhora de 78 anos que mora sozinha na Rua das Flores. Está sem o remédio de pressão há uma semana e teve tontura ontem."
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
        />
        <button
          disabled={!texto.trim() || carregando}
          onClick={organizar}
          className="mt-3 rounded-full bg-stone-900 px-4 py-2 text-sm text-white disabled:opacity-40"
        >
          {carregando ? 'Organizando…' : 'Organizar ficha'}
        </button>
      </div>

      {ficha && (
        <div className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-stone-200">
          <h2 className="font-medium">Revise a ficha</h2>
          <label className="block text-sm">
            Nome (fictício)
            <input className={campo} value={ficha.nome_ficticio} onChange={(e) => setFicha({ ...ficha, nome_ficticio: e.target.value })} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm">
              Idade
              <input type="number" className={campo} value={ficha.idade ?? ''} onChange={(e) => setFicha({ ...ficha, idade: e.target.value ? Number(e.target.value) : null })} />
            </label>
            <label className="block text-sm">
              Rua
              <input className={campo} value={ficha.rua} onChange={(e) => setFicha({ ...ficha, rua: e.target.value })} />
            </label>
          </div>
          <label className="block text-sm">
            Sintoma relatado
            <input className={campo} value={ficha.sintoma} onChange={(e) => setFicha({ ...ficha, sintoma: e.target.value })} />
          </label>
          <div className="flex flex-wrap gap-4 text-sm">
            {(
              [
                ['mora_sozinho', 'Mora sozinho(a)'],
                ['sem_medicamento', 'Sem medicamento'],
                ['vacina_atrasada', 'Vacina atrasada'],
              ] as const
            ).map(([k, rotulo]) => (
              <label key={k} className="flex items-center gap-2">
                <input type="checkbox" checked={ficha[k]} onChange={(e) => setFicha({ ...ficha, [k]: e.target.checked })} />
                {rotulo}
              </label>
            ))}
          </div>
          <p className="text-sm text-stone-600">{ficha.resumo}</p>
          <button onClick={salvar} className="rounded-full bg-emerald-700 px-4 py-2 text-sm text-white">
            Confirmar e salvar
          </button>
        </div>
      )}

      {msg && <p className="text-sm text-stone-700">{msg}</p>}
    </section>
  )
}
