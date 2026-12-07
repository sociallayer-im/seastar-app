'use client'

import {Fragment, KeyboardEvent, useCallback, useEffect, useRef, useState} from 'react'
import Link from 'next/link'
import {useRouter} from 'next/navigation'
import Dynamic from 'next/dynamic'
import {
    blockUser, conversationAction, ConversationDetail, deleteConversation, DirectMessage, getBlockedUsers,
    getConversation, getConversationMessages, ProfileDetail, replyInConversation, reportDirectMessage, unblockUser
} from '@sola/sdk'
import {Dictionary} from '@/lang'
import {CLIENT_MODE} from '@/app/config'
import {displayProfileName, getAuth, profilePath} from '@/utils'
import Avatar from '@/components/Avatar'
import {Button} from '@/components/shadcn/Button'
import DropdownMenu from '@/components/client/DropdownMenu'
import {useToast} from '@/components/shadcn/Toast/use-toast'
import {dmErrorText, Linkified, notifyDmChanged, refusalText} from '@/components/client/dm'

const DisplayDateTime = Dynamic(() => import('@/components/client/DisplayDateTime'), {ssr: false})

const POLL_MS = 15_000

type MenuOption = {id: string, label: string}

export default function ConversationThread({lang, conversationId}: {
    lang: Dictionary,
    currProfile: ProfileDetail,
    conversationId: string,
}) {
    const router = useRouter()
    const {toast} = useToast()
    const [detail, setDetail] = useState<ConversationDetail | null | undefined>(undefined)
    const [messages, setMessages] = useState<DirectMessage[]>([])
    const [hasMore, setHasMore] = useState(false)
    const [draft, setDraft] = useState('')
    const [sending, setSending] = useState(false)
    const bottomRef = useRef<HTMLDivElement>(null)
    const lastIdRef = useRef<string | null>(null)

    const scrollToBottom = () => requestAnimationFrame(() => bottomRef.current?.scrollIntoView({block: 'end'}))

    const markRead = useCallback(async () => {
        const authToken = getAuth()
        if (!authToken) return
        await conversationAction({params: {id: conversationId, action: 'read', authToken}, clientMode: CLIENT_MODE}).catch(() => {})
        notifyDmChanged()
    }, [conversationId])

    const refreshDetail = useCallback(async () => {
        const authToken = getAuth()
        if (!authToken) return
        try {
            setDetail(await getConversation({params: {id: conversationId, authToken}, clientMode: CLIENT_MODE}))
        } catch {
            setDetail(null)
        }
    }, [conversationId])

    // First load: the conversation, its latest page, then mark it read.
    useEffect(() => {
        const authToken = getAuth()
        if (!authToken) return
        let cancelled = false
        ;(async () => {
            await refreshDetail()
            try {
                const page = await getConversationMessages({params: {id: conversationId, authToken}, clientMode: CLIENT_MODE})
                if (cancelled) return
                setMessages(page.data)
                setHasMore(page.has_more)
                lastIdRef.current = page.data.at(-1)?.id || null
                scrollToBottom()
                markRead()
            } catch {
                // detail already shows the not-found state
            }
        })()
        return () => { cancelled = true }
    }, [conversationId, refreshDetail, markRead])

    // Poll for what is new while the tab is visible.
    useEffect(() => {
        const poll = async () => {
            const authToken = getAuth()
            if (!authToken || document.visibilityState === 'hidden') return
            try {
                const page = await getConversationMessages({
                    params: {id: conversationId, after: lastIdRef.current || undefined, authToken}, clientMode: CLIENT_MODE
                })
                const fresh = lastIdRef.current ? page.data : []
                if (!fresh.length) return
                setMessages(prev => [...prev, ...fresh.filter(m => !prev.some(p => p.id === m.id))])
                lastIdRef.current = fresh.at(-1)!.id
                scrollToBottom()
                if (fresh.some(m => !m.mine)) markRead()
            } catch {
                // try again on the next tick
            }
        }
        const timer = window.setInterval(poll, POLL_MS)
        document.addEventListener('visibilitychange', poll)
        return () => {
            window.clearInterval(timer)
            document.removeEventListener('visibilitychange', poll)
        }
    }, [conversationId, markRead])

    const loadEarlier = async () => {
        const authToken = getAuth()
        if (!authToken || !messages.length) return
        const page = await getConversationMessages({
            params: {id: conversationId, before: messages[0].id, authToken}, clientMode: CLIENT_MODE
        })
        setMessages(prev => [...page.data, ...prev])
        setHasMore(page.has_more)
    }

    const send = async () => {
        const body = draft.trim()
        const authToken = getAuth()
        if (!body || !authToken || sending) return
        setSending(true)
        try {
            const message = await replyInConversation({params: {id: conversationId, body, authToken}, clientMode: CLIENT_MODE})
            setMessages(prev => [...prev, message])
            lastIdRef.current = message.id
            setDraft('')
            scrollToBottom()
            if (detail?.status === 'request') refreshDetail()
            notifyDmChanged()
        } catch (e) {
            toast({variant: 'destructive', title: dmErrorText(lang, e)})
            refreshDetail()
        } finally {
            setSending(false)
        }
    }

    const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault()
            send()
        }
    }

    const run = async (fn: (authToken: string) => Promise<unknown>, after?: () => void) => {
        const authToken = getAuth()
        if (!authToken) return
        try {
            await fn(authToken)
            after ? after() : refreshDetail()
            notifyDmChanged()
        } catch (e) {
            toast({variant: 'destructive', title: dmErrorText(lang, e)})
        }
    }

    const other = detail?.other_user || null
    const otherName = other ? displayProfileName(other) : lang['DM Deleted user']

    const accept = () => run(authToken => conversationAction({params: {id: conversationId, action: 'accept', authToken}, clientMode: CLIENT_MODE}))
    const remove = () => {
        if (!window.confirm(lang['DM Confirm delete'])) return
        run(authToken => deleteConversation({params: {id: conversationId, authToken}, clientMode: CLIENT_MODE}),
            () => router.push('/messages'))
    }
    const toggleBlock = async () => {
        if (!other) return
        if (detail?.blocked) {
            run(async authToken => {
                const blocks = await getBlockedUsers({params: {authToken}, clientMode: CLIENT_MODE})
                const block = blocks.data.find(b => b.target_user_id === other.id)
                if (block) await unblockUser({params: {blockId: block.id, authToken}, clientMode: CLIENT_MODE})
            })
        } else if (window.confirm(lang['DM Confirm block'])) {
            run(authToken => blockUser({params: {userId: other.id, authToken}, clientMode: CLIENT_MODE}))
        }
    }
    const report = (message: DirectMessage) => {
        const reason = window.prompt(lang['DM Report reason'])
        if (reason === null) return
        run(authToken => reportDirectMessage({params: {messageId: message.id, reason: reason || 'direct message', authToken}, clientMode: CLIENT_MODE}),
            () => toast({title: lang['DM Reported']}))
    }

    const menu: MenuOption[] = [
        ...(other ? [{id: 'profile', label: lang['DM View profile']}] : []),
        {id: 'mute', label: detail?.muted ? lang['DM Unmute'] : lang['DM Mute']},
        ...(other ? [{id: 'block', label: detail?.blocked ? lang['DM Unblock'] : lang['DM Block']}] : []),
        {id: 'delete', label: lang['DM Delete conversation']},
    ]
    const onMenu = (opt: MenuOption) => {
        if (opt.id === 'profile' && other) router.push(profilePath(other))
        if (opt.id === 'mute') run(authToken => conversationAction({
            params: {id: conversationId, action: detail?.muted ? 'unmute' : 'mute', authToken}, clientMode: CLIENT_MODE
        }))
        if (opt.id === 'block') toggleBlock()
        if (opt.id === 'delete') remove()
    }

    if (detail === null) {
        return <div className="flex-1 flex flex-col items-center justify-center gap-3 text-sm text-gray-400">
            {lang['DM Select a conversation']}
            <Link href="/messages" className="underline">{lang['DM Back']}</Link>
        </div>
    }

    let lastDay = ''
    return <>
        <header className="flex-row-item-center gap-3 px-4 py-3 border-b border-gray-200">
            <Link href="/messages" className="md:hidden text-gray-500" aria-label={lang['DM Back']}>
                <i className="uil-angle-left text-2xl"/>
            </Link>
            {other
                ? <Link href={profilePath(other)} className="flex-row-item-center gap-2 min-w-0">
                    <Avatar profile={other} size={32}/>
                    <span className="font-semibold truncate">{otherName}</span>
                </Link>
                : <span className="font-semibold text-gray-500">{otherName}</span>
            }
            {detail?.muted && <i className="uil-bell-slash text-gray-400" title={lang['DM Muted']}/>}
            <div className="ml-auto">
                {detail &&
                    <DropdownMenu align="right" options={menu} valueKey="id" value={[]}
                                  renderOption={(opt: MenuOption) => <span className="text-nowrap">{opt.label}</span>}
                                  onSelect={(opts: MenuOption[]) => onMenu(opts[0])}>
                        <button className="px-2 text-gray-500 hover:text-gray-900" aria-label="menu">
                            <i className="uil-ellipsis-h text-xl"/>
                        </button>
                    </DropdownMenu>
                }
            </div>
        </header>

        {detail?.status === 'request' &&
            <div className="px-4 py-3 bg-amber-50 border-b border-amber-100 text-sm">
                <div className="text-gray-700 mb-2">{lang['DM Request banner']}</div>
                <div className="flex flex-row gap-2">
                    <Button size="sm" variant="primary" onClick={accept}>{lang['DM Accept']}</Button>
                    <Button size="sm" variant="secondary" onClick={remove}>{lang['DM Delete request']}</Button>
                    {other && !detail.blocked &&
                        <Button size="sm" variant="secondary" onClick={toggleBlock}>{lang['DM Block']}</Button>}
                </div>
            </div>
        }

        <div className="flex-1 overflow-y-auto px-4 py-3 min-h-0">
            {hasMore &&
                <div className="text-center mb-3">
                    <button onClick={loadEarlier} className="text-xs text-gray-500 hover:underline">{lang['DM Load earlier']}</button>
                </div>
            }
            {messages.map(m => {
                const day = m.created_at.slice(0, 10)
                const showDay = day !== lastDay
                lastDay = day
                return <Fragment key={m.id}>
                    {showDay &&
                        <div className="text-center text-[11px] text-gray-400 my-3">
                            <DisplayDateTime dataTimeStr={m.created_at} format="YYYY-MM-DD"/>
                        </div>
                    }
                    <div className={`group flex flex-col mb-2 ${m.mine ? 'items-end' : 'items-start'}`}>
                        <div className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm whitespace-pre-wrap wrap-break-word ${m.mine ? 'bg-gray-900 text-white rounded-br-sm' : 'bg-gray-100 text-gray-900 rounded-bl-sm'}`}>
                            <Linkified text={m.body}/>
                        </div>
                        <div className="flex-row-item-center gap-2 text-[11px] text-gray-400 mt-0.5 px-1">
                            <DisplayDateTime dataTimeStr={m.created_at} format="HH:mm"/>
                            {!m.mine &&
                                <button onClick={() => report(m)}
                                        className="opacity-0 group-hover:opacity-100 focus:opacity-100 hover:underline">
                                    {lang['DM Report']}
                                </button>
                            }
                        </div>
                    </div>
                </Fragment>
            })}
            <div ref={bottomRef}/>
        </div>

        <footer className="border-t border-gray-200 p-3">
            {detail && !detail.can_send
                ? <div className="text-sm text-gray-500 text-center py-2">
                    {detail.blocked ? lang['DM You blocked them'] : refusalText(lang, detail.reason)}
                </div>
                : <div className="flex flex-row items-end gap-2">
                    <textarea value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={onKeyDown}
                              maxLength={2000} rows={2} placeholder={lang['DM Type a message']}
                              className="flex-1 resize-none rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-gray-400"/>
                    <Button variant="primary" size="sm" disabled={!draft.trim() || sending} onClick={send}>
                        {lang['DM Send']}
                    </Button>
                </div>
            }
        </footer>
    </>
}
