'use client'

import {useState} from 'react'
import {Dictionary} from '@/lang'
import {updateProfile} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import useModal from '@/components/client/Modal/useModal'
import {useToast} from '@/components/shadcn/Toast/use-toast'
import {Button} from '@/components/shadcn/Button'
import {clientRedirectToReturn, getAuth, toHandleInput} from '@/utils'
import HandleInput, {HandleStatus} from '@/components/client/HandleInput'
import {useRouter} from 'next/navigation'

export default function RegisterForm({lang, prefill}: {lang: Dictionary, prefill?: string}) {
    const router = useRouter()
    const [username, setUsername] = useState(toHandleInput(prefill || '').slice(0, 20))
    const [status, setStatus] = useState<HandleStatus>('empty')
    const [error, setError] = useState('')
    const {showLoading, closeModal} = useModal()
    const {toast} = useToast()

    // The same field as the group-creation screen (HandleInput): the address
    // it becomes, every rule answered as you type, availability checked with
    // the rules the save applies.
    const ready = status === 'available' || status === 'error'

    const submit = async () => {
        if (!ready) return
        const authToken = getAuth()
        if (!authToken) {
            router.push('/signin')
            return
        }

        const loading = showLoading()
        try {
            const name = username.trim()
            setError('')
            await updateProfile({params: {profile: {name}, authToken}, clientMode: CLIENT_MODE})

            // Registration is the LAST onboarding step — /bind-email runs before
            // this one now, because binding an already-registered address merges
            // the accounts and soon only allows that while the name is still
            // blank. Sending an account back to /bind-email from here would
            // offer a merge that can no longer happen.
            clientRedirectToReturn()
        } catch (e: unknown) {
            toast({
                title: lang['Failed to set username'],
                description: e instanceof Error ? e.message : undefined,
                variant: 'destructive'
            })
        } finally {
            closeModal(loading)
        }
    }

    return <div className="max-w-[440px] w-full px-4 mx-auto">
        <div className="text-xl font-semibold mb-1">{lang['Choose your username']}</div>
        <p className="text-sm text-gray-500 mb-4">{lang['Username address hint']}</p>

        <HandleInput kind="user" lang={lang} value={username} autoFocus
                     onChange={setUsername} onStatusChange={setStatus} onEnter={submit}/>

        <Button variant="special" className="w-full my-4" disabled={!ready} onClick={submit}>
            {lang['Confirm']}
        </Button>
        <div className="text-red-400 text-sm min-h-6">{error}</div>
    </div>
}
