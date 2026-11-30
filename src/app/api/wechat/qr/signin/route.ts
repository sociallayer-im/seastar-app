import {NextRequest, NextResponse} from 'next/server'
import {WEB_ORIGIN, WEB_STATE_COOKIE, webCredentials, wechatWebConfigured, requestOrigin} from '../../wechat'

export async function GET(req: NextRequest) {
    // Set the state cookie on the same host that receives the callback.
    if (requestOrigin(req) !== WEB_ORIGIN) {
        return NextResponse.redirect(new URL('/api/wechat/qr/signin', WEB_ORIGIN))
    }
    if (!wechatWebConfigured()) {
        return NextResponse.redirect(new URL('/signin?error=wechat_unavailable', WEB_ORIGIN))
    }
    const state = crypto.randomUUID()
    const params = new URLSearchParams({
        appid: webCredentials.appid!,
        redirect_uri: `${WEB_ORIGIN}/api/wechat/qr/callback`,
        response_type: 'code',
        scope: 'snsapi_login',
        state
    })
    const response = NextResponse.redirect(`https://open.weixin.qq.com/connect/qrconnect?${params}#wechat_redirect`)
    response.cookies.set(WEB_STATE_COOKIE, state, {
        httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: 600
    })
    return response
}
