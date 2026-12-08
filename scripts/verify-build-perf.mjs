#!/usr/bin/env node
// Post-build guard for the performance properties that silently regress
// (see docs/PERF_GUIDELINES.md). Run after `pnpm run build`:
//
//   node scripts/verify-build-perf.mjs [distDir]
//
// Checks:
//  1. Precompressed variants exist — vinext's prod server only serves
//     .br/.gz/.zst files that are already in dist/client; without
//     `--precompress` every JS/CSS goes out uncompressed (~4x bytes).
//  2. Google fonts are self-hosted — vinext parses the `next/font/google`
//     options statically; anything it can't parse (e.g. a comment inside the
//     options object) makes it fall back to fonts.googleapis.com, which is
//     blocked in mainland China.
//  3. Each dictionary is its own client chunk — en and zh must not end up
//     in the same file, or every page downloads both languages.
import {readdirSync, readFileSync, existsSync, statSync} from 'node:fs'
import {join} from 'node:path'

const dist = process.argv[2] || 'dist'
const failures = []

function walk(dir) {
    return readdirSync(dir, {withFileTypes: true}).flatMap(e =>
        e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)])
}

if (!existsSync(join(dist, 'client'))) {
    console.error(`no ${dist}/client — run the build first`)
    process.exit(1)
}
const client = walk(join(dist, 'client'))

// 1. precompressed variants for every sizable JS/CSS asset
const assets = client.filter(f => /\.(js|css)$/.test(f) && statSync(f).size > 4096)
const missing = assets.filter(f => !existsSync(f + '.br'))
if (assets.length === 0) failures.push('no JS/CSS assets found in dist/client')
if (missing.length) {
    failures.push(`${missing.length}/${assets.length} JS/CSS assets have no .br variant ` +
        `(is the build script still \`vinext build --precompress\`?) e.g. ${missing[0]}`)
}

// 2. fonts self-hosted
const fontsDir = join(dist, 'server', '_next', 'static')
const fontModules = existsSync(fontsDir)
    ? readdirSync(fontsDir).filter(f => /^fonts-.*\.js$/.test(f)).map(f => join(fontsDir, f))
    : []
const selfHosted = fontModules.some(f => readFileSync(f, 'utf8').includes('selfHostedCSS'))
if (!selfHosted) {
    failures.push('next/font/google is not self-hosted (no selfHostedCSS in dist/server/_next/static/fonts-*.js); ' +
        'check src/app/fonts.ts — options must be plain literals, no comments or variables inside the object')
}

// 3. dictionaries in separate chunks: one client-dictionary-en-*.js and one
//    client-dictionary-zh-*.js, and the English one carries no Chinese values
//    ("创建群组" is the zh value of "Create a Group").
const dictChunk = lang => client.find(f => new RegExp(`/client-dictionary-${lang}-[^/]*\\.js$`).test(f))
const enChunk = dictChunk('en'), zhChunk = dictChunk('zh')
if (!enChunk || !zhChunk) {
    failures.push('missing client-dictionary-en/zh chunks; keep the dictionaries in ' +
        'src/lang/client-dictionary-{en,zh}.ts (one "use client" module per language)')
} else if (readFileSync(enChunk, 'utf8').includes('创建群组')) {
    failures.push(`zh dictionary values found in ${enChunk}; never import both languages from one client module`)
}

if (failures.length) {
    for (const f of failures) console.error('✗ ' + f)
    process.exit(1)
}
console.log(`✓ ${assets.length} assets precompressed, fonts self-hosted, dictionaries split`)
