'use client'

import {useEffect, useRef, useState} from 'react'
import {checkHandle, HandleCheckReason} from '@sola/sdk'
import {CANONICAL_HOST, CLIENT_MODE} from '@/app/config'
import {Dictionary} from '@/lang'
import {getAuth, HANDLE_MAX_LENGTH, HANDLE_MIN_LENGTH} from '@/utils'

export type HandleStatus = 'empty' | 'invalid' | 'checking' | 'available' | 'unavailable' | 'error'

/**
 * The handle field for a group (sola.day/group/<handle>) or a person
 * (sola.day/profile/<handle>), shared by the group-creation and sign-up
 * screens.
 *
 * It is shown as what it is — the end of an address, after a fixed prefix,
 * the way GitHub and X present usernames — because that is the reason for the
 * rules, and a rule with a reason is one people can follow. Every keystroke is
 * answered under the field: a shape problem at once, availability (via
 * GET /handles/check, the same rules the save applies) once typing pauses,
 * with free alternatives when the handle is taken.
 *
 * Typing is normalised rather than refused: capitals become lower case, a
 * space or underscore a hyphen. Anything else cannot be part of an address,
 * so it is left out — and the field says what it left out, instead of
 * swallowing a character silently.
 */
export default function HandleInput({kind, value, onChange, onStatusChange, lang, autoFocus, onEnter}: {
    kind: 'group' | 'user'
    value: string
    onChange: (value: string) => void
    onStatusChange?: (status: HandleStatus) => void
    lang: Dictionary
    autoFocus?: boolean
    onEnter?: () => void
}) {
    const [host, setHost] = useState(CANONICAL_HOST || 'sola.day')
    useEffect(() => setHost(window.location.host), [])
    const path = kind === 'group' ? '/group/' : '/profile/'

    const [dropped, setDropped] = useState('')
    const [status, setStatus] = useState<HandleStatus>('empty')
    const [reason, setReason] = useState<HandleCheckReason | null>(null)
    const [suggestions, setSuggestions] = useState<string[]>([])
    const seq = useRef(0)
    const droppedTimer = useRef<ReturnType<typeof setTimeout>>(undefined)

    const report = (next: HandleStatus, nextReason: HandleCheckReason | null, nextSuggestions: string[] = []) => {
        setStatus(next)
        setReason(nextReason)
        setSuggestions(nextSuggestions)
        onStatusChange?.(next)
    }

    useEffect(() => {
        const id = ++seq.current
        const local = localReason(value)
        if (!value) return report('empty', null)
        if (local) return report('invalid', local)

        report('checking', null)
        const timer = setTimeout(async () => {
            try {
                const res = await checkHandle({
                    params: {name: value, for: kind, authToken: kind === 'user' ? getAuth() || undefined : undefined},
                    clientMode: CLIENT_MODE
                })
                if (id !== seq.current) return
                res.available ? report('available', null) : report('unavailable', res.reason, res.suggestions)
            } catch {
                if (id === seq.current) report('error', null)
            }
        }, 350)
        return () => clearTimeout(timer)
        // report/onStatusChange are recreated each render; the value is what matters.
    }, [value, kind])

    const handleInput = (raw: string) => {
        const lowered = raw.toLowerCase().replace(/[\s_]/g, '-')
        const kept = lowered.replace(/[^a-z0-9-]/g, '')
        const left = Array.from(new Set(lowered.replace(/[a-z0-9-]/g, '').split(''))).join('')
        // Kept on screen for a few seconds rather than until the next key:
        // whatever is typed next would otherwise wipe it before it is read.
        if (left) {
            setDropped(prev => Array.from(new Set((prev + left).split(''))).join(''))
            clearTimeout(droppedTimer.current)
            droppedTimer.current = setTimeout(() => setDropped(''), 4000)
        }
        onChange(kept.slice(0, HANDLE_MAX_LENGTH))
    }

    const borderColor = status === 'available' ? 'border-[#6CD7B2]'
        : status === 'invalid' || status === 'unavailable' ? 'border-red-400' : 'border-transparent'

    return <div>
        <div className={`flex items-center h-12 rounded-lg bg-[#F8F8F8] border ${borderColor} overflow-hidden focus-within:border-gray-400`}>
            <span className="pl-3 pr-0.5 text-gray-500 text-sm sm:text-base whitespace-nowrap select-none">{host}{path}</span>
            <input className="flex-1 min-w-0 h-full bg-transparent outline-none text-sm sm:text-base font-semibold"
                   value={value}
                   autoFocus={autoFocus}
                   autoComplete="off" autoCapitalize="off" spellCheck={false}
                   aria-label={kind === 'group' ? lang['Group handle'] : lang['Your username']}
                   placeholder={kind === 'group' ? 'my-community' : 'your-name'}
                   onChange={e => handleInput(e.target.value)}
                   onKeyDown={e => { if (e.key === 'Enter') onEnter?.() }}/>
            <span className="px-3 text-xs text-gray-400 whitespace-nowrap">
                {status === 'checking' && <i className="uil-spinner-alt animate-spin inline-block mr-1"/>}
                {status === 'available' && <i className="uil-check-circle text-[#3ABF8E] text-base mr-1"/>}
                {value.length}/{HANDLE_MAX_LENGTH}
            </span>
        </div>

        <div className="mt-1.5 text-sm min-h-5" aria-live="polite">
            {status === 'available' &&
                <span className="text-[#2BA876]">
                    {lang['Handle available'].replace('{url}', `${host}${path}${value}`)}
                </span>}
            {status === 'checking' && <span className="text-gray-400">{lang['Checking…']}</span>}
            {status === 'error' && <span className="text-gray-500">{lang['Could not check right now; it will be checked when you submit']}</span>}
            {(status === 'invalid' || status === 'unavailable') && reason &&
                <span className="text-red-500">{reasonText(reason, value, lang)}</span>}
        </div>

        {!!dropped &&
            <div className="text-xs text-amber-700 mt-1">
                {lang['Left out characters an address cannot hold'].replace('{chars}', dropped)}
            </div>}

        {suggestions.length > 0 &&
            <div className="flex flex-wrap items-center gap-1.5 mt-2 text-xs">
                <span className="text-gray-500">{lang['Available:']}</span>
                {suggestions.map(s => <button key={s} type="button"
                                              className="cursor-pointer rounded-full bg-gray-100 hover:bg-gray-200 px-2.5 py-1 font-semibold"
                                              onClick={() => { setDropped(''); onChange(s) }}>{s}</button>)}
            </div>}
    </div>
}

/** The shape rules, checked as you type — the API repeats them, plus reserved and taken. */
export function localReason(value: string): HandleCheckReason | null {
    if (!value) return 'blank'
    if (/[^a-z0-9-]/.test(value)) return 'invalid_characters'
    if (value.length < HANDLE_MIN_LENGTH) return 'too_short'
    if (value.length > HANDLE_MAX_LENGTH) return 'too_long'
    if (value.startsWith('-') || value.endsWith('-')) return 'hyphen_edge'
    if (value.includes('--')) return 'hyphen_repeat'
    return null
}

function reasonText(reason: HandleCheckReason, value: string, lang: Dictionary): string {
    switch (reason) {
        case 'too_short':
            return lang['Handle too short'].replace('{min}', String(HANDLE_MIN_LENGTH)).replace('{left}', String(HANDLE_MIN_LENGTH - value.length))
        case 'too_long':
            return lang['Handle too long'].replace('{max}', String(HANDLE_MAX_LENGTH))
        case 'hyphen_edge':
            return lang['Handle hyphen edge']
        case 'hyphen_repeat':
            return lang['Handle hyphen repeat']
        case 'reserved':
            return lang['Handle reserved']
        case 'taken':
            return lang['Handle taken']
        case 'invalid_characters':
            return lang['Handle invalid characters']
        default:
            return ''
    }
}
