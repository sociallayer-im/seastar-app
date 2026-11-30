import {redirect} from 'next/navigation'
import {getProfileDetailByAuth} from '@sola/sdk'
import {getServerSideAuth, selectLang} from '@/app/actions'
import {CLIENT_MODE, EMAIL_ONBOARDING, PHONE_LOGIN} from '@/app/config'
import {returnTargetFromCookies} from '@/app/(auth)/authRedirect'
import {handleStep} from '@/utils'
import BindPhoneForm from '@/app/(auth)/bind-phone/BindPhoneForm'

/**
 * Attach a mobile number. Required for a WeChat account (onboardingTarget), and
 * also before an OAuth consent screen that asked for the phone scope — that
 * return path sets ?return=/oauth/authorize so the verified number is in place
 * before the browser is sent back to the client.
 */
export default async function BindPhonePage() {
    if (!PHONE_LOGIN) redirect('/signin')

    const authToken = await getServerSideAuth()
    if (!authToken) redirect('/signin')

    const profile = await getProfileDetailByAuth({params: {authToken}, clientMode: CLIENT_MODE})
    if (!profile) redirect('/signin')
    // The backend only lets a number be set once, so there is nothing to do
    // here for an account that already has one — move it along the same chain
    // onboardingTarget would.
    if (profile.phone) {
        redirect(EMAIL_ONBOARDING && !profile.email ? '/bind-email' : handleStep(profile.name) ?? await returnTargetFromCookies())
    }

    const {lang} = await selectLang()
    const back = await returnTargetFromCookies()

    return <div className="w-full min-h-[calc(100svh-48px)] flex flex-row justify-center items-center relative z-10">
        <BindPhoneForm lang={lang} forOauth={back.startsWith('/oauth/authorize')}/>
    </div>
}
