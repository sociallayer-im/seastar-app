'use client'

import {useEffect, useState} from 'react'
import {createWechatCashier, getPurchasedTicketItemsByProfileNameAndEventId} from '@sola/sdk'
import {Dictionary} from '@/lang'
import {CLIENT_MODE} from '@/app/config'
import {getAuth} from '@/utils'
import {isMobileWechatBrowser} from '@/utils/wechat_pay'
import QRcode from '@/components/client/QRcode'

/**
 * WeChat Pay through the hosted cashier (NEXT_PUBLIC_WECHAT_CASHIER) — for a
 * site whose own domain is not registered with the WeChat official account.
 *
 * Asks the API for a signed cashier link. Inside mobile WeChat the buyer is
 * simply sent there (and comes back to ?payment=success, which PaymentReturn
 * handles). Anywhere else the link is shown as a QR code to scan with WeChat,
 * and this waits — on the server's word, never the browser's — until the
 * order is paid, for as long as the link is valid.
 *
 * Returns 'redirected' when it navigated away. Throws what the API threw.
 */
export async function startWechatCashier(ticketItemId: string): Promise<{redirected: true} | {url: string, expiresIn: number}> {
    const {cashier_url, expires_in} = await createWechatCashier({
        params: {ticketItemId, authToken: getAuth()!},
        clientMode: CLIENT_MODE
    })
    if (isMobileWechatBrowser()) {
        window.location.assign(cashier_url)
        return {redirected: true}
    }
    return {url: cashier_url, expiresIn: expires_in}
}

export default function WechatCashierQr({lang, url, expiresIn, eventId, profileName, ticketItemId, onPaid, onExpired}: {
    lang: Dictionary
    url: string
    expiresIn: number
    eventId: string
    profileName: string
    ticketItemId: string
    onPaid: () => void
    onExpired: () => void
}) {
    const [paid, setPaid] = useState(false)
    const [copied, setCopied] = useState(false)

    // A phone browser cannot scan its own screen: the link can be pasted into
    // a WeChat chat (e.g. File Transfer) and opened from there instead.
    const copyLink = async () => {
        try {
            await navigator.clipboard.writeText(url)
            setCopied(true)
        } catch {
            window.prompt(lang['Copy this link and open it in WeChat'], url)
        }
    }

    useEffect(() => {
        let stopped = false
        const deadline = Date.now() + expiresIn * 1000
        void (async () => {
            while (!stopped && Date.now() < deadline) {
                await new Promise(resolve => setTimeout(resolve, 3000))
                if (stopped) return
                try {
                    const items = await getPurchasedTicketItemsByProfileNameAndEventId({
                        params: {profileName, eventId, authToken: getAuth()!},
                        clientMode: CLIENT_MODE
                    })
                    if (items.some(item => item.id === ticketItemId)) {
                        setPaid(true)
                        onPaid()
                        return
                    }
                } catch (e) {
                    // A dropped poll is not an answer — keep asking.
                    console.error(e)
                }
            }
            if (!stopped) onExpired()
        })()
        return () => { stopped = true }
    }, [url])

    return <div className="my-3 border-t pt-3 flex flex-col items-center text-center">
        <div className="font-semibold mb-2">{lang['Scan with WeChat to pay']}</div>
        <div className="bg-white p-2 rounded-lg border">
            <QRcode text={url} size={[240, 240]}/>
        </div>
        <button type="button" className="mt-2 text-xs text-blue-600 underline" onClick={() => void copyLink()}>
            {copied ? lang['Link copied, open it in WeChat'] : lang['Copy this link and open it in WeChat']}
        </button>
        <div role="status" className="mt-2 text-xs text-gray-500 flex items-center gap-2">
            {!paid && <span className="animate-spin inline-block w-3 h-3 border-2 border-current border-t-transparent rounded-full"/>}
            {paid ? lang['Payment confirmed'] : lang['Waiting for payment']}
        </div>
    </div>
}
