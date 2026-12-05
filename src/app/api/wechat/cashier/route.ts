import {NextRequest, NextResponse} from 'next/server'
import {WECHAT_CASHIER_API} from '@/app/config'
import {CASHIER_STATE_COOKIE, CASHIER_TOKEN_COOKIE} from '@/app/(iframe)/wechat-pay/cookies'
import {authorizeUrl, requestOrigin, WECHAT_APP_ID} from '../wechat'

/**
 * First leg of the hosted JSAPI cashier (see /wechat-pay): a silent
 * snsapi_base authorize, returning to /wechat-pay with a code.
 *
 * The cashier exists so a site whose domain is not registered with the
 * official account (sola.day) can still take JSAPI payments: this domain is
 * the registered one, so the authorize and the payment sheet both happen here,
 * while the order, the merchant and the callback stay with the API that
 * signed the link (WECHAT_CASHIER_API).
 *
 * The payment token rides in a cookie rather than in redirect_uri: it is long,
 * and WeChat's redirect_uri should stay the bare page.
 */
export async function GET(req: NextRequest) {
    const t = req.nextUrl.searchParams.get('t') || ''
    if (!WECHAT_CASHIER_API || !WECHAT_APP_ID) return new NextResponse('Not found', {status: 404})
    const origin = requestOrigin(req)
    if (!t) return NextResponse.redirect(new URL('/wechat-pay', origin))

    const state = crypto.randomUUID()
    const response = NextResponse.redirect(authorizeUrl(`${origin}/wechat-pay`, state, 'snsapi_base'))
    const cookie = {
        httpOnly: true,
        secure: true,
        // 'lax': the browser comes back from weixin.qq.com, a cross-site
        // navigation a strict cookie would not survive.
        sameSite: 'lax' as const,
        path: '/',
        maxAge: 600
    }
    response.cookies.set(CASHIER_STATE_COOKIE, state, cookie)
    response.cookies.set(CASHIER_TOKEN_COOKIE, t, cookie)
    return response
}
