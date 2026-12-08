import {SolaSdkFunctionParams} from '../types'
import {request, Paginated} from '../request'
import type {RefundFeeMode} from '../event/ticket'

/**
 * WeChat Pay (backend: soon design/WECHAT_INTEGRATION.md §2).
 *
 * These endpoints exist only on deployments with WECHAT_PAY_ENABLED (CN) and
 * an installed merchant — on SG they 404, so callers should gate on
 * NEXT_PUBLIC_WECHAT_PAY_ENABLED first, exactly as with the Stripe module.
 */

/**
 * What WeixinJSBridge.invoke('getBrandWCPayRequest', …) expects, verbatim.
 * The key casing is WeChat's, not ours — renaming any of it breaks the call.
 *
 * paySign is computed server-side with the merchant private key. Nothing here
 * can be produced or altered in the browser, which is also why the bridge's
 * own success callback proves nothing and never marks an order paid.
 */
export interface WechatPayParams {
    appId: string
    timeStamp: string
    nonceStr: string
    package: string
    signType: 'RSA'
    paySign: string
}

/**
 * Places the JSAPI order for a pending WeChat ticket order.
 *
 * Throws with `code: 'OPENID_REQUIRED'` when the buyer's account carries no
 * WeChat openid — everyone who signed in by email rather than through WeChat.
 * That is recoverable, not fatal: send them through /api/wechat/bind-openid
 * (a silent snsapi_base authorize) and retry.
 */
export const createWechatPrepay = async ({params, clientMode}: SolaSdkFunctionParams<{
    ticketItemId: string,
    authToken: string
}>) => {
    return await request<{ result: string, pay_params: WechatPayParams }>(
        '/tickets/wechat_prepay', {
            method: 'POST',
            body: {ticket_item_id: params.ticketItemId},
            authToken: params.authToken,
            clientMode
        })
}

/** WithdrawalBlueprint. amount/currency are minor units, like TicketItem. */
export interface Withdrawal {
    id: string
    amount: number
    currency: string
    status: 'pending' | 'completed' | 'rejected'
    bank_name: string
    bank_account_number: string
    bank_account_name: string
    note: string | null
    processed_at: string | null
    created_at: string
    /** Which of the group's managers asked for it (absent on an older backend). */
    requested_by?: string
    /** A request against the requester's own pool, not the group's. */
    personal?: boolean
}

/**
 * A group's pooled WeChat balance, in minor units. `available_amount` is what
 * a withdrawal would take; the optional fields explain how it was arrived at
 * (absent on a backend that predates the breakdown — render without them).
 */
export interface WithdrawalBalance {
    currency: string
    available_amount: number
    /** Settled and paid out. */
    total_withdrawn: number
    /** Everything buyers paid by WeChat Pay. */
    gross_amount?: number
    /** Of that, what went back to buyers. */
    refunded_amount?: number
    /** Payment + platform fee on what was kept. */
    fee_amount?: number
    fee_percent?: number
    /** Requested, not yet settled. */
    pending_amount?: number
    /** Refunds sent to buyers that have not landed yet — already held back. */
    refunding_amount?: number
    /** Refunded after it was withdrawn: made up from the group's next sales. */
    overdrawn_amount?: number
    /** Paid for events that have not ended yet — the group's, not yet withdrawable. */
    held_amount?: number
    /** How long an order with no event is held after payment. */
    hold_days_without_event?: number
    /** Service fees the group owes on refunded orders ('organizer' rule). */
    refund_fee_amount?: number
    /** The group's refund-fee rule. */
    refund_fee_mode?: RefundFeeMode
}

/** One group the caller manages, with its pooled WeChat balance — or, with
 *  `personal`, the caller's own pool in that group: revenue of events a
 *  manager routed to them as organizer (Event#wechat_payee). */
export interface WithdrawalGroup extends WithdrawalBalance {
    id: string
    name: string
    personal?: boolean
}

/**
 * WeChat is single-merchant mode (design/WECHAT_INTEGRATION.md §2.2): every
 * group's WeChat revenue sits in the platform's own merchant account, not
 * the organizer's, so it is settled out by hand rather than transferred
 * automatically. This module is that request queue, not a payout API.
 *
 * Balance is pooled per GROUP, not per user — a group can have more than one
 * manager, and any of them may request the group's withdrawal. Every call
 * below except `groups` takes the group whose pool is being read/drawn from.
 */

/** Every group the caller manages (owner/manager), each with its current balance — for the group picker. */
export const getWithdrawalGroups = async ({params, clientMode}: SolaSdkFunctionParams<{
    authToken: string
}>) => {
    const res = await request<{ groups: WithdrawalGroup[] }>('/withdrawals/groups', {
        authToken: params.authToken,
        clientMode,
        noCache: true
    })
    return res.groups
}

/**
 * Every pool the caller can withdraw from: the groups they manage, then their
 * own personal pools (entries with `personal: true`). An older backend has no
 * `personal` key, which reads as none.
 */
export const getWithdrawalPools = async ({params, clientMode}: SolaSdkFunctionParams<{
    authToken: string
}>) => {
    const res = await request<{ groups: WithdrawalGroup[], personal?: WithdrawalGroup[] }>('/withdrawals/groups', {
        authToken: params.authToken,
        clientMode,
        noCache: true
    })
    return [...res.groups, ...(res.personal || []).map(p => ({...p, personal: true}))]
}

/** Where an event's WeChat revenue goes: the group's pool, or its organizer's own. Group owners/managers only. */
export const setEventWechatPayee = async ({params, clientMode}: SolaSdkFunctionParams<{
    eventId: string,
    payee: 'owner' | 'group',
    authToken: string
}>) => {
    return await request<{wechat_payee: 'owner' | 'group'}>(`/events/${params.eventId}/wechat_payee`, {
        method: 'POST',
        body: {payee: params.payee},
        authToken: params.authToken,
        clientMode
    })
}

/** Every withdrawal ever requested against this group's pool, by any of its managers. */
export const getGroupWithdrawals = async ({params, clientMode}: SolaSdkFunctionParams<{
    groupId: string,
    /** The caller's own pool in the group instead of the group's. */
    personal?: boolean,
    authToken: string
}>) => {
    return await request<Withdrawal[]>('/withdrawals', {
        params: {group_id: params.groupId, personal: params.personal ? 'true' : undefined},
        authToken: params.authToken,
        clientMode,
        noCache: true
    })
}

/** 96% of the group's net WeChat revenue (refunds already netted out), minus what's already requested/paid by any of its managers. */
export const getWithdrawalBalance = async ({params, clientMode}: SolaSdkFunctionParams<{
    groupId: string,
    personal?: boolean,
    authToken: string
}>) => {
    return await request<WithdrawalBalance>('/withdrawals/balance', {
        params: {group_id: params.groupId, personal: params.personal ? 'true' : undefined},
        authToken: params.authToken,
        clientMode,
        noCache: true
    })
}

/** Withdraws the group's entire available balance — there is no partial-amount input by design. */
export const createWithdrawal = async ({params, clientMode}: SolaSdkFunctionParams<{
    groupId: string,
    personal?: boolean,
    bankName: string,
    bankAccountNumber: string,
    bankAccountName: string,
    authToken: string
}>) => {
    return await request<Withdrawal>('/withdrawals', {
        method: 'POST',
        body: {
            group_id: params.groupId,
            personal: params.personal || undefined,
            bank_name: params.bankName,
            bank_account_number: params.bankAccountNumber,
            bank_account_name: params.bankAccountName
        },
        authToken: params.authToken,
        clientMode
    })
}

/**
 * Attaches a WeChat identity to the signed-in account.
 *
 * Server-side only: it needs NEXT_TOKEN, which must never reach the browser,
 * and the openid is only trustworthy because the caller has just redeemed the
 * authorization code with the app secret. Called from the
 * /api/wechat/bind-openid callback route handler.
 */
export const bindWechatIdentity = async ({params, clientMode}: SolaSdkFunctionParams<{
    authToken: string,
    wechatOpenid: string,
    wechatUnionid?: string,
    /** From WeChat's /sns/userinfo — used as the display name (nickname), never as the account's handle. */
    wechatNickname?: string,
    /** From WeChat's /sns/userinfo (headimgurl) — only ever fills a blank avatar server-side, never overwrites one. */
    wechatAvatarUrl?: string,
    nextToken: string
}>) => {
    return await request<{ id: string }>('/auth/bind_wechat', {
        method: 'POST',
        body: {
            wechat_openid: params.wechatOpenid,
            wechat_unionid: params.wechatUnionid,
            wechat_nickname: params.wechatNickname,
            wechat_avatar_url: params.wechatAvatarUrl,
            next_token: params.nextToken
        },
        authToken: params.authToken,
        clientMode
    })
}

/**
 * Platform-admin view over every withdrawal request, across every group —
 * WithdrawalBlueprint's :admin view. There is no transfer API behind
 * Withdrawal, so `update` below is the only way a request ever leaves
 * "pending": an operator pays the bank details by hand and records the
 * outcome through it.
 */
export interface WithdrawalAdmin extends Withdrawal {
    group_id: string
    group_name: string
    user_id: string
    requested_by: string
    processed_by_id: string | null
    processed_by_name: string | null
    /** Set when this is the payee's own pool rather than the group's. */
    payee_id?: string | null
}

export const getAllWithdrawals = async ({params, clientMode}: SolaSdkFunctionParams<{
    authToken: string, page?: number, limit?: number, status?: string
}>) => {
    return await request<Paginated<WithdrawalAdmin>>('/admin/withdrawals', {
        clientMode,
        authToken: params.authToken,
        params: {page: params.page, limit: params.limit, status: params.status},
        noCache: true
    })
}

/** Settles (completed) or rejects a pending withdrawal. Only a pending one can be updated. */
export const updateWithdrawalStatus = async ({params, clientMode}: SolaSdkFunctionParams<{
    id: string, status: 'completed' | 'rejected', note?: string, authToken: string
}>) => {
    return await request<WithdrawalAdmin>(`/admin/withdrawals/${params.id}`, {
        method: 'PATCH',
        body: {status: params.status, note: params.note},
        authToken: params.authToken,
        clientMode
    })
}

/**
 * Hosted JSAPI cashier (soon WechatCashier). For a deployment whose own domain
 * is not registered with the WeChat official account (sola.day): the backend
 * signs a short-lived link to the cashier page on a registered domain
 * (soda.fan), opened inside WeChat or scanned as a QR code.
 */
export const createWechatCashier = async ({params, clientMode}: SolaSdkFunctionParams<{
    ticketItemId: string,
    authToken: string
}>) => {
    return await request<{ cashier_url: string, expires_in: number }>(
        `/tickets/${encodeURIComponent(params.ticketItemId)}/wechat_cashier`, {
            method: 'POST',
            authToken: params.authToken,
            clientMode
        })
}

export interface WechatCashierPrepay {
    pay_params?: WechatPayParams
    return_url?: string
    error?: string
    code?: string
}

/**
 * Called BY the cashier page, against the API that owns the order — which is
 * not this deployment's own API, so it takes the base URL explicitly instead
 * of going through `request`. No session: the signed token `t` is the
 * credential, and `code` is the 网页授权 code the backend redeems for the
 * payer's openid. Resolves with the error body instead of throwing, because
 * the page acts on its `code` and `return_url`.
 */
export const wechatCashierPrepay = async (apiBase: string, t: string, code: string): Promise<WechatCashierPrepay> => {
    const resp = await fetch(`${apiBase.replace(/\/$/, '')}/api/v1/wechat_cashier/prepay`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({t, code}),
        cache: 'no-store'
    })
    const data = await resp.json().catch(() => ({})) as WechatCashierPrepay
    return resp.ok ? data : {...data, error: data.error || `Request failed (${resp.status})`}
}

/** A group and its refund-fee rule, for the platform-admin settings page. */
export interface RefundFeeGroup {
    id: string
    name: string
    nickname: string | null
    wechat_refund_fee_mode: RefundFeeMode
    wechat_refund_fee_percent: number
}

/** Groups that take WeChat Pay — or, with `q`, any group matching it. Platform admins only. */
export const getRefundFeeGroups = async ({params, clientMode}: SolaSdkFunctionParams<{
    authToken: string, q?: string, page?: number, limit?: number
}>) => {
    return await request<Paginated<RefundFeeGroup>>('/admin/refund_fees', {
        clientMode,
        authToken: params.authToken,
        params: {q: params.q, page: params.page, limit: params.limit},
        noCache: true
    })
}

/** Sets who bears the service fee on a group's WeChat Pay refunds, from now on. Platform admins only. */
export const updateRefundFeeMode = async ({params, clientMode}: SolaSdkFunctionParams<{
    groupId: string, mode: RefundFeeMode, authToken: string
}>) => {
    return await request<RefundFeeGroup>(`/admin/refund_fees/${params.groupId}`, {
        method: 'PATCH',
        body: {mode: params.mode},
        authToken: params.authToken,
        clientMode
    })
}
