import assert from 'node:assert/strict'
import { access, readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { HERO_VARIANTS, heroFilename, renderHero } from '../scripts/hero.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const HERO_BASE = 'https://raw.githubusercontent.com/Camel-Prince/dsh-mas/main/docs/assets/'

function headingSlug(text) {
  return text
    .trim()
    .toLowerCase()
    .replace(/<[^>]*>/g, '')
    .replace(/[`*_~]/g, '')
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
}

function anchorsOf(markdown) {
  const anchors = new Set()
  let fenced = false
  for (const line of markdown.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) {
      fenced = !fenced
      continue
    }
    if (fenced) continue
    const match = line.match(/^#{1,6}\s+(.+?)\s*#*\s*$/)
    if (match === null) continue
    let slug = headingSlug(match[1])
    let unique = slug
    let suffix = 1
    while (anchors.has(unique)) unique = `${slug}-${++suffix}`
    anchors.add(unique)
  }
  return anchors
}

function linksOf(markdown) {
  const links = []
  let fenced = false
  for (const line of markdown.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) {
      fenced = !fenced
      continue
    }
    if (fenced) continue
    for (const match of line.matchAll(/(!?)\[[^\]]*\]\(([^)]+)\)/g)) {
      let target = match[2].trim()
      if (target.startsWith('<') && target.endsWith('>')) target = target.slice(1, -1)
      if (match[1] === '!') continue
      links.push(target)
    }
  }
  return links
}

function decodeEntities(text) {
  return text
    .replaceAll('&amp;', '&').replaceAll('&lt;', '<').replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"').replaceAll('&#39;', "'")
}

async function markdownFiles(dir = root) {
  const entries = await readdir(dir, { withFileTypes: true })
  const files = []
  for (const entry of entries) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) files.push(...await markdownFiles(full))
    else if (entry.name.endsWith('.md')) files.push(full)
  }
  return files
}

async function publicTextFiles(dir = root) {
  const entries = await readdir(dir, { withFileTypes: true })
  const files = []
  for (const entry of entries) {
    if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'coverage') continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) files.push(...await publicTextFiles(full))
    else if (entry.name === '.gitignore' || entry.name === '.gitattributes' || /\.(md|mjs|js|json|ya?ml|svg|txt)$/.test(entry.name)) {
      files.push(full)
    }
  }
  return files
}

test('Markdown local file links and same-document anchors resolve', async () => {
  const files = await markdownFiles()
  assert.ok(files.length >= 10)
  const contents = new Map(await Promise.all(files.map(async file => [file, await readFile(file, 'utf8')])))
  const anchorCache = new Map()
  const anchorsFor = file => {
    if (!anchorCache.has(file)) anchorCache.set(file, anchorsOf(contents.get(file) ?? ''))
    return anchorCache.get(file)
  }

  for (const file of files) {
    for (const raw of linksOf(contents.get(file))) {
      if (/^[a-z][a-z0-9+.-]*:/i.test(raw) || raw.startsWith('//')) continue
      const [withoutFragment, ...fragmentParts] = raw.split('#')
      const fragment = fragmentParts.length > 0 ? decodeURIComponent(fragmentParts.join('#')) : null
      const target = withoutFragment.length === 0
        ? file
        : path.resolve(path.dirname(file), withoutFragment.split('?')[0])
      await access(target)
      if (target.endsWith('.md') && fragment !== null) {
        const targetContents = target === file
          ? contents.get(file)
          : await readFile(target, 'utf8')
        if (target !== file) {
          if (!anchorCache.has(target)) anchorCache.set(target, anchorsOf(targetContents))
        }
        assert.ok(anchorsFor(target).has(fragment), `${path.relative(root, file)}: missing anchor #${fragment} in ${path.relative(root, target)}`)
      }
    }
  }
})

test('both READMEs use their generated language-matched hero for light, dark and narrow views', async () => {
  for (const [file, language] of [['README.md', 'en'], ['README.zh-CN.md', 'zh']]) {
    const text = await readFile(path.join(root, file), 'utf8')
    const expected = [
      `${HERO_BASE}hero-${language}-light.svg`,
      `${HERO_BASE}hero-${language}-dark.svg`,
      `${HERO_BASE}hero-${language}-light-mobile.svg`,
      `${HERO_BASE}hero-${language}-dark-mobile.svg`,
    ]
    const referenced = [...text.matchAll(/(?:srcset|src)="([^"]+\.svg)"/g)].map(match => match[1])
    assert.deepEqual([...new Set(referenced)].sort(), expected.sort(), `${file}: hero references`)
    for (const url of expected) {
      const local = path.join(root, 'docs', 'assets', path.basename(new URL(url).pathname))
      await access(local)
    }
    assert.match(text, new RegExp(`media="\\(prefers-color-scheme: dark\\) and \\(max-width: 1100px\\)" srcset="${HERO_BASE}hero-${language}-dark-mobile\\.svg"`))
    assert.match(text, new RegExp(`media="\\(prefers-color-scheme: dark\\)" srcset="${HERO_BASE}hero-${language}-dark\\.svg"`))
    assert.match(text, new RegExp(`media="\\(max-width: 1100px\\)" srcset="${HERO_BASE}hero-${language}-light-mobile\\.svg"`))
    assert.match(text, new RegExp(`<img src="${HERO_BASE}hero-${language}-light\\.svg" alt="[^"]{80,}" width="100%">`))
    assert.doesNotMatch(text, /```mermaid/)
    assert.ok(text.split('\n').length <= 120, `${file}: homepage should stay short`)
    assert.ok(text.includes('docs/REFERENCE.md'), `${file}: detail store should be linked`)
  }
})

test('generated hero SVGs are current, self-contained and both languages are labelled', async () => {
  for (const variant of HERO_VARIANTS) {
    const [language, theme, layout = 'desktop'] = variant.split('-')
    const filename = heroFilename(language, theme, layout === 'mobile' ? 'mobile' : 'desktop')
    const svg = await readFile(path.join(root, 'docs', 'assets', filename), 'utf8')
    assert.equal(svg, renderHero(language, theme, layout === 'mobile' ? 'mobile' : 'desktop'), `${filename}: run node scripts/hero.mjs`)
    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 [0-9]+ [0-9]+" role="img"/)
    assert.match(svg, /<title id="hero-title">/)
    assert.match(svg, /<desc id="hero-desc">/)
    assert.match(svg, /<rect width="[0-9]+" height="[0-9]+" fill="#[0-9A-Fa-f]{6}"\/>/)
    assert.match(svg, language === 'en' ? /Strategist/ : /军师/)
    assert.doesNotMatch(svg, /<image\b/, `${filename}: must stay vector, not embed a raster`)
    assert.doesNotMatch(svg, /(?:xlink:)?href=["']/, `${filename}: must not load external resources`)
    const external = [...svg.matchAll(/https?:\/\/[^"' )<]+/g)].map(match => match[0])
      .filter(url => url !== 'http://www.w3.org/2000/svg')
    assert.deepEqual(external, [], `${filename}: external URLs are not allowed`)
  }
  const light = await readFile(path.join(root, 'docs', 'assets', 'hero-en-light.svg'), 'utf8')
  const dark = await readFile(path.join(root, 'docs', 'assets', 'hero-en-dark.svg'), 'utf8')
  const mobile = await readFile(path.join(root, 'docs', 'assets', 'hero-en-light-mobile.svg'), 'utf8')
  assert.notEqual(light, dark)
  assert.notEqual(light, mobile)

  for (const [file, language] of [['README.md', 'en'], ['README.zh-CN.md', 'zh']]) {
    const readme = await readFile(path.join(root, file), 'utf8')
    const alt = decodeEntities(readme.match(/<img [^>]*alt="([^"]+)"/)[1])
    const svg = await readFile(path.join(root, 'docs', 'assets', `hero-${language}-light.svg`), 'utf8')
    const desc = decodeEntities(svg.match(/<desc id="hero-desc">([^<]+)<\/desc>/)[1])
    assert.equal(alt, desc, `${file}: alt text must match the hero's generated description`)
  }
})

test('public text uses neutral namespaces and has no old-brand or private host paths', async () => {
  const reference = await readFile(path.join(root, 'docs', 'REFERENCE.md'), 'utf8')
  assert.match(reference, /dsh_mas_roster/)
  assert.match(reference, /dsh_mas_supers/)
  // Built from parts so this test's own pattern never matches during the scan.
  const oldBrand = new RegExp(['sym', 'bio'].join(''), 'i')
  for (const file of await publicTextFiles()) {
    const text = await readFile(file, 'utf8')
    assert.doesNotMatch(text, /\/(?:Users|home|private\/tmp|var\/folders)\//)
    assert.doesNotMatch(text, oldBrand, `${path.relative(root, file)}: old brand or private project reference`)
  }
})
