import { expect, it, vi } from 'vitest'

class El {
  children: El[] = []
  listeners: Record<string, (e?: unknown) => void> = {}
  dataset: Record<string, string> = {}
  textContent = ''
  hidden = false
  value = ''
  disabled = false
  files: unknown[] = []
  src = ''
  alt = ''
  classList = { toggle() {}, add() {}, remove() {} }
  addEventListener(type: string, fn: (e?: unknown) => void) {
    this.listeners[type] = fn
  }
  setAttribute() {}
  querySelectorAll() {
    return this.children
  }
  add() {}
  append(...n: El[]) {
    this.children.push(...n.filter((x) => x instanceof El))
  }
  replaceChildren(...n: El[]) {
    this.children = []
    this.append(...n)
  }
  insertRow() {
    const row = new El()
    this.children.push(row)
    return row
  }
  insertCell() {
    const cell = new El()
    this.children.push(cell)
    return cell
  }
  createTHead() {
    return new El()
  }
  createTBody() {
    return this
  }
}

const elements = new Map<string, El>()
vi.stubGlobal('document', {
  getElementById: (id: string) => elements.get(id) ?? elements.set(id, new El()).get(id)!,
  createElement: () => new El(),
  addEventListener() {},
})
vi.stubGlobal('Option', class {})
URL.createObjectURL = () => 'blob:picture'
URL.revokeObjectURL = () => {}

vi.mock('sql.js', () => ({ default: async () => ({}) }))
vi.mock('../src/read', () => ({
  PASSWORD_NOTE: '',
  openDatabase: () => ({
    jet3: false,
    hasPassword: false,
    codePageFromHeader: 1252,
    skippedLinked: 0,
    tables: [{ name: 'T', rowCount: 1, columns: [{ name: 'Pic', type: 'ole' }] }],
    label: (s: string) => s,
    rows: () => [{ Pic: new Uint8Array([1, 2, 3]) }],
  }),
}))
vi.mock('../src/ole', () => ({
  unwrapOle: () => ({ kind: 'image', ext: 'bmp', mime: 'image/bmp', data: new Uint8Array([1]) }),
}))

it('shows a bmp picture as a thumbnail', async () => {
  await import('../src/main')
  const input = elements.get('file')!
  input.files = [{ name: 'a.mdb', arrayBuffer: async () => new ArrayBuffer(0) }]
  input.listeners.change()
  await new Promise((r) => setTimeout(r, 0))

  elements.get('tables')!.children[0].children[0].listeners.click()

  const cell = elements.get('grid')!.children[0].children[0].children[0]
  const img = cell.children[0].children[0]
  expect(img.src).toBe('blob:picture')
  expect(img.alt).toBe('Picture in table T, row 1, column Pic')
})
