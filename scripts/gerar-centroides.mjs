// Gera web/src/centroides.ts: o ponto central de cada bairro oficial do Rio (média ponderada
// pela área dos polígonos do IPP). Serve só para ordenar os bairros numa rota de visitas.
// Uso: node scripts/gerar-centroides.mjs
import { readFileSync, writeFileSync } from 'node:fs'
const geo = JSON.parse(readFileSync(new URL('../web/public/bairros-rio.geojson', import.meta.url), 'utf8'))
const anel = (pts) => {
  let a = 0, x = 0, y = 0
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]
    const c = x0 * y1 - x1 * y0
    a += c; x += (x0 + x1) * c; y += (y0 + y1) * c
  }
  return { a: a / 2, x: x / (3 * a), y: y / (3 * a) }
}
const saida = {}
for (const ft of geo.features) {
  const polis = ft.geometry.type === 'Polygon' ? [ft.geometry.coordinates] : ft.geometry.coordinates
  let A = 0, X = 0, Y = 0
  for (const p of polis) { const c = anel(p[0]); const a = Math.abs(c.a); A += a; X += c.x * a; Y += c.y * a }
  saida[ft.properties.nome] = [+(Y / A).toFixed(5), +(X / A).toFixed(5)]
}
const linhas = Object.entries(saida).sort(([a], [b]) => a.localeCompare(b, 'pt-BR')).map(([n, [la, lo]]) => `  ${JSON.stringify(n)}: [${la}, ${lo}],`)
writeFileSync(new URL('../web/src/centroides.ts', import.meta.url),
`// Centro aproximado de cada bairro oficial do Rio (lat, lng), calculado dos limites do IPP.
// Gerado por scripts/gerar-centroides.mjs; não edite à mão.
// Não é o endereço de ninguém: serve só para ordenar bairros numa rota de visitas.
export const CENTROIDES: Record<string, readonly [number, number]> = {
${linhas.join('\n')}
}
`)
console.log(Object.keys(saida).length, saida['Madureira'], saida['Centro'])
