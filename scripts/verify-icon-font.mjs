// Fails when src/ uses a Unicons class that src/app/fonts/unicons-used.woff2
// doesn't contain. Fix: uv run --with fonttools --with brotli scripts/build-icon-font.py
import {readFileSync, readdirSync, statSync} from 'node:fs'
import {join, dirname} from 'node:path'
import {fileURLToPath} from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const src = join(root, 'src')
const built = new Set(JSON.parse(readFileSync(join(src, 'app/fonts/unicons-used.json'), 'utf8')))
const known = new Set([...readFileSync(join(src, 'styles/font_icons.css'), 'utf8').matchAll(/\.(uil-[a-z0-9-]+):before/g)].map(m => m[1]))

const used = new Set()
const walk = dir => {
    for (const name of readdirSync(dir)) {
        const path = join(dir, name)
        if (statSync(path).isDirectory()) walk(path)
        else if (/\.(tsx?|jsx?)$/.test(name)) for (const m of readFileSync(path, 'utf8').matchAll(/uil-[a-z0-9-]+/g)) used.add(m[0])
    }
}
walk(src)

const missing = [...used].filter(name => known.has(name) && !built.has(name)).sort()
if (missing.length) {
    console.error(`icon font is missing: ${missing.join(', ')}\nrun: uv run --with fonttools --with brotli scripts/build-icon-font.py`)
    process.exit(1)
}
console.log(`icon font ok: ${used.size} classes used, ${built.size} in the font`)
