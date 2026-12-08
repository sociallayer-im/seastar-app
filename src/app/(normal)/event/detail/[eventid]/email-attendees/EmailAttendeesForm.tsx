'use client'

import {useState} from 'react'
import {EventEmailAudience, sendEmailToEventAttendees} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import {Dictionary} from '@/lang'
import {getAuth} from '@/utils'
import {Input} from '@/components/shadcn/Input'
import {Button} from '@/components/shadcn/Button'
import {useToast} from '@/components/shadcn/Toast/use-toast'
import useConfirmDialog from '@/hooks/useConfirmDialog'

const AUDIENCES: EventEmailAudience[] = ['attending', 'pending', 'waitlisted']

interface Props {
    eventId: string
    counts: Record<EventEmailAudience, number>
    lang: Dictionary
    senderEmail: string
}

export default function EmailAttendeesForm({eventId, counts, lang, senderEmail}: Props) {
    const {toast} = useToast()
    const {showConfirmDialog} = useConfirmDialog()
    const [audiences, setAudiences] = useState<EventEmailAudience[]>(['attending'])
    const [subject, setSubject] = useState('')
    const [content, setContent] = useState('')
    const [sending, setSending] = useState(false)

    // Counted per audience on the server; a person is in one status at a time,
    // so the sum is the number of mails.
    const total = audiences.reduce((n, a) => n + (counts[a] ?? 0), 0)
    const ready = !!subject.trim() && !!content.trim()

    const send = async (test: boolean) => {
        if (!ready) {
            toast({description: lang['Subject and message are required'], variant: 'destructive'})
            return
        }
        if (!test && !audiences.length) {
            toast({description: lang['Choose at least one group of recipients'], variant: 'destructive'})
            return
        }
        setSending(true)
        try {
            const {sentCount} = await sendEmailToEventAttendees({
                params: {eventId, subject, content, audiences, test, authToken: getAuth()!},
                clientMode: CLIENT_MODE
            })
            if (test) {
                toast({description: lang['Test email sent to your address'], variant: 'success'})
            } else {
                toast({description: lang['Email queued for {n} people'].replace('{n}', String(sentCount)), variant: 'success'})
                setSubject('')
                setContent('')
            }
        } catch (e: unknown) {
            toast({description: e instanceof Error ? e.message : String(e), variant: 'destructive'})
        } finally {
            setSending(false)
        }
    }

    const toggle = (a: EventEmailAudience) =>
        setAudiences(prev => prev.includes(a) ? prev.filter(x => x !== a) : [...prev, a])

    return <div className="flex flex-col gap-5">
        <div>
            <div className="text-sm font-semibold mb-2">{lang['Email attendees recipients']}</div>
            <div className="flex flex-wrap gap-2">
                {AUDIENCES.map(a =>
                    <label key={a} className={`flex-row-item-center gap-2 border rounded-lg px-3 h-10 text-sm cursor-pointer
                        ${audiences.includes(a) ? 'border-gray-800 bg-gray-50' : 'border-gray-200'}`}>
                        <input type="checkbox" checked={audiences.includes(a)} onChange={() => toggle(a)}/>
                        {lang[`Email audience ${a}`]}
                        <span className="text-gray-500">{counts[a] ?? 0}</span>
                    </label>)}
            </div>
            <div className="text-xs text-gray-400 mt-2">{lang['Email attendees note']}</div>
        </div>

        <div>
            <div className="text-sm font-semibold mb-1">{lang['Email subject']}</div>
            <Input value={subject} onChange={e => setSubject(e.target.value)} maxLength={200} inputSize="md"/>
        </div>

        <div>
            <div className="text-sm font-semibold mb-1">{lang['Email content']}</div>
            <textarea value={content} onChange={e => setContent(e.target.value)} rows={12} maxLength={20000}
                className="w-full border border-gray-200 rounded-lg p-3 text-sm resize-y focus:outline-hidden focus:ring-2 focus:ring-gray-300"/>
            <div className="text-xs text-gray-400 mt-1">{lang['Email content hint']}</div>
        </div>

        <div className="flex flex-wrap gap-3 justify-end">
            {!!senderEmail &&
                <Button variant="secondary" disabled={sending || !ready} title={senderEmail} onClick={() => send(true)}>
                    {lang['Send test to me']}
                </Button>}
            <Button variant="special" disabled={sending || !ready || total === 0}
                onClick={() => showConfirmDialog({
                    lang,
                    title: lang['Email Attendees'],
                    content: lang['Send this email to {n} people?'].replace('{n}', String(total)),
                    onConfig: () => send(false)
                })}>
                {sending ? lang['Sending…'] : lang['Send to {n} people'].replace('{n}', String(total))}
            </Button>
        </div>
    </div>
}
