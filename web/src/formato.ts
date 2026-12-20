// Funções puras de apresentação (sem regra de negócio).

// Curva de nível orgânica (forma fechada) gerada de modo determinístico.
export function curva(cx: number, cy: number, r: number, fase = 0): string {
  const pts: string[] = []
  for (let i = 0; i <= 72; i++) {
    const t = (i / 72) * Math.PI * 2
    const k = 1 + 0.13 * Math.sin(3 * t + fase) + 0.07 * Math.sin(5 * t + 1.3 + fase) + 0.05 * Math.sin(2 * t + 0.4)
    pts.push(`${(cx + Math.cos(t) * r * k).toFixed(1)},${(cy + Math.sin(t) * r * k * 0.82).toFixed(1)}`)
  }
  return `M${pts.join('L')}Z`
}

// "2026-11-09" -> "09/11", sem depender do fuso do navegador.
export const dataCurta = (iso: string) => {
  const [, m, d] = iso.slice(0, 10).split('-')
  return d && m ? `${d}/${m}` : iso
}

export const textoDias = (n: number) => (n === 0 ? 'hoje' : n === 1 ? 'há 1 dia' : `há ${n} dias`)
