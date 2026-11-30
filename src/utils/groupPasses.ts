import type {Ticket} from '@sola/sdk'
import type {Dictionary} from '@/lang'

export function groupPassDates(ticket: Ticket, lang: Dictionary) {
    if (ticket.start_date && ticket.end_date) {
        return ticket.start_date === ticket.end_date
            ? ticket.start_date
            : `${ticket.start_date} – ${ticket.end_date}`
    }
    return ticket.days_allowed?.length
        ? [...ticket.days_allowed].sort().join(', ')
        : lang['All event dates']
}
