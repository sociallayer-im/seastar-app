'use client'

import {useRouter} from 'next/navigation'
import {openedFromEventList} from '@/utils/eventListReturn'

/**
 * Back to the event list. Opened from the list in this tab, it is the
 * browser's back — the list then restores where you were (see
 * utils/eventListReturn). Arrived any other way (a shared link, a new tab),
 * it goes to the group's event list instead of leaving the site.
 */
export default function EventBackBtn({eventId, groupHandle, label}: {eventId: string, groupHandle: string, label: string}) {
    const router = useRouter()

    return <button type="button"
                   onClick={() => {
                       if (openedFromEventList(eventId) && window.history.length > 1) router.back()
                       else router.push(`/event/${groupHandle}`)
                   }}
                   className="cursor-pointer shrink-0 inline-flex items-center gap-0.5 h-8 pl-1.5 pr-2.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-sm font-semibold">
        <i className="uil-angle-left text-xl"/>
        <span>{label}</span>
    </button>
}
