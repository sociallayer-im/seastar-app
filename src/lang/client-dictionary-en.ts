'use client'

// The English dictionary as a client module. One module per language so the
// browser only ever downloads the language the page is in; both in one module
// cost every visitor the other dictionary too (~50–75 KB raw). Server code
// never reads this export — imported on the server it is only a client
// reference — see ./server.
import {en} from './en'

export const enDictionary = en
