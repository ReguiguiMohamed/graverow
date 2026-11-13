export const CODE_PAGES: { cp: number; name: string }[] = [
  { cp: 1252, name: 'windows-1252' },
  { cp: 1250, name: 'windows-1250' },
  { cp: 1251, name: 'windows-1251' },
  { cp: 1253, name: 'windows-1253' },
  { cp: 1254, name: 'windows-1254' },
  { cp: 1255, name: 'windows-1255' },
  { cp: 1256, name: 'windows-1256' },
  { cp: 1257, name: 'windows-1257' },
  { cp: 1258, name: 'windows-1258' },
  { cp: 874, name: 'windows-874' },
  { cp: 932, name: 'shift_jis' },
  { cp: 936, name: 'gbk' },
  { cp: 949, name: 'euc-kr' },
  { cp: 950, name: 'big5' },
]

// single[b] is the code points for byte b. double[lead][trail] is the list for a lead and trail pair.
interface Table {
  single: number[][]
  double: Record<string, number[][]>
}

const tables = new Map<number, Table>()

export async function loadTable(cp: number): Promise<void> {
  if (tables.has(cp)) return
  if (!CODE_PAGES.some((c) => c.cp === cp)) throw new Error(`Unknown code page ${cp}`)
  const mod = await import(`./tables/${cp}.json`)
  tables.set(cp, (mod.default ?? mod) as Table)
}

export async function loadAllTables(): Promise<void> {
  await Promise.all(CODE_PAGES.map((c) => loadTable(c.cp)))
}

export function decode(bytes: Uint8Array, cp: number): string {
  const table = tables.get(cp)
  if (!table) throw new Error(`Code page ${cp} is not loaded`)
  const parts: number[] = []
  for (let i = 0; i < bytes.length; i++) {
    const trails = table.double[bytes[i]]
    const points =
      trails && i + 1 < bytes.length ? trails[bytes[++i]] : table.single[bytes[i]]
    for (const p of points) parts.push(p)
  }
  let out = ''
  for (let i = 0; i < parts.length; i += 8192) {
    out += String.fromCodePoint(...parts.slice(i, i + 8192))
  }
  return out
}

export function recode(text: string, cp: number): string {
  const bytes = new Uint8Array(text.length)
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i)
  return decode(bytes, cp)
}
