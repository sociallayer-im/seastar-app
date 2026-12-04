'use client'

import Link from 'next/link'
import {useEffect, useState} from 'react'
import {getDmUnreadCount} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import {getAuth} from '@/utils'
import {DM_CHANGED, DM_UNREAD} from '@/components/client/dm'

const POLL_MS = 60_000

/**
 * The header's envelope. Fetches the unread count on load, when the tab
 * regains focus, every minute while visible, and whenever the messages UI
 * says read state changed; shares the number with the profile menu.
 */
export default function MessagesHeaderLink({label, active}: {label: string, active?: boolean}) {
    const [unread, setUnread] = useState(0)

    useEffect(() => {
        let stopped = false
        const refresh = async () => {
            const authToken = getAuth()
            if (!authToken || document.visibilityState === 'hidden') return
            try {
                const res = await getDmUnreadCount({params: {authToken}, clientMode: CLIENT_MODE})
                if (stopped) return
                const total = res.inbox + res.requests
                setUnread(total)
                window.dispatchEvent(new CustomEvent(DM_UNREAD, {detail: total}))
            } catch {
                // Module off (404) or signed out: show no badge.
            }
        }
        refresh()
        const timer = window.setInterval(refresh, POLL_MS)
        const onVisible = () => { if (document.visibilityState === 'visible') refresh() }
        document.addEventListener('visibilitychange', onVisible)
        window.addEventListener(DM_CHANGED, refresh)
        return () => {
            stopped = true
            window.clearInterval(timer)
            document.removeEventListener('visibilitychange', onVisible)
            window.removeEventListener(DM_CHANGED, refresh)
        }
    }, [])

    return <Link href="/messages" aria-label={label} title={label}
                 className={`relative flex-row-item-center ${active ? 'text-primary-foreground' : ''}`}>
        <i className="uil-envelope text-lg leading-none"/>
        {unread > 0 &&
            <span className="absolute -top-1.5 -right-2 min-w-4 h-4 px-1 rounded-full bg-red-500 text-white text-[10px] font-semibold flex-row-item-center justify-center">
                {unread > 99 ? '99+' : unread}
            </span>
        }
    </Link>
}
