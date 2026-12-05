'use client'

import {Dictionary} from '@/lang'
import {requestPhoneCode, verifyPhoneCode} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import CodeForm from '@/app/(auth)/CodeForm'
import useModal from '@/components/client/Modal/useModal'
import {useToast} from '@/components/shadcn/Toast/use-toast'
import {clientCheckUserLoggedInAndRedirect, setAuth} from '@/utils'
import {smsErrorMessage} from '@/utils'

export default function FormVerifyPhone({lang, phone}: {lang: Dictionary, phone: string}) {
    const {showLoading, closeModal} = useModal()
    const {toast} = useToast()

    const verify = async (code: string) => {
        const loading = showLoading()
        try {
            const {token} = await verifyPhoneCode({
                params: {phone, code},
                clientMode: CLIENT_MODE
            })
            setAuth(token)
            // No username prefill: unlike an email there is no local part to
            // suggest one from, and a phone number is not something to put in a
            // public handle by default.
            await clientCheckUserLoggedInAndRedirect(token)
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
            await requestPhoneCode({params: {phone}, clientMode: CLIENT_MODE})
            // The backend invalidates any previous unused code, so say so —
            // otherwise people try the first one they received.
            toast({title: lang['Check your messages'], description: `${lang['Enter the code we sent to']} ${phone}`})
        } catch (e: unknown) {
            // Resending is rate-limited (one per 30s, ten an hour) because
            // each one costs a message, so this toast is a normal outcome
            // rather than a failure — show what the backend actually said.
            toast({
                title: lang['Sign In'],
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
        backHref="/signin"
        onConfirm={verify}
        onResend={resend}/>
}
