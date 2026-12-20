// Mapa coroplético dos bairros do Rio (limites oficiais do IPP) com indicadores agregados.
// Nada de marcadores, endereços ou nomes: só totais por bairro, e só com 5+ famílias.
import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { ArrowRight, Info, MapPinned } from 'lucide-react'
import type { Familia } from '../api'
import {
  COR_CLASSE,
  FILTROS,
  MINIMO_FAMILIAS,
  ROTULO_CLASSE,
  classificar,
  indicadoresPorBairro,
  type Classe,
  type Filtro,
  type IndicadorBairro,
} from '../mapaBairros'

type Props = { familias: Familia[]; aoVerBairro?: (bairro: string) => void; inicial?: string | null }

const pct = (x: number) => `${Math.round(x * 100)}%`

export default function MapaBairros({ familias, aoVerBairro, inicial = null }: Props) {
  const [filtro, setFiltro] = useState<Filtro>('30')
  const [selecionado, setSelecionado] = useState<string | null>(inicial)
  const [erroMapa, setErroMapa] = useState('')
  const elMapa = useRef<HTMLDivElement>(null)
  const camada = useRef<L.GeoJSON | null>(null)

  const indicadores = useMemo(() => indicadoresPorBairro(familias, filtro), [familias, filtro])
  const comBairro = familias.filter((f) => f.bairro?.trim()).length
  const suficientes = [...indicadores.values()].filter((i) => i.suficiente).sort((a, b) => b.proporcao - a.proporcao || b.total - a.total)
  const criticos = suficientes.filter((i) => i.classe === 'alta').length
  const descricaoFiltro = FILTROS.find((f) => f.id === filtro)!.descricao

  // Estilo de cada bairro conforme os indicadores atuais (lido via ref pelos handlers do Leaflet).
  const estado = useRef({ indicadores, selecionado })
  const classeDe = (nome: string): Classe => estado.current.indicadores.get(nome)?.classe ?? classificar(0, false)
  const estilo = (nome: string): L.PathOptions => {
    const c = classeDe(nome)
    const sel = estado.current.selecionado === nome
    return {
      color: sel ? '#1E3B30' : c === 'insuficiente' ? '#75847E' : '#FFFFFF',
      weight: sel ? 3 : c === 'insuficiente' ? 0.5 : 0.9,
      fillColor: COR_CLASSE[c],
      fillOpacity: c === 'insuficiente' ? 0.38 : 0.66,
    }
  }

  // Cria o mapa uma vez e carrega os limites oficiais.
  useEffect(() => {
    if (!elMapa.current) return
    const mapa = L.map(elMapa.current, { scrollWheelZoom: false, zoomSnap: 0.25, attributionControl: true })
    mapa.fitBounds([[-23.083, -43.796], [-22.746, -43.099]])
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> | Bairros: <a href="https://www.data.rio/">IPP/Prefeitura do Rio</a>',
    }).addTo(mapa)

    let cancelado = false
    fetch('./bairros-rio.geojson')
      .then((r) => {
        if (!r.ok) throw new Error(`Erro ${r.status}`)
        return r.json()
      })
      .then((geo) => {
        if (cancelado) return
        camada.current = L.geoJSON(geo, {
          style: (ft) => estilo(ft?.properties.nome),
          onEachFeature: (ft, layer) => {
            const nome: string = ft.properties.nome
            layer.bindTooltip(nome, { sticky: true, direction: 'top', className: 'tooltip-bairro' })
            layer.on('click', () => setSelecionado(nome))
          },
        }).addTo(mapa)
        // Enquadra exatamente o município, qualquer que seja o tamanho da tela.
        mapa.invalidateSize()
        mapa.fitBounds(camada.current.getBounds(), { padding: [6, 6] })
        if (inicial) elMapa.current?.closest('section')?.scrollIntoView({ block: 'start' })
      })
      .catch(() => setErroMapa('Não foi possível carregar os limites dos bairros. Confira a conexão e recarregue a página.'))

    return () => {
      cancelado = true
      mapa.remove()
      camada.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Reaplica as cores quando os dados, o filtro ou o bairro selecionado mudam.
  useEffect(() => {
    estado.current = { indicadores, selecionado }
    camada.current?.setStyle((ft) => estilo(ft?.properties.nome))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [indicadores, selecionado])

  const info: IndicadorBairro | undefined = selecionado ? indicadores.get(selecionado) : undefined

  return (
    <section aria-labelledby="t-mapa" className="mt-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h2 id="t-mapa" className="text-xl font-bold text-floresta">Mapa dos bairros</h2>
          <p className="mt-1 text-sm leading-relaxed text-tinta-suave">
            Proporção de famílias {descricaoFiltro}, por bairro do Rio de Janeiro. Só aparecem totais por bairro, nunca
            endereços ou pessoas.
          </p>
        </div>
        <div role="radiogroup" aria-label="Filtro do mapa" className="flex flex-wrap gap-2">
          {FILTROS.map((f) => (
            <button
              key={f.id}
              role="radio"
              aria-checked={filtro === f.id}
              onClick={() => setFiltro(f.id)}
              className={`min-h-10 rounded-full px-4 text-sm font-semibold ring-1 transition-colors ${
                filtro === f.id ? 'bg-floresta text-marfim ring-floresta' : 'bg-white text-tinta ring-linha hover:ring-verde/50'
              }`}
            >
              {f.rotulo}
            </button>
          ))}
        </div>
      </div>

      <dl className="mt-5 grid grid-cols-3 gap-2 sm:gap-3">
        <div className="flex flex-col-reverse justify-end rounded-2xl bg-white p-3 ring-1 ring-linha sm:p-4">
          <dt className="mt-0.5 text-xs leading-snug text-tinta-suave sm:text-sm">de {familias.length} famílias com bairro atribuído</dt>
          <dd className="num text-2xl font-bold text-floresta">{comBairro}</dd>
        </div>
        <div className="flex flex-col-reverse justify-end rounded-2xl bg-white p-3 ring-1 ring-linha sm:p-4">
          <dt className="mt-0.5 text-xs leading-snug text-tinta-suave sm:text-sm">bairros com {MINIMO_FAMILIAS}+ famílias</dt>
          <dd className="num text-2xl font-bold text-floresta">{suficientes.length}</dd>
        </div>
        <div className={`flex flex-col-reverse justify-end rounded-2xl p-3 ring-1 sm:p-4 ${criticos ? 'bg-alerta-claro ring-alerta/20' : 'bg-white ring-linha'}`}>
          <dt className="mt-0.5 text-xs leading-snug text-tinta-suave sm:text-sm">bairros em alta concentração</dt>
          <dd className={`num text-2xl font-bold ${criticos ? 'text-alerta' : 'text-floresta'}`}>{criticos}</dd>
        </div>
      </dl>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="relative isolate overflow-hidden rounded-3xl ring-1 ring-linha lg:sticky lg:top-6">
          <div
            ref={elMapa}
            className="mapa-territorio h-[19rem] w-full bg-salvia-claro sm:h-[28rem] lg:h-[34rem]"
            role="region"
            aria-label="Mapa dos bairros do Rio de Janeiro coloridos pela proporção de famílias sem visita"
          />
          {comBairro === 0 && (
            <p className="pointer-events-none absolute left-14 right-3 top-3 z-[500] flex gap-2 rounded-2xl bg-white/95 p-3 text-sm leading-snug text-tinta shadow-sm">
              <Info className="mt-0.5 size-4 shrink-0 text-verde" aria-hidden="true" />
              Nenhuma família tem bairro atribuído ainda. Atribua o bairro no Painel ou ao registrar uma visita.
            </p>
          )}
          {erroMapa && (
            <p role="alert" className="absolute left-14 right-3 top-3 z-[500] rounded-2xl bg-alerta-claro p-3 text-sm text-alerta">
              {erroMapa}
            </p>
          )}
        </div>

        <div className="space-y-4">
          {/* Bairro selecionado */}
          <div aria-live="polite" className="rounded-3xl bg-white shadow-cartao p-5 ring-1 ring-linha">
            {selecionado ? (
              <>
                <h3 className="text-lg font-bold text-floresta">{selecionado}</h3>
                {aoVerBairro && info?.suficiente && (
                  <button
                    onClick={() => aoVerBairro(selecionado)}
                    className="mt-2 inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-floresta px-3.5 py-2 text-sm font-semibold text-marfim hover:bg-verde focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-verde"
                  >
                    Ver as {info.total} famílias no Painel
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </button>
                )}
                {info?.suficiente ? (
                  <>
                    <p className="mt-1 flex items-center gap-2 text-sm font-semibold" style={{ color: info.classe === 'moderada' ? '#694D36' : COR_CLASSE[info.classe] }}>
                      <span className="size-2.5 rounded-full" style={{ background: COR_CLASSE[info.classe] }} aria-hidden="true" />
                      {ROTULO_CLASSE[info.classe]}
                    </p>
                    <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
                      {[
                        ['Famílias cadastradas', info.total],
                        ['Sem visita há 30+ dias', info.semVisita30],
                        ['Sem acompanhamento', pct(info.semVisita30 / info.total)],
                        ['Prioridade alta', info.prioridadeAlta],
                        ['Sem visita há 60+ dias', info.semVisita60],
                        [filtro === '30' ? 'Filtro atual' : `Filtro: ${FILTROS.find((f) => f.id === filtro)!.rotulo}`, `${info.filtradas} (${pct(info.proporcao)})`],
                      ].map(([k, v]) => (
                        <div key={k} className="rounded-xl bg-marfim px-3 py-2">
                          <dt className="text-xs text-tinta-suave">{k}</dt>
                          <dd className="num text-base font-bold">{v}</dd>
                        </div>
                      ))}
                    </dl>
                  </>
                ) : (
                  <p className="mt-2 rounded-xl bg-marfim px-3 py-2.5 text-sm text-tinta-suave">
                    <strong className="font-semibold text-tinta">Dados insuficientes.</strong> Por privacidade, os indicadores
                    só aparecem com pelo menos {MINIMO_FAMILIAS} famílias no bairro.
                  </p>
                )}
              </>
            ) : (
              <p className="flex gap-2.5 text-sm leading-relaxed text-tinta-suave">
                <MapPinned className="mt-0.5 size-5 shrink-0 text-verde" aria-hidden="true" />
                Toque em um bairro no mapa, ou escolha um na lista abaixo, para ver os indicadores.
              </p>
            )}
          </div>

          {/* Legenda */}
          <ul className="space-y-1.5 rounded-3xl bg-white shadow-cartao p-5 text-sm ring-1 ring-linha" aria-label="Legenda do mapa">
            {(['alta', 'moderada', 'baixa', 'insuficiente'] as Classe[]).map((c) => (
              <li key={c} className="flex items-center gap-2.5">
                <span className="h-3 w-5 rounded" style={{ background: COR_CLASSE[c], opacity: c === 'insuficiente' ? 0.6 : 0.85 }} aria-hidden="true" />
                {ROTULO_CLASSE[c]}
              </li>
            ))}
          </ul>

          {/* Lista acessível dos bairros com dados */}
          {suficientes.length > 0 && (
            <div className="rounded-3xl bg-white shadow-cartao p-5 ring-1 ring-linha">
              <h3 className="text-sm font-bold text-floresta">Bairros com dados, do mais ao menos crítico</h3>
              <ol className="mt-2 space-y-1">
                {suficientes.map((i) => (
                  <li key={i.bairro}>
                    <button
                      onClick={() => setSelecionado(i.bairro)}
                      aria-pressed={selecionado === i.bairro}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm ${
                        selecionado === i.bairro ? 'bg-salvia' : 'hover:bg-marfim'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span className="size-2.5 rounded-full" style={{ background: COR_CLASSE[i.classe] }} aria-hidden="true" />
                        {i.bairro}
                      </span>
                      <span className="num font-bold">{pct(i.proporcao)}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </div>

      <p className="mt-3 text-xs leading-relaxed text-tinta-suave">
        Critério: proporção = famílias {descricaoFiltro} ÷ famílias cadastradas no bairro. Só entram famílias com bairro
        atribuído pelo ACS; o bairro nunca é deduzido pelo nome da rua. Os dados desta demonstração são fictícios.
      </p>
    </section>
  )
}
