// Draws the figures of the README: node docs/figures.mjs
// Two languages and two themes, so they are generated instead of drawn by hand.
import fs from 'node:fs'

// From node bench/run.mjs heldout, tokens counted with o200k_base.
const TOKENS = { notes: 1000, all: 44377, brain: 402 }

const THEMES = {
  light: { ink: '#191919', soft: '#666666', line: '#d5d5d0', box: '#ffffff', page: '#f6f6f4', accent: '#257de0', wash: '#eaf3fd', rest: '#b9b9b3', on: '#ffffff' },
  dark: { ink: '#efefef', soft: '#9c9c9c', line: '#3d3d3d', box: '#191919', page: '#121212', accent: '#338ced', wash: '#14273b', rest: '#5c5c5c', on: '#ffffff' },
}
const TEXT = {
  tr: {
    number: n => n.toLocaleString('tr-TR'), web: 'web sohbetleri', start: 'yaklaşık 400 token', open: 'açık proje', closed: 'kapalı', shop: 'mağaza', clinic: 'klinik', game: 'oyun',
    ask: 'öneri: yalnız sen sorunca', flow: 'Her yapay zekâ aynı belleğe bağlanır. Yalnız içinde olduğun projenin notları okunur.',
    title: `${TOKENS.notes.toLocaleString('tr-TR')} notlu bir projede oturum başında okunan token`, all: 'Bütün notları yüklemek', brain: 'agent-brain',
  },
  en: {
    number: n => n.toLocaleString('en-US'), web: 'web chats', start: 'about 400 tokens', open: 'open project', closed: 'closed', shop: 'shop', clinic: 'clinic', game: 'game',
    ask: 'suggest: only when you ask', flow: 'Every AI connects to the same memory. Only the notes of the project you are in are read.',
    title: `Tokens read at the start of a session, project with ${TOKENS.notes.toLocaleString('en-US')} notes`, all: 'Loading all notes', brain: 'agent-brain',
  },
}

const svg = (w, h, label, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${label}" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif">\n${body.join('\n')}\n</svg>\n`
const text = (x, y, s, { size = 14, fill, weight = 400, anchor = 'start', mono } = {}) => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" font-weight="${weight}" text-anchor="${anchor}"${mono ? ' font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"' : ''}>${s}</text>`
const box = (x, y, w, h, { fill, stroke, r = 10, width = 1.25 }) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`

function overview(c, t) {
  const out = []
  const agents = ['Claude Code', 'Codex', 'Antigravity', 'Cursor, Gemini CLI…', `ChatGPT, DeepSeek`]
  const W = 860
  const H = 360
  const bx = 330 // the brain
  const by = 118
  const bw = 170
  const bh = 104
  agents.forEach((a, i) => {
    const y = 20 + i * 62
    const mid = y + 23
    out.push(`<path d="M214 ${mid} C 275 ${mid}, 270 ${by + bh / 2}, ${bx - 8} ${by + bh / 2}" fill="none" stroke="${c.line}" stroke-width="1.5"/>`)
    out.push(box(20, y, 194, 46, { fill: c.box, stroke: c.line }))
    if (i === 4) out.push(text(34, y + 20, a, { fill: c.ink, size: 14 }), text(34, y + 36, t.web, { fill: c.soft, size: 12 }))
    else out.push(text(34, y + 28, a, { fill: c.ink, size: 14 }))
  })
  const projects = [[t.shop, true], [t.clinic, false], [t.game, false]]
  const px = 610
  const dots = [[24, 44], [66, 30], [104, 52], [150, 36], [190, 54]]
  projects.forEach(([name, open], i) => {
    const y = 20 + i * 102
    const mid = y + 41
    if (open) out.push(`<path d="M${bx + bw} ${by + bh / 2} C ${bx + bw + 60} ${by + bh / 2}, ${px - 60} ${mid}, ${px - 8} ${mid}" fill="none" stroke="${c.accent}" stroke-width="2"/>`, `<circle cx="${px - 8}" cy="${mid}" r="4" fill="${c.accent}"/>`)
    out.push(box(px, y, 230, 82, { fill: open ? c.wash : c.box, stroke: open ? c.accent : c.line, width: open ? 1.75 : 1.25 }))
    out.push(text(px + 14, y + 22, name, { fill: open ? c.ink : c.soft, size: 14, weight: 600 }), text(px + 216, y + 22, open ? t.open : t.closed, { fill: c.soft, size: 12, anchor: 'end' }))
    const p = dots.map(([dx, dy]) => [px + 4 + dx, y + 8 + dy])
    out.push(...[[0, 1], [1, 2], [2, 3], [3, 4]].map(([a, b]) => `<path d="M${p[a]} L${p[b]}" stroke="${open ? c.accent : c.line}" stroke-width="1.25"/>`))
    out.push(...p.map(([x, dy]) => `<circle cx="${x}" cy="${dy}" r="5" fill="${open ? c.accent : c.rest}" stroke="${open ? c.wash : c.box}" stroke-width="2"/>`))
  })
  // The only way to other projects
  out.push(`<path d="M${bx + bw / 2} ${by + bh} C ${bx + bw / 2} ${by + bh + 70}, ${px - 90} ${255}, ${px - 8} ${255}" fill="none" stroke="${c.soft}" stroke-width="1.5" stroke-dasharray="5 5"/>`)
  out.push(text(px - 22, 283, t.ask, { fill: c.soft, size: 12.5, anchor: 'end' }))
  out.push(box(bx, by, bw, bh, { fill: c.accent, stroke: c.accent, r: 14 }))
  out.push(text(bx + bw / 2, by + 50, 'brain', { fill: c.on, size: 26, weight: 650, anchor: 'middle', mono: true }), text(bx + bw / 2, by + 76, t.start, { fill: c.on, size: 13, anchor: 'middle' }))
  return svg(W, H, t.flow, out)
}

function cost(c, t) {
  const W = 860
  const x = 210
  const full = 520
  const bar = (y, label, value, fill) => {
    const w = Math.max(6, value / TOKENS.all * full)
    const r = Math.min(4, w / 2)
    return [
      text(x - 14, y + 16, label, { fill: c.ink, size: 14, anchor: 'end' }),
      `<path d="M${x} ${y} H${(x + w - r).toFixed(1)} Q${(x + w).toFixed(1)} ${y} ${(x + w).toFixed(1)} ${y + r} V${y + 22 - r} Q${(x + w).toFixed(1)} ${y + 22} ${(x + w - r).toFixed(1)} ${y + 22} H${x} Z" fill="${fill}"/>`,
      text(x + w + 10, y + 16, t.number(value), { fill: c.ink, size: 14, weight: 600 }),
    ]
  }
  return svg(W, 150, `${t.title}: ${t.all} ${t.number(TOKENS.all)}, ${t.brain} ${t.number(TOKENS.brain)}`, [
    text(20, 28, t.title, { fill: c.ink, size: 15, weight: 600 }),
    `<path d="M${x} 50 V134" stroke="${c.line}" stroke-width="1"/>`,
    ...bar(58, t.all, TOKENS.all, c.rest),
    ...bar(98, t.brain, TOKENS.brain, c.accent),
  ])
}

for (const lang of ['tr', 'en']) {
  for (const [theme, c] of Object.entries(THEMES)) {
    fs.writeFileSync(new URL(`./overview-${lang}-${theme}.svg`, import.meta.url), overview(c, TEXT[lang]))
    fs.writeFileSync(new URL(`./cost-${lang}-${theme}.svg`, import.meta.url), cost(c, TEXT[lang]))
  }
}
