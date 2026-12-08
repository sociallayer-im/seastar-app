'use client'

import Link from 'next/link'
import {useEffect, useState} from 'react'
import {Dictionary} from '@/lang'
import {CLIENT_MODE, CRYPTO_PAYMENT_ENABLED, STRIPE_ENABLED, WECHAT_PAY_ENABLED} from '@/app/config'
import {formatOrderAmount, getAuth} from '@/utils'
import {refundFeeRuleText} from '@/utils/refund_fee'
import {WithdrawalGroup, getWithdrawalPools} from '@sola/sdk'
import StripeKeysManager from '../StripeKeysManager'

/**
 * Everything an organizer sets up to get paid, in one place and in the order
 * the product offers the rails: WeChat Pay, card (Stripe), crypto.
 *
 * Each section answers the same three questions, because the rails differ on
 * exactly these: is there anything to set up, where does the money go, and
 * how does it reach me. Before this the Stripe keys sat at the bottom of the
 * profile form and WeChat withdrawals behind a separate link, with nothing
 * saying how the three relate.
 */
export default function PaymentSettings({lang, handle}: { lang: Dictionary, handle: string }) {
    return <div className="max-w-lg mx-auto px-4 py-6">
        <div className="font-semibold text-lg mb-1">{lang['Payment settings']}</div>
        <div className="text-xs text-gray-500 mb-5">{lang['Payment settings intro']}</div>

        {WECHAT_PAY_ENABLED && <WechatSection lang={lang} handle={handle}/>}

        {STRIPE_ENABLED &&
            <Section icon="/images/payment_icon/stripe.png" iconClass="rounded-full"
                     title={lang['Card Payment (Stripe)']} summary={lang['Card rail summary']}>
                <StripeKeysManager lang={lang}/>
            </Section>
        }

        {CRYPTO_PAYMENT_ENABLED &&
            <Section icon="/images/payment_icon/usdc_32.webp" iconClass="rounded-full"
                     title={lang['Crypto payment']} summary={lang['Crypto rail summary']}>
                <div className="text-xs text-gray-500">{lang['Crypto settings note']}</div>
            </Section>
        }
    </div>
}

function Section({icon, iconClass, title, summary, children}: {
    icon: string, iconClass: string, title: string, summary: string, children: React.ReactNode
}) {
    return <div className="border border-gray-200 rounded-lg p-4 mb-4">
        <div className="flex-row-item-center font-semibold">
            <img src={icon} className={`w-5 h-5 mr-2 ${iconClass}`} alt=""/>
            {title}
        </div>
        <div className="text-xs text-gray-500 mt-1 mb-3">{summary}</div>
        {children}
    </div>
}

function WechatSection({lang, handle}: { lang: Dictionary, handle: string }) {
    const [groups, setGroups] = useState<WithdrawalGroup[] | null>(null)
    const [failed, setFailed] = useState(false)

    useEffect(() => {
        const authToken = getAuth()
        if (!authToken) return
        // Groups the caller manages, plus their own pools from events whose
        // revenue a manager routed to them.
        getWithdrawalPools({params: {authToken}, clientMode: CLIENT_MODE})
            .then(setGroups)
            .catch(e => {
                console.error(e)
                setFailed(true)
            })
    }, [])

    const withdrawalsHref = `/profile/${encodeURIComponent(handle)}/edit/withdrawals`

    return <Section icon="/images/payment_icon/wechat_pay.svg" iconClass="rounded-sm"
                    title={lang['WeChat Pay']} summary={lang['WeChat Pay rail summary']}>
        <div className="text-xs text-gray-500 mb-1">{lang['WeChat Pay organizer note']}</div>
        <div className="text-xs text-gray-500 mb-3">{lang['WeChat Pay hold note']}</div>

        {failed && <div className="text-xs text-red-500">{lang['Failed to load']}</div>}
        {groups?.length === 0 &&
            <div className="text-xs text-gray-400">{lang['No groups to manage withdrawals for']}</div>}

        {groups?.map(g =>
            <div key={`${g.personal ? 'me' : 'group'}:${g.id}`} className="flex items-center justify-between gap-3 border-t border-gray-100 py-2 text-sm">
                <div className="min-w-0">
                    <div className="truncate">{g.name}{g.personal ? ` · ${lang['My event revenue']}` : ''}</div>
                    {!!g.held_amount &&
                        <div className="text-xs text-gray-500">
                            {lang['Withdrawal held']}: {formatOrderAmount(g.held_amount, g.currency)}
                        </div>}
                    {/* Per group: the platform sets this rule group by group. */}
                    {g.refund_fee_mode !== undefined &&
                        <div className="text-xs text-gray-500">{refundFeeRuleText(lang, g.refund_fee_mode, g.fee_percent)}</div>}
                    {!!g.pending_amount &&
                        <div className="text-xs text-blue-700">
                            {lang['Awaiting settlement']}: {formatOrderAmount(g.pending_amount, g.currency)}
                        </div>}
                </div>
                <div className="text-right shrink-0">
                    <div className="font-semibold">{formatOrderAmount(g.available_amount, g.currency)}</div>
                    <div className="text-xs text-gray-400">{lang['Available to withdraw']}</div>
                </div>
            </div>
        )}

        {!!groups?.length &&
            <Link href={withdrawalsHref}
                  className="flex-row-item-center justify-between border border-gray-200 rounded-lg p-3 mt-3">
                <div>
                    <div className="font-semibold text-sm">{lang['WeChat Pay Withdrawals']}</div>
                    <div className="text-xs text-gray-500 mt-0.5">{lang['View your withdrawal records and request a withdrawal']}</div>
                </div>
                <i className="uil-angle-right-b text-2xl text-gray-400"/>
            </Link>
        }
    </Section>
}
