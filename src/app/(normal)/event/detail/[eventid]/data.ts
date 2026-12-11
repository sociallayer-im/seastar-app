import {
    analyzeGroupMembershipAndCheckProfilePermissions,
    canOperateEvent,
    checkProcess,
} from "@/utils"
import {redirect} from "next/navigation"
import {getCurrProfile, getServerSideAuth} from '@/app/actions'
import {
    getEventDetailById,
    getEventForm,
    getGroupDetailByName, getOwnEventTicketItems, getRecurringById,
    Recurring, SolaApiError, Ticket, TicketItem
} from '@sola/sdk'
import {AVNeeds, SeatingStyle, ExternalCatering} from '@/app/configForSpecifyGroup'
import {CLIENT_MODE} from '@/app/config'
import {PUBLIC_DATA_REVALIDATE} from '@/app/publicCache'

export interface EventDetailPageDataProps {
    eventid: string
}

export interface EventDetailPageSearchParams {
    tab?: 'content' | 'tickets' | 'participants' | string[]
}


export interface EventDetailDataProps {
    params: EventDetailPageDataProps
    searchParams: EventDetailPageSearchParams
}

export default async function EventDetailPage(eventid: string, tab='content'){
    // The attendee array is the one part of this response that grows with the
    // event, and the detail page keeps it behind a tab that fetches its own
    // data (EventParticipantTab). `current_participant` comes back either way,
    // which is all this function needs to decide the RSVP state.
    const authToken = await getServerSideAuth()
    const revalidate = authToken ? undefined : PUBLIC_DATA_REVALIDATE
    const [currProfile, eventDetail] = await Promise.all([
        getCurrProfile(),
        (async () => {
            try {
                return await getEventDetailById({
                    params: {
                        eventId: eventid,
                        authToken,
                        includeParticipants: false,
                        revalidate
                    },
                    clientMode: CLIENT_MODE
                })
            } catch (e) {
                // The backend answers 403 (not 404) for a draft/archived/unlisted
                // event the viewer can't see (EventPolicy#show?) — requestOrNull
                // only swallows 404, so this would otherwise crash the page with
                // an unhandled SolaApiError instead of falling through to the
                // existing !eventDetail -> /404 redirect below.
                if (e instanceof SolaApiError && e.status === 403) return null
                throw e
            }
        })()
    ])
    if (!eventDetail) {
        redirect('/404')
    }

    if (!eventDetail.group?.name) {
        redirect('/404')
    }

    // groupDetail, recurring, form and the viewer's ticket orders are all
    // independent reads — one round trip instead of four.
    const [groupDetail, recurring, form, ticketState] = await Promise.all([
        getGroupDetailByName({
            params: {groupName: eventDetail.group.name, authToken, revalidate},
            clientMode: CLIENT_MODE
        }),
        eventDetail.recurring_id
            ? getRecurringById({params: {recurringId: eventDetail.recurring_id, authToken}, clientMode: CLIENT_MODE})
            : Promise.resolve(null as Recurring | null),
        eventDetail.form_id
            ? getEventForm({params: {eventId: eventDetail.id, authToken}, clientMode: CLIENT_MODE})
            : Promise.resolve(null),
        (async () => {
            const ticketsPurchased: Ticket[] = []
            let ownOrders: TicketItem[] = []
            if (currProfile && eventDetail.tickets?.length) {
                if (authToken) {
                    ownOrders = await getOwnEventTicketItems({
                        params: {profileName: currProfile.name, eventId: eventDetail.id, authToken},
                        clientMode: CLIENT_MODE
                    }).catch(() => [])
                }
                for (const item of ownOrders) {
                    if (item.status !== 'succeeded' && item.status !== 'partially_refunded') continue
                    const ticket = eventDetail.tickets.find(t => t.id === item.ticket_id)
                    if (ticket) ticketsPurchased.push(ticket)
                }
            }
            return {
                ticketsPurchased,
                pendingOrders: ownOrders.filter(item => item.status === 'pending'),
                hasConfirmedEventTicket: ownOrders.some(item => item.participant_id === eventDetail.current_participant?.id &&
                    item.ticket_type === 'event' && ['succeeded', 'partially_refunded', 'disputed'].includes(item.status || '') &&
                    (item.amount ?? 0) > 0),
                hasConfirmedFreeTicket: ownOrders.some(item => item.participant_id === eventDetail.current_participant?.id &&
                    item.ticket_type === 'event' && item.status === 'succeeded' && (item.amount ?? 0) === 0),
                cancellableOrders: ownOrders.filter(item => item.self_service_cancellation)
            }
        })()
    ])
    if (!groupDetail) {
        redirect('/404')
    }
    const {ticketsPurchased, pendingOrders, cancellableOrders, hasConfirmedEventTicket, hasConfirmedFreeTicket} = ticketState

    const {
        isManager: isGroupManager,
        isMember: isGroupMember,
        isIssuer: isGroupIssuer,
        isOwner: isGroupOwner,
        canJoinEvent,
        canSubmitEvent
    } = analyzeGroupMembershipAndCheckProfilePermissions(groupDetail, currProfile)


    const groupHost = eventDetail.event_roles?.find(r => r.role === 'group_host')
    const customHost = eventDetail.event_roles?.find(r => r.role === 'custom_host')

    // The viewer's own RSVP, straight from the backend rather than searched for
    // in a list this page no longer downloads.
    const currProfileParticipant = eventDetail.current_participant

    const currProfileAttended = !!currProfileParticipant
        && currProfileParticipant.status === 'attending'
        && currProfileParticipant.payment_status !== 'pending'

    // Applied, but the organizer has not decided yet (require_approval or an
    // application form). Not "attended": no seat is held, check-in must not
    // be offered, and the page has to say "under review" rather than
    // "registered".
    const currProfilePending = !!currProfileParticipant
        && currProfileParticipant.status === 'pending'
        && currProfileParticipant.payment_status !== 'pending'

    // An order of theirs is awaiting payment or awaiting the webhook's
    // confirmation. They must not be able to start a SECOND order in that
    // window — the existing one is what needs finishing (the API hands back
    // the same Checkout Session rather than minting another).
    const currProfilePaymentPending = currProfileParticipant?.payment_status === 'pending'

    // Check-in is checked_in_at, NOT registered_at — the latter is stamped on
    // every RSVP, which made every registrant look checked in.
    const currProfileCheckedIn = !!currProfileParticipant && !!currProfileParticipant.checked_in_at

    const isEventCreator = !!eventDetail.owner && eventDetail.owner.id === currProfile?.id

    // check if the current user is an operator of the event, operator can edit the event
    const isEventOperator = canOperateEvent(eventDetail, isGroupManager, currProfile)


    const showParticipants = !eventDetail?.tickets?.length || isEventOperator

    // check if the current user can access the event
    const registrationClosed = ['cancelling', 'cancelled', 'closed', 'archived'].includes(eventDetail.status || '') ||
        !eventDetail.tickets?.length && new Date(eventDetail.end_time).getTime() <= Date.now()
    const isGroupTicketEvent = groupDetail.group_ticket_event_id === eventDetail.id
    const groupPassDenied = eventDetail.group_pass_required === true && eventDetail.group_pass_allows_join !== true
    const canAccess = !registrationClosed && !groupPassDenied &&
        (isEventOperator || canJoinEvent || isGroupTicketEvent || eventDetail.visibility === 'open_registration')

    // requirement_tags is not in soon's EventBlueprint — the tags-based
    // logistics hints only render when the backend starts emitting it.
    const requirementTags = (eventDetail as unknown as {requirement_tags?: string[]}).requirement_tags || []
    const seatingStyle = requirementTags.filter(tag => SeatingStyle.includes(tag))
    const avNeeds = requirementTags.filter(tag => AVNeeds.includes(tag))
    const externalCatering = requirementTags.filter(tag => ExternalCatering.includes(tag))

    // eventDetail was fetched with the viewer's authToken (see getEventDetailById
    // above), so the backend already annotated it with is_starred for them.
    const currProfileStarred = !!currProfile && !!(eventDetail as unknown as {is_starred?: boolean}).is_starred

    return {
        currProfile,
        eventDetail,
        groupDetail,
        recurring,
        form,
        isGroupOwner,
        isGroupManager,
        isGroupMember,
        isGroupIssuer,
        isEventOperator,
        canGrantGroupPasses: isGroupManager,
        isEventCreator,
        isEventClosed: eventDetail.status === 'closed',
        eventProcess: checkProcess(eventDetail.start_time, eventDetail.end_time),
        groupPassDenied,
        isGroupTicketEvent,
        isTicketEvent: !!eventDetail.tickets?.length,
        currProfileAttended,
        currProfilePending,
        currProfileWaitlisted: currProfileParticipant?.status === 'waitlisted',
        currProfilePaymentPending,
        currProfileCheckedIn,
        currProfileStarred,
        owner: eventDetail.owner,
        groupHost,
        customHost,
        tab,
        showParticipants,
        canAccess,
        canPublishEvent: !!currProfile && canSubmitEvent,
        // The API's rule (EventPolicy#view_submissions?) includes co-hosts; the
        // fallback is for an API too old to send it.
        canViewAllSubmissions: !!currProfile && (typeof eventDetail.can_view_submissions === 'boolean'
            ? eventDetail.can_view_submissions
            : (isGroupManager || isGroupOwner || isEventCreator)),
        ticketsPurchased,
        pendingOrders,
        cancellableOrders,
        hasConfirmedEventTicket: hasConfirmedEventTicket || (!!groupDetail.self_service_ticket_refunds && hasConfirmedFreeTicket),
        currProfileParticipant,
        externalCatering,
        seatingStyle,
        avNeeds,
        enableGoogleMap: process.env.NEXT_PUBLIC_ENABLE_GOOGLE_MAP === 'true' && groupDetail.map_enabled,
    }
}

