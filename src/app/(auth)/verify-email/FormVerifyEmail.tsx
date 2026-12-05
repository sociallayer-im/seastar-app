'use client'

import {Dictionary} from '@/lang'
import {requestEmailCode, verifyEmailCode} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import CodeForm from '@/app/(auth)/CodeForm'
import useModal from '@/components/client/Modal/useModal'
import {useToast} from '@/components/shadcn/Toast/use-toast'
import {clientCheckUserLoggedInAndRedirect, setAuth} from '@/utils'

export default function FormVerifyEmail({lang, email}: {lang: Dictionary, email: string}) {
    const {showLoading, closeModal} = useModal()
    const {toast} = useToast()

    const verify = async (code: string) => {
        const loading = showLoading()
        try {
            const {token, user} = await verifyEmailCode({
                params: {email, code},
                clientMode: CLIENT_MODE
            })
            setAuth(token)
            // A first-time sign-in has no username yet; seed /register with the
            // local part of the address as a starting suggestion.
            await clientCheckUserLoggedInAndRedirect(token, user.name ? undefined : email.split('@')[0])
        } catch (e: unknown) {
            toast({
                title: lang['Sign In'],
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
            await requestEmailCode({params: {email}, clientMode: CLIENT_MODE})
            // The backend invalidates any previous unused code, so say so —
            // otherwise people try the first one they received.
            toast({title: lang['Check your inbox'], description: `${lang['Enter the code we sent to']} ${email}`})
        } catch (e: unknown) {
            toast({
                title: lang['Sign In'],
                description: e instanceof Error ? e.message : 'Failed to send code',
                variant: 'destructive'
            })
        } finally {
            closeModal(loading)
        }
    }

    return <CodeForm
        lang={lang}
        title={lang['Check your inbox']}
        target={email}
        backHref="/signin"
        onConfirm={verify}
        onResend={resend}/>
}
