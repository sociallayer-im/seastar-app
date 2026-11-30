'use server'

import {cookies, headers} from 'next/headers'
import {getLangType} from '@/lang'
import {getLang} from '@/lang/server'
import {AUTH_FIELD} from '@/utils'
import {getProfileDetailByAuth, ProfileDetail} from '@sola/sdk'
import {CLIENT_MODE, REQUIRE_HANDLE} from '@/app/config'
import {cache} from 'react'

// Per-request dedupe (React cache): the layout and nearly every page's data.ts
// both resolve the current profile, so this halves those calls without the
// cross-request staleness a process-global cache had.
const currProfileByToken = cache(async (authToken: string): Promise<ProfileDetail | null> => {
    const profile = await getProfileDetailByAuth({
        params: {authToken: authToken},
        clientMode: CLIENT_MODE
    })
    if (!profile) return null
    // A nameless account has no profile URL. While a handle is required, treat
    // it as signed-out so pages don't address /profile/undefined. When the
    // deployment turns that requirement off, the session is real.
    if (REQUIRE_HANDLE && !profile.name) return null
    return profile
})

export const selectLang = async function () {
    const acceptLanguage = (await headers()).get('accept-language')
    const cookieLang = (await cookies()).get('lang')?.value

    const type = getLangType(acceptLanguage, cookieLang)
    return {
        type: type,
        lang: getLang(type)
    }
}

export const getServerSideAuth = async () => {
    return (await cookies()).get(AUTH_FIELD)?.value
}

export const getCurrProfile = async function () {
    const authToken = await getServerSideAuth()
    if (!authToken) {
        return null
    }

    return currProfileByToken(authToken)
}
