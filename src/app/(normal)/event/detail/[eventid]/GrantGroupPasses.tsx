'use client'

import {useState, type FormEvent} from 'react'
import {addGroupTicketItem, type GroupPassGrantResult, type Ticket} from '@sola/sdk'
import {useRouter} from 'next/navigation'
import {Button} from '@/components/shadcn/Button'
import {getAuth} from '@/utils'
import {groupPassDates} from '@/utils/groupPasses'
import {CLIENT_MODE} from '@/app/config'
import type {Dictionary} from '@/lang'

type GrantOutcome = {email: string} & ({grants: GroupPassGrantResult['grants']} | {error: string})

const statusLabels = {
    granted: 'Pass assigned',
    already_held: 'Already held',
    pending_signup: 'Waiting for email verification'
} as const

export default function GrantGroupPasses({groupId, tickets, lang}: {
    groupId: string
    tickets: Ticket[]
    lang: Dictionary
}) {
    const router = useRouter()
    const [emails, setEmails] = useState('')
    const [selected, setSelected] = useState<string[]>([])
    const [submitting, setSubmitting] = useState(false)
    const [outcomes, setOutcomes] = useState<GrantOutcome[]>([])
    const recipients = [...new Set(emails.toLowerCase().split(/[\s,;]+/).filter(Boolean))]

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        const authToken = getAuth()
        if (!authToken || submitting || !recipients.length || !selected.length) return
        setSubmitting(true)
        setOutcomes([])
        const results: GrantOutcome[] = []
        for (const email of recipients) {
            try {
                const {grants} = await addGroupTicketItem({
                    params: {groupId, email, ticketIds: selected, authToken},
                    clientMode: CLIENT_MODE
                })
                results.push({email, grants})
            } catch (error) {
                results.push({email, error: error instanceof Error ? error.message : lang['Could not assign passes']})
            }
        }
        setOutcomes(results)
        setSubmitting(false)
        if (results.some(result => 'grants' in result)) router.refresh()
    }

    return <details className="mt-4 rounded-lg border border-gray-200 p-4">
        <summary className="cursor-pointer text-sm font-semibold">{lang['Assign group passes']}</summary>
        <form onSubmit={submit} className="mt-3 space-y-3 text-sm">
            <fieldset disabled={submitting} className="space-y-2">
                <legend className="mb-2">{lang['Select passes to assign']}</legend>
                {tickets.map(ticket =>
                    <label key={ticket.id} className="flex cursor-pointer items-start gap-2">
                        <input type="checkbox" className="mt-1" checked={selected.includes(ticket.id)}
                            onChange={e => setSelected(e.target.checked
                                ? [...selected, ticket.id]
                                : selected.filter(id => id !== ticket.id))} />
                        <span>
                            {ticket.title}
                            <span className="block text-xs text-gray-500">{groupPassDates(ticket, lang)}</span>
                        </span>
                    </label>
                )}
            </fieldset>
            <label className="block">
                {lang['Recipient emails for passes']}
                <textarea className="mt-1 w-full rounded-md border border-gray-300 p-2"
                    rows={3} placeholder="buyer@example.com" value={emails} disabled={submitting}
                    onChange={e => setEmails(e.target.value)} />
            </label>
            <p className="text-xs text-gray-500">{lang['Enter one email per line. Each recipient receives every selected pass.']}</p>
            <Button type="submit" className="w-full" disabled={submitting || !recipients.length || !selected.length}>
                {submitting ? lang['Assigning passes…'] : lang['Assign group passes']}
            </Button>
            <ul aria-live="polite" className="space-y-2 break-all">
                {outcomes.map(outcome =>
                    <li key={outcome.email}>
                        <div className="font-medium">{outcome.email}</div>
                        {'error' in outcome
                            ? <div className="text-red-600">{outcome.error}</div>
                            : outcome.grants.map(grant =>
                                <div key={grant.ticket_id} className="text-xs text-gray-600">
                                    {tickets.find(ticket => ticket.id === grant.ticket_id)?.title || grant.ticket_id}
                                    {' · '}{lang[statusLabels[grant.status]]}
                                </div>
                            )}
                    </li>
                )}
            </ul>
        </form>
    </details>
}
