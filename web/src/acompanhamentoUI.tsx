// Peças visuais do acompanhamento: selos e checklist da próxima visita.
import { useState } from 'react'
import { Check, ClipboardCheck, FileWarning, LoaderCircle, TrendingUp } from 'lucide-react'
import { marcarChecklist, type Familia } from './api'
import { ROTULO_COMPLETUDE, checklistPara, completude, historico } from './acompanhamento'
import { dataCurta } from './formato'

export function SeloAtencao() {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-alerta-claro px-2.5 py-1 text-xs font-semibold text-alerta ring-1 ring-alerta/20">
      <TrendingUp className="size-3.5" aria-hidden="true" />
      Atenção crescente
    </span>
  )
}

export function SeloCadastro({ f, mostrarCompleto = false }: { f: Familia; mostrarCompleto?: boolean }) {
  const c = completude(f)
  if (c.estado === 'completo' && !mostrarCompleto) return null
  const cor =
    c.estado === 'completo'
      ? 'bg-salvia text-floresta ring-floresta/10'
      : c.estado === 'parcial'
        ? 'bg-mostarda-claro text-mostarda-texto ring-mostarda/30'
        : 'bg-alerta-claro text-alerta ring-alerta/20'
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${cor}`}
      title={c.faltando.length ? `Falta: ${c.faltando.map((x) => x.campo).join(', ')}` : undefined}
    >
      {c.estado === 'completo' ? <Check className="size-3.5" aria-hidden="true" /> : <FileWarning className="size-3.5" aria-hidden="true" />}
      {ROTULO_COMPLETUDE[c.estado]}
      {c.faltando.length > 0 && <span className="sr-only">: falta {c.faltando.map((x) => x.campo).join(', ')}</span>}
    </span>
  )
}

// Checklist da próxima visita. Cada marcação é gravada no servidor e vale para a visita mais recente;
// quando uma nova visita é registrada, nasce um checklist novo a partir dela.
export function ChecklistVisita({
  f,
  aoMudar,
  compacto = false,
}: {
  f: Familia
  aoMudar?: (marcados: string[]) => void
  compacto?: boolean
}) {
  const itens = checklistPara(f)
  const visita = historico(f)[0]
  const [marcados, setMarcados] = useState<string[]>(f.checklist)
  const [salvando, setSalvando] = useState<string | null>(null)
  const [erro, setErro] = useState('')
  const podeGravar = visita.id > 0

  async function alternar(chave: string) {
    if (!podeGravar) return
    const concluido = !marcados.includes(chave)
    setSalvando(chave)
    setErro('')
    try {
      await marcarChecklist(visita.id, chave, concluido)
      const novos = concluido ? [...marcados, chave] : marcados.filter((c) => c !== chave)
      setMarcados(novos)
      aoMudar?.(novos)
    } catch (e) {
      setErro((e as Error).message)
    } finally {
      setSalvando(null)
    }
  }

  const feitos = itens.filter((i) => marcados.includes(i.chave)).length
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className={`flex items-center gap-2 font-bold text-floresta ${compacto ? 'text-base' : 'text-lg'}`}>
          <ClipboardCheck className="size-5" aria-hidden="true" />
          Checklist da próxima visita
        </h3>
        <p className="num text-sm text-tinta-suave" aria-live="polite">
          {feitos} de {itens.length} conferidos
        </p>
      </div>
      <p className="mt-1 text-sm text-tinta-suave">
        Gerado a partir da visita de {dataCurta(visita.data)} e do cadastro. Marque só o que você conferiu: nada é dado como resolvido automaticamente.
      </p>
      <ul className="mt-3 space-y-2">
        {itens.map((i) => {
          const ok = marcados.includes(i.chave)
          return (
            <li key={i.chave}>
              <label
                className={`flex gap-3 rounded-xl p-3 ring-1 transition-colors has-focus-visible:outline-3 has-focus-visible:outline-mostarda ${
                  podeGravar ? 'cursor-pointer' : ''
                } ${ok ? 'bg-salvia-claro ring-verde/30' : 'bg-white ring-linha hover:ring-verde/50'}`}
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={ok}
                  disabled={!podeGravar || salvando !== null}
                  onChange={() => alternar(i.chave)}
                />
                <span
                  className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md ${ok ? 'bg-verde text-white' : 'ring-1 ring-tinta-suave/40'}`}
                  aria-hidden="true"
                >
                  {salvando === i.chave ? (
                    <LoaderCircle className="size-3.5 animate-spin text-verde motion-reduce:animate-none" />
                  ) : (
                    ok && <Check className="size-3.5" strokeWidth={3} />
                  )}
                </span>
                <span className="min-w-0 text-sm">
                  <span className={`font-semibold ${ok ? 'text-tinta-suave line-through decoration-1' : 'text-tinta'}`}>{i.texto}</span>
                  <span className="mt-0.5 block text-xs text-tinta-suave">{i.porque}</span>
                </span>
              </label>
            </li>
          )
        })}
      </ul>
      {!podeGravar && (
        <p className="mt-2 text-xs text-mostarda-texto">
          Para guardar as marcações, o banco precisa da migração do histórico (migracao_historico.sql).
        </p>
      )}
      {erro && (
        <p role="alert" className="mt-2 text-sm text-alerta">
          {erro}
        </p>
      )}
    </div>
  )
}
