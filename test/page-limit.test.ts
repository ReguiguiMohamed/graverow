import { expect, it, vi } from 'vitest'

// A bare-bones DOM, just enough for main.ts to run in Node.
class El {
  children: El[] = []
  listeners: Record<string, (e?: unknown) => void> = {}
  dataset: Record<string, string> = {}
  textContent = ''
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
})
vi.stubGlobal('Option', class {})

const ROWS = 250
vi.mock('../src/read', () => ({
  PASSWORD_NOTE: '',
  openDatabase: () => ({
    jet3: false,
    hasPassword: false,
    codePageFromHeader: 1252,
    skippedLinked: 0,
    tables: [{ name: 'T', rowCount: ROWS, columns: [{ name: 'A', type: 'text' }] }],
    label: (s: string) => s,
    rows: () => Array.from({ length: ROWS }, (_, i) => ({ A: `row ${i}` })),
  }),
}))

it('shows 200 rows of a longer table and says so', async () => {
  await import('../src/main')
  const file = { name: 'a.mdb', arrayBuffer: async () => new ArrayBuffer(0) }
  const input = elements.get('file')!
  input.files = [file]
  input.listeners.change()
  await new Promise((r) => setTimeout(r, 0))

  elements.get('tables')!.children[0].children[0].listeners.click()

  const table = elements.get('grid')!.children[0]
  expect(table.children).toHaveLength(200)
  expect(elements.get('limit')!.textContent).toBe('Only the first 200 of 250 rows are shown.')
})
