// Keeps the dictionaries (src/lang/en.ts, zh.ts) small and in step.
// Run: pnpm i18n:check (also part of pnpm lint). Rules: docs/I18N_GUIDELINES.md
//
// Fails on:
//   - a key in one language and not the other
//   - a key nothing uses (a literal anywhere in src, or a family built at
//     runtime from a template literal such as `Notice ${action}`)
//   - a second key with the same English and Chinese as an existing one
//     (case ignored) — reuse the first instead
//   - a Chinese entry with no Chinese in it (an untranslated copy)
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {en} from '../src/lang/en.ts'
import {zh} from '../src/lang/zh.ts'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')

// Pairs that look alike on purpose, with why.
const SAME_TEXT_ALLOWED: string[][] = [
    ['Members', 'members'], // lowercase goes mid-sentence ("12 members")
    ['Times', 'times'],     // likewise
]
// Chinese entries that are meant to stay as they are.
const NO_CHINESE_ALLOWED = new Set([
    'Social Layer', 'Remember',             // product names
    'Profile tag: ai', 'Profile tag: web3', // AI, Web3
    'Link URL',                             // a placeholder: https://…
])

const enDict = en as Record<string, string>
const zhDict = zh as Record<string, string>
const errors: string[] = []
const fail = (rule: string, items: string[]) => {
    if (items.length) errors.push(`${rule} (${items.length}):\n` + items.map(i => `  ${i}`).join('\n'))
}

fail('only in en.ts', Object.keys(enDict).filter(k => !(k in zhDict)))
fail('only in zh.ts', Object.keys(zhDict).filter(k => !(k in enDict)))

const source: string[] = []
const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
        const file = path.join(dir, entry.name)
        if (entry.isDirectory()) walk(file)
        else if (/\.(tsx?|jsx?|mts)$/.test(entry.name)) source.push(fs.readFileSync(file, 'utf8'))
    }
}
for (const dir of ['src', 'packages']) {
    if (fs.existsSync(path.join(root, dir))) walk(path.join(root, dir))
}
// The dictionaries themselves don't count as a use.
const code = source.filter(text => !/^export const (en|zh)\b/m.test(text)).join('\n')
const families = [...new Set([...code.matchAll(/`([^`$\\]{3,})\$\{/g)].map(m => m[1]))]
const literal = (key: string) => [
    JSON.stringify(key),
    `'${key.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`,
    `'${key}'`,
    '`' + key + '`',
]
const used = (key: string) =>
    literal(key).some(form => code.includes(form)) || families.some(prefix => key.startsWith(prefix))
fail('unused', Object.keys(enDict).filter(k => !used(k)))

const allowed = new Set(SAME_TEXT_ALLOWED.map(pair => [...pair].sort().join('\u0000')))
const norm = (text: string) => text.toLowerCase().trim()
const seen = new Map<string, string>()
const dupes: string[] = []
for (const key of Object.keys(enDict)) {
    const text = norm(enDict[key]) + '\u0000' + norm(zhDict[key] ?? '')
    const first = seen.get(text)
    if (first === undefined) seen.set(text, key)
    else if (!allowed.has([first, key].sort().join('\u0000'))) dupes.push(`${JSON.stringify(key)} → reuse ${JSON.stringify(first)}`)
}
fail('same text as an existing key', dupes)

const CJK = /[　-鿿＀-￯]/
fail('Chinese entry without Chinese', Object.keys(zhDict)
    .filter(k => k !== '__lang' && !NO_CHINESE_ALLOWED.has(k) && /[a-z]{2,}/i.test(zhDict[k]) && !CJK.test(zhDict[k]))
    .map(k => `${JSON.stringify(k)}: ${JSON.stringify(zhDict[k])}`))

if (errors.length) {
    console.error(errors.join('\n\n'))
    console.error('\nsee docs/I18N_GUIDELINES.md')
    process.exit(1)
}
console.log(`i18n ok: ${Object.keys(enDict).length} keys`)
