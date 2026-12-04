'use client'

// The dictionaries as client modules. Server code never reads these exports —
// imported on the server they are only client references — see ./server.
import {en} from './en'
import {zh} from './zh'

export const enDictionary = en
export const zhDictionary = zh
