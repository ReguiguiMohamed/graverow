import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const read = (p: string) => readFileSync(p, 'utf8').replace(/\r\n/g, '\n')
const html = read('index.html')
const css = read('src/style.css').replace(/\/\*[\s\S]*?\*\//g, '')
const main = read('src/main.ts')

const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
  selectors: m[1].split(',').map((s) => s.trim()),
  body: m[2],
}))
const bodyOf = (sel: string) =>
  rules.filter((r) => r.selectors.includes(sel)).map((r) => r.body).join(';')

const tagOf = (id: string) => html.match(new RegExp(`<[a-z]+[^>]*\\bid="${id}"[^>]*>`))?.[0] ?? ''
const attr = (tag: string, name: string) => tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1]

// An accessible name from aria-label, aria-labelledby to an element with text, or <label for>.
const hasName = (tag: string) => {
  const id = attr(tag, 'id')
  if (attr(tag, 'aria-label')?.trim()) return true
  const by = attr(tag, 'aria-labelledby')
  if (by && new RegExp(`id="${by}"[^>]*>[^<]+<`).test(html)) return true
  return !!id && new RegExp(`<label[^>]*for="${id}"[^>]*>[^<]+</label>`).test(html)
}

describe('static accessibility checks', () => {
  it('sets lang="en" and role="status" on #status', () => {
    expect(html).toMatch(/<html lang="en">/)
    expect(attr(tagOf('status'), 'role')).toBe('status')
  })

  it('gives every button, select and input a visible label or text', () => {
    const controls = [...html.matchAll(/<(button|select|input)\b[^>]*>(?:([^<]*)<\/\1>)?/g)]
    expect(controls.length).toBeGreaterThan(0)
    for (const [tag, kind, text] of controls) {
      const named = kind === 'button' ? !!text?.trim() || hasName(tag) : hasName(tag)
      expect(named, tag).toBe(true)
    }
    // #drop is a div with role="button"; its name is its text.
    expect(html).toMatch(/<div id="drop"[^>]*role="button"[^>]*>[^<]+</)
  })

  it('names #tables, #file-bar, #grid and #ghost-grid', () => {
    for (const id of ['tables', 'file-bar', 'grid', 'ghost-grid']) expect(hasName(tagOf(id)), id).toBe(true)
  })

  it('puts tabindex="0" on #drop, #grid and #ghost-grid', () => {
    for (const id of ['drop', 'grid', 'ghost-grid']) expect(attr(tagOf(id), 'tabindex'), id).toBe('0')
  })

  it('draws the focus-visible outline as 3px solid var(--accent)', () => {
    expect(bodyOf(':focus-visible')).toMatch(/outline:\s*3px solid var\(--accent\)/)
  })

  it('gives button, select and input a 24px minimum target', () => {
    expect(css).toMatch(/--target-min:\s*24px/)
    for (const sel of ['button', 'select', 'input']) {
      const body = bodyOf(sel)
      expect(body, sel).toMatch(/min-height:\s*var\(--target-min\)/)
      expect(body, sel).toMatch(/min-width:\s*var\(--target-min\)/)
    }
  })

  it('uses tabular figures on counts, the caption count and .num', () => {
    for (const sel of ['#tables .count', '#ghost-grid caption', '.num']) {
      expect(bodyOf(sel), sel).toMatch(/font-variant-numeric:\s*tabular-nums/)
    }
  })

  it('sets scroll-padding-top on html', () => {
    expect(bodyOf('html')).toMatch(/scroll-padding-top:\s*[^;]+/)
  })

  it('keeps scope="col", dir="auto" and the picture alt text in main.ts', () => {
    expect(main).toContain(`th.setAttribute('scope', 'col')`)
    expect(main).toContain(`td.setAttribute('dir', 'auto')`)
    expect(main).toContain('img.alt = `Picture in table ${table}, row ${row}, column ${column}`')
  })

  it('opens the picker from #drop on Enter and Space', () => {
    const handler = main.match(/drop\.addEventListener\('keydown',[\s\S]*?\n\}\)/)?.[0] ?? ''
    expect(handler).toContain(`e.key === 'Enter'`)
    expect(handler).toContain(`e.key === ' '`)
    expect(handler).toContain('fileInput.click()')
  })
})

import fc from 'fast-check'
import { afterEach, vi } from 'vitest'

// The body of index.html as a tree, so the fake DOM can start from the real markup.
type Static = { tag: string; attrs: Record<string, string>; text: string; kids: Static[]; parent?: Static }
const VOID = new Set(['meta', 'link', 'input', 'br', 'img', 'hr'])
const parseBody = (src: string): Static => {
  const body = src.match(/<body>([\s\S]*)<\/body>/)?.[1] ?? ''
  const root: Static = { tag: 'body', attrs: {}, text: '', kids: [] }
  let cur = root
  for (const m of body.matchAll(/<(\/?)([a-z0-9]+)([^>]*)>|([^<]+)/g)) {
    if (m[4] !== undefined) {
      cur.text += m[4].trim() ? m[4] : ''
      continue
    }
    if (m[1]) {
      cur = cur.parent ?? root
      continue
    }
    const attrs: Record<string, string> = {}
    for (const a of m[3].matchAll(/([a-z-]+)(?:="([^"]*)")?/g)) attrs[a[1]] = a[2] ?? ''
    const node: Static = { tag: m[2], attrs, text: '', kids: [], parent: cur }
    cur.kids.push(node)
    if (!VOID.has(m[2])) cur = node
  }
  return root
}
const staticRoot = parseBody(html)
const staticById = new Map<string, Static>()
const walkStatic = (s: Static) => {
  if (s.attrs.id) staticById.set(s.attrs.id, s)
  s.kids.forEach(walkStatic)
}
walkStatic(staticRoot)

// A small fake DOM, copied from redesign.test.ts, seeded with the attributes of index.html.
class El {
  tag: string
  listeners: Record<string, (e?: unknown) => unknown> = {}
  dataset: Record<string, string> = {}
  attrs: Record<string, string> = {}
  children: El[] = []
  text = ''
  written = false
  hidden = false
  disabled = false
  value = ''
  type = ''
  open = false
  classList = { toggle() {}, add() {}, remove() {} }
  constructor(tag = 'div') {
    this.tag = tag
  }
  get textContent(): string {
    return this.text + this.children.map((c) => c.textContent).join('')
  }
  set textContent(v: string) {
    this.text = v
    this.children = []
    this.written = true
  }
  addEventListener(type: string, fn: (e?: unknown) => unknown) {
    this.listeners[type] = fn
  }
  setAttribute(k: string, v: string) {
    this.attrs[k] = v
  }
  add() {}
  showModal() {
    this.open = true
  }
  close() {
    this.open = false
    this.listeners.close?.()
  }
  click() {
    this.listeners.click?.()
  }
  scrollIntoView() {}
  focus() {}
  append(...nodes: (El | string)[]) {
    for (const n of nodes) {
      if (typeof n === 'string') {
        const t = new El('#text')
        t.text = n
        this.children.push(t)
      } else this.children.push(n)
    }
  }
  replaceChildren(...nodes: El[]) {
    this.text = ''
    this.children = []
    this.written = true
    this.append(...nodes)
  }
  private child(tag: string) {
    const el = new El(tag)
    this.children.push(el)
    return el
  }
  createCaption() {
    return this.child('caption')
  }
  createTHead() {
    return this.child('thead')
  }
  createTBody() {
    return this.child('tbody')
  }
  insertRow() {
    return this.child('tr')
  }
  insertCell() {
    return this.child('td')
  }
  all(tag: string): El[] {
    return this.children.flatMap((c) => [...(c.tag === tag ? [c] : []), ...c.all(tag)])
  }
  querySelectorAll(tag: string) {
    return this.all(tag)
  }
}

const sampleBytes = readFileSync('test/fixtures/ghost-jackcess.mdb')
let elements: Map<string, El>

vi.mock('sql.js', () => ({ default: () => new Promise(() => {}) }))
vi.mock('../src/codepage', () => ({
  CODE_PAGES: [],
  loadAllTables: () => Promise.resolve(),
  loadTable: () => Promise.resolve(),
}))

const elementFor = (id: string) => {
  if (!elements.has(id)) {
    const s = staticById.get(id)
    const el = new El(s?.tag ?? 'div')
    if (s) {
      el.attrs = { ...s.attrs }
      el.hidden = 'hidden' in s.attrs
    }
    elements.set(id, el)
  }
  return elements.get(id)!
}

async function loadPage() {
  vi.resetModules()
  elements = new Map()
  vi.stubGlobal('document', {
    addEventListener: () => {},
    getElementById: elementFor,
    createElement: (tag: string) => new El(tag),
  })
  vi.stubGlobal('Option', class {})
  vi.stubGlobal('fetch', async () => new Response(sampleBytes))
  await import('../src/main')
}

afterEach(() => {
  vi.unstubAllGlobals()
})

// The rendered page: static markup with the runtime state of each element laid over it.
type View = { tag: string; attrs: Record<string, string>; text: string; kids: View[]; hidden: boolean; open: boolean }
const fromEl = (e: El): View => ({
  tag: e.tag,
  attrs: e.attrs,
  text: e.text,
  kids: e.children.map(fromEl),
  hidden: e.hidden,
  open: e.open,
})
const fromStatic = (s: Static): View => {
  const id = s.attrs.id
  const e = id ? elementFor(id) : undefined
  const kids = s.kids.map(fromStatic)
  if (!e) return { tag: s.tag, attrs: s.attrs, text: s.text, kids, hidden: 'hidden' in s.attrs, open: false }
  return {
    tag: s.tag,
    attrs: { ...s.attrs, ...e.attrs },
    text: e.written ? e.text : s.text + e.text,
    kids: [...(e.written && !kids.some((k) => k.attrs.id) ? [] : kids), ...e.children.map(fromEl)],
    hidden: e.hidden,
    open: e.open,
  }
}
const textOf = (v: View): string => v.text + v.kids.map(textOf).join('')
const flatten = (v: View, hiddenAbove = false): { v: View; hidden: boolean }[] => {
  const hidden = hiddenAbove || v.hidden
  const below = hidden || (v.tag === 'dialog' && !v.open)
  return [{ v, hidden }, ...v.kids.flatMap((k) => flatten(k, below))]
}

const accessibleName = (v: View, all: View[]) => {
  const own = textOf(v).trim()
  if (own && v.tag !== 'select' && v.tag !== 'input') return own
  if (v.attrs['aria-label']?.trim()) return v.attrs['aria-label'].trim()
  const by = v.attrs['aria-labelledby']
  const target = by && all.find((x) => x.attrs.id === by)
  if (target && textOf(target).trim()) return textOf(target).trim()
  const id = v.attrs.id
  const label = id && all.find((x) => x.tag === 'label' && x.attrs.for === id)
  return label ? textOf(label).trim() : ''
}

const CONTROL_IDS = ['drop', 'tables', 'file-bar', 'grid', 'ghost-grid', 'codepage', 'full-value']

describe('Feature: redesign, Property 5: Every control has an accessible name', () => {
  // **Validates: Requirements 9.1, 9.2**
  it('names every control and leaves no empty element in the accessibility tree but #status', async () => {
    await loadPage()
    elementFor('sample-deleted').click()
    await vi.waitFor(() => expect(elementFor('work').hidden).toBe(false))
    const tables = elementFor('tables').all('button').map((b) => b.dataset.table)
    expect(tables.length).toBeGreaterThan(0)

    await fc.assert(
      fc.asyncProperty(fc.constantFrom(...tables), fc.nat(), fc.nat(), async (table, pick, pickEmpty) => {
        elementFor('tables').all('button').find((b) => b.dataset.table === table)!.click()
        const all = flatten(fromStatic(staticRoot))
        const views = all.map((x) => x.v).filter((v) => v.tag !== '#text')

        const controls = views.filter(
          (v) => v.tag === 'button' || v.tag === 'input' || CONTROL_IDS.includes(v.attrs.id ?? ''),
        )
        expect(controls.filter((v) => v.tag === 'button').length).toBeGreaterThan(tables.length)
        const control = controls[pick % controls.length]
        expect(accessibleName(control, views), JSON.stringify(control.attrs)).not.toBe('')

        const empty = all.filter(
          ({ v }) =>
            v.tag !== '#text' &&
            v.tag !== 'input' &&
            v.tag !== 'select' &&
            v.tag !== 'script' &&
            v.kids.length === 0 &&
            !v.text.trim(),
        )
        if (!empty.length) return
        const { v, hidden } = empty[pickEmpty % empty.length]
        // An img with empty alt is decoration and is left out of the accessibility tree.
        const ok =
          v.attrs.id === 'status' || v.attrs['aria-hidden'] === 'true' || hidden || (v.tag === 'img' && v.attrs.alt === '')
        expect(ok, `<${v.tag} ${JSON.stringify(v.attrs)}>`).toBe(true)
      }),
      { numRuns: 100 },
    )
  }, 60_000)
})
