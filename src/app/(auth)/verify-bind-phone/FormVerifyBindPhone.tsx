'use client'

import {Dictionary} from '@/lang'
import {bindPhone, getProfileDetailByAuth, isBindEmailMerged, requestPhoneCode} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import useModal from '@/components/client/Modal/useModal'
import {useToast} from '@/components/shadcn/Toast/use-toast'
import {getAuth, onboardingTarget, returnTarget, setAuth} from '@/utils'
import {useRouter} from 'next/navigation'
import CodeForm from '@/app/(auth)/CodeForm'
import {smsErrorMessage} from '@/utils'

export default function FormVerifyBindPhone({lang, phone}: {lang: Dictionary, phone: string}) {
    const router = useRouter()
    const {showLoading, closeModal} = useModal()
    const {toast} = useToast()

    const confirm = async (code: string) => {
        const authToken = getAuth()
        if (!authToken) {
            router.push('/signin')
            return
        }

        const loading = showLoading()
        try {
            const result = await bindPhone({
                params: {phone, code: code, authToken},
                clientMode: CLIENT_MODE
            })

            // Same response shape as bindEmail, merge included: the number
            // already had an account (an earlier SMS sign-in) and this WeChat
            // one was folded into it.
            if (isBindEmailMerged(result)) {
                // The token we authenticated with belongs to an account that no
                // longer exists, so it MUST be replaced before anything else
                // runs.
                setAuth(result.token)
                toast({title: lang['Bind Phone Number'], description: lang['Signed in to the account for this number']})
                // Re-read rather than assume: the surviving account may still
                // owe an email or a username.
                const merged = await getProfileDetailByAuth({
                    params: {authToken: result.token},
                    clientMode: CLIENT_MODE
                })
                window.location.href = onboardingTarget(merged)
                return
            }

            // Plain bind: phone is the FIRST step, so the email question and
            // the username step both still lie ahead.
            const profile = await getProfileDetailByAuth({params: {authToken}, clientMode: CLIENT_MODE})
            window.location.href = profile ? onboardingTarget(profile) : returnTarget()
        } catch (e: unknown) {
            toast({
                title: lang['Bind Phone Number'],
                description: e instanceof Error ? e.message : 'Invalid or expired code',
                variant: 'destructive'
            })
        } finally {
            closeModal(loading)
        }
    }

    const resend = async () => {
        const loading = showLoading()
        try {
            await requestPhoneCode({params: {phone, context: 'bind_phone'}, clientMode: CLIENT_MODE})
            toast({title: lang['Check your messages'], description: `${lang['Enter the code we sent to']} ${phone}`})
        } catch (e: unknown) {
            toast({
                title: lang['Bind Phone Number'],
                description: smsErrorMessage(e, lang),
                variant: 'destructive'
            })
        } finally {
            closeModal(loading)
        }
    }

    return <CodeForm
        lang={lang}
        title={lang['Check your messages']}
        target={phone}
        backHref="/bind-phone"
        onConfirm={confirm}
        onResend={resend}/>
}
