#!/usr/bin/env node
// Generates the README hero illustrations. One copy deck per language and one
// palette per GitHub theme keep the eight self-contained SVGs in sync.
//
//   node scripts/hero.mjs          write docs/assets/hero-*.svg
//   node scripts/hero.mjs --check  exit 1 if any committed SVG is stale

import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DEFAULT_OUT = path.join(root, 'docs', 'assets')

export const HERO_VARIANTS = Object.freeze([
  'en-light', 'en-dark', 'en-light-mobile', 'en-dark-mobile',
  'zh-light', 'zh-dark', 'zh-light-mobile', 'zh-dark-mobile',
])

const COPY = {
  en: {
    eyebrow: 'YOUR TEAM, BEHIND ONE CONVERSATION',
    wordmark: 'dsh-mas',
    you: 'You', youSub: 'one window',
    chat: 'one conversation',
    strategist: 'Strategist', strategistSub: 'your planner & only contact',
    approve: 'You approve the start', approveSub: 'you see the full plan first',
    supervisor: 'Supervisor', supervisorSub: 'coordinates the work',
    workers: 'Workers', workersSub: 'each keeps their own memory',
    reviewer: 'Reviewer', reviewerSub: 'did not write the change',
    reviewFor: 'change for review',
    record: 'GITHUB · THE RECORD',
    issue: 'Issue', issueSub: 'scope and its owner',
    pull: 'Pull request', pullSub: 'change · checks · review',
    merge: 'Merge', mergeSub: 'the exact version reviewed',
    accept: 'You accept', acceptSub: 'tell the Strategist', acceptSubLong: 'the result returns through the Strategist',
    via: 'the result returns through the Strategist',
    title: 'dsh-mas: one conversation, a team, and a record',
    desc: 'A flow through one stage. You and the Strategist talk both ways in one window. You approve the start after seeing the full plan. Only then does the Strategist start one Supervisor, who coordinates the work and brings in Workers, each keeping their own memory. A Worker sends a change for review to a Reviewer who did not write it. GitHub records the Issue, the pull request and the merge of the exact reviewed version. The result returns through the Strategist, and you accept it.',
  },
  zh: {
    eyebrow: '一支团队，就在一场对话背后',
    wordmark: 'dsh-mas',
    you: '你', youSub: '只找一个入口',
    chat: '一场对话',
    strategist: '军师', strategistSub: '你的规划者，也是唯一对接人',
    approve: '你批准，才开始', approveSub: '完整计划先给你看',
    supervisor: '督导', supervisorSub: 'Supervisor · 统筹团队与评审',
    workers: 'Workers', workersSub: '各有分工，各自记住自己的事',
    reviewer: '评审者', reviewerSub: '没写这份改动',
    reviewFor: '提交评审',
    record: 'GITHUB · 留下的记录',
    issue: 'Issue', issueSub: '范围与唯一负责人',
    pull: 'Pull request', pullSub: '改动 · 检查 · 评审',
    merge: '合并', mergeSub: '就是评审过的那个版本',
    accept: '你来验收', acceptSub: '满意后告诉军师', acceptSubLong: '结果经军师回到你这里',
    via: '结果经军师回到你这里',
    title: 'dsh-mas：一场对话，一支团队，每一步都有记录',
    desc: '一个阶段的流程。你和军师在同一场对话里双向商量。你先看到完整计划，再批准开工。之后军师才启动一名督导；督导统筹工作，请来各有分工、各自记住自己那部分工作的 Worker。Worker 把改动交评审，由没写这份改动的人独立检查。GitHub 留下 Issue、Pull request，以及合并已审确切版本的记录。结果经军师回到你这里，最后由你验收。',
  },
}

export const THEMES = {
  light: {
    bg: '#FAF6EC', panel: '#EAF1E8', panelStroke: '#C8D9CD',
    card: '#FFFDF8', cardStroke: '#B9CDBF', ink: '#17261F', muted: '#50665A',
    sage: '#4E7564', sageLight: '#D9E7DC', line: '#93AD9E',
    amber: '#B47731', amberText: '#87551A', amberSoft: '#F7E7CC', amberStroke: '#D2A05C', amberInk: '#38260F',
    warm: '#FFF8EA', warmStroke: '#DABB8B',
    recordBg: '#1E3028', recordInk: '#F8F2E4', recordMuted: '#B7C9BC', recordLine: '#3E5B4E',
    recordCard: '#273E33', recordIcon: '#E3EFE5', shadow: '#1B2B22',
  },
  dark: {
    bg: '#0F1612', panel: '#16241D', panelStroke: '#2C4337',
    card: '#1B2D24', cardStroke: '#3A5747', ink: '#F2ECDD', muted: '#A9BBAE',
    sage: '#96BEA7', sageLight: '#21392D', line: '#587A68',
    amber: '#E4A75C', amberText: '#E4A75C', amberSoft: '#382B19', amberStroke: '#876236', amberInk: '#F6E9D3',
    warm: '#2A2419', warmStroke: '#6C5737',
    recordBg: '#E8F0E6', recordInk: '#18261F', recordMuted: '#4F6558', recordLine: '#BCCFC1',
    recordCard: '#F8FBF6', recordIcon: '#1F3A2E', shadow: '#000000',
  },
}

const sans = "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Helvetica Neue', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Noto Sans CJK SC', sans-serif"
const display = "'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, 'Songti SC', 'STSong', 'Noto Serif CJK SC', 'Source Han Serif SC', serif"

const esc = value => String(value)
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')

function text(x, y, value, options = {}) {
  const {
    size = 18, weight = 400, fill = '#000', anchor = 'start', family = 'sans',
    spacing = 0, opacity = 1, extra = '',
  } = options
  const letter = spacing ? ` letter-spacing="${spacing}"` : ''
  const op = opacity === 1 ? '' : ` opacity="${opacity}"`
  return `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}" font-family="${family === 'display' ? display : sans}"${letter}${op}${extra}>${esc(value)}</text>`
}

const SHAPES = {
  user: '<circle cx="24" cy="16" r="6.6"/><path d="M10.7 39c1.7-8 7-12.2 13.3-12.2S35.6 31 37.3 39"/>',
  chat: '<path d="M8 9h27a5 5 0 0 1 5 5v12a5 5 0 0 1-5 5H21l-8 7v-7h-5a5 5 0 0 1-5-5V14a5 5 0 0 1 5-5Z"/><circle cx="15.5" cy="20" r="1.7" fill="currentColor" stroke="none"/><circle cx="24" cy="20" r="1.7" fill="currentColor" stroke="none"/><circle cx="32.5" cy="20" r="1.7" fill="currentColor" stroke="none"/>',
  check: '<circle cx="24" cy="24" r="17"/><path d="m15.5 24.4 6.1 6.1 11.4-12.4"/>',
  hierarchy: '<circle cx="24" cy="9.5" r="4"/><circle cx="9.5" cy="38" r="4"/><circle cx="38.5" cy="38" r="4"/><path d="M24 13.5v9M24 22.5H9.5v11.5M24 22.5h14.5v11.5"/>',
  contexts: '<rect x="17" y="6" width="24" height="29" rx="5"/><rect x="11.5" y="11.5" width="24" height="29" rx="5"/><rect x="6" y="17" width="24" height="29" rx="5"/><path d="M12 26h11M12 32h11M12 38h7"/>',
  eye: '<path d="M5 24c6-8.8 12-13 19-13s13 4.2 19 13c-6 8.8-12 13-19 13S11 32.8 5 24Z"/><circle cx="24" cy="24" r="6"/><path d="m21 24 2.2 2.2 4.2-4.7" stroke-width="2"/>',
  issue: '<circle cx="24" cy="24" r="16"/><circle cx="24" cy="24" r="4.5" fill="currentColor" stroke="none"/>',
  pull: '<circle cx="12" cy="10" r="3.5"/><circle cx="12" cy="38" r="3.5"/><circle cx="36" cy="30" r="3.5"/><path d="M12 13.5v21M24 10h6a6 6 0 0 1 6 6v10.5"/>',
  merge: '<circle cx="12" cy="10" r="3.5"/><circle cx="12" cy="38" r="3.5"/><circle cx="36" cy="24" r="3.5"/><path d="M12 13.5c0 12 8 14 20 14M12 38c0-11 8-14 20-14"/>',
}

function glyph(kind, color, box) {
  const { x, y, size } = box
  return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 48 48" fill="none" stroke="${color}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" color="${color}">${SHAPES[kind]}</svg>`
}

function tile(x, y, size, kind, theme) {
  const pad = size * 0.235
  return `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${size * 0.3}" fill="${theme.sageLight}"/>${glyph(kind, theme.sage, { x: x + pad, y: y + pad, size: size - pad * 2 })}`
}

function defs(theme) {
  const marker = (id, color) => `<marker id="${id}" viewBox="0 0 10 10" refX="8.4" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse"><path d="M1.2 1.2 8.8 5 1.2 8.8Z" fill="${color}"/></marker>`
  return `<defs>
    <filter id="soft" x="-12%" y="-25%" width="124%" height="160%" color-interpolation-filters="sRGB"><feDropShadow dx="0" dy="5" stdDeviation="9" flood-color="${theme.shadow}" flood-opacity="0.07"/></filter>
    ${marker('arrowSage', theme.sage)}
    ${marker('arrowLine', theme.line)}
    ${marker('arrowAmber', theme.amber)}
  </defs>`
}

function wrapSvg({ width, height, copy, theme, body }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="hero-title hero-desc">
<title id="hero-title">${esc(copy.title)}</title>
<desc id="hero-desc">${esc(copy.desc)}</desc>
${defs(theme)}
<rect width="${width}" height="${height}" fill="${theme.bg}"/>
${body}
</svg>
`
}

function humanCard({ x, y, w = 232, h = 112, icon, title, sub, theme, titleSize = 28, subSize = 18.5 }) {
  const cy = y + h / 2
  return `<g filter="url(#soft)">
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="22" fill="${theme.warm}" stroke="${theme.warmStroke}" stroke-width="1.6"/>
    <circle cx="${x + 36}" cy="${cy}" r="21" fill="${theme.amberSoft}" stroke="${theme.amber}" stroke-width="1.5"/>
    ${glyph(icon, theme.amberInk, { x: x + 24, y: cy - 12, size: 24 })}
    ${text(x + 68, cy - 6, title, { size: titleSize, weight: 600, fill: theme.ink, family: 'display' })}
    ${text(x + 68, cy + 20, sub, { size: subSize, fill: theme.muted })}
  </g>`
}

function roleCard({ x, y, w, h, icon, title, sub, theme, titleSize = 35, subSize = 19 }) {
  const cy = y + h / 2
  return `<g filter="url(#soft)">
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="22" fill="${theme.card}" stroke="${theme.cardStroke}" stroke-width="1.6"/>
    ${tile(x + 22, cy - 26, 52, icon, theme)}
    ${text(x + 90, cy - 3, title, { size: titleSize, weight: 600, fill: theme.ink, family: 'display' })}
    ${text(x + 90, cy + 23, sub, { size: subSize, fill: theme.muted })}
  </g>`
}

function wideCard({ x, y, w, h, icon, title, sub, theme, titleSize = 35, subSize = 24 }) {
  const cy = y + h / 2
  return `<g filter="url(#soft)">
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="22" fill="${theme.card}" stroke="${theme.cardStroke}" stroke-width="1.6"/>
    ${tile(x + 22, cy - 26, 52, icon, theme)}
    ${text(x + 90, cy - 3, title, { size: titleSize, weight: 600, fill: theme.ink, family: 'display' })}
    ${text(x + 90, cy + 27, sub, { size: subSize, fill: theme.muted })}
  </g>`
}

function approvalCard({ x, y, w, h, copy, theme, small = false }) {
  const cy = y + h / 2
  const tileSize = small ? 46 : 52
  const iconX = x + (small ? 22 : 24)
  return `<g filter="url(#soft)">
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${small ? 20 : 22}" fill="${theme.amberSoft}" stroke="${theme.amberStroke}" stroke-width="2"/>
    <circle cx="${iconX + tileSize / 2}" cy="${cy}" r="${small ? 23 : 27}" fill="${theme.amber}" opacity="0.16"/>
    ${glyph('check', theme.amber, { x: iconX + (small ? 9 : 11), y: cy - (small ? 14 : 16), size: small ? 28 : 32 })}
    ${text(x + (small ? 82 : 90), cy - 3, copy.approve, { size: small ? 30 : 28, weight: 600, fill: theme.ink, family: 'display' })}
    ${text(x + (small ? 82 : 90), cy + 25, copy.approveSub, { size: small ? 23 : 18.5, fill: theme.muted })}
  </g>`
}

function evidenceItem({ x, y, icon, title, sub, theme, small = false, record = true }) {
  const c = record ? theme : theme
  const titleSize = small ? 29 : 25
  const subSize = small ? 22 : 17
  return `${glyph(icon, c.recordIcon, { x, y: y - (small ? 22 : 19), size: small ? 42 : 36 })}
    ${text(x + (small ? 58 : 50), y, title, { size: titleSize, weight: 600, fill: c.recordInk, family: 'display' })}
    ${text(x + (small ? 58 : 50), y + (small ? 29 : 24), sub, { size: subSize, fill: c.recordMuted })}`
}

function desktop(copy, theme) {
  const W = 1280
  const H = 838
  const parts = []
  parts.push(text(56, 54, copy.eyebrow, { size: 14, weight: 600, fill: theme.muted, spacing: 2.1 }))
  parts.push(text(1224, 56, copy.wordmark, { size: 25, weight: 600, fill: theme.ink, family: 'display', anchor: 'end' }))

  // cool team lane
  parts.push(`<rect x="288" y="86" width="952" height="520" rx="32" fill="${theme.panel}" stroke="${theme.panelStroke}" stroke-width="1.2"/>`)

  // warm human rail: You ↔ Strategist and final acceptance
  parts.push(humanCard({ x: 32, y: 114, w: 210, h: 112, icon: 'user', title: copy.you, sub: copy.youSub, theme }))
  // two opposing arrowheads: one conversation, in both directions
  parts.push(`<path d="M242 160 H316" fill="none" stroke="${theme.sage}" stroke-width="2.2" marker-end="url(#arrowSage)"/>`)
  parts.push(`<path d="M316 180 H242" fill="none" stroke="${theme.sage}" stroke-width="2.2" marker-end="url(#arrowSage)"/>`)
  parts.push(`<circle cx="279" cy="170" r="16" fill="${theme.bg}" stroke="${theme.cardStroke}" stroke-width="1.5"/>`)
  parts.push(glyph('chat', theme.sage, { x: 267, y: 158, size: 24 }))

  parts.push(roleCard({ x: 316, y: 114, w: 348, h: 112, icon: 'chat', title: copy.strategist, sub: copy.strategistSub, theme, titleSize: 35, subSize: 19 }))
  parts.push(`<line x1="664" y1="170" x2="700" y2="170" stroke="${theme.sage}" stroke-width="2.2" marker-end="url(#arrowSage)"/>`)
  parts.push(approvalCard({ x: 700, y: 114, w: 384, h: 112, copy, theme }))
  parts.push(`<line x1="892" y1="226" x2="892" y2="270" stroke="${theme.sage}" stroke-width="2.2" marker-end="url(#arrowSage)"/>`)
  parts.push(roleCard({ x: 708, y: 270, w: 368, h: 112, icon: 'hierarchy', title: copy.supervisor, sub: copy.supervisorSub, theme, titleSize: 35, subSize: 19 }))

  // Supervisor → Workers + Reviewer
  parts.push(`<path d="M892 382 V408 H488 V430" fill="none" stroke="${theme.sage}" stroke-width="2.2" stroke-linejoin="round" marker-end="url(#arrowSage)"/>`)
  parts.push(`<path d="M892 408 H1062 V430" fill="none" stroke="${theme.sage}" stroke-width="2.2" stroke-linejoin="round" marker-end="url(#arrowSage)"/>`)
  parts.push(roleCard({ x: 316, y: 430, w: 344, h: 144, icon: 'contexts', title: copy.workers, sub: copy.workersSub, theme, titleSize: 35, subSize: 19 }))
  parts.push(roleCard({ x: 912, y: 430, w: 300, h: 144, icon: 'eye', title: copy.reviewer, sub: copy.reviewerSub, theme, titleSize: 35, subSize: 19 }))
  parts.push(`<line x1="660" y1="502" x2="912" y2="502" stroke="${theme.line}" stroke-width="2.2" marker-end="url(#arrowLine)"/>`)
  parts.push(`<rect x="736" y="467" width="100" height="26" rx="13" fill="${theme.panel}"/>`)
  parts.push(text(786, 485, copy.reviewFor, { size: 17, fill: theme.muted, anchor: 'middle' }))

  // the record strip
  parts.push(`<line x1="764" y1="606" x2="764" y2="632" stroke="${theme.sage}" stroke-width="2.2" marker-end="url(#arrowSage)"/>`)
  parts.push(`<rect x="288" y="632" width="952" height="138" rx="24" fill="${theme.recordBg}"/>`)
  parts.push(text(316, 660, copy.record, { size: 13, weight: 600, fill: theme.recordMuted, spacing: 1.9 }))
  parts.push(evidenceItem({ x: 316, y: 700, icon: 'issue', title: copy.issue, sub: copy.issueSub, theme }))
  parts.push(`<path d="M604 692h14m-5-5 5 5-5 5" fill="none" stroke="${theme.recordMuted}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`)
  parts.push(evidenceItem({ x: 630, y: 700, icon: 'pull', title: copy.pull, sub: copy.pullSub, theme }))
  parts.push(`<path d="M924 692h14m-5-5 5 5-5 5" fill="none" stroke="${theme.recordMuted}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`)
  parts.push(evidenceItem({ x: 950, y: 700, icon: 'merge', title: copy.merge, sub: copy.mergeSub, theme }))

  // final acceptance returns through the Strategist
  parts.push(humanCard({ x: 32, y: 632, w: 210, h: 112, icon: 'check', title: copy.accept, sub: copy.acceptSub, theme, titleSize: 27 }))
  parts.push(`<path d="M1083 770 V806 H148 V744" fill="none" stroke="${theme.amber}" stroke-width="2.4" stroke-linejoin="round" marker-end="url(#arrowAmber)"/>`)
  parts.push(text(600, 790, copy.via, { size: 17, fill: theme.amberText, anchor: 'middle' }))

  return wrapSvg({ width: W, height: H, copy, theme, body: parts.join('\n') })
}

function mobile(copy, theme) {
  const W = 600
  const H = 1190
  const cx = 300
  const side = 28
  const cardW = W - side * 2
  const parts = []
  parts.push(text(30, 42, copy.eyebrow, { size: 18, weight: 600, fill: theme.muted, spacing: 1.2 }))
  parts.push(text(570, 44, copy.wordmark, { size: 24, weight: 600, fill: theme.ink, family: 'display', anchor: 'end' }))

  const arrow = (y1, y2) => `<line x1="${cx}" y1="${y1}" x2="${cx}" y2="${y2}" stroke="${theme.sage}" stroke-width="2.4" marker-end="url(#arrowSage)"/>`

  parts.push(humanCard({ x: side, y: 68, w: cardW, h: 78, icon: 'user', title: copy.you, sub: copy.youSub, theme, titleSize: 31, subSize: 22 }))
  // a two-way handoff: down to the Strategist, and back to you
  parts.push(`<line x1="291" y1="148" x2="291" y2="180" stroke="${theme.sage}" stroke-width="2.4" marker-end="url(#arrowSage)"/>`)
  parts.push(`<line x1="309" y1="180" x2="309" y2="148" stroke="${theme.sage}" stroke-width="2.4" marker-end="url(#arrowSage)"/>`)
  parts.push(text(330, 171, copy.chat, { size: 21, fill: theme.muted }))
  parts.push(wideCard({ x: side, y: 180, w: cardW, h: 92, icon: 'chat', title: copy.strategist, sub: copy.strategistSub, theme, titleSize: 34, subSize: 22 }))
  parts.push(arrow(272, 298))
  parts.push(approvalCard({ x: side, y: 300, w: cardW, h: 92, copy, theme, small: true }))
  parts.push(arrow(392, 418))
  parts.push(wideCard({ x: side, y: 420, w: cardW, h: 92, icon: 'hierarchy', title: copy.supervisor, sub: copy.supervisorSub, theme, titleSize: 34, subSize: 22 }))
  parts.push(arrow(512, 540))
  parts.push(wideCard({ x: side, y: 542, w: cardW, h: 96, icon: 'contexts', title: copy.workers, sub: copy.workersSub, theme, titleSize: 34, subSize: 22 }))
  parts.push(arrow(638, 666))
  parts.push(text(cx + 18, 658, copy.reviewFor, { size: 21, fill: theme.muted }))
  parts.push(wideCard({ x: side, y: 668, w: cardW, h: 96, icon: 'eye', title: copy.reviewer, sub: copy.reviewerSub, theme, titleSize: 34, subSize: 22 }))
  parts.push(arrow(764, 796))

  // the record
  parts.push(`<rect x="${side}" y="798" width="${cardW}" height="238" rx="24" fill="${theme.recordBg}"/>`)
  parts.push(text(side + 24, 830, copy.record, { size: 18, weight: 600, fill: theme.recordMuted, spacing: 1.4 }))
  parts.push(`<path d="M70 850 V1018" stroke="${theme.recordLine}" stroke-width="2" stroke-dasharray="1 7" stroke-linecap="round" fill="none"/>`)
  parts.push(evidenceItem({ x: side + 22, y: 868, icon: 'issue', title: copy.issue, sub: copy.issueSub, theme, small: true }))
  parts.push(evidenceItem({ x: side + 22, y: 930, icon: 'pull', title: copy.pull, sub: copy.pullSub, theme, small: true }))
  parts.push(evidenceItem({ x: side + 22, y: 992, icon: 'merge', title: copy.merge, sub: copy.mergeSub, theme, small: true }))

  // acceptance, back through the Strategist
  parts.push(arrow(1036, 1066))
  parts.push(humanCard({ x: side, y: 1068, w: cardW, h: 82, icon: 'check', title: copy.accept, sub: copy.acceptSubLong, theme, titleSize: 31, subSize: 22 }))

  return wrapSvg({ width: W, height: H, copy, theme, body: parts.join('\n') })
}

export function renderHero(lang, themeName, layout = 'desktop') {
  if (!COPY[lang]) throw new Error(`unknown hero language: ${lang}`)
  if (!THEMES[themeName]) throw new Error(`unknown hero theme: ${themeName}`)
  return layout === 'mobile' ? mobile(COPY[lang], THEMES[themeName]) : desktop(COPY[lang], THEMES[themeName])
}

export function heroFilename(lang, themeName, layout = 'desktop') {
  return `hero-${lang}-${themeName}${layout === 'mobile' ? '-mobile' : ''}.svg`
}

async function main() {
  const check = process.argv.includes('--check')
  const outDir = DEFAULT_OUT
  const stale = []
  for (const variant of HERO_VARIANTS) {
    const [lang, themeName, rest] = variant.split('-')
    const layout = rest === 'mobile' ? 'mobile' : 'desktop'
    const filename = heroFilename(lang, themeName, layout)
    const target = path.join(outDir, filename)
    const svg = renderHero(lang, themeName, layout)
    if (check) {
      const actual = await readFile(target, 'utf8').catch(() => null)
      if (actual !== svg) stale.push(filename)
    } else {
      await writeFile(target, svg)
      console.log(`wrote docs/assets/${filename} (${Buffer.byteLength(svg)} bytes)`)
    }
  }
  if (check) {
    if (stale.length > 0) {
      console.error(`stale hero assets (run node scripts/hero.mjs): ${stale.join(', ')}`)
      process.exitCode = 1
      return
    }
    console.log(`hero assets are current (${HERO_VARIANTS.length} SVGs)`)
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main()
}
