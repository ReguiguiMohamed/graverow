import { expect, it, vi } from 'vitest'

// A bare-bones DOM, just enough for main.ts to run in Node.
class El {
  children: El[] = []
  listeners: Record<string, (e?: unknown) => void> = {}
  dataset: Record<string, string> = {}
  textContent = ''
  texts: string[] = []
  hidden = false
  value = ''
  disabled = false
  files: unknown[] = []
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
    this.texts.push(...n.filter((x): x is never => typeof x === 'string'))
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
  caption!: El
  createCaption() {
    this.caption = new El()
    return this.caption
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

vi.mock('sql.js', () => ({ default: async () => ({}) }))
vi.mock('../src/read', () => ({
  PASSWORD_NOTE: '',
  openDatabase: () => ({
    jet3: false,
    hasPassword: false,
    codePageFromHeader: 1252,
    skippedLinked: 0,
    tables: [{ name: 'T', rowCount: 1, columns: [{ name: 'A', type: 'text' }] }],
    label: (s: string) => s,
    rows: () => [{ A: 'live' }],
    ghosts: () => ({ deleted: 5, rows: [{ A: 'x' }, { A: 'y' }, { A: 'z' }] }),
  }),
}))

it('says how many deleted rows were recovered in the caption', async () => {
  await import('../src/main')
  const input = elements.get('file')!
  input.files = [{ name: 'a.mdb', arrayBuffer: async () => new ArrayBuffer(0) }]
  input.listeners.change()
  await new Promise((r) => setTimeout(r, 0))
  elements.get('tables')!.children[0].children[0].listeners.click()
  const table = elements.get('ghost-grid')!.children[0]
  expect(table.caption.textContent).toBe('Deleted rows: 3 recovered')
})

