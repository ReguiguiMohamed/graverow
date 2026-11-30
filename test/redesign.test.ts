import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync('src/style.css', 'utf8').replace(/\r\n/g, '\n')

const LIGHT: Record<string, string> = {
  '--s-0': '#F7F5F0',
  '--s-1': '#FFFEFB',
  '--s-2': '#EDEAE3',
  '--s-3': '#E3DFD6',
  '--line': '#D9D4C9',
  '--line-strong': '#7A7468',
  '--ink': '#1F1D1A',
  '--ink-2': '#575249',
  '--accent': '#1F3A68',
  '--on-accent': '#FFFFFF',
  '--accent-soft': '#E4E9F2',
  '--success': '#2B6636',
  '--warning': '#7F5300',
  '--danger': '#9E2A20',
}
const DARK: Record<string, string> = {
  '--s-0': '#1A1C1F',
  '--s-1': '#212428',
  '--s-2': '#2A2E33',
  '--s-3': '#33383E',
  '--line': '#3A3F45',
  '--line-strong': '#7F868E',
  '--ink': '#E8E6E1',
  '--ink-2': '#B3AFA7',
  '--accent': '#8FB1E8',
  '--on-accent': '#10141B',
  '--accent-soft': '#24324A',
  '--success': '#7DC38A',
  '--warning': '#DDB25A',
  '--danger': '#F0897F',
}
const OTHER: Record<string, string> = {
  '--space-1': '4px',
  '--space-2': '8px',
  '--space-3': '12px',
  '--space-4': '16px',
  '--space-5': '24px',
  '--space-6': '32px',
  '--space-7': '48px',
  '--space-8': '64px',
  '--font-sans': 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  '--text-sm': '0.875rem',
  '--text-base': '1rem',
  '--text-h2': '1.375rem',
  '--text-h1': '2rem',
  '--leading-body': '1.5',
  '--radius-sm': '4px',
  '--radius-md': '8px',
  '--hairline': '1px',
  '--motion': '200ms',
  '--motion-min': '150ms',
  '--motion-max': '250ms',
}

const lightMatch = css.match(/^:root \{([^}]*)\}/m)
const darkMatch = css.match(
  /@media \(prefers-color-scheme: dark\) \{\s*:root:not\(\[data-theme="light"\]\) \{([^}]*)\}\s*\}/,
)
const forcedDarkMatch = css.match(/^:root\[data-theme="dark"\] \{([^}]*)\}/m)
const light = lightMatch?.[1] ?? ''
const dark = darkMatch?.[1] ?? ''
const outside = css
  .replace(lightMatch?.[0] ?? '', '')
  .replace(darkMatch?.[0] ?? '', '')
  .replace(forcedDarkMatch?.[0] ?? '', '')
  .replace(/\/\*[\s\S]*?\*\//g, '')

const props = (block: string) => {
  const map = new Map<string, string>()
  for (const m of block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) map.set(m[1], m[2].trim())
  return map
}
const lightProps = props(light)
const darkProps = props(dark)

const decls = [...outside.matchAll(/([a-z-]+)\s*:\s*([^;{}]+);/g)].map((m) => ({
  prop: m[1],
  value: m[2].trim(),
}))

const NAMED = /\b(white|black|red|green|blue|gray|grey|silver|orange|yellow|purple|pink|brown|navy|maroon|teal|olive|lime|aqua|fuchsia|transparent|currentcolor)\b/i

describe('design tokens', () => {
  it('declares the light tokens on :root with design values', () => {
    expect(lightMatch).not.toBeNull()
    for (const [k, v] of Object.entries({ ...LIGHT, ...OTHER })) {
      expect(lightProps.get(k)?.toLowerCase(), k).toBe(v.toLowerCase())
    }
    expect(lightProps.has('--font-serif')).toBe(false)
    expect(lightProps.get('--ease')?.replace(/\s/g, '')).toBe('cubic-bezier(0.2,0,0,1)')
  })

  it('declares the dark colors under prefers-color-scheme: dark', () => {
    expect(darkMatch).not.toBeNull()
    for (const [k, v] of Object.entries(DARK)) {
      expect(darkProps.get(k)?.toLowerCase(), k).toBe(v.toLowerCase())
    }
  })

  it('keeps the spacing scale on a 4px grid with an 8px base step', () => {
    const spaces = [...lightProps].filter(([k]) => k.startsWith('--space-'))
    expect(spaces.length).toBeGreaterThan(0)
    for (const [k, v] of spaces) {
      const px = Number(v.replace(/px$/, ''))
      expect(v, k).toMatch(/^\d+px$/)
      expect(px % 4, k).toBe(0)
    }
    expect(lightProps.get('--space-2')).toBe('8px')
  })

  it('keeps body line height between 1.4 and 1.6 and uses tokens on body', () => {
    const leading = Number(lightProps.get('--leading-body'))
    expect(leading).toBeGreaterThanOrEqual(1.4)
    expect(leading).toBeLessThanOrEqual(1.6)
    const body = outside.match(/^body \{([^}]*)\}/m)?.[1] ?? ''
    expect(body).toMatch(/font-family:\s*var\(--font-sans\)/)
    expect(body).toMatch(/line-height:\s*var\(--leading-body\)/)
  })
})

describe('no raw values outside :root', () => {
  it('uses no raw colors', () => {
    expect(outside).not.toMatch(/#[0-9a-f]{3,8}\b/i)
    expect(outside).not.toMatch(/\b(rgba?|hsla?)\(/i)
    for (const d of decls) expect(d.value, `${d.prop}: ${d.value}`).not.toMatch(NAMED)
  })

  it('uses no raw px in spacing, type, radius and motion', () => {
    const guarded =
      /^(margin|padding|gap|row-gap|column-gap|font-size|line-height|border-radius|transition|animation)(-|$)/
    for (const d of decls.filter((d) => guarded.test(d.prop))) {
      expect(d.value, `${d.prop}: ${d.value}`).not.toMatch(/\d(px|rem|em|ms|s)\b/)
    }
    for (const d of decls.filter((d) => /^border(-(top|right|bottom|left|inline|block)[\w-]*)?$/.test(d.prop))) {
      if (/^(none|0)$/.test(d.value)) continue
      expect(d.value, `${d.prop}: ${d.value}`).toMatch(/var\(--hairline\)/)
    }
  })

  it('uses system font stacks only and loads nothing from outside', () => {
    expect(css).not.toMatch(/@font-face/)
    expect(css).not.toMatch(/@import/)
    expect(css).not.toMatch(/url\(/)
    for (const d of decls.filter((d) => d.prop === 'font-family')) {
      expect(d.value).toMatch(/^var\(--font-sans\)$/)
    }
  })
})

import fc from 'fast-check'

const hexLum = (hex: string) => {
  const h = hex.replace('#', '')
  const c = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
  const [r, g, b] = c.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const ratio = (a: string, b: string) => {
  const [hi, lo] = [hexLum(a), hexLum(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

const SURFACES = ['--s-0', '--s-1', '--s-2', '--s-3']
const TEXT_PAIRS: [string, string][] = [
  ...['--ink', '--ink-2', '--accent', '--success', '--warning', '--danger'].flatMap((fg) =>
    SURFACES.map((bg): [string, string] => [fg, bg]),
  ),
  ['--on-accent', '--accent'],
]
const MARK_PAIRS: [string, string][] = ['--line-strong', '--accent'].flatMap((fg) =>
  SURFACES.map((bg): [string, string] => [fg, bg]),
)

describe('Feature: redesign, Property 2: Every defined token pair meets its contrast target', () => {
  // **Validates: Requirements 6.4, 9.5, 9.8, 9.9**
  const themes = { light: lightProps, dark: new Map([...lightProps, ...darkProps]) }

  it('meets 4.5:1 for text pairs and 3:1 for mark pairs in both themes', () => {
    const pair = fc.oneof(
      fc.record({ kind: fc.constant(4.5), p: fc.constantFrom(...TEXT_PAIRS) }),
      fc.record({ kind: fc.constant(3), p: fc.constantFrom(...MARK_PAIRS) }),
    )
    fc.assert(
      fc.property(fc.constantFrom('light', 'dark') as fc.Arbitrary<'light' | 'dark'>, pair, (t, { kind, p }) => {
        const map = themes[t]
        const fg = map.get(p[0])
        const bg = map.get(p[1])
        expect(fg, p[0]).toMatch(/^#[0-9a-f]{6}$/i)
        expect(bg, p[1]).toMatch(/^#[0-9a-f]{6}$/i)
        expect(ratio(fg!, bg!), `${t} ${p[0]} on ${p[1]}`).toBeGreaterThanOrEqual(kind)
      }),
      { numRuns: 200 },
    )
  })

  it('draws a focus-visible outline of at least 2px in var(--accent)', () => {
    const focus = outside.match(/:focus-visible \{([^}]*)\}/)?.[1] ?? ''
    const outline = focus.match(/outline:\s*([^;]+);/)?.[1] ?? ''
    expect(outline).toMatch(/var\(--accent\)/)
    expect(Number(outline.match(/(\d+(?:\.\d+)?)px/)?.[1] ?? 0)).toBeGreaterThanOrEqual(2)
  })
})

const html = readFileSync('index.html', 'utf8').replace(/\r\n/g, '\n')
const CSP =
  "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; connect-src 'self'"
const KEPT = [
  'app', 'drop', 'file', 'status', 'work', 'codepage', 'codepage-note', 'tables',
  'linked', 'export', 'table-title', 'limit', 'grid', 'ghost-note', 'ghost-grid',
]
const tagOf = (id: string) => html.match(new RegExp(`<[a-z0-9]+[^>]*\\bid="${id}"[^>]*>`))?.[0] ?? ''

describe('layout shell and first screen', () => {
  it('keeps the CSP meta tag unchanged', () => {
    const meta = html.match(/<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]*)"/)
    expect(meta?.[1]).toBe(CSP)
  })

  it('puts #drop right after the h1 and the one intro sentence', () => {
    const main = html.match(/<main id="app">\s*([\s\S]*?)<\/main>/)?.[1] ?? ''
    const m = main.match(/^<h1><img class="mark" [^>]*\balt=""[^>]*>Graverow<\/h1>\s*<p[^>]*>([^<]+)<\/p>\s*<div id="drop"/)
    expect(m).not.toBeNull()
    expect(m![1]).not.toMatch(/[—–]| - /)
    expect(m![1]).toMatch(/device/)
  })

  it('adds the new elements and keeps every existing id', () => {
    for (const id of ['sample', 'sample-deleted', 'file-bar', 'file-name', 'open-another', 'progress', ...KEPT]) {
      expect(tagOf(id), id).not.toBe('')
    }
    expect(html).toMatch(/<button id="sample"[^>]*>Try a sample file<\/button>/)
    expect(html).toMatch(/<button id="sample-deleted"[^>]*>Try deleted rows<\/button>/)
    expect(tagOf('progress')).toMatch(/\bhidden\b/)
  })

  it('moves the file controls into #file-bar inside #work', () => {
    const work = html.match(/<section id="work"[\s\S]*?<\/section>/)?.[0] ?? ''
    const bar = work.match(/<div id="file-bar"[^>]*>([\s\S]*?)\n {8}<\/div>/)?.[1] ?? ''
    for (const id of ['file-name', 'open-another', 'tables', 'codepage', 'linked', 'export']) {
      expect(bar, id).toMatch(new RegExp(`id="${id}"`))
    }
    expect(bar).not.toMatch(/id="codepage-note"/)
    expect(work).toMatch(/<div id="file-bar"[^>]*>[\s\S]*?\n {8}<\/div>\s*<p id="codepage-note">/)
  })

  it('marks #drop primary and both sample buttons secondary', () => {
    expect(tagOf('drop')).toMatch(/class="[^"]*\bprimary\b/)
    expect(tagOf('sample')).toMatch(/class="[^"]*\bsecondary\b/)
    expect(tagOf('sample-deleted')).toMatch(/class="[^"]*\bsecondary\b/)
  })

  it('changes the border style or width on drag over', () => {
    const base = outside.match(/^#drop \{([^}]*)\}/m)?.[1] ?? ''
    const over = outside.match(/^#drop\.over \{([^}]*)\}/m)?.[1] ?? ''
    const border = (b: string) => b.match(/(?:^|\s)border:\s*([^;]+);/)?.[1] ?? ''
    expect(border(base)).toMatch(/dashed/)
    expect(border(over)).toMatch(/solid/)
    expect(border(over)).not.toBe(border(base))
    expect(over).toMatch(/background:\s*var\(--accent\);/)
    expect(over).toMatch(/color:\s*var\(--on-accent\)/)
    expect(base).toMatch(/background:\s*var\(--accent-soft\)/)
  })

  it('draws the page drag frame on the viewport, above the sticky file bar', () => {
    const frame = outside.match(/^#work\.over::after \{([^}]*)\}/m)?.[1] ?? ''
    expect(frame).toMatch(/position:\s*fixed/)
    expect(frame).toMatch(/inset:\s*var\(--space-1\)/)
    expect(frame).toMatch(/border:[^;]*dashed var\(--accent\)/)
    expect(frame).toMatch(/pointer-events:\s*none/)
    const zOf = (b: string) => Number(b.match(/z-index:\s*(\d+)/)?.[1])
    const bar = outside.match(/^#file-bar \{([^}]*)\}/m)?.[1] ?? ''
    expect(zOf(frame)).toBeGreaterThan(zOf(bar))
  })

  it('sets headings in the sans font', () => {
    expect(outside).toMatch(/h1,\s*h2 \{[^}]*font-family:\s*var\(--font-sans\)/)
  })
})

import { afterEach, vi } from 'vitest'

// A small fake DOM, like the one in page-early.test.ts, with what main.ts needs to render a table.
class El {
  tag: string
  listeners: Record<string, (e?: unknown) => unknown> = {}
  dataset: Record<string, string> = {}
  attrs: Record<string, string> = {}
  children: El[] = []
  text = ''
  // A browser drops the focus from a control the moment it is hidden.
  private isHidden = false
  get hidden() {
    return this.isHidden
  }
  set hidden(v: boolean) {
    this.isHidden = v
    if (v && focusedEl === this) focusedEl = null
  }
  disabled = false
  value = ''
  type = ''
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
  }
  addEventListener(type: string, fn: (e?: unknown) => unknown) {
    this.listeners[type] = fn
  }
  setAttribute(k: string, v: string) {
    this.attrs[k] = v
  }
  add() {}
  open = false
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
  focus() {
    focusedEl = this
  }
  contains(other: El): boolean {
    return other === this || this.children.some((c) => c.contains(other))
  }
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
const bakeryBytes = readFileSync('test/fixtures/golpar-1998.mdb')
let elements: Map<string, El>
let docListeners: Record<string, (e?: unknown) => unknown>
let fetched: string[]
let failures: number
let focusedEl: El | null = null
let docRoot: El

vi.mock('sql.js', () => ({ default: () => new Promise(() => {}) }))
vi.mock('../src/codepage', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/codepage')>()),
  loadAllTables: () => Promise.resolve(),
}))

// The first `fail` fetches of a URL that matches `failOn` throw. Other fetches succeed.
async function loadPage(fail: number, failOn = /ghost-jackcess/) {
  vi.resetModules()
  elements = new Map()
  docListeners = {}
  fetched = []
  failures = fail
  focusedEl = null
  docRoot = new El('html')
  vi.stubGlobal('document', {
    documentElement: docRoot,
    get activeElement() {
      return focusedEl
    },
    addEventListener: (type: string, fn: (e?: unknown) => unknown) => {
      docListeners[type] = fn
    },
    getElementById: (id: string) => {
      if (!elements.has(id)) {
        const el = new El()
        if (id === 'work' || id === 'next-deleted') el.hidden = true
        elements.set(id, el)
      }
      return elements.get(id)
    },
    createElement: (tag: string) => new El(tag),
  })
  vi.stubGlobal('Option', class {})
  vi.stubGlobal('fetch', async (url: string) => {
    fetched.push(String(url))
    if (failOn.test(String(url)) && failures-- > 0) throw new TypeError('network down')
    return new Response(/golpar-1998/.test(String(url)) ? bakeryBytes : sampleBytes)
  })
  await import('../src/main')
}

const status = () => elements.get('status')!.textContent

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('sample files', () => {
  it('fetches both samples before any event and opens the deleted rows file on #sample-deleted click', async () => {
    await loadPage(0)
    expect(fetched).toHaveLength(2)
    expect(fetched.some((u) => /golpar-1998.*\.mdb/.test(u))).toBe(true)
    expect(fetched.some((u) => /ghost-jackcess.*\.mdb/.test(u))).toBe(true)
    elements.get('sample-deleted')!.click()
    await vi.waitFor(() => expect(elements.get('work')!.hidden).toBe(false))
    expect(fetched).toHaveLength(2)
    expect(elements.get('file-name')!.textContent).toBe('ghost-jackcess.mdb')
    const button = elements.get('tables')!.all('button').find((b) => b.dataset.table === 'Ghosts')!
    expect(button.textContent).toMatch(/^Ghosts/)
    button.click()
    expect(elements.get('table-title')!.textContent).toBe('Ghosts')
    expect(elements.get('ghost-note')!.textContent).toBe('100 of 100 deleted rows can be read.')
    expect(elements.get('ghost-grid')!.all('caption')[0].textContent).toBe('Deleted rows: 100 recovered')
  })

  it('opens the bakery database as golpar-1998.mdb with two tables and eight pictures on #sample click', async () => {
    await loadPage(0)
    elements.get('sample')!.click()
    await vi.waitFor(() => expect(elements.get('work')!.hidden).toBe(false))
    expect(fetched).toHaveLength(2)
    expect(elements.get('file-name')!.textContent).toBe('golpar-1998.mdb')
    const tabs = elements.get('tables')!.all('button')
    expect(tabs.map((b) => b.dataset.table)).toEqual(['Products', 'Orders'])
    expect(elements.get('table-title')!.textContent).toBe('Products')
    expect(elements.get('grid')!.all('img')).toHaveLength(8)
  })

  for (const [id, failOn] of [
    ['sample', /golpar-1998/],
    ['sample-deleted', /ghost-jackcess/],
  ] as const) {
    it(`fetches again on #${id} click when its first fetch failed`, async () => {
      await loadPage(1, failOn)
      await new Promise((r) => setTimeout(r, 0))
      elements.get(id)!.click()
      await vi.waitFor(() => expect(elements.get('work')!.hidden).toBe(false))
      expect(fetched).toHaveLength(3)
    })

    it(`reports a failure and keeps the first screen when both fetches of #${id} fail`, async () => {
      await loadPage(2, failOn)
      await new Promise((r) => setTimeout(r, 0))
      elements.get(id)!.click()
      await vi.waitFor(() => expect(status()).toBe('The sample file could not be loaded.'))
      expect(fetched).toHaveLength(3)
      expect(elements.get('work')!.hidden).toBe(true)
      expect(elements.get('drop')!.hidden).toBe(false)
    })
  }

  it('keeps the other sample usable after one fails', async () => {
    await loadPage(2, /golpar-1998/)
    await new Promise((r) => setTimeout(r, 0))
    elements.get('sample')!.click()
    await vi.waitFor(() => expect(status()).toBe('The sample file could not be loaded.'))
    elements.get('sample-deleted')!.click()
    await vi.waitFor(() => expect(elements.get('file-name')!.textContent).toBe('ghost-jackcess.mdb'))
  })
})

import { openDatabase } from '../src/read'

describe('file bar', () => {
  it('names the file, lists every table with its row count, and reopens the picker', async () => {
    await loadPage(0)
    elements.get('sample-deleted')!.click()
    await vi.waitFor(() => expect(elements.get('work')!.hidden).toBe(false))
    expect(elements.get('file-name')!.textContent).toBe('ghost-jackcess.mdb')
    const expected = openDatabase(new Uint8Array(sampleBytes)).tables
    expect(expected.length).toBeGreaterThan(0)
    const buttons = elements.get('tables')!.all('button')
    expect(buttons).toHaveLength(expected.length)
    for (const t of expected) {
      const b = buttons.find((x) => x.dataset.table === t.name)
      expect(b, t.name).toBeDefined()
      expect(b!.textContent, t.name).toMatch(new RegExp(`\\b${t.rowCount}$`))
    }
    let picked = 0
    elements.get('file')!.click = () => void picked++
    elements.get('open-another')!.click()
    expect(picked).toBe(1)
  })

  it('pins the bar, scrolls the table list sideways in its own box, and has one primary button', () => {
    const bar = outside.match(/^#file-bar \{([^}]*)\}/m)?.[1] ?? ''
    expect(bar).toMatch(/position:\s*sticky/)
    expect(bar).toMatch(/top:\s*0/)
    expect(bar).toMatch(/background:\s*var\(--s-2\)/)
    const tables = outside.match(/^#tables \{([^}]*)\}/m)?.[1] ?? ''
    expect(tables).toMatch(/overflow-x:\s*auto/)
    const work = html.match(/<section id="work"[\s\S]*?<\/section>/)?.[0] ?? ''
    const primaries = [...work.matchAll(/<[a-z]+[^>]*class="[^"]*\bprimary\b[^"]*"[^>]*>/g)].map((m) => m[0])
    expect(primaries).toHaveLength(1)
    expect(primaries[0]).toMatch(/id="export"/)
    expect(tagOf('open-another')).toMatch(/class="[^"]*\bsecondary\b/)
    expect(tagOf('sample')).toMatch(/class="[^"]*\bsecondary\b/)
    expect(tagOf('sample-deleted')).toMatch(/class="[^"]*\bsecondary\b/)
  })
})

describe('first table shown after open', () => {
  afterEach(() => {
    vi.doUnmock('../src/read')
    vi.doUnmock('../src/codepage')
  })

  it('shows the first table with deleted rows, counting a ghosts throw as 0', async () => {
    const table = (name: string) => ({ name, rowCount: 1, columns: [] })
    vi.doMock('../src/read', () => ({
      PASSWORD_NOTE: '',
      openDatabase: () => ({
        tables: [table('Alpha'), table('Beta'), table('Gamma')],
        codePageFromHeader: 1252,
        jet3: false,
        hasPassword: false,
        skippedLinked: 0,
        label: (n: string) => n,
        rows: () => [],
        ghosts: (n: string) => {
          if (n === 'Alpha') throw new Error('broken page')
          return { deleted: n === 'Alpha' ? 0 : 2, rows: [] }
        },
      }),
    }))
    await loadPage(0)
    elements.get('sample-deleted')!.click()
    await vi.waitFor(() => expect(elements.get('work')!.hidden).toBe(false))
    expect(elements.get('table-title')!.textContent).toBe('Beta')
  })

  it('shows the first table when no table has deleted rows', async () => {
    const bytes = readFileSync('test/fixtures/hard-names.mdb')
    const cp = 1252
    vi.doMock('../src/codepage', () => vi.importActual('../src/codepage'))
    await loadPage(0)
    await (await import('../src/codepage')).loadTable(cp)
    const { openDatabase: open } = await import('../src/read')
    const expected = open(new Uint8Array(bytes))
    const input = elements.get('file')! as El & { files: File[] }
    input.files = [new File([bytes], 'hard-names.mdb')]
    input.listeners.change!()
    await vi.waitFor(() => expect(elements.get('work')!.hidden).toBe(false))
    expect(expected.tables.every((t) => expected.ghosts(t.name, cp).deleted === 0)).toBe(true)
    expect(elements.get('table-title')!.textContent).toBe(expected.label(expected.tables[0].name, cp))
  })
})

describe('drop anywhere', () => {
  it('opens a .mdb dropped on the document while a file is open', async () => {
    await loadPage(0)
    elements.get('sample-deleted')!.click()
    await vi.waitFor(() => expect(elements.get('file-name')!.textContent).toBe('ghost-jackcess.mdb'))
    let prevented = false
    docListeners.drop!({
      defaultPrevented: false,
      preventDefault: () => void (prevented = true),
      dataTransfer: { files: [new File([sampleBytes], 'second.mdb')] },
    })
    expect(prevented).toBe(true)
    await vi.waitFor(() => expect(elements.get('file-name')!.textContent).toBe('second.mdb'))
  })
})

describe('first screen while a file is open', () => {
  const FIRST_SCREEN = ['intro', 'drop', 'actions']

  it('wraps the intro, the drop area, both sample buttons and the picker in the ids main.ts hides', () => {
    expect(tagOf('intro')).toMatch(/class="intro"/)
    const actions = html.match(/<div id="actions"[^>]*>([\s\S]*?)\n {6}<\/div>/)?.[1] ?? ''
    expect(actions).toMatch(/id="sample"/)
    expect(actions).toMatch(/id="sample-deleted"/)
    expect(actions).toMatch(/id="file"/)
  })

  it('hides the first screen after open and keeps open another, the progress sign and the status line', async () => {
    await loadPage(0)
    for (const id of FIRST_SCREEN) expect(elements.get(id)!.hidden, id).toBe(false)
    elements.get('sample-deleted')!.click()
    await vi.waitFor(() => expect(elements.get('work')!.hidden).toBe(false))
    for (const id of FIRST_SCREEN) expect(elements.get(id)!.hidden, id).toBe(true)
    for (const id of ['open-another', 'status']) expect(elements.get(id)!.hidden, id).toBe(false)
  })

  it('moves the focus from a hidden control to the selected table tab', async () => {
    await loadPage(0)
    const sample = elements.get('sample-deleted')!
    elements.get('actions')!.append(sample)
    sample.focus()
    sample.click()
    await vi.waitFor(() => expect(elements.get('work')!.hidden).toBe(false))
    const tab = elements.get('tables')!.all('button').find((b) => b.attrs['aria-pressed'] === 'true')
    expect(tab).toBeDefined()
    expect(focusedEl).toBe(tab)
  })

  it('leaves the focus alone when it was not on the first screen', async () => {
    await loadPage(0)
    elements.get('sample-deleted')!.click()
    await vi.waitFor(() => expect(elements.get('work')!.hidden).toBe(false))
    const another = elements.get('open-another')!
    another.focus()
    docListeners.drop!({
      defaultPrevented: false,
      preventDefault: () => {},
      dataTransfer: { files: [new File([sampleBytes], 'second.mdb')] },
    })
    await vi.waitFor(() => expect(elements.get('file-name')!.textContent).toBe('second.mdb'))
    expect(focusedEl).toBe(another)
  })

  it('shows progress while a second file opens and keeps the open file when it fails', async () => {
    await loadPage(0)
    elements.get('sample-deleted')!.click()
    await vi.waitFor(() => expect(elements.get('file-name')!.textContent).toBe('ghost-jackcess.mdb'))
    const progress = elements.get('progress')!
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    const bad = new File([new TextEncoder().encode('not a database')], 'notes.mdb')
    const real = bad.arrayBuffer.bind(bad)
    bad.arrayBuffer = async () => {
      await gate
      return real()
    }
    const input = elements.get('file')! as El & { files: File[] }
    input.files = [bad]
    input.listeners.change!()
    expect(progress.hidden).toBe(false)
    expect(status()).toBe('Opening the file.')
    release()
    await vi.waitFor(() => expect(status()).toBe(NOT_ACCESS))
    expect(progress.hidden).toBe(true)
    expect(elements.get('work')!.hidden).toBe(false)
    expect(elements.get('file-name')!.textContent).toBe('ghost-jackcess.mdb')
    for (const id of FIRST_SCREEN) expect(elements.get(id)!.hidden, id).toBe(true)
    expect(elements.get('open-another')!.hidden).toBe(false)
    let picked = 0
    elements.get('file')!.click = () => void picked++
    elements.get('open-another')!.click()
    expect(picked).toBe(1)
  })
})

describe('Try deleted rows in the file bar', () => {
  const next = () => elements.get('next-deleted')!
  const openOwn = async (name: string, bytes: BlobPart) => {
    const input = elements.get('file')! as El & { files: File[] }
    input.files = [new File([bytes], name)]
    input.listeners.change!()
    await vi.waitFor(() => expect(elements.get('tables')!.all('button').map((b) => b.dataset.table)).toContain('Ghosts'))
    expect(elements.get('file-name')!.textContent).toBe(name)
  }

  it('is a hidden secondary button in the file bar, styled like #open-another', () => {
    const bar = html.match(/<div id="file-bar"[^>]*>([\s\S]*?)\n {8}<\/div>/)?.[1] ?? ''
    expect(bar).toMatch(/<button id="next-deleted"[^>]*\bhidden\b[^>]*>Try deleted rows<\/button>/)
    const classes = (id: string) => tagOf(id).match(/class="([^"]*)"/)?.[1] ?? ''
    expect(classes('next-deleted')).toBe(classes('open-another'))
    expect(classes('next-deleted')).toMatch(/\bsecondary\b/)
  })

  it('takes no room in the bar while it is hidden', () => {
    expect(css).toMatch(/\.file-row:has\(> #next-deleted\[hidden\]\) \{\s*display:\s*none;/)
  })

  it('shows only while the bakery sample is open', async () => {
    await loadPage(0)
    elements.get('sample')!.click()
    await vi.waitFor(() => expect(elements.get('file-name')!.textContent).toBe('golpar-1998.mdb'))
    expect(next().hidden).toBe(false)
  })

  it('opens the deleted rows sample like #sample-deleted, then hides and moves the focus to the table tab', async () => {
    await loadPage(0)
    elements.get('sample')!.click()
    await vi.waitFor(() => expect(elements.get('file-name')!.textContent).toBe('golpar-1998.mdb'))
    next().focus()
    next().click()
    await vi.waitFor(() => expect(elements.get('file-name')!.textContent).toBe('ghost-jackcess.mdb'))
    expect(fetched).toHaveLength(2)
    expect(next().hidden).toBe(true)
    expect(elements.get('ghost-note')!.textContent).toBe('100 of 100 deleted rows can be read.')
    const tab = elements.get('tables')!.all('button').find((b) => b.attrs['aria-pressed'] === 'true')
    expect(focusedEl).toBe(tab)
  })

  it('stays hidden for the deleted rows sample and for the first screen', async () => {
    await loadPage(0)
    expect(next().hidden).toBe(true)
    elements.get('sample-deleted')!.click()
    await vi.waitFor(() => expect(elements.get('file-name')!.textContent).toBe('ghost-jackcess.mdb'))
    expect(next().hidden).toBe(true)
  })

  it('is hidden for a visitor file with the bakery name', async () => {
    await loadPage(0)
    elements.get('sample')!.click()
    await vi.waitFor(() => expect(next().hidden).toBe(false))
    await openOwn('golpar-1998.mdb', sampleBytes)
    expect(next().hidden).toBe(true)
  })

  it('follows the file still shown after a failed open', async () => {
    await loadPage(0)
    elements.get('sample')!.click()
    await vi.waitFor(() => expect(next().hidden).toBe(false))
    const bad = new File([new TextEncoder().encode('not a database')], 'notes.mdb')
    const input = elements.get('file')! as El & { files: File[] }
    input.files = [bad]
    input.listeners.change!()
    await vi.waitFor(() => expect(status()).toBe(NOT_ACCESS))
    expect(elements.get('file-name')!.textContent).toBe('golpar-1998.mdb')
    expect(next().hidden).toBe(false)

    await openOwn('mine.mdb', sampleBytes)
    expect(next().hidden).toBe(true)
    input.files = [bad]
    input.listeners.change!()
    await vi.waitFor(() => expect(status()).toBe(NOT_ACCESS))
    expect(next().hidden).toBe(true)
  })

  it('keeps the button and the bakery file when the deleted rows sample cannot be loaded', async () => {
    await loadPage(2)
    await new Promise((r) => setTimeout(r, 0))
    elements.get('sample')!.click()
    await vi.waitFor(() => expect(next().hidden).toBe(false))
    next().focus()
    next().click()
    await vi.waitFor(() => expect(status()).toBe('The sample file could not be loaded.'))
    expect(elements.get('file-name')!.textContent).toBe('golpar-1998.mdb')
    expect(next().hidden).toBe(false)
    expect(focusedEl).toBe(next())
  })
})
describe('sticky layers and file bar height', () => {
  const rule = (sel: string) =>
    [...outside.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .filter((m) => m[1].split(',').map((s) => s.trim()).includes(sel))
      .map((m) => m[2])
      .join(';')

  it('isolates both grid boxes so their sticky header stays under the file bar', () => {
    expect(rule('#grid')).toMatch(/isolation:\s*isolate/)
    expect(rule('#ghost-grid')).toMatch(/isolation:\s*isolate/)
  })

  it('keeps the file name and open another on one row', () => {
    const head = html.match(/<p class="file-row file-head">([\s\S]*?)<\/p>/)?.[1] ?? ''
    expect(head).toMatch(/id="file-name"/)
    expect(head).toMatch(/id="open-another"/)
    expect(rule('.file-row.file-head')).toMatch(/flex-wrap:\s*nowrap/)
    expect(rule('#open-another')).toMatch(/flex:\s*none/)
    const small = css.match(/@media \(max-width: 30rem\) \{([\s\S]*?)\n\}/)?.[1] ?? ''
    expect(small).toMatch(/#file-name \{\s*font-size:\s*var\(--text-base\);/)
  })

  it('spaces the bar parts with one small gap and no margins, within the 192px scroll padding', () => {
    expect(rule('#file-bar')).toMatch(/row-gap:\s*var\(--space-2\)/)
    expect(rule('#file-bar p')).toMatch(/margin:\s*0;/)
    expect(rule('#tables')).toMatch(/margin:\s*0;/)
    expect(css).toMatch(/scroll-padding-top:\s*calc\(var\(--space-8\) \* 3\)/)
  })

  it('starts the status line at the left edge shared with the title and the file bar', () => {
    expect(outside.match(/^#progress,\s*#status \{([^}]*)\}/m)?.[1] ?? '').toMatch(/margin:\s*var\(--space-3\) 0;/)
  })

  it('trims the small screen file bar padding so it stays within 192px at 320 by 568', () => {
    const small = css.match(/@media \(max-width: 30rem\) \{([\s\S]*?)\n\}/)?.[1] ?? ''
    expect(small).toMatch(/#file-bar \{[^}]*padding:\s*var\(--space-1\) var\(--space-3\);/)
  })
})

describe('sticky header and number columns', () => {
  afterEach(() => {
    vi.doUnmock('../src/read')
  })

  it('pins grid headers, keeps them on one line, and right aligns numbers with tabular figures', () => {
    const sticky = outside.match(/^#grid thead th,\s*#ghost-grid thead th \{([^}]*)\}/m)?.[1] ?? ''
    expect(sticky).toMatch(/position:\s*sticky/)
    expect(sticky).toMatch(/top:\s*0/)
    expect(sticky).toMatch(/background:\s*var\(--s-\d\)/)
    expect(sticky).toMatch(/border-bottom:\s*var\(--hairline\) solid var\(--line[\w-]*\)/)
    expect(outside.match(/^th \{([^}]*)\}/m)?.[1] ?? '').toMatch(/white-space:\s*nowrap/)
    const num = outside.match(/^\.num \{([^}]*)\}/m)?.[1] ?? ''
    expect(num).toMatch(/text-align:\s*end/)
    expect(num).toMatch(/font-variant-numeric:\s*tabular-nums/)
  })

  it('marks only the long column header and cells as num', async () => {
    vi.doMock('../src/read', () => ({
      PASSWORD_NOTE: '',
      openDatabase: () => ({
        tables: [{ name: 'T', rowCount: 2, columns: [{ name: 'ID', type: 'long' }, { name: 'Name', type: 'text' }] }],
        codePageFromHeader: 1252,
        jet3: false,
        hasPassword: false,
        skippedLinked: 0,
        label: (n: string) => n,
        rows: () => [
          { ID: 1, Name: 'a' },
          { ID: 22, Name: 'b' },
        ],
        ghosts: () => ({ deleted: 0, rows: [] }),
      }),
    }))
    await loadPage(0)
    elements.get('sample-deleted')!.click()
    await vi.waitFor(() => expect(elements.get('table-title')!.textContent).toBe('T'))
    const table = elements.get('grid')!.all('table')[0]
    const cls = (el: El) => (el as El & { className?: string }).className ?? ''
    const ths = table.all('th')
    expect(ths.map(cls)).toEqual(['num', ''])
    expect(ths.every((th) => th.attrs.scope === 'col')).toBe(true)
    for (const tr of table.all('tbody')[0].all('tr')) {
      const tds = tr.all('td')
      expect(tds.map(cls)).toEqual(['num', ''])
      expect(tds.every((td) => td.attrs.dir === 'auto')).toBe(true)
    }
  })
})

describe('long text', () => {
  afterEach(() => {
    vi.doUnmock('../src/read')
  })

  it('clamps a long memo and opens the whole value in #full-value', async () => {
    const long = 'Lorem ipsum '.repeat(170).slice(0, 2000)
    vi.doMock('../src/read', () => ({
      PASSWORD_NOTE: '',
      openDatabase: () => ({
        tables: [{ name: 'T', rowCount: 2, columns: [{ name: 'Name', type: 'text' }, { name: 'Notes', type: 'memo' }] }],
        codePageFromHeader: 1252,
        jet3: false,
        hasPassword: false,
        skippedLinked: 0,
        label: (n: string) => n,
        rows: () => [
          { Name: 'a', Notes: long },
          { Name: 'b', Notes: 'short' },
        ],
        ghosts: () => ({ deleted: 0, rows: [] }),
      }),
    }))
    await loadPage(0)
    elements.get('sample-deleted')!.click()
    await vi.waitFor(() => expect(elements.get('table-title')!.textContent).toBe('T'))
    const table = elements.get('grid')!.all('table')[0]
    const [first, second] = table.all('tbody')[0].all('tr').map((tr) => tr.all('td')[1])
    const cls = (el: El) => (el as El & { className?: string }).className ?? ''
    expect(first.children.some((c) => /\bclamp\b/.test(cls(c)))).toBe(true)
    const button = first.all('button')[0]
    expect(button.attrs['aria-label']).toBe('Show all, Notes row 1')
    expect(second.all('button')).toHaveLength(0)
    expect(table.all('tr').flatMap((tr) => tr.all('button'))).toHaveLength(1)

    let focused: El | null = null
    ;(button as El & { focus: () => void }).focus = () => void (focused = button)
    const dialog = elements.get('full-value')!
    expect(dialog.open).toBe(false)
    button.click()
    expect(dialog.open).toBe(true)
    expect(elements.get('full-value-text')!.textContent).toBe(long)
    elements.get('full-value-close')!.click()
    expect(dialog.open).toBe(false)
    expect(focused).toBe(button)
  })

  it('gives no two controls on the open page the same name, and each dialog its own title', async () => {
    const long = 'Lorem ipsum '.repeat(170).slice(0, 2000)
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0, 0, 0])
    const columns = [
      { name: 'Notes', type: 'memo' },
      { name: 'Pic', type: 'ole' },
      { name: 'File', type: 'ole' },
    ]
    const rows = [1, 2].map(() => ({ Notes: long, Pic: png, File: new Uint8Array([1, 2, 3, 4]) }))
    vi.doMock('../src/read', () => ({
      PASSWORD_NOTE: '',
      openDatabase: () => ({
        tables: [{ name: 'T', rowCount: 2, columns }],
        codePageFromHeader: 1252,
        jet3: false,
        hasPassword: false,
        skippedLinked: 0,
        label: (n: string) => n,
        rows: () => rows,
        ghosts: () => ({ deleted: 2, rows }),
      }),
    }))
    await loadPage(0)
    elements.get('sample-deleted')!.click()
    await vi.waitFor(() => expect(elements.get('table-title')!.textContent).toBe('T'))

    const live = elements.get('grid')!
    const dead = elements.get('ghost-grid')!
    const area = [live, dead, elements.get('tables')!]
    const nameOf = (el: El) => el.attrs['aria-label'] ?? (el as El & { alt?: string }).alt ?? el.textContent.trim()
    const buttons = [...live.all('button'), ...dead.all('button')]
    expect(buttons).toHaveLength(4)
    expect(dead.all('img')).toHaveLength(2)
    expect(dead.all('a')).toHaveLength(2)
    // Static buttons come from the Work_Area in index.html, which the fake DOM does not build.
    // The first screen is hidden once a file is open, so #next-deleted is the only control named Try deleted rows.
    const work = readFileSync('index.html', 'utf8').match(/<section id="work"[\s\S]*?<\/section>/)![0]
    const fixed = [...work.matchAll(/<button[^>]*>([^<]*)<\/button>/g)].map((m) => m[1].trim())
    const names = [...area.flatMap((el) => [...el.all('button'), ...el.all('a'), ...el.all('img')]).map(nameOf), ...fixed]
    expect(names.filter((n) => /^Show all/.test(n))).toHaveLength(4)
    expect(new Set(names).size, names.join(' | ')).toBe(names.length)

    const titles = buttons.map((b) => {
      b.click()
      const title = elements.get('full-value-title')!.textContent
      elements.get('full-value-close')!.click()
      return title
    })
    expect(new Set(titles).size, titles.join(' | ')).toBe(titles.length)
    expect(titles.filter((t) => /deleted row/.test(t))).toHaveLength(2)
    expect(dead.all('button').map(nameOf).every((n) => n.startsWith('Show all') && /deleted row/.test(n))).toBe(true)
  })

  it('adds the dialog with a heading, a value area and a close button', () => {
    const dialog = html.match(/<dialog id="full-value"[\s\S]*?<\/dialog>/)?.[0] ?? ''
    expect(dialog).toMatch(/aria-labelledby="full-value-title"/)
    expect(dialog).toMatch(/<h2 id="full-value-title"/)
    expect(dialog).toMatch(/id="full-value-text"[^>]*dir="auto"/)
    expect(dialog).toMatch(/<button id="full-value-close"/)
    expect(outside).toMatch(/-webkit-line-clamp:\s*4/)
    expect(outside).toMatch(/#full-value::backdrop/)
  })
})

describe('Feature: redesign, Property 4: Grid cells cap width and never set a minimum', () => {
  // **Validates: Requirements 3.2, 8.3, 10.8**
  const cssRaw = readFileSync('src/style.css', 'utf8')
  const rule = (selector: string) =>
    [...cssRaw.matchAll(new RegExp(`^${selector} \\{([^}]*)\\}`, 'gm'))].map((m) => m[1]).join('')

  type Col = { name: string; type: string }
  let current: { name: string; columns: Col[]; rows: Record<string, unknown>[] } = { name: 'init', columns: [], rows: [] }

  afterEach(() => {
    vi.doUnmock('../src/read')
  })

  it('renders only td cells under the capped td rule with no inline width', async () => {
    const td = rule('td')
    expect(td).toMatch(/max-width:\s*24rem/)
    expect(td).toMatch(/overflow-wrap:\s*anywhere/)
    expect(td).not.toMatch(/min-width/)
    expect(rule('table')).toMatch(/width:\s*max-content/)
    expect(rule('#grid,\\r?\\n#ghost-grid')).toMatch(/max-height:\s*70vh/)

    vi.doMock('../src/read', () => ({
      PASSWORD_NOTE: '',
      openDatabase: () => ({
        tables: [{ name: current.name, rowCount: current.rows.length, columns: current.columns }],
        codePageFromHeader: 1252,
        jet3: false,
        hasPassword: false,
        skippedLinked: 0,
        label: (n: string) => n,
        rows: () => current.rows,
        ghosts: () => ({ deleted: 0, rows: [] }),
      }),
    }))
    await loadPage(0)
    elements.get('sample-deleted')!.click()
    await vi.waitFor(() => expect(elements.get('table-title')!.textContent).toBe('init'))

    const value = (type: string): fc.Arbitrary<unknown> => {
      if (type === 'memo') return fc.oneof(fc.string({ minLength: 300, maxLength: 3000 }), fc.constant('x'.repeat(2500)), fc.constant(''))
      if (type === 'long') return fc.oneof(fc.integer(), fc.constant(null))
      if (type === 'double') return fc.double({ noNaN: true })
      return fc.oneof(fc.constantFrom('', 'a', 'word', 'two words'), fc.string({ maxLength: 20 }))
    }
    const table = fc
      .array(fc.constantFrom('text', 'memo', 'long', 'double'), { minLength: 1, maxLength: 6 })
      .chain((types) => {
        const columns = types.map((type, i) => ({ name: `c${i}`, type }))
        const row = fc.tuple(...types.map(value)).map((vs) => Object.fromEntries(vs.map((v, i) => [`c${i}`, v])))
        return fc.record({ columns: fc.constant(columns), rows: fc.array(row, { minLength: 1, maxLength: 8 }) })
      })

    let run = 0
    await fc.assert(
      fc.asyncProperty(table, async ({ columns, rows }) => {
        const name = `T${run++}`
        current = { name, columns, rows }
        docListeners.drop!({
          defaultPrevented: false,
          preventDefault: () => {},
          dataTransfer: { files: [new File([sampleBytes], `${name}.mdb`)] },
        })
        await vi.waitFor(() => expect(elements.get('table-title')!.textContent).toBe(name), { interval: 1 })
        const grid = elements.get('grid')!.all('table')[0]
        const trs = grid.all('tbody')[0].all('tr')
        expect(trs).toHaveLength(rows.length)
        for (const tr of trs) {
          const cells = tr.children.filter((c) => c.tag !== '#text')
          expect(cells).toHaveLength(columns.length)
          for (const cell of cells) {
            expect(cell.tag).toBe('td')
            expect(cell.attrs.style ?? '').not.toMatch(/width/)
            const style = (cell as El & { style?: Record<string, string> }).style
            expect(style?.width ?? '').toBe('')
            expect(style?.minWidth ?? '').toBe('')
          }
        }
      }),
      { numRuns: 100 },
    )
  }, 30000)
})

describe('jump to the deleted rows', () => {
  afterEach(() => {
    vi.doUnmock('../src/codepage')
  })

  it('shows #ghost-jump under the title and focuses #ghost-grid on click', async () => {
    expect(tagOf('grid')).toMatch(/tabindex="0"/)
    expect(tagOf('grid')).toMatch(/aria-label="Live rows"/)
    expect(tagOf('ghost-grid')).toMatch(/tabindex="0"/)
    expect(tagOf('ghost-grid')).toMatch(/aria-label="Deleted rows"/)
    expect(html).toMatch(/id="table-title"[^>]*><\/h2>\s*<p id="ghost-summary"[\s\S]*?id="ghost-jump"[\s\S]*?<\/p>\s*<p id="limit"/)
    expect(html).toMatch(/<p id="ghost-note" hidden><\/p>\s*<div id="ghost-grid"/)
    expect(tagOf('ghost-jump')).toMatch(/class="secondary quiet"/)

    await loadPage(0)
    elements.get('sample-deleted')!.click()
    await vi.waitFor(() => expect(elements.get('table-title')!.textContent).toBe('Ghosts'))
    const jump = elements.get('ghost-jump')!
    expect(jump.hidden).toBe(false)
    expect(elements.get('ghost-grid')!.hidden).toBe(false)
    focusedEl = null
    jump.click()
    expect(focusedEl).toBe(elements.get('ghost-grid'))
  })

  it('hides the note, the jump and the deleted grid for a file without deleted rows', async () => {
    const bytes = readFileSync('test/fixtures/hard-names.mdb')
    vi.doMock('../src/codepage', () => vi.importActual('../src/codepage'))
    await loadPage(0)
    await (await import('../src/codepage')).loadTable(1252)
    const input = elements.get('file')! as El & { files: File[] }
    input.files = [new File([bytes], 'hard-names.mdb')]
    input.listeners.change!()
    await vi.waitFor(() => expect(elements.get('work')!.hidden).toBe(false))
    for (const id of ['ghost-note', 'ghost-jump', 'ghost-grid']) {
      expect(elements.get(id)!.hidden, id).toBe(true)
    }
  })
})

describe('Deleted_Grid marking', () => {
  it('draws a double rule above #ghost-grid and an accent bar on its start edge', () => {
    const ghost = [...outside.matchAll(/^#ghost-grid \{([^}]*)\}/gm)].map((m) => m[1]).join('')
    expect(ghost).toMatch(/border-top:\s*calc\(var\(--hairline\) \* 3\) double var\(--line-strong\)/)
    expect(ghost).toMatch(/border-inline-start:\s*calc\(var\(--hairline\) \* 4\) solid var\(--accent\)/)
    const gutter = outside.match(/^\.gutter \{([^}]*)\}/m)?.[1] ?? ''
    expect(gutter).toMatch(/font-family:\s*var\(--font-sans\)/)
    expect(gutter).toMatch(/color:\s*var\(--ink-2\)/)
    expect(gutter).toMatch(/font-variant-numeric:\s*tabular-nums/)
  })

  it('starts each deleted row with a § gutter cell and leaves the live grid without one', async () => {
    await loadPage(0)
    elements.get('sample-deleted')!.click()
    await vi.waitFor(() => expect(elements.get('table-title')!.textContent).toBe('Ghosts'))
    const ghost = elements.get('ghost-grid')!.all('table')[0]
    expect(ghost.all('caption')[0].textContent).toBe('Deleted rows: 100 recovered')
    const headFirst = ghost.all('thead')[0].all('tr')[0].children[0]
    expect(headFirst.textContent).toBe('Row')
    const rows = ghost.all('tbody')[0].all('tr')
    expect(rows.length).toBeGreaterThan(0)
    rows.forEach((tr, i) => {
      const first = tr.children[0]
      expect(first.tag).toBe('th')
      expect(first.attrs.scope).toBe('row')
      expect(first.textContent).toBe(`§ ${i + 1}`)
      expect(first.children[0].attrs['aria-hidden']).toBe('true')
    })
    const live = elements.get('grid')!.all('table')[0]
    for (const tr of live.all('tr')) expect(tr.textContent).not.toMatch(/§/)
    expect(live.all('tbody')[0].all('th')).toHaveLength(0)
  })
})

describe('Feature: redesign, Property 1: Deleted and live rows never mix', () => {
  // **Validates: Requirements 4.6**
  afterEach(() => {
    vi.doUnmock('../src/codepage')
  })

  it('puts only live rows in #grid and only deleted rows in #ghost-grid', async () => {
    vi.doMock('../src/codepage', () => vi.importActual('../src/codepage'))
    await loadPage(0)
    const codepage = await import('../src/codepage')
    await codepage.loadAllTables()
    const { openDatabase: open } = await import('../src/read')

    const CPS = [1252, 1250, 1251, 1253]
    const NAMES = ['ghost-jackcess.mdb', 'hard-names.mdb', 'ghost-jet3.mdb', 'jackcess-019.mdb', 'golpar-1998.mdb']
    type Db = ReturnType<typeof open>
    const fixtures: { name: string; bytes: Uint8Array<ArrayBuffer>; db: Db; tables: string[] }[] = []
    for (const name of NAMES) {
      const bytes = new Uint8Array(readFileSync(`test/fixtures/${name}`))
      let db: Db
      try {
        db = open(bytes)
      } catch {
        continue
      }
      const tables = db.tables
        .map((t) => t.name)
        .filter((t) => {
          try {
            db.rows(t, 1252)
            return true
          } catch {
            return false
          }
        })
      if (tables.length) fixtures.push({ name, bytes, db, tables })
    }
    expect(fixtures.map((f) => f.name)).toEqual(expect.arrayContaining(['ghost-jackcess.mdb', 'hard-names.mdb']))

    // Mirrors cellValue in main.ts. OLE columns render links and pictures, so they are left out of the key.
    const format = (value: unknown, type: string) => {
      if (value === null || value === undefined) return ''
      if (value instanceof Date) return value.toISOString().slice(0, -1)
      if (value instanceof Uint8Array) return `Binary (${value.length} bytes)`
      if (type === 'boolean') return value ? 'Yes' : 'No'
      return String(value)
    }
    const cache = new Map<string, { cols: { label: string; type: string }[]; live: Set<string>; dead: Set<string> }>()
    const expected = (f: (typeof fixtures)[number], table: string, cp: number) => {
      const id = `${f.name}|${table}|${cp}`
      if (!cache.has(id)) {
        const info = f.db.tables.find((t) => t.name === table)!
        const cols = info.columns.map((c) => ({ label: f.db.label(c.name, cp), type: c.type }))
        const key = (row: Record<string, unknown>) =>
          cols.filter((c) => c.type !== 'ole').map((c) => format(row[c.label], c.type)).join('\u0001')
        let dead: Record<string, unknown>[] = []
        try {
          dead = f.db.ghosts(table, cp).rows
        } catch {
          // No deleted rows to show.
        }
        cache.set(id, {
          cols,
          live: new Set(f.db.rows(table, cp).slice(0, 200).map(key)),
          dead: new Set(dead.map(key)),
        })
      }
      return cache.get(id)!
    }
    const cellText = (td: El) => {
      const clamp = td.children.find((c) => /\bclamp\b/.test((c as El & { className?: string }).className ?? ''))
      return clamp ? clamp.textContent : td.textContent
    }
    const rendered = (id: string, cols: { type: string }[]) => {
      const table = elements.get(id)!.all('table')[0]
      if (!table) return []
      return table.all('tbody')[0].all('tr').map((tr) =>
        tr.children
          .filter((c) => c.tag === 'td')
          .filter((_, i) => cols[i].type !== 'ole')
          .map(cellText)
          .join('\u0001'),
      )
    }

    let openName = ''
    const pick = fc
      .integer({ min: 0, max: fixtures.length - 1 })
      .chain((i) => fc.tuple(fc.constant(i), fc.constantFrom(...fixtures[i].tables), fc.constantFrom(...CPS)))

    await fc.assert(
      fc.asyncProperty(pick, async ([i, table, cp]) => {
        const f = fixtures[i]
        if (openName !== f.name) {
          const input = elements.get('file')! as El & { files: File[] }
          input.files = [new File([f.bytes], f.name)]
          input.listeners.change!()
          await vi.waitFor(() => expect(elements.get('file-name')!.textContent).toBe(f.name), { interval: 1 })
          openName = f.name
        }
        const select = elements.get('codepage')!
        select.value = String(cp)
        await select.listeners.change!()
        elements.get('tables')!.all('button').find((b) => b.dataset.table === table)!.click()

        const { cols, live, dead } = expected(f, table, cp)
        const liveRows = rendered('grid', cols)
        const deadRows = elements.get('ghost-grid')!.hidden ? [] : rendered('ghost-grid', cols)
        for (const r of liveRows) expect(live.has(r), `live row in ${f.name} ${table} ${cp}: ${r}`).toBe(true)
        for (const r of deadRows) expect(dead.has(r), `deleted row in ${f.name} ${table} ${cp}: ${r}`).toBe(true)
        const liveSet = new Set(liveRows)
        for (const r of deadRows) expect(liveSet.has(r), `row in both grids: ${r}`).toBe(false)
      }),
      { numRuns: 100 },
    )
  }, 120000)
})

describe('opening, opened and no tables', () => {
  afterEach(() => {
    vi.doUnmock('../src/read')
  })

  it('shows #progress while the file opens and hides it after', async () => {
    await loadPage(0)
    const progress = elements.get('progress')!
    progress.hidden = true
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    const file = new File([sampleBytes], 'ghost-jackcess.mdb')
    const real = file.arrayBuffer.bind(file)
    file.arrayBuffer = async () => {
      await gate
      return real()
    }
    const input = elements.get('file')! as El & { files: File[] }
    input.files = [file]
    input.listeners.change!()
    expect(progress.hidden).toBe(false)
    release()
    await vi.waitFor(() => expect(elements.get('work')!.hidden).toBe(false))
    expect(progress.hidden).toBe(true)
  })

  it('announces the file name and the table count after open', async () => {
    await loadPage(0)
    elements.get('sample-deleted')!.click()
    await vi.waitFor(() => expect(elements.get('work')!.hidden).toBe(false))
    const n = openDatabase(new Uint8Array(sampleBytes)).tables.length
    expect(status()).toBe(`Opened ghost-jackcess.mdb. ${n} ${n === 1 ? 'table' : 'tables'}.`)
  })

  it('says the database has no tables and keeps export and open another', async () => {
    vi.doMock('../src/read', () => ({
      PASSWORD_NOTE: '',
      openDatabase: () => ({
        tables: [],
        codePageFromHeader: 1252,
        jet3: false,
        hasPassword: false,
        skippedLinked: 0,
        label: (n: string) => n,
        rows: () => [],
        ghosts: () => ({ deleted: 0, rows: [] }),
      }),
    }))
    await loadPage(0)
    elements.get('empty')!.hidden = true
    elements.get('sample-deleted')!.click()
    await vi.waitFor(() => expect(elements.get('work')!.hidden).toBe(false))
    expect(elements.get('empty')!.hidden).toBe(false)
    expect(elements.get('empty')!.textContent).toBe('This database has no tables.')
    expect(html).toMatch(/<p id="empty" hidden>This database has no tables\.<\/p>/)
    expect(status()).toBe('Opened ghost-jackcess.mdb. 0 tables.')
    for (const id of ['export', 'open-another']) {
      expect(elements.get(id)!.hidden, id).toBe(false)
      expect(elements.get(id)!.disabled, id).toBe(false)
    }
  })
})

import { DAMAGED, NOT_ACCESS } from '../src/read'

describe('errors and a steady status line', () => {
  it('marks #status.error with a glyph in the danger color and keeps #status one line tall', () => {
    const status = [...outside.matchAll(/^#status \{([^}]*)\}/gm)].map((m) => m[1]).join('')
    expect(status).toMatch(/min-height:\s*calc\(var\(--leading-body\) \* 1em\)/)
    expect(outside.match(/^#status\.error \{([^}]*)\}/m)?.[1] ?? '').toMatch(/color:\s*var\(--danger\)/)
    const before = outside.match(/^#status\.error::before \{([^}]*)\}/m)?.[1] ?? ''
    const contents = [...before.matchAll(/content:\s*('[^']+'|"[^"]+")/g)]
    expect(contents.length).toBeGreaterThan(0)
  })

  const open = async (bytes: Uint8Array<ArrayBuffer>, name: string) => {
    await loadPage(0)
    const classes = new Set<string>()
    elements.get('status')!.classList = {
      toggle: (c: string, on?: boolean) => void ((on ?? !classes.has(c)) ? classes.add(c) : classes.delete(c)),
      add: (c: string) => void classes.add(c),
      remove: (c: string) => void classes.delete(c),
    } as unknown as El['classList']
    const input = elements.get('file')! as El & { files: File[] }
    input.files = [new File([bytes], name)]
    input.listeners.change!()
    return classes
  }

  it('shows the not-Access message as an error and keeps #drop', async () => {
    const classes = await open(new TextEncoder().encode('just some text, not a database'), 'notes.mdb')
    await vi.waitFor(() => expect(status()).toBe(NOT_ACCESS))
    expect(classes.has('error')).toBe(true)
    expect(elements.get('drop')!.hidden).toBe(false)
  })

  it('shows the damaged message as an error and keeps #drop', async () => {
    const bytes = new Uint8Array(readFileSync('test/fixtures/damaged/3157.mdb'))
    const classes = await open(bytes, '3157.mdb')
    await vi.waitFor(() => expect(status()).toBe(DAMAGED))
    expect(classes.has('error')).toBe(true)
    expect(elements.get('drop')!.hidden).toBe(false)
  })
})

// Feature: redesign, Property 3: Every Fixed_Message appears unchanged
// **Validates: Requirements 10.6, 10.10, 5.4, 5.6, 5.7, 5.9, 5.10, 5.11**
describe('Feature: redesign, Property 3: Every Fixed_Message appears unchanged', () => {
  const read = (p: string) => readFileSync(p, 'utf8').replace(/\r\n/g, '\n')
  // The first three messages are constants in src/read.ts, which requirement 10.5 keeps byte for byte.
  const source = [read('src/main.ts'), read('index.html'), read('src/read.ts')].join('\n')
  const FIXED = [
    'This file is not an Access database.',
    'This Access database is damaged and cannot be read.',
    'This database has a password. It was read without it.',
    '`Only the first ${MAX_ROWS} of ${rows.length} rows are shown.`',
    "linked ${db.skippedLinked === 1 ? 'table was' : 'tables were'} left out.`",
    '`Code page preselected from the file header: ${',
    '.name}. Change it if the text looks wrong.`',
    "'The text in this file is already Unicode.'",
    '`Linked file: ${ole.link}`',
    '`OLE object (${value.length} bytes) `',
    '`${ghosts.rows.length} of ${ghosts.deleted} deleted rows can be read.`',
    '`Deleted rows: ${ghosts.rows.length} recovered`',
    "'Opening the file.'",
    "'Building the zip.'",
    "'Export finished.'",
    '`The export failed. ${messageOf(e)}`',
  ]
  const NEW = [
    'Try a sample file',
    'Try deleted rows',
    'Open another file',
    'Go to deleted rows',
    'This database has no tables.',
    'The sample file could not be loaded.',
    "`Opened ${file.name}. ${n} ${n === 1 ? 'table' : 'tables'}.`",
    'Open an old Access 97 .mdb file and get the data out. The file is read on your device and is never uploaded.',
  ]
  it('finds each Fixed_Message character for character', () => {
    fc.assert(
      fc.property(fc.constantFrom(...FIXED), (m) => {
        expect(source).toContain(m)
      }),
      { numRuns: 100 },
    )
  })
  it('finds each new string in source with no em dash or en dash', () => {
    fc.assert(
      fc.property(fc.constantFrom(...NEW), (m) => {
        expect(source).toContain(m)
        expect(m).not.toMatch(/[\u2013\u2014]/)
      }),
      { numRuns: 100 },
    )
  })
})
// Task 10: motion stays short, token-driven, and off under reduced motion.
describe('Motion', () => {
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const rules = [...src.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
    selector: m[1].trim(),
    body: m[2],
  }))
  const root = rules.find((r) => r.selector === ':root')!.body
  const ms = (name: string) => Number(new RegExp(`${name}:\\s*(\\d+)ms;`).exec(root)![1])
  const motion = (r: { body: string }) =>
    [...r.body.matchAll(/(?:^|;)\s*(transition|animation)\s*:([^;]+)/g)].map((m) => m[2].trim())

  it('uses a 150 to 250 ms motion token in every transition and animation outside :root', () => {
    const used = rules.filter((r) => r.selector !== ':root').flatMap((r) => motion(r).map((v) => ({ r, v })))
    expect(used.length).toBeGreaterThan(4)
    for (const { r, v } of used) {
      if (/^none\b/.test(v)) continue
      const tokens = [...v.matchAll(/var\((--motion(?:-min|-max)?)\)/g)].map((m) => m[1])
      expect(tokens.length, `${r.selector}: ${v}`).toBeGreaterThan(0)
      for (const t of tokens) {
        expect(ms(t)).toBeGreaterThanOrEqual(150)
        expect(ms(t)).toBeLessThanOrEqual(250)
      }
      expect(v, `${r.selector} has a literal duration`).not.toMatch(/\b\d+(\.\d+)?m?s\b/)
    }
  })

  it('covers drop, work, export, grid, ghost grid, and progress', () => {
    const animated = rules.filter((r) => motion(r).length > 0).map((r) => r.selector)
    for (const id of ['#drop', '#work', '#export', '#grid', '#ghost-grid', '#progress']) {
      expect(animated.some((s) => s.startsWith(id)), id).toBe(true)
    }
  })

  it('loops only in the #progress rule', () => {
    const looping = rules.filter((r) => /\binfinite\b/.test(r.body)).map((r) => r.selector)
    expect(looping).toEqual(['#progress::before'])
  })

  it('turns off transitions and animations for all elements under reduced motion', () => {
    const block = /@media \(prefers-reduced-motion: reduce\)\s*\{\s*\*,\s*\*::before,\s*\*::after\s*\{([^}]*)\}/.exec(src)
    expect(block).not.toBeNull()
    expect(block![1]).toMatch(/transition:\s*none/)
    expect(block![1]).toMatch(/animation:\s*none/)
  })
})
// Task 11: small and wide screens.
describe('Responsive layout', () => {
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const rules = [...src.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
    selector: m[1].replace(/^[\s\S]*\{/, '').trim(),
    body: m[2],
  }))
  const bodyOf = (sel: string) =>
    rules.filter((r) => r.selector.split(',').map((s) => s.trim()).includes(sel)).map((r) => r.body).join(';')
  const px = (v: string) => {
    const m = /^(\d+(?:\.\d+)?)(px|rem|em)$/.exec(v.trim())
    if (!m) return 0
    return Number(m[1]) * (m[2] === 'px' ? 1 : 16)
  }
  it('sets no fixed width or min-width above 320px outside the grid table', () => {
    for (const r of rules) {
      if (/\btable\b/.test(r.selector)) continue
      for (const m of r.body.matchAll(/(?:^|;)\s*(width|min-width)\s*:([^;]+)/g)) {
        expect(px(m[2]), `${r.selector} ${m[1]}: ${m[2].trim()}`).toBeLessThanOrEqual(320)
      }
    }
  })
  it('lets #grid and #ghost-grid scroll in their own box', () => {
    expect(bodyOf('#grid')).toMatch(/overflow:\s*auto/)
    expect(bodyOf('#ghost-grid')).toMatch(/overflow:\s*auto/)
  })
  it('wraps the file bar', () => {
    expect(bodyOf('#file-bar')).toMatch(/flex-wrap:\s*wrap/)
  })
})
// Task 13: the redesign adds no dependency, leaves the reader and the export alone, and loads nothing from outside.
import { createHash } from 'node:crypto'

describe('Limits', () => {
  // Recorded when the redesign started. A change here needs a reason outside the redesign.
  const DEPENDENCIES = { buffer: '6.0.3', fflate: '0.8.3', 'mdb-reader': '3.2.0', 'sql.js': '1.15.2' }
  const DEV_DEPENDENCIES = {
    '@types/node': '26.6.6',
    '@types/sql.js': '1.4.11',
    'fast-check': '4.10.2',
    typescript: '7.0.2',
    vite: '8.3.7',
    vitest: '5.1.0',
  }
  // SHA-256 of the raw file bytes, recorded when the redesign started (requirement 10.5).
  const HASHES: Record<string, string> = {
    'src/read.ts': 'e30b1e69a3623480de613b3db2ec21649878b0d57d6e894716c27c434d301afe',
    'src/export.ts': '02470ef665628bda283ca4f76eb6519fca4251a374c5527defa90d3670924990',
  }

  it('keeps the dependency lists unchanged', () => {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
    expect(pkg.dependencies).toEqual(DEPENDENCIES)
    expect(pkg.devDependencies).toEqual(DEV_DEPENDENCIES)
  })

  // A Windows checkout can turn LF into CRLF, which is no change to the code.
  it('keeps src/read.ts and src/export.ts byte for byte', () => {
    for (const [path, hash] of Object.entries(HASHES)) {
      const text = readFileSync(path, 'utf8').replaceAll('\r\n', '\n')
      expect(createHash('sha256').update(text).digest('hex'), path).toBe(hash)
    }
  })

  it('references no outside address and no font file in index.html or src/style.css', () => {
    for (const path of ['index.html', 'src/style.css']) {
      // The SVG namespace is an identifier, not a request, so it is allowed if an inline SVG uses it.
      const text = readFileSync(path, 'utf8').replaceAll('http://www.w3.org/2000/svg', '')
      expect(text, path).not.toMatch(/https?:/i)
      expect(text, path).not.toMatch(/\.(woff2?|ttf|otf)\b/i)
    }
  })

  describe('no request after start', () => {
    afterEach(() => {
      vi.doUnmock('sql.js')
      vi.doUnmock('../src/codepage')
      vi.restoreAllMocks()
    })

    it('makes no fetch call for the sample, a file, a table, a code page or an export', async () => {
      const real = (await vi.importActual<typeof import('sql.js')>('sql.js')).default
      const SQL = await real()
      vi.doMock('sql.js', () => ({ default: () => Promise.resolve(SQL) }))
      vi.doMock('../src/codepage', () => vi.importActual('../src/codepage'))
      await loadPage(0)
      await (await import('../src/codepage')).loadAllTables()
      await new Promise((r) => setTimeout(r, 0))
      const atStart = fetched.length
      expect(atStart).toBe(2)

      vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test')
      vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})

      elements.get('sample')!.click()
      await vi.waitFor(() => expect(elements.get('file-name')!.textContent).toBe('golpar-1998.mdb'))
      elements.get('sample-deleted')!.click()
      await vi.waitFor(() => expect(elements.get('file-name')!.textContent).toBe('ghost-jackcess.mdb'))

      const bytes = readFileSync('test/fixtures/hard-names.mdb')
      const input = elements.get('file')! as El & { files: File[] }
      input.files = [new File([bytes], 'hard-names.mdb')]
      input.listeners.change!()
      await vi.waitFor(() => expect(elements.get('file-name')!.textContent).toBe('hard-names.mdb'))

      const buttons = elements.get('tables')!.all('button')
      buttons[buttons.length - 1].click()

      const select = elements.get('codepage')!
      select.value = '1250'
      await select.listeners.change!()

      let clicked = 0
      const realCreate = document.createElement
      vi.stubGlobal('document', {
        ...document,
        createElement: (tag: string) => {
          const el = realCreate(tag) as unknown as El
          if (tag === 'a') el.click = () => void clicked++
          return el
        },
      })
      await elements.get('export')!.listeners.click!()
      expect(status()).toBe('Export finished.')
      expect(clicked).toBe(1)
      expect(fetched).toHaveLength(atStart)
    }, 30000)
  })
})

describe('theme switch', () => {
  it('applies the dark tokens under [data-theme="dark"] and keeps the media query off [data-theme="light"]', () => {
    expect(forcedDarkMatch).not.toBeNull()
    const forced = props(forcedDarkMatch![1])
    for (const [k, v] of Object.entries(DARK)) expect(forced.get(k)?.toLowerCase(), k).toBe(v.toLowerCase())
    expect(forcedDarkMatch![1]).toMatch(/color-scheme:\s*dark;/)
    expect(darkMatch).not.toBeNull()
    expect(dark).toMatch(/color-scheme:\s*dark;/)
    expect(light).toMatch(/color-scheme:\s*light;/)
  })

  it('reads the stored choice and sets dataset.theme from the control', async () => {
    const store = new Map([['theme', 'dark']])
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    })
    await loadPage(0)
    expect(docRoot.dataset.theme).toBe('dark')
    expect((elements.get('theme-dark') as El & { checked?: boolean }).checked).toBe(true)
    expect((elements.get('theme-system') as El & { checked?: boolean }).checked).toBe(false)
    elements.get('theme-light')!.listeners.change!()
    expect(docRoot.dataset.theme).toBe('light')
    expect(store.get('theme')).toBe('light')
    elements.get('theme-system')!.listeners.change!()
    expect('theme' in docRoot.dataset).toBe(false)
    expect(store.has('theme')).toBe(false)
  })

  it('still applies the choice when storage is blocked', async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
      removeItem: () => {
        throw new Error('blocked')
      },
    })
    await loadPage(0)
    expect('theme' in docRoot.dataset).toBe(false)
    elements.get('theme-dark')!.listeners.change!()
    expect(docRoot.dataset.theme).toBe('dark')
  })

  it('gives the theme fieldset an accessible name and labels each choice', () => {
    expect(html).toMatch(/<fieldset id="theme"[^>]*>\s*<legend class="visually-hidden">Theme<\/legend>/)
    for (const [id, text] of [['system', 'System'], ['light', 'Light'], ['dark', 'Dark']]) {
      expect(html).toMatch(new RegExp(`<input id="theme-${id}" type="radio" name="theme"`))
      expect(html).toMatch(new RegExp(`<label for="theme-${id}">${text}</label>`))
    }
    expect(html).toMatch(/<input id="theme-system"[^>]*\bchecked\b/)
  })
})

describe('start screen left edge', () => {
  it('left-aligns #drop and .actions like the title and intro', () => {
    expect(outside.match(/^#drop \{([^}]*)\}/m)?.[1] ?? '').toMatch(/margin:\s*0 0 var\(--space-4\);/)
    expect(outside.match(/^\.actions \{([^}]*)\}/m)?.[1] ?? '').toMatch(/margin:\s*0;/)
  })
})
