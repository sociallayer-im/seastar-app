'use client'

import {useEffect, useState} from 'react'
import {wechatCashierPrepay} from '@sola/sdk'
import {invokeWechatPay, isMobileWechatBrowser} from '@/utils/wechat_pay'
import type {CashierText as Text} from './text'

type View = 'working' | 'not_wechat' | 'cancelled' | 'failed' | 'expired' | 'done' | 'error'

/**
 * Client half of the hosted cashier (see page.tsx).
 *
 * 'start': in mobile WeChat, hand over to the authorize route; anywhere else
 * there is nothing this page can do, so it says so.
 * 'pay': redeem the code at the order's API, open the sheet, go back.
 *
 * Nothing here decides an order is paid. The sheet's "ok" only means it
 * closed; the event page waits for the server, as every checkout does.
 */
export default function CashierClient({text, apiBase, stage, token, code}: {
    text: Text, apiBase: string, stage: 'start' | 'pay' | 'expired', token: string, code: string
}) {
    const [view, setView] = useState<View>(stage === 'expired' ? 'expired' : 'working')
    const [message, setMessage] = useState('')
    const [returnUrl, setReturnUrl] = useState('')

    // Re-authorize for a retry: a code is single-use, so a second attempt
    // needs a fresh one. The token cookie is still set for 10 minutes.
    const restart = () => {
        window.location.replace(`/api/wechat/cashier?t=${encodeURIComponent(token)}`)
    }

    useEffect(() => {
        if (stage === 'expired') return
        if (!isMobileWechatBrowser()) {
            setView('not_wechat')
            return
        }
        if (stage === 'start') {
            restart()
            return
        }

        let cancelled = false
        void (async () => {
            const res = await wechatCashierPrepay(apiBase, token, code).catch(() => ({error: 'network'}) as const)
            if (cancelled) return
            if ('return_url' in res && res.return_url) setReturnUrl(res.return_url)
            if (!('pay_params' in res) || !res.pay_params) {
                const errCode = 'code' in res ? res.code : undefined
                if (errCode === 'NOT_PENDING' && 'return_url' in res && res.return_url) {
                    window.location.replace(res.return_url)
                    return
                }
                if (errCode === 'CASHIER_EXPIRED') {
                    setView('expired')
                    return
                }
                setMessage(res.error || '')
                setView('error')
                return
            }

            const outcome = await invokeWechatPay(res.pay_params)
            if (cancelled) return
            if (outcome === 'ok') {
                setView('done')
                // Back to where the buyer started — the API built this URL
                // itself, it is never taken from the query string.
                if (res.return_url) window.location.replace(res.return_url)
                return
            }
            setView(outcome === 'cancel' ? 'cancelled' : outcome === 'unavailable' ? 'not_wechat' : 'failed')
        })()
        return () => { cancelled = true }
    }, [])

    const body = {
        working: text.preparing,
        not_wechat: text.openInWechat,
        cancelled: text.cancelled,
        failed: text.failed,
        expired: text.expired,
        done: returnUrl ? text.done : text.doneElsewhere,
        error: text.error + message
    }[view]

    return <div className="max-w-sm mx-auto px-6 py-16 text-center">
        <div className="text-xl font-semibold mb-4">{text.title}</div>
        <div role="status" className="text-sm text-gray-600 flex items-center justify-center gap-2">
            {view === 'working' &&
                <span className="animate-spin inline-block w-4 h-4 border-2 border-current border-t-transparent rounded-full"/>}
            {body}
        </div>
        {/* 'error' too: a dropped request or a spent code (a reload) is
            cured by a fresh authorize, and the token cookie is still valid. */}
        {(view === 'cancelled' || view === 'failed' || view === 'error') && token &&
            <button className="mt-6 w-full rounded-lg bg-[#07c160] text-white py-2" onClick={restart}>{text.retry}</button>}
        {returnUrl && view !== 'working' &&
            <a className="mt-4 block text-sm text-blue-600 underline" href={returnUrl}>{text.back}</a>}
    </div>
}
