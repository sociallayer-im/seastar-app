'use client'

import {Dictionary} from '@/lang'
import {bindEmail, getProfileDetailByAuth, isBindEmailMerged, requestEmailCode} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import useModal from '@/components/client/Modal/useModal'
import {useToast} from '@/components/shadcn/Toast/use-toast'
import {getAuth, handleStep, returnTarget, setAuth} from '@/utils'
import {useRouter} from 'next/navigation'
import CodeForm from '@/app/(auth)/CodeForm'

export default function FormVerifyBindEmail({lang, email}: {lang: Dictionary, email: string}) {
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
            const result = await bindEmail({
                params: {email, code: code, authToken},
                clientMode: CLIENT_MODE
            })

            if (isBindEmailMerged(result)) {
                // The address already had an account and this one was merged
                // into it. The token we authenticated with belongs to an
                // account that no longer exists, so it MUST be replaced before
                // anything else runs.
                setAuth(result.token)
                toast({title: lang['Bind Email'], description: lang['Signed in to your existing account']})
                // The surviving account is normally already registered. While a
                // handle is required, one without a username still goes to
                // /register; otherwise it follows the return target.
                window.location.href = handleStep(result.user.name) ?? returnTarget()
                return
            }

            // Plain bind. handleStep is /register only while a handle is required.
            const profile = await getProfileDetailByAuth({params: {authToken}, clientMode: CLIENT_MODE})
            window.location.href = (profile && handleStep(profile.name)) || returnTarget()
        } catch (e: unknown) {
            toast({
                title: lang['Bind Email'],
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
            await requestEmailCode({params: {email, context: 'bind_email'}, clientMode: CLIENT_MODE})
            toast({title: lang['Check your inbox'], description: `${lang['Enter the code we sent to']} ${email}`})
        } catch (e: unknown) {
            toast({
                title: lang['Bind Email'],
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
        backHref="/bind-email"
        onConfirm={confirm}
        onResend={resend}/>
}
