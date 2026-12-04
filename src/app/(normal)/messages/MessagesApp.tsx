'use client'

import {useCallback, useEffect, useState} from 'react'
import Link from 'next/link'
import {ConversationSummary, getConversations, ProfileDetail} from '@sola/sdk'
import {Dictionary} from '@/lang'
import {CLIENT_MODE} from '@/app/config'
import {getAuth} from '@/utils'
import {DM_CHANGED} from '@/components/client/dm'
import ConversationList from './ConversationList'
import ConversationThread from './ConversationThread'

const LIST_POLL_MS = 60_000

/**
 * /messages and /messages/[id]. Two columns on desktop (list | thread); on a
 * phone the list and the thread are separate screens.
 */
export default function MessagesApp({lang, currProfile, conversationId, initialBox}: {
    lang: Dictionary,
    currProfile: ProfileDetail,
    conversationId: string | null,
    initialBox: 'inbox' | 'requests',
}) {
    const [box, setBox] = useState<'inbox' | 'requests'>(initialBox)
    const [items, setItems] = useState<ConversationSummary[] | null>(null)
    const [requestCount, setRequestCount] = useState(0)
    const [nextPage, setNextPage] = useState<number | null>(null)

    const load = useCallback(async () => {
        const authToken = getAuth()
        if (!authToken) return
        try {
            const [list, requests] = await Promise.all([
                getConversations({params: {box, authToken}, clientMode: CLIENT_MODE}),
                box === 'requests' ? null : getConversations({params: {box: 'requests', authToken}, clientMode: CLIENT_MODE}),
            ])
            setItems(list.data)
            setNextPage(list.meta.next_page)
            setRequestCount(box === 'requests' ? list.meta.total : requests!.meta.total)
        } catch {
            setItems([])
        }
    }, [box])

    const loadMore = async () => {
        const authToken = getAuth()
        if (!authToken || !nextPage) return
        const list = await getConversations({params: {box, page: nextPage, authToken}, clientMode: CLIENT_MODE})
        setItems(prev => [...(prev || []), ...list.data.filter(c => !prev?.some(p => p.id === c.id))])
        setNextPage(list.meta.next_page)
    }

    useEffect(() => {
        load()
        const timer = window.setInterval(() => { if (document.visibilityState === 'visible') load() }, LIST_POLL_MS)
        window.addEventListener(DM_CHANGED, load)
        return () => {
            window.clearInterval(timer)
            window.removeEventListener(DM_CHANGED, load)
        }
    }, [load])

    return <div className="page-width min-h-[calc(100svh-48px)] py-4">
        <div className="flex flex-row border border-gray-200 rounded-xl bg-white overflow-hidden h-[calc(100svh-48px-2rem)]">
            <aside className={`${conversationId ? 'hidden md:flex' : 'flex'} flex-col w-full md:w-80 md:border-r border-gray-200 min-h-0`}>
                <div className="flex-row-item-center justify-between px-4 pt-4 pb-2">
                    <h1 className="text-lg font-semibold">{lang['DM Messages']}</h1>
                    <Link href="/messages/settings" title={lang['DM Settings title']} aria-label={lang['DM Settings title']}
                          className="text-gray-500 hover:text-gray-900">
                        <i className="uil-setting text-lg"/>
                    </Link>
                </div>
                <div className="flex-row-item-center gap-2 px-4 pb-2">
                    {(['inbox', 'requests'] as const).map(b =>
                        <button key={b} onClick={() => { setItems(null); setBox(b) }}
                                className={`text-sm px-3 py-1 rounded-full ${box === b ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-700'}`}>
                            {b === 'inbox' ? lang['DM Inbox'] : lang['DM Requests']}
                            {b === 'requests' && requestCount > 0 && <span className="ml-1">({requestCount})</span>}
                        </button>
                    )}
                </div>
                <ConversationList lang={lang} items={items} selectedId={conversationId} box={box}
                                  hasMore={!!nextPage} onLoadMore={loadMore}/>
            </aside>
            <section className={`${conversationId ? 'flex' : 'hidden md:flex'} flex-1 min-w-0 min-h-0 flex-col`}>
                {conversationId
                    ? <ConversationThread key={conversationId} lang={lang} currProfile={currProfile} conversationId={conversationId}/>
                    : <div className="flex-1 flex-row-item-center justify-center text-sm text-gray-400">{lang['DM Select a conversation']}</div>
                }
            </section>
        </div>
    </div>
}
