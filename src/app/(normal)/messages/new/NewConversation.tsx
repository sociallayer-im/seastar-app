'use client'

import {KeyboardEvent, useState} from 'react'
import Link from 'next/link'
import {useRouter} from 'next/navigation'
import {DmRefusal, ProfileDetail, sendDirectMessage} from '@sola/sdk'
import {Dictionary} from '@/lang'
import {CLIENT_MODE} from '@/app/config'
import {displayProfileName, getAuth, profilePath} from '@/utils'
import Avatar from '@/components/Avatar'
import {Button} from '@/components/shadcn/Button'
import {useToast} from '@/components/shadcn/Toast/use-toast'
import {dmErrorText, notifyDmChanged, refusalText} from '@/components/client/dm'

export default function NewConversation({lang, currProfile, recipient, canSend, reason}: {
    lang: Dictionary,
    currProfile: ProfileDetail,
    recipient: ProfileDetail | null,
    canSend: boolean,
    reason: DmRefusal | null,
}) {
    const router = useRouter()
    const {toast} = useToast()
    const [draft, setDraft] = useState('')
    const [sending, setSending] = useState(false)

    const send = async () => {
        const body = draft.trim()
        const authToken = getAuth()
        if (!recipient || !body || !authToken || sending) return
        setSending(true)
        try {
            const res = await sendDirectMessage({params: {to: recipient.id, body, authToken}, clientMode: CLIENT_MODE})
            notifyDmChanged()
            router.replace(`/messages/${res.conversation_id}`)
        } catch (e) {
            toast({variant: 'destructive', title: dmErrorText(lang, e)})
            setSending(false)
        }
    }

    const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault()
            send()
        }
    }

    const self = recipient?.id === currProfile.id
    return <div className="page-width-md min-h-[calc(100svh-48px)] py-6">
        <Link href="/messages" className="text-sm text-gray-500 hover:text-gray-900 inline-flex items-center mb-4">
            <i className="uil-angle-left text-xl"/>{lang['DM Messages']}
        </Link>
        <div className="rounded-xl border border-gray-200 bg-white p-5">
            <div className="text-sm text-gray-500 mb-3">{lang['DM New message to']}</div>
            {recipient
                ? <Link href={profilePath(recipient)} className="flex-row-item-center gap-3 mb-4">
                    <Avatar profile={recipient} size={44}/>
                    <div>
                        <div className="font-semibold">{displayProfileName(recipient)}</div>
                        <div className="text-xs text-gray-500">@{recipient.name}</div>
                    </div>
                </Link>
                : <div className="text-sm text-gray-500 mb-4">{lang['DM refused unavailable']}</div>
            }
            {recipient && (canSend && !self
                ? <div className="flex flex-col gap-2">
                    <textarea value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={onKeyDown}
                              autoFocus maxLength={2000} rows={4} placeholder={lang['DM Type a message']}
                              className="resize-none rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-gray-400"/>
                    <div className="flex justify-end">
                        <Button variant="primary" size="sm" disabled={!draft.trim() || sending} onClick={send}>
                            {lang['DM Send']}
                        </Button>
                    </div>
                </div>
                : <div className="text-sm text-gray-500">{refusalText(lang, self ? 'self' : reason)}</div>)
            }
        </div>
    </div>
}
