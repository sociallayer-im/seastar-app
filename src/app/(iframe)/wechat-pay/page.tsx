import {cookies} from 'next/headers'
import {notFound} from 'next/navigation'
import {WECHAT_CASHIER_API} from '@/app/config'
import {selectLang} from '@/app/actions'
import {CASHIER_STATE_COOKIE, CASHIER_TOKEN_COOKIE} from './cookies'
import CashierClient from './CashierClient'
import {CASHIER_TEXT} from './text'

/**
 * The hosted JSAPI cashier — served by the site whose domain IS registered
 * with the WeChat official account (soda.fan, WECHAT_CASHIER_API set), for
 * orders that belong to another deployment's API (sola.day).
 *
 *   /wechat-pay?t=<signed token>          → start: authorize (client decides,
 *                                            it alone can tell it is in WeChat)
 *   /wechat-pay?code=…&state=…            → back from WeChat: pay
 *
 * The state check happens here, server-side, against the cookie set when the
 * authorize began; the token comes from that same cookie, never the query on
 * the way back.
 */
export default async function WechatPayPage({searchParams}: {
    searchParams: Promise<{ t?: string, code?: string, state?: string }>
}) {
    if (!WECHAT_CASHIER_API) notFound()
    const params = await searchParams
    const {type} = await selectLang()
    const text = CASHIER_TEXT[type === 'zh' ? 'zh' : 'en']

    if (params.code) {
        const jar = await cookies()
        const expected = jar.get(CASHIER_STATE_COOKIE)?.value
        const token = jar.get(CASHIER_TOKEN_COOKIE)?.value
        const valid = !!expected && params.state === expected && !!token
        return <CashierClient text={text} apiBase={WECHAT_CASHIER_API}
                              stage={valid ? 'pay' : 'expired'} token={valid ? token : ''} code={valid ? params.code : ''}/>
    }

    return <CashierClient text={text} apiBase={WECHAT_CASHIER_API}
                          stage={params.t ? 'start' : 'expired'} token={params.t || ''} code=""/>
}
