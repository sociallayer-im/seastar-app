#!/usr/bin/env node
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import vm from 'node:vm'
import ts from 'typescript'

const require = createRequire(import.meta.url)
const filename = fileURLToPath(new URL('../src/components/client/TimezonePicker.tsx', import.meta.url))
const source = readFileSync(filename, 'utf8')
const compiled = ts.transpileModule(source + '\nexport {zones_formatted};\n', {
    compilerOptions: {module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX}
}).outputText

function loadPicker(rejectedZones, ErrorType = RangeError) {
    // Use a fresh Day.js instance so its timezone formatter cache cannot hide errors.
    for (const name of ['dayjs', 'dayjs/plugin/utc', 'dayjs/plugin/timezone']) {
        delete require.cache[require.resolve(name)]
    }
    const dayjs = require('dayjs')
    dayjs.extend(require('dayjs/plugin/utc'))
    dayjs.extend(require('dayjs/plugin/timezone'))
    const nativeFormatter = Intl.DateTimeFormat
    const attempted = new Set()
    Intl.DateTimeFormat = new Proxy(nativeFormatter, {
        construct(target, args) {
            const zone = args[1]?.timeZone
            attempted.add(zone)
            if (rejectedZones.has(zone)) throw new ErrorType('invalid time zone: ' + zone)
            return Reflect.construct(target, args)
        }
    })
    try {
        const exports = {}
        vm.runInNewContext(compiled, {
            exports,
            require(name) {
                if (name === '@/libs/dayjs') return {__esModule: true, default: dayjs}
                if (name === 'react' || name === 'react/jsx-runtime' ||
                    name.startsWith('@/components/shadcn/')) return {}
                throw new Error('Unexpected import: ' + name)
            },
            RangeError,
            Date
        }, {filename})
        return {...exports, attempted}
    } finally {
        Intl.DateTimeFormat = nativeFormatter
    }
}

const rejected = new Set(['CST6CDT', 'EST5EDT', 'MST7MDT', 'PST8PDT', 'America/Ciudad_Juarez'])
loadPicker(new Set(['CST6CDT']))
const restricted = loadPicker(rejected)
for (const zone of rejected) {
    assert(restricted.attempted.has(zone), 'Regression must exercise ' + zone)
    assert(!restricted.zones_formatted.some(option => option.value === zone))
}
for (const zone of ['UTC', 'Asia/Shanghai', 'America/Chicago', 'Europe/Zurich']) {
    assert(restricted.zones_formatted.some(option => option.value === zone), zone + ' must remain selectable')
}
assert(restricted.zones_formatted.every((option, index, list) =>
    Number.isFinite(option.offset) && (!index || list[index - 1].offset <= option.offset)
))
assert.equal(typeof restricted.default, 'function')
assert.throws(() => loadPicker(new Set(['UTC']), TypeError), TypeError)
const native = loadPicker(new Set())
assert(native.zones_formatted.length > 400)
console.log('PASS: picker module loads when Intl rejects legacy/newer zones; supported zones remain sorted and selectable.')
