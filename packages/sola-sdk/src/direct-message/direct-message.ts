import {SolaSdkFunctionParams} from '../types'
import {request} from '../request'
import {
    BlockedUser, ConversationDetail, ConversationSummary, DirectMessage, DmPermission, DmPolicy, DmUnreadCount
} from './types'

/**
 * Direct messages (soon design/DIRECT_MESSAGES.md). Not real-time: callers
 * poll. Every endpoint 404s while soon's MESSAGES_ENABLED is off. Refusals
 * come back as SolaApiError with a `code` (see DmRefusal).
 */

export const getConversations = async ({params, clientMode}: SolaSdkFunctionParams<{
    box?: 'inbox' | 'requests',
    page?: number,
    authToken: string,
}>) => {
    return await request<{data: ConversationSummary[], meta: {page: number, total: number, next_page: number | null}}>(
        '/conversations', {params: {box: params.box, page: params.page}, authToken: params.authToken, clientMode, noCache: true})
}

export const getDmUnreadCount = async ({params, clientMode}: SolaSdkFunctionParams<{authToken: string}>) => {
    return await request<DmUnreadCount>('/conversations/unread_count', {authToken: params.authToken, clientMode, noCache: true})
}

export const getConversation = async ({params, clientMode}: SolaSdkFunctionParams<{id: string, authToken: string}>) => {
    return await request<ConversationDetail>(`/conversations/${params.id}`, {authToken: params.authToken, clientMode, noCache: true})
}

/** Oldest first. `before` pages back; `after` fetches what is new since a message. */
export const getConversationMessages = async ({params, clientMode}: SolaSdkFunctionParams<{
    id: string,
    before?: string,
    after?: string,
    authToken: string,
}>) => {
    return await request<{data: DirectMessage[], has_more: boolean}>(`/conversations/${params.id}/messages`, {
        params: {before: params.before, after: params.after}, authToken: params.authToken, clientMode, noCache: true
    })
}

/** Messages someone by handle or id: continues the existing conversation or starts one. */
export const sendDirectMessage = async ({params, clientMode}: SolaSdkFunctionParams<{
    to: string,
    body: string,
    authToken: string,
}>) => {
    return await request<{conversation_id: string, message: DirectMessage}>('/conversations', {
        method: 'POST', body: {to: params.to, body: params.body}, authToken: params.authToken, clientMode
    })
}

export const replyInConversation = async ({params, clientMode}: SolaSdkFunctionParams<{
    id: string,
    body: string,
    authToken: string,
}>) => {
    return await request<DirectMessage>(`/conversations/${params.id}/messages`, {
        method: 'POST', body: {body: params.body}, authToken: params.authToken, clientMode
    })
}

type ConversationAction = 'read' | 'accept' | 'mute' | 'unmute'

export const conversationAction = async ({params, clientMode}: SolaSdkFunctionParams<{
    id: string,
    action: ConversationAction,
    authToken: string,
}>) => {
    return await request(`/conversations/${params.id}/${params.action}`, {method: 'POST', authToken: params.authToken, clientMode})
}

/** Clears the conversation for me only. */
export const deleteConversation = async ({params, clientMode}: SolaSdkFunctionParams<{id: string, authToken: string}>) => {
    return await request(`/conversations/${params.id}`, {method: 'DELETE', authToken: params.authToken, clientMode})
}

/** May I message this person (handle or id)? Also returns our conversation, if any. */
export const getDmPermission = async ({params, clientMode}: SolaSdkFunctionParams<{user: string, authToken: string}>) => {
    return await request<DmPermission>(`/users/${encodeURIComponent(params.user)}/dm_permission`, {
        authToken: params.authToken, clientMode, noCache: true
    })
}

export const reportDirectMessage = async ({params, clientMode}: SolaSdkFunctionParams<{
    messageId: string,
    reason: string,
    authToken: string,
}>) => {
    return await request(`/messages/${params.messageId}/report`, {
        method: 'POST', body: {reason: params.reason}, authToken: params.authToken, clientMode
    })
}

export const updateDmSettings = async ({params, clientMode}: SolaSdkFunctionParams<{
    dmPolicy?: DmPolicy,
    dmEmail?: boolean,
    authToken: string,
}>) => {
    return await request('/users/me', {
        method: 'PATCH', body: {user: {dm_policy: params.dmPolicy, dm_email: params.dmEmail}},
        authToken: params.authToken, clientMode
    })
}

export const getBlockedUsers = async ({params, clientMode}: SolaSdkFunctionParams<{authToken: string}>) => {
    return await request<{data: BlockedUser[]}>('/blocks', {params: {limit: 100}, authToken: params.authToken, clientMode, noCache: true})
}

export const blockUser = async ({params, clientMode}: SolaSdkFunctionParams<{userId: string, authToken: string}>) => {
    return await request<BlockedUser>('/blocks', {
        method: 'POST', body: {target_user_id: params.userId}, authToken: params.authToken, clientMode
    })
}

export const unblockUser = async ({params, clientMode}: SolaSdkFunctionParams<{blockId: string, authToken: string}>) => {
    return await request(`/blocks/${params.blockId}`, {method: 'DELETE', authToken: params.authToken, clientMode})
}
