export interface RowDifference {
  row: number | null
  column: string | null
  app: unknown
  jackcess: unknown
}

export interface ColumnPair {
  name: string
  ai: number
  ji: number
  norm: (value: unknown) => unknown
}

// Readers may return rows in different orders, so rows are matched as a multiset.
// Identical rows cancel out first, which keeps duplicate counts. The leftovers are
// paired by fewest differing cells, so a changed row reports its cells, not a shuffle.
export function compareRows(a: unknown[][], j: unknown[][], pairs: ColumnPair[]): RowDifference[] {
  const out: RowDifference[] = []
  if (a.length !== j.length) out.push({ row: null, column: null, app: a.length, jackcess: j.length })

  const key = (row: unknown[], side: 'ai' | 'ji') =>
    JSON.stringify(pairs.map((p) => p.norm(row[p[side]]) ?? null))
  const waiting = new Map<string, number[]>()
  j.forEach((row, i) => {
    const k = key(row, 'ji')
    waiting.set(k, [...(waiting.get(k) ?? []), i])
  })

  const appLeft: number[] = []
  a.forEach((row, i) => {
    const same = waiting.get(key(row, 'ai'))
    if (same?.length) same.shift()
    else appLeft.push(i)
  })
  const jackLeft = [...waiting.values()].flat().sort((x, y) => x - y)

  const changes = (ai: number, ji: number) =>
    pairs.filter((p) => JSON.stringify(p.norm(a[ai][p.ai]) ?? null) !== JSON.stringify(p.norm(j[ji][p.ji]) ?? null))

  for (const ai of appLeft) {
    if (!jackLeft.length) break
    let best = 0
    let bestChanges = changes(ai, jackLeft[0])
    for (let n = 1; n < jackLeft.length && bestChanges.length > 1; n++) {
      const c = changes(ai, jackLeft[n])
      if (c.length < bestChanges.length) {
        best = n
        bestChanges = c
      }
    }
    const ji = jackLeft.splice(best, 1)[0]
    for (const p of bestChanges) out.push({ row: ai, column: p.name, app: a[ai][p.ai], jackcess: j[ji][p.ji] })
  }
  return out
}
