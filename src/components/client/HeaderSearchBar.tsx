'use client'

import {useEffect, useMemo, useRef, useState} from 'react'
import {useRouter} from 'next/navigation'
import {Dictionary} from '@/lang'
import {SearchSuggestions, searchSuggest} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import Avatar from '@/components/Avatar'
import Highlight from '@/components/search/Highlight'
import {displayProfileName, profilePath} from '@/utils'
import {addRecentSearch, clearRecentSearches, getRecentSearches} from '@/utils/recent_searches'

// Typing pauses this long before the typeahead asks the API.
const DEBOUNCE_MS = 200

interface Option {
    key: string
    href: string
    label: string
    sub?: string
    avatar?: { id: string, image_url: string | null, name: string, nickname: string | null }
}

/**
 * The header's search: a magnifier (or the "/" key) opens a palette —
 * centred on desktop, full screen on a phone — with live suggestions grouped
 * by type, keyboard navigation, and this browser's recent searches.
 */
export default function HeaderSearchBar({lang}: { lang: Dictionary }) {
    const router = useRouter()
    const [open, setOpen] = useState(false)
    const [keyword, setKeyword] = useState('')
    const [suggestions, setSuggestions] = useState<SearchSuggestions | null>(null)
    const [recent, setRecent] = useState<string[]>([])
    const [active, setActive] = useState(-1)
    const inputRef = useRef<HTMLInputElement>(null)

    // "/" opens the palette anywhere except while typing in a field.
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            const target = e.target as HTMLElement | null
            const typing = target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
            if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
                e.preventDefault()
                setOpen(true)
            }
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [])

    useEffect(() => {
        if (!open) return
        setRecent(getRecentSearches())
        inputRef.current?.focus()
    }, [open])

    useEffect(() => {
        const value = keyword.trim()
        setActive(-1)
        if (value.length < 2) {
            setSuggestions(null)
            return
        }
        let cancelled = false
        const timer = setTimeout(() => {
            searchSuggest({params: {keyword: value}, clientMode: CLIENT_MODE})
                .then(result => !cancelled && setSuggestions(result))
                .catch(() => !cancelled && setSuggestions(null))
        }, DEBOUNCE_MS)
        return () => {
            cancelled = true
            clearTimeout(timer)
        }
    }, [keyword])

    const groups = useMemo(() => {
        if (!suggestions) return []
        return [
            {
                title: lang['Search Events'],
                options: suggestions.events.map((e): Option => ({
                    key: `e${e.id}`, href: `/event/detail/${e.id}`, label: e.title,
                    sub: e.recurring_count && e.recurring_count > 1
                        ? lang['Search Series count'].replace('{count}', String(e.recurring_count))
                        : new Date(e.start_time).toLocaleDateString()
                }))
            },
            {
                title: lang['Search Groups'],
                options: suggestions.groups.map((g): Option => ({
                    key: `g${g.id}`, href: `/group/${g.name}`, label: displayProfileName(g), sub: `@${g.name}`, avatar: g
                }))
            },
            {
                title: lang['Search Users'],
                options: suggestions.users.map((u): Option => ({
                    // No handle on many accounts; the profile page also resolves an id.
                    key: `u${u.id}`, href: profilePath(u), label: displayProfileName(u),
                    sub: u.name ? `@${u.name}` : undefined, avatar: u
                }))
            }
        ].filter(g => g.options.length)
    }, [suggestions, lang])
    const options = groups.flatMap(g => g.options)

    const close = () => {
        setOpen(false)
        setKeyword('')
        setSuggestions(null)
    }

    const searchFor = (value: string) => {
        const trimmed = value.trim()
        if (trimmed.length < 2) return
        addRecentSearch(trimmed)
        close()
        router.push(`/search?keyword=${encodeURIComponent(trimmed)}`)
    }

    const go = (option: Option) => {
        addRecentSearch(keyword)
        close()
        router.push(option.href)
    }

    const onKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Escape') {
            close()
        } else if (e.key === 'ArrowDown' && options.length) {
            e.preventDefault()
            setActive(i => (i + 1) % options.length)
        } else if (e.key === 'ArrowUp' && options.length) {
            e.preventDefault()
            setActive(i => (i <= 0 ? options.length - 1 : i - 1))
        } else if (e.key === 'Enter') {
            e.preventDefault()
            if (active >= 0 && options[active]) go(options[active])
            else searchFor(keyword)
        }
    }

    if (!open) {
        return <i className="uil-search text-sm cursor-pointer" title={lang['Search']} onClick={() => setOpen(true)}/>
    }

    const value = keyword.trim()
    return <>
        <i className="uil-search text-sm cursor-pointer"/>
        <div className="fixed inset-0 z-[1000] bg-black/30 flex justify-center items-stretch sm:items-start sm:pt-[12vh]" onMouseDown={close}>
            <div className="bg-background w-full h-full sm:h-auto sm:max-h-[70vh] sm:w-[560px] sm:rounded-xl shadow-lg flex flex-col overflow-hidden"
                 onMouseDown={e => e.stopPropagation()}>
                <div className="flex-row-item-center border-b px-4 h-14 shrink-0">
                    <i className="uil-search text-lg text-gray-500 mr-2"/>
                    <input ref={inputRef}
                           className="flex-1 min-w-0 outline-none bg-transparent text-base"
                           placeholder={lang['Search placeholder']}
                           value={keyword}
                           onChange={e => setKeyword(e.target.value)}
                           onKeyDown={onKeyDown}/>
                    <button type="button" className="text-sm text-gray-500 ml-2 shrink-0 whitespace-nowrap" onClick={close}>{lang['Cancel']}</button>
                </div>
                <div className="overflow-y-auto py-2 text-sm">
                    {!value && !!recent.length &&
                        <div>
                            <div className="flex-row-item-center justify-between px-4 py-1 text-xs text-gray-500">
                                <span>{lang['Search Recent']}</span>
                                <button type="button" onClick={() => {
                                    clearRecentSearches()
                                    setRecent([])
                                }}>{lang['Search Clear']}</button>
                            </div>
                            {recent.map(item =>
                                <button type="button" key={item} onClick={() => searchFor(item)}
                                        className="w-full text-left px-4 py-2 hover:bg-gray-100 flex-row-item-center">
                                    <i className="uil-search mr-2 text-gray-400"/>{item}
                                </button>)}
                        </div>
                    }
                    {value.length === 1 &&
                        <div className="px-4 py-2 text-xs text-gray-500">{lang['Search Keyword too short']}</div>}
                    {groups.map(group =>
                        <div key={group.title} className="mb-1">
                            <div className="px-4 py-1 text-xs text-gray-500">{group.title}</div>
                            {group.options.map(option => {
                                const index = options.indexOf(option)
                                return <button type="button" key={option.key}
                                               onMouseEnter={() => setActive(index)}
                                               onClick={() => go(option)}
                                               className={`w-full text-left px-4 py-2 flex-row-item-center ${index === active ? 'bg-gray-100' : ''}`}>
                                    {!!option.avatar && <span className="mr-2 shrink-0"><Avatar profile={option.avatar} size={24}/></span>}
                                    <span className="truncate flex-1"><Highlight text={option.label} keyword={value}/></span>
                                    {!!option.sub && <span className="ml-2 text-xs text-gray-500 shrink-0">{option.sub}</span>}
                                </button>
                            })}
                        </div>)}
                    {value.length >= 2 &&
                        <button type="button" onClick={() => searchFor(value)}
                                className={`w-full text-left px-4 py-2 text-primary-foreground hover:bg-gray-100 ${active === -1 ? 'bg-gray-50' : ''}`}>
                            <i className="uil-search mr-2"/>{lang['Search See all results'].replace('{keyword}', value)}
                        </button>}
                </div>
            </div>
        </div>
    </>
}
