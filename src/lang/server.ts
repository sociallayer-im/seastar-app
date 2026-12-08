// The dictionaries. Server-side only — see ./index for why the client must
// not import this.
import {en} from './en'
import {zh} from './zh'
import {enDictionary} from './client-dictionary-en'
import {zhDictionary} from './client-dictionary-zh'
import type {Dictionary, LangType} from './index'

// Server pages hand `lang` to client components as a prop. Serialized by value
// that is the whole ~60 KB dictionary in every page's RSC payload and every
// navigation/prefetch. Marking each dictionary as the client reference of the
// same dictionary in ./client-dictionary-<lang> makes React send a one-line module
// reference instead; the browser loads that one language once as a cached chunk.
// Server code keeps reading the real object (the markers are non-enumerable).
function sendAsClientReference(dictionary: Dictionary, reference: unknown): Dictionary {
    const ref = reference as Record<string, unknown>
    if (ref && ref.$$typeof === Symbol.for('react.client.reference') && !('$$typeof' in dictionary)) {
        for (const key of ['$$typeof', '$$id', '$$async']) {
            Object.defineProperty(dictionary, key, {value: ref[key], enumerable: false})
        }
    }
    return dictionary
}

export const dictionaries: Record<LangType, Dictionary> = {
    en: sendAsClientReference(en, enDictionary),
    zh: sendAsClientReference(zh, zhDictionary),
}

export function getLang(type?: LangType): Dictionary {
    return type ? dictionaries[type] : dictionaries.en
}
