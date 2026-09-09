// The dictionaries. Server-side only — see ./index for why the client must
// not import this.
import {en} from './en'
import {zh} from './zh'
import type {Dictionary, LangType} from './index'

export const dictionaries: Record<LangType, Dictionary> = {en, zh}

export function getLang(type?: LangType): Dictionary {
    return type ? dictionaries[type] : en
}
