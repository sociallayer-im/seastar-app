'use client'

import Link from 'next/link'
import {useEffect, useState} from 'react'
import {getDmPermission} from '@sola/sdk'
import {CLIENT_MODE, MESSAGES} from '@/app/config'
import {getAuth} from '@/utils'

/**
 * "Message" entry on profiles and community cards. Asks soon first and
 * renders nothing unless I may write (or we already have a conversation),
 * so nobody is shown a button that can only fail.
 */
export default function MessageButton({user, viewerId, label, className, children}: {
    /** Handle or id of the person to message. */
    user: string,
    viewerId?: string | null,
    label: string,
    className?: string,
    children?: React.ReactNode,
}) {
    const [href, setHref] = useState<string | null>(null)

    useEffect(() => {
        const authToken = getAuth()
        if (!MESSAGES || !authToken || !user || user === viewerId) return
        let cancelled = false
        getDmPermission({params: {user, authToken}, clientMode: CLIENT_MODE})
            .then(res => {
                if (cancelled) return
                if (res.conversation_id) setHref(`/messages/${res.conversation_id}`)
                else if (res.can_send) setHref(`/messages/new?to=${encodeURIComponent(user)}`)
            })
            .catch(() => {})
        return () => { cancelled = true }
    }, [user, viewerId])

    if (!href) return null
    return <Link href={href} className={className} title={label} aria-label={label}>
        {children || label}
    </Link>
}
