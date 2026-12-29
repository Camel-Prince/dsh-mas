import assert from 'node:assert/strict'
import { access, readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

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

test('public READMEs use neutral namespaces and no private host paths', async () => {
  for (const file of ['README.md', 'README.zh-CN.md']) {
    const text = await readFile(path.join(root, file), 'utf8')
    assert.match(text, /dsh_mas_roster/)
    assert.match(text, /dsh_mas_supers/)
  }
  for (const file of await publicTextFiles()) {
    const text = await readFile(file, 'utf8')
    assert.doesNotMatch(text, /\/(?:Users|home|private\/tmp|var\/folders)\//)
  }
})
