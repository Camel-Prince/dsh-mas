import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { access, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { test } from 'node:test'
import { HERO_VARIANTS } from '../scripts/hero.mjs'

const exec = promisify(execFile)
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const manifest = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'))

test('manifest is a standalone, publishable dsh-mas package', async () => {
  assert.equal(manifest.name, 'dsh-mas')
  assert.match(manifest.version, /^0\.2\.\d+$/)
  assert.notEqual(manifest.private, true)
  assert.equal(manifest.license, 'SEE LICENSE IN LICENSE')
  assert.equal(manifest.dependencies.zod, '4.6.6')
  assert.deepEqual(Object.keys(manifest.peerDependencies).sort(), [
    '@deepseek-ai/cordis',
    '@deepseek-ai/dsh-llm',
    '@deepseek-ai/dsh-storage-domain',
    '@deepseek-ai/dsh-tools',
  ])
  assert.equal(manifest.dsh.bundle.patch, './cordis.patch.yml')

  for (const required of [
    'LICENSE',
    'THIRD_PARTY_NOTICES.md',
    'licenses',
    'src',
    'locale',
    'icon.svg',
    'cordis.patch.yml',
    'README.md',
    'README.zh-CN.md',
    'docs',
    'examples',
  ]) {
    assert.ok(manifest.files.includes(required), `files whitelist must include ${required}`)
  }

  const staticExports = {
    '.': './src/index.js',
    './super-tools': './src/super-tools.js',
    './strategist-tools': './src/strategist-tools.js',
    './worker-tools': './src/worker-tools.js',
    './github-tools': './src/github-tools.js',
    './test-mock': './src/test-mock.js',
    './icon': './icon.svg',
    './package.json': './package.json',
  }
  for (const [subpath, target] of Object.entries(staticExports)) {
    assert.equal(manifest.exports[subpath], target)
    await access(path.join(root, target))
  }
  assert.equal(manifest.exports['./locale/*.json'], './locale/*.json')
  await access(path.join(root, 'locale/en.json'))
  await access(path.join(root, 'locale/zh.json'))
})

test('the service declares the neutral dsh_mas_* storage domains', async () => {
  const source = await readFile(path.join(root, 'src/index.js'), 'utf8')
  const domains = [...source.matchAll(/defineDomain\(\{\s*name:\s*'([^']+)'/g)].map(match => match[1])
  assert.deepEqual(domains, ['dsh_mas_roster', 'dsh_mas_supers'])
  assert.ok(domains.every(name => /^dsh_mas_[a-z]+$/.test(name)))
  assert.ok(source.includes('dsh_mas_roster'))
  assert.ok(source.includes('dsh_mas_supers'))
})

test('both READMEs document the version-matched tarball install and removal commands', async () => {
  const expectedTarball = `dsh-mas-${manifest.version}.tgz`
  for (const language of ['README.md', 'README.zh-CN.md']) {
    const readme = await readFile(path.join(root, language), 'utf8')
    // Join backslash-newline continuations before comparing the logical command.
    const shell = readme.replace(/\\\r?\n[ \t]*/g, '')
    assert.match(readme, /npm pack/)
    assert.ok(readme.includes('gh repo clone Camel-Prince/dsh-mas'))
    assert.ok(shell.includes(`dsh plugin --profile web add ./${expectedTarball}`))
    assert.ok(shell.includes('dsh plugin --profile web remove dsh-mas'))
    assert.ok(readme.includes('mas-strategist'))
    assert.ok(readme.includes('Approve and start'))
    assert.ok(readme.includes('Not now'))
  }
  const reference = await readFile(path.join(root, 'docs', 'REFERENCE.md'), 'utf8')
  assert.ok(reference.includes('mas_super_start'), 'the reference explains the approval-gated start tool')
})

test('npm pack contains runtime files and the license/notice set', async () => {
  const { stdout } = await exec('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 8 * 1024 * 1024,
  })
  const [pack] = JSON.parse(stdout)
  assert.equal(pack.name, manifest.name)
  assert.equal(pack.version, manifest.version)
  assert.equal(pack.filename, `dsh-mas-${manifest.version}.tgz`)
  const files = new Set(pack.files.map(entry => entry.path))

  for (const required of [
    'package.json',
    'README.md',
    'README.zh-CN.md',
    'LICENSE',
    'THIRD_PARTY_NOTICES.md',
    'licenses/zod.txt',
    'licenses/cordis.txt',
    'licenses/dsh-llm.txt',
    'licenses/dsh-storage-domain.txt',
    'licenses/dsh-tools.txt',
    'cordis.patch.yml',
    'icon.svg',
    'locale/en.json',
    'locale/zh.json',
    'src/index.js',
    'src/github-tools.js',
    'src/strategist-tools.js',
    'src/super-tools.js',
    'src/worker-tools.js',
    'docs/REFERENCE.md',
    ...HERO_VARIANTS.map(variant => `docs/assets/hero-${variant}.svg`),
  ]) {
    assert.ok(files.has(required), `packed tarball must contain ${required}`)
  }
  assert.ok([...files].some(file => file.startsWith('docs/templates/')))
  assert.ok(files.has('examples/project-AGENTS.md'))
  assert.ok([...files].every(file => !file.startsWith('test/')), 'test fixtures are not runtime package content')
})
