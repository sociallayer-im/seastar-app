'use client'

import {useEffect, useRef, useState} from 'react'
import {getProfileByEmail, searchSuggest} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import {Dictionary, fill} from '@/lang'
import {cfImage, getAuth, getAvatar} from '@/utils'
import {EMAIL_PATTERN} from './roles'

/** The shortest keyword the search API answers (SiteSearch::MIN_LENGTH). */
const MIN_KEYWORD = 2

/** What a search turns up: a person's account or a group. */
export interface Found {
    kind: 'User' | 'Group'
    id: string
    name: string
    nickname?: string | null
    image_url?: string | null
}

export const foundLabel = (f: Found) => f.nickname || f.name

/**
 * Finds a Sola account or group by name, or — because the person being added may not
 * have one yet — offers to add what was typed as a name on its own.
 *
 * Results are listed under the field, each as avatar · display name · @handle,
 * so two with the same display name can be told apart. The last entry
 * is always "add «typed» without an account": someone who has not signed up
 * is a normal thing to add, not a failed search.
 */
export default function PersonSearch({lang, placeholder, onPickAccount, onPickName, onPickEmail, autoFocus}: {
    lang: Dictionary
    placeholder?: string
    onPickAccount: (found: Found) => void
    onPickName: (name: string) => void
    /**
     * An email with no account behind it. Given, a typed email is looked up:
     * the account with that email is offered as the result, and otherwise the
     * email itself, for the organizer to name. Search never matches emails.
     */
    onPickEmail?: (email: string) => void
    autoFocus?: boolean
}) {
    const [keyword, setKeyword] = useState('')
    const [results, setResults] = useState<Found[]>([])
    const [searching, setSearching] = useState(false)
    const [open, setOpen] = useState(false)
    const seq = useRef(0)
    const box = useRef<HTMLDivElement>(null)

    const typed = keyword.trim()
    const byEmail = !!onPickEmail && EMAIL_PATTERN.test(typed)
    const [lookupFailed, setLookupFailed] = useState(false)

    useEffect(() => {
        const id = ++seq.current
        setLookupFailed(false)
        if (byEmail) {
            setSearching(true)
            const timer = setTimeout(async () => {
                try {
                    const authToken = getAuth()
                    const profile = authToken
                        ? await getProfileByEmail({params: {email: typed, authToken}, clientMode: CLIENT_MODE})
                        : null
                    if (id === seq.current) setResults(profile ? [{kind: 'User', ...profile, id: String(profile.id)}] : [])
                } catch {
                    if (id === seq.current) { setResults([]); setLookupFailed(true) }
                } finally {
                    if (id === seq.current) setSearching(false)
                }
            }, 300)
            return () => clearTimeout(timer)
        }
        if (typed.length < MIN_KEYWORD) {
            setResults([])
            setSearching(false)
            return
        }
        setSearching(true)
        const timer = setTimeout(async () => {
            try {
                // An event's host, co-host or guest can be a group as well as a person.
                const found = await searchSuggest({params: {keyword: typed}, clientMode: CLIENT_MODE})
                if (id === seq.current) setResults([
                    ...found.users.map(u => ({kind: 'User' as const, ...u, id: String(u.id)})),
                    ...found.groups.map(g => ({kind: 'Group' as const, ...g, id: String(g.id)})),
                ])
            } catch {
                if (id === seq.current) setResults([])
            } finally {
                if (id === seq.current) setSearching(false)
            }
        }, 300)
        return () => clearTimeout(timer)
    }, [typed, byEmail])

    useEffect(() => {
        const close = (e: MouseEvent) => {
            if (box.current && !box.current.contains(e.target as Node)) setOpen(false)
        }
        document.addEventListener('mousedown', close)
        return () => document.removeEventListener('mousedown', close)
    }, [])

    const done = () => {
        setKeyword('')
        setResults([])
        setOpen(false)
    }

    return <div className="relative" ref={box}>
        <div className="flex items-center h-11 rounded-lg bg-[#F8F8F8] border border-transparent focus-within:border-gray-400 px-3">
            <i className="uil-search text-lg text-gray-400 mr-2"/>
            <input className="w-full flex-1 min-w-0 h-full bg-transparent outline-none text-sm"
                   value={keyword}
                   autoFocus={autoFocus}
                   autoComplete="off"
                   aria-label={placeholder || lang['Search by name or type a new name']}
                   placeholder={placeholder || lang['Search by name or type a new name']}
                   onFocus={() => setOpen(true)}
                   onChange={e => { setKeyword(e.target.value); setOpen(true) }}
                   onKeyDown={e => {
                       if (e.key === 'Escape') setOpen(false)
                       // Enter must not submit the event form around it.
                       if (e.key === 'Enter') e.preventDefault()
                   }}/>
            {searching && <i className="uil-spinner-alt animate-spin text-gray-400"/>}
        </div>

        {open && !!typed &&
            <div className="absolute z-30 left-0 right-0 mt-1 rounded-lg bg-background shadow-lg border border-gray-200 max-h-[320px] overflow-auto py-1"
                 role="listbox">
                {results.map(profile =>
                    <button key={`${profile.kind}:${profile.id}`} type="button" role="option" aria-selected={false}
                            className="w-full flex items-center px-3 py-2 text-left hover:bg-gray-100 cursor-pointer"
                            onClick={() => { onPickAccount(profile); done() }}>
                        <img className="w-8 h-8 rounded-full mr-2 shrink-0 object-cover" alt=""
                             src={cfImage(getAvatar(profile.id, profile.image_url), {width: 64, height: 64, fit: 'cover'})}/>
                        <span className="min-w-0">
                            <span className="block text-sm font-semibold truncate">{profile.nickname || profile.name}</span>
                            <span className="block text-xs text-gray-500 truncate">@{profile.name}</span>
                        </span>
                        {profile.kind === 'Group' &&
                            <span className="ml-auto pl-2 shrink-0 text-xs text-gray-500">{lang['Group']}</span>}
                        {byEmail &&
                            <span className="ml-auto pl-2 shrink-0 text-xs text-gray-500">{lang['Account with this email']}</span>}
                    </button>)}

                {!searching && !results.length && !byEmail &&
                    <div className="px-3 py-2 text-xs text-gray-500">
                        {typed.length < MIN_KEYWORD
                            ? fill(lang['Type at least {n} characters to search'], {n: String(MIN_KEYWORD)})
                            : lang['No Sola account matches']}
                    </div>}

                {byEmail && !searching && !results.length &&
                    <button type="button"
                            className="w-full flex items-center px-3 py-2 text-left hover:bg-gray-100 cursor-pointer"
                            onClick={() => { onPickEmail!(typed); done() }}>
                        <span className="w-8 h-8 rounded-full mr-2 shrink-0 bg-gray-100 flex items-center justify-center">
                            <i className="uil-envelope text-gray-500"/>
                        </span>
                        <span className="min-w-0">
                            <span className="block text-sm font-semibold truncate">{fill(lang['Add {email}'], {email: typed})}</span>
                            <span className="block text-xs text-gray-500">
                                {lookupFailed ? lang['Could not check this email; add it and name the person'] : lang['No account has this email yet; name the person next']}
                            </span>
                        </span>
                    </button>}

                {!byEmail && <button type="button"
                        className={`w-full flex items-center px-3 py-2 text-left hover:bg-gray-100 cursor-pointer ${results.length ? 'border-t border-gray-100' : ''}`}
                        onClick={() => { onPickName(typed); done() }}>
                    <span className="w-8 h-8 rounded-full mr-2 shrink-0 bg-gray-100 flex items-center justify-center">
                        <i className="uil-plus text-gray-500"/>
                    </span>
                    <span className="min-w-0">
                        <span className="block text-sm font-semibold truncate">
                            {fill(lang['Add "{name}" without an account'], {name: typed})}
                        </span>
                        <span className="block text-xs text-gray-500">{lang['For someone who has not joined Sola yet']}</span>
                    </span>
                </button>}
            </div>}
    </div>
}
