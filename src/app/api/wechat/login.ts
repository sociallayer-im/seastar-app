import {NextRequest, NextResponse} from 'next/server'
import {getProfileDetailByAuth, trustedSignIn} from '@sola/sdk'
import {CLIENT_MODE, EMAIL_ONBOARDING, PHONE_LOGIN} from '@/app/config'
import {AUTH_FIELD, authCookieDomain, handleStep, sanitizeReturnTarget} from '@/utils'
import {STATE_COOKIE, WEB_STATE_COOKIE, WEB_ORIGIN, webCredentials, wechatWebConfigured, exchangeCode, requestOrigin, wechatConfigured} from './wechat'

/**
 * Where WeChat sends the user back with `?code=&state=`.
 *
 * Everything sensitive happens here, server-side: the code is redeemed with the
 * app secret, and the resulting identity is exchanged for a session through
 * NEXT_TOKEN — the shared credential for this trusted WeChat-only endpoint.
 * It must never reach the browser. Nothing the caller supplies is
 * trusted as an identity; only what WeChat returns for the code is.
 */
export async function completeWechatLogin(req: NextRequest, web = false) {
    const stateCookie = web ? WEB_STATE_COOKIE : STATE_COOKIE
    const nextToken = process.env.NEXT_TOKEN
    if (!(web ? wechatWebConfigured() : wechatConfigured()) || !nextToken) {
        console.error('wechat/callback: WeChat sign-in is not configured')
        return failure(req, stateCookie, web, 'wechat_unavailable')
    }

    const code = req.nextUrl.searchParams.get('code')
    const state = req.nextUrl.searchParams.get('state')
    const expected = req.cookies.get(stateCookie)?.value

    // A user who declines the consent screen comes back with no code.
    if (!code) return failure(req, stateCookie, web, 'wechat_cancelled')
    if (!state || !expected || state !== expected) {
        console.error('wechat/callback: state mismatch')
        return failure(req, stateCookie, web, 'wechat_state')
    }

    try {
        const identity = await exchangeCode(code, web ? webCredentials : undefined)
        if (!identity) return failure(req, stateCookie, web, 'wechat_failed')

        const {token} = await trustedSignIn({
            params: {
                ...(web ? {wechatWebOpenid: identity.openid} : {wechatOpenid: identity.openid}),
                wechatUnionid: identity.unionid,
                wechatNickname: identity.nickname,
                wechatAvatarUrl: identity.avatarUrl,
                nextToken
            },
            clientMode: CLIENT_MODE
        })

        // A WeChat-first account arrives with no phone, no email and no username,
        // so it has onboarding left — the same fork
        // clientCheckUserLoggedInAndRedirect takes for the other providers,
        // resolved here because this leg is a server-side redirect.
        const profile = await getProfileDetailByAuth({params: {authToken: token}, clientMode: CLIENT_MODE})

        // Everything host-derived comes from the FORWARDED origin, never
        // req.nextUrl / the Host header: behind Traefik those are the container's
        // own localhost:3000, so the redirect went to https://localhost:3000/...
        // and the cookie domain was computed from "localhost".
        const origin = web ? WEB_ORIGIN : requestOrigin(req)
        const host = new URL(origin).hostname
        // Mirrors onboardingTarget(): phone, then email, then username. A WeChat
        // account can only be merged into an existing one while it is still
        // unregistered, so both identity questions have to come before the
        // username. The phone step is not optional here and applies to every
        // account down this path by definition — everything arriving at this route
        // signed in through WeChat.
        const target = !profile
            ? sanitizeReturnTarget(req.cookies.get('return')?.value, host)
            : PHONE_LOGIN && !profile.phone
                ? '/bind-phone'
                : EMAIL_ONBOARDING && !profile.email
                    ? '/bind-email'
                    : handleStep(profile.name)
                        ?? sanitizeReturnTarget(req.cookies.get('return')?.value, host)

        const response = NextResponse.redirect(new URL(target, origin))
        // Deliberately NOT httpOnly: this is the same cookie setAuth() writes from
        // the browser, and client code reads it back with getAuth(). Scoped to the
        // registrable parent domain for the same reason setAuth is.
        response.cookies.set(AUTH_FIELD, token, {
            httpOnly: false,
            secure: true,
            sameSite: 'lax',
            path: '/',
            domain: authCookieDomain(host),
            maxAge: 365 * 24 * 60 * 60
        })
        response.cookies.delete(stateCookie)
        return response
    } catch {
        console.error('wechat/callback: login failed')
        return failure(req, stateCookie, web, 'wechat_failed')
    }
}

/** Back to the sign-in screen with a reason the page can show. */
const failure = (req: NextRequest, stateCookie: string, web: boolean, reason: string) => {
    // requestOrigin, not req.nextUrl.origin — see above.
    const response = NextResponse.redirect(new URL(`/signin?error=${reason}`, web ? WEB_ORIGIN : requestOrigin(req)))
    response.cookies.delete(stateCookie)
    return response
}
