// Types and language negotiation only — deliberately no dictionary import.
//
// Client components receive `lang` as a prop, already resolved on the server,
// so the client bundle never needs a dictionary module. Anything that imports
// en.ts or zh.ts at runtime ends up in a client chunk that every page loads
// (≈48 KB each); the dictionaries themselves live behind `./server`.
import type {en} from './en'

export type Dictionary = typeof en

export const LANG_TYPES = ['en', 'zh'] as const
export type LangType = typeof LANG_TYPES[number]

export function getLangType(acceptLanguage: string | null, cookieLang?: string): LangType {
    const targetLang = cookieLang as LangType | undefined
    if (targetLang && LANG_TYPES.includes(targetLang)) {
        return targetLang
    }

    if (!acceptLanguage) return 'en'

    const targetLangFromHeader = acceptLanguage.split(',')[0]
    const findLang = LANG_TYPES.find(lang => targetLangFromHeader.includes(lang))

    return findLang || 'en'
}

/** Which language a dictionary is, from the `__lang` entry each one carries. */
export function langTypeOf(lang: Dictionary): LangType {
    return lang.__lang === 'zh' ? 'zh' : 'en'
}

/**
 * A dictionary entry with its `{name}` placeholders filled in:
 * `fill(lang['Send to {n} people'], {n: total})`. Every occurrence is
 * replaced; a placeholder with no value is left as it is.
 */
export function fill(template: string, values: Record<string, string | number>): string {
    return template.replace(/\{(\w+)\}/g, (match, name: string) => name in values ? String(values[name]) : match)
}
