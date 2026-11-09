export const CODE_PAGES: string[] = [
  'windows-1252',
  'windows-1250',
  'windows-1251',
  'windows-1253',
  'windows-1254',
  'windows-1255',
  'windows-1256',
  'windows-1257',
  'windows-874',
  'shift_jis',
  'gbk',
  'euc-kr',
  'big5',
]

const NAMED: Record<number, string> = {
  874: 'windows-874',
  932: 'shift_jis',
  936: 'gbk',
  949: 'euc-kr',
  950: 'big5',
}

export function recode(text: string, label: string): string {
  const bytes = new Uint8Array(text.length)
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i)
  return new TextDecoder(label).decode(bytes)
}

export function labelFor(codePage: number): string {
  if (NAMED[codePage]) return NAMED[codePage]
  if (codePage >= 1250 && codePage <= 1257) return `windows-${codePage}`
  return 'windows-1252'
}
