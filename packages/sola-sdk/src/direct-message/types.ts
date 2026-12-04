import {Profile} from '../profile'

/** soon users.dm_policy — who may start a conversation with me. */
export type DmPolicy = 'everyone' | 'community' | 'following' | 'nobody'

/** Why sending is refused (ConversationsController / DirectMessaging codes). */
export type DmRefusal = 'self' | 'unavailable' | 'policy' | 'new_account' | 'awaiting_reply' | 'rate_limited'

export interface DirectMessage {
    id: string
    conversation_id: string
    /** null once the sender's account is deleted. */
    sender_id: string | null
    body: string
    created_at: string
    mine: boolean
}

export interface ConversationSummary {
    id: string
    /** 'request' = from someone I don't know yet, waiting for me to accept or reply. */
    status: 'inbox' | 'request'
    muted: boolean
    /** I blocked the other person. */
    blocked: boolean
    /** null when their account was deleted. */
    other_user: Profile | null
    last_message: DirectMessage | null
    last_message_at: string | null
    unread_count: number
    last_read_at: string | null
}

export interface ConversationDetail extends ConversationSummary {
    can_send: boolean
    reason: DmRefusal | null
}

export interface DmPermission {
    can_send: boolean
    reason: DmRefusal | null
    conversation_id: string | null
}

export interface DmUnreadCount {
    inbox: number
    requests: number
}

export interface BlockedUser {
    id: string
    target_user_id: string
    target_user: Profile | null
    created_at: string
}
