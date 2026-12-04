'use client'

import {Dictionary} from '@/lang'
import {DmRefusal, SolaApiError} from '@sola/sdk'
import {Fragment, ReactNode} from 'react'

/**
 * Shared bits of the direct-message UI. Nothing here is real-time: the header
 * polls the unread count, and an open conversation polls for new messages.
 * Anything that changes read state fires DM_CHANGED so the header badge and
 * the conversation list refresh at once instead of on their next poll.
 */
export const DM_CHANGED = 'sola:dm-changed'
/** Fired by the header with {detail: number} — the unread total, for the profile menu. */
export const DM_UNREAD = 'sola:dm-unread'

export const notifyDmChanged = () => {
    if (typeof window !== 'undefined') window.dispatchEvent(new Event(DM_CHANGED))
}

export function refusalText(lang: Dictionary, code: DmRefusal | string | null | undefined) {
    const key = `DM refused ${code}` as keyof Dictionary
    return (code && lang[key]) || lang['DM refused unavailable']
}

/** The message for a failed DM call: a refusal code when soon sent one, else the error text. */
export function dmErrorText(lang: Dictionary, e: unknown) {
    if (e instanceof SolaApiError && e.code) return refusalText(lang, e.code)
    return e instanceof Error ? e.message : lang['DM Failed']
}

const URL_RE = /(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])/g

/** Plain text with http(s) links made clickable; nothing else is interpreted. */
export function Linkified({text}: {text: string}): ReactNode {
    const parts = text.split(URL_RE)
    return parts.map((part, i) => i % 2 === 1
        ? <a key={i} href={part} target="_blank" rel="noopener noreferrer nofollow ugc"
             className="underline break-all">{part}</a>
        : <Fragment key={i}>{part}</Fragment>)
}
