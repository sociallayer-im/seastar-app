'use client'

import {EventDetail, removeTicketWaitlistEntry, TicketWaitlistRosterEntry} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import Avatar from '@/components/Avatar'
import {Button} from '@/components/shadcn/Button'
import {useToast} from '@/components/shadcn/Toast/use-toast'
import useConfirmDialog from '@/hooks/useConfirmDialog'
import {Dictionary} from '@/lang'
import {displayProfileName, getAuth} from '@/utils'

export default function TicketWaitlistRoster({eventDetail, entries, lang, onChanged}: {
    eventDetail: EventDetail
    entries: TicketWaitlistRosterEntry[]
    lang: Dictionary
    onChanged: () => Promise<void>
}) {
    const {showConfirmDialog} = useConfirmDialog()
    const {toast} = useToast()

    const remove = (entry: TicketWaitlistRosterEntry) => showConfirmDialog({
        lang,
        title: lang['Remove from waitlist'],
        content: lang['Remove this person from the ticket waitlist?'],
        type: 'danger',
        onConfig: async () => {
            const authToken = getAuth()
            if (!authToken) return
            try {
                await removeTicketWaitlistEntry({
                    params: {eventId: eventDetail.id, entryId: entry.id, authToken},
                    clientMode: CLIENT_MODE
                })
                await onChanged()
            } catch (error) {
                toast({description: error instanceof Error ? error.message : lang['Failed to load'], variant: 'destructive'})
            }
        }
    })

    if (!entries.length) return <p className="py-6 text-sm text-gray-500">{lang['No one is on the waitlist.']}</p>

    return <ul className="divide-y">
        {entries.map(entry => <li key={entry.id} className="flex flex-wrap items-center gap-3 py-3">
            <Avatar profile={entry.user} size={32}/>
            <div className="min-w-0 flex-1 text-sm">
                <div className="font-medium">{displayProfileName(entry.user)}</div>
                <div className="text-gray-600">{eventDetail.tickets?.find(ticket => ticket.id === entry.ticket_id)?.title || lang['Tickets']}</div>
                <div className="text-xs text-gray-600">{lang[entry.status !== 'offered' ? 'Waitlisted' : entry.notification_sent_at ? 'Ticket offer sent' : 'Ticket available']}</div>
            </div>
            <Button size="sm" variant="secondary" onClick={() => remove(entry)}>{lang['Remove from waitlist']}</Button>
        </li>)}
    </ul>
}
