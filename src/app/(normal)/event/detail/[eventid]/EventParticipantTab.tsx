'use client'

import {Dictionary} from '@/lang'
import {
    EventDetail,
    EventOrderSummaryEntry,
    getEventOrderSummary,
    getEventParticipants,
    getEventTicketItems,
    getTicketWaitlistRoster,
    Participant,
    ProfileDetail,
    TicketItemOrder,
    TicketWaitlistRosterEntry
} from '@sola/sdk'
import {useCallback, useEffect, useState} from 'react'
import useTabParam from '@/hooks/useTabParam'
import EventParticipantList from '@/components/client/EventParticipantList'
import EventTicketOrderList from '@/components/client/EventTicketOrderList'
import {CLIENT_MODE} from '@/app/config'
import {getAuth} from '@/utils'
import TicketWaitlistRoster from './TicketWaitlistRoster'

export interface EventParticipantTabProps {
    lang: Dictionary,
    eventDetail: EventDetail,
    isEventOperator?: boolean,
    canViewAllSubmissions?: boolean,
    currProfile: ProfileDetail | null
}

/**
 * The Participants / Orders pane.
 *
 * Both lists are fetched here rather than on the server with the page. The
 * attendee list used to ride along in the event detail response and the order
 * list was a second server-side call, so every visit to an event paid for both
 * — including the visits that only ever read the description. This component
 * is mounted by EventTabs the first time its tab is opened, and the orders
 * request waits for the Orders segment on top of that.
 */
export default function EventParticipantTab(props: EventParticipantTabProps) {
    const key = JSON.stringify([props.eventDetail.id, props.currProfile?.id, !!props.isEventOperator])
    return <ParticipantPanel key={key} {...props}/>
}

function ParticipantPanel({
                                                lang,
                                                eventDetail,
                                                isEventOperator,
                                                canViewAllSubmissions,
                                                currProfile
                                            }: EventParticipantTabProps) {
    // `list`, so an organizer can link straight to the orders of an event —
    // ?tab=participants&list=orders. The page's own tabs use `tab`.
    const [tab, setTab] = useTabParam('list', ['participants', 'orders', 'waitlist'] as const)

    // `null` means "not fetched yet", which is what separates the spinner from
    // a genuinely empty list.
    const [participants, setParticipants] = useState<Participant[] | null>(eventDetail.participants ?? null)
    const [waitlist, setWaitlist] = useState<Participant[] | null>(null)
    const [ticketWaitlist, setTicketWaitlist] = useState<TicketWaitlistRosterEntry[] | null>(null)
    const [waitlistFailed, setWaitlistFailed] = useState(false)
    const [orders, setOrders] = useState<TicketItemOrder[] | null>(null)
    const [ordersFailed, setOrdersFailed] = useState(false)
    const [summary, setSummary] = useState<EventOrderSummaryEntry[]>([])
    const [failed, setFailed] = useState(false)

    const hasTicketWaitlist = !!eventDetail.ticket_waitlist
    const showWaitlist = !!isEventOperator && (!!eventDetail.waitlist_enabled || hasTicketWaitlist)
    const showOrders = !!eventDetail.tickets?.length && isEventOperator

    const loadParticipants = useCallback(async () => {
        setFailed(false)
        try {
            const request = {
                params: {eventId: eventDetail.id, authToken: getAuth() || undefined},
                clientMode: CLIENT_MODE
            }
            const [confirmed, pending] = await Promise.all([
                getEventParticipants(request),
                isEventOperator
                    ? getEventParticipants({...request, params: {...request.params, status: 'pending'}})
                    : []
            ])
            const entries = new Map([...pending, ...confirmed].map(participant => [participant.id, participant]))
            setParticipants([...entries.values()])
        } catch (e) {
            console.error(e)
            setFailed(true)
        }
    }, [eventDetail.id, isEventOperator])

    const loadWaitlist = useCallback(async () => {
        setWaitlistFailed(false)
        try {
            const authToken = getAuth()
            if (!authToken) throw new Error('Login required')
            const request = {params: {eventId: eventDetail.id, authToken}, clientMode: CLIENT_MODE}
            if (hasTicketWaitlist) {
                setTicketWaitlist(await getTicketWaitlistRoster(request))
            } else {
                setWaitlist(await getEventParticipants({
                    ...request, params: {...request.params, status: 'waitlisted'}
                }))
            }
        } catch {
            setWaitlistFailed(true)
        }
    }, [eventDetail.id, hasTicketWaitlist])

    const loadOrders = useCallback(async () => {
        setOrdersFailed(false)
        try {
            const request = {params: {eventId: eventDetail.id, authToken: getAuth()!}, clientMode: CLIENT_MODE}
            const [items, totals] = await Promise.all([getEventTicketItems(request), getEventOrderSummary(request)])
            setOrders(items)
            setSummary(totals)
        } catch (e) {
            console.error(e)
            setOrdersFailed(true)
        }
    }, [eventDetail.id])

    const activeTab = tab === 'waitlist' && !showWaitlist || tab === 'orders' && !showOrders
        ? 'participants' : tab

    useEffect(() => {
        if (activeTab === 'participants' && participants === null) loadParticipants()
    }, [activeTab, participants, loadParticipants])

    useEffect(() => {
        if (activeTab === 'orders' && orders === null) loadOrders()
    }, [activeTab, orders, loadOrders])

    const waitlistCount = hasTicketWaitlist ? ticketWaitlist?.length : waitlist?.length
    useEffect(() => {
        if (activeTab === 'waitlist' && waitlistCount === undefined) loadWaitlist()
    }, [activeTab, waitlistCount, loadWaitlist])

    // A segmented control rather than two standalone buttons: these are two
    // views of the same thing, and full-size buttons read as actions — on a
    // phone the solid black "Participants" button was the heaviest element on
    // the screen, competing with the tab bar right above it.
    const segment = (value: typeof tab, label: string, count?: number) =>
        <button
            key={value}
            type="button"
            onClick={() => setTab(value)}
            className={`flex-1 sm:flex-none sm:px-4 rounded-full py-1.5 text-xs sm:text-sm whitespace-nowrap transition-colors
                ${activeTab === value ? 'bg-white shadow-xs font-semibold text-gray-900' : 'text-gray-500'}`}>
            {label}
            {count !== undefined && <span className="ml-1 text-[11px] opacity-70">({count})</span>}
        </button>

    return <div>
        {(!!showOrders || showWaitlist) && <div className="py-3">
            <div className="flex bg-gray-100 rounded-full p-1 w-full sm:w-fit">
                {segment('participants', lang['Participants'], participants?.length)}
                {showOrders && segment('orders', lang['Orders'], orders?.length)}
                {showWaitlist && segment('waitlist', lang['Waitlist'], waitlistCount)}
            </div>
        </div>}

        {activeTab === 'participants'
            ? (participants === null || failed
                ? <ListSkeleton failed={failed} onRetry={loadParticipants} lang={lang}/>
                : <EventParticipantList
                    lang={lang}
                    eventDetail={eventDetail}
                    participants={participants}
                    onChanged={() => {
                        void loadParticipants()
                        if (showWaitlist) void loadWaitlist()
                    }}
                    isEventOperator={isEventOperator}
                    canViewAllSubmissions={canViewAllSubmissions}
                    currProfile={currProfile}/>)
            : activeTab === 'waitlist'
                ? (waitlistCount === undefined || waitlistFailed ? <ListSkeleton failed={waitlistFailed} onRetry={loadWaitlist} lang={lang}/>
                    : ticketWaitlist && hasTicketWaitlist
                        ? <TicketWaitlistRoster eventDetail={eventDetail} entries={ticketWaitlist} lang={lang} onChanged={loadWaitlist}/>
                    : !waitlist || waitlist.length === 0 ? <p className="py-6 text-sm text-gray-500">{lang['No one is on the waitlist.']}</p>
                    : <EventParticipantList lang={lang} eventDetail={eventDetail} participants={waitlist} rosterStatus="waitlisted"
                        onChanged={() => { void loadWaitlist(); void loadParticipants() }}
                        isEventOperator={isEventOperator} canViewAllSubmissions={canViewAllSubmissions}
                        currProfile={currProfile}/>)
            : (orders === null || ordersFailed
                ? <ListSkeleton failed={ordersFailed} onRetry={loadOrders} lang={lang}/>
                : <EventTicketOrderList
                    lang={lang}
                    orders={orders}
                    summary={summary}
                    onChanged={loadOrders}
                    isEventOperator={isEventOperator}
                />)
        }
    </div>
}

/**
 * Rows rather than a spinner: the list arrives in place, so the page doesn't
 * jump when it does.
 */
function ListSkeleton({failed, onRetry, lang}: {failed?: boolean, onRetry?: () => void, lang: Dictionary}) {
    if (failed) {
        return <div className="py-8 text-center text-sm text-gray-400">
            <div>{lang['Failed to load']}</div>
            {!!onRetry && <button className="mt-2 text-blue-400" onClick={onRetry}>{lang['Retry']}</button>}
        </div>
    }

    return <div aria-busy="true">
        {[0, 1, 2].map(i =>
            <div key={i} className="border-b border-gray-200 flex flex-row items-center py-4 animate-pulse">
                <div className="w-8 h-8 rounded-full bg-gray-100 mr-2"/>
                <div className="flex-1">
                    <div className="h-3 w-24 bg-gray-100 rounded-sm"/>
                    <div className="h-2 w-16 bg-gray-100 rounded-sm mt-2"/>
                </div>
            </div>
        )}
    </div>
}
