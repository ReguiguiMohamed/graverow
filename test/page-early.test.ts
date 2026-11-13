import { expect, it, vi } from 'vitest'

class El {
  listeners: Record<string, unknown> = {}
  dataset = {}
  classList = { toggle() {}, add() {}, remove() {} }
  addEventListener(type: string, fn: unknown) {
    this.listeners[type] = fn
  }
  add() {}
}

const elements = new Map<string, El>()
vi.stubGlobal('document', {
  getElementById: (id: string) => elements.get(id) ?? elements.set(id, new El()).get(id)!,
})
vi.stubGlobal('Option', class {})

// Preloads that never answer, as when the network stalls.
const never = new Promise<never>(() => {})
vi.mock('sql.js', () => ({ default: () => never }))
vi.mock('../src/codepage', () => ({
  CODE_PAGES: [],
  loadAllTables: () => never,
  loadTable: () => never,
}))

it('listens for clicks and drops while the preloads are still pending', async () => {
  const loaded = import('../src/main')
  const stuck = new Promise((r) => setTimeout(() => r('stuck'), 3000))
  const state = await Promise.race([loaded.then(() => 'loaded'), stuck])
  expect(state).toBe('loaded')
  const drop = elements.get('drop')!
  for (const type of ['click', 'dragover', 'drop']) expect(drop.listeners[type]).toBeTypeOf('function')
  expect(elements.get('file')!.listeners.change).toBeTypeOf('function')
})
