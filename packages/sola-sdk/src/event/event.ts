import {
    Event,
    EventDetail,
    EventDraftType,
    EventForm,
    EventRole,
    EventTrackRef,
    EventVenueRef,
    EventWithJoinStatus,
    FormSubmission,
    Participant,
    Recurring,
    TicketDraft
} from './types'
import {getSdkConfig} from '../client'
import {request, requestOrNull, requestAllPages, Paginated} from '../request'
import {SolaSdkFunctionParams} from '../types'
import {MapPlace, resolvePlaceId} from '../place'

export const sortEventsByTime = (a: Event, b: Event): number => {
    const now = new Date().getTime()
    const aStartTime = new Date(a.start_time).getTime()
    const aEndTime = new Date(a.end_time).getTime()
    const bStartTime = new Date(b.start_time).getTime()
    const bEndTime = new Date(b.end_time).getTime()

    // 判断活动状态
    const aIsOngoing = aStartTime <= now && now <= aEndTime
    const bIsOngoing = bStartTime <= now && now <= bEndTime
    const aIsFuture = aStartTime > now
    const bIsFuture = bStartTime > now

    // 正在进行中的活动排在顶部
    if (aIsOngoing && !bIsOngoing) return -1
    if (!aIsOngoing && bIsOngoing) return 1

    // 如果都是正在进行中的活动，按开始时间升序排列
    if (aIsOngoing && bIsOngoing) {
        return aStartTime - bStartTime
    }

    // 未来活动排在已结束活动前面
    if (aIsFuture && !bIsFuture) return -1
    if (!aIsFuture && bIsFuture) return 1

    // 如果都是未来活动，按时间升序排列（早的在前）
    if (aIsFuture && bIsFuture) {
        return aStartTime - bStartTime
    }

    // 如果都是已结束活动，按结束时间降序排列（最近结束的在前）
    return bEndTime - aEndTime
}

export type EventCollectionType = "upcoming" | "past" | "ongoing" | "pending" | undefined

/** Filter params for GET /events (soon browse listing). */
export type EventListFilterProps = {
    group_id?: string,           // TSID or group slug
    collection?: EventCollectionType,
    timezone?: string,
    start_date?: string,
    end_date?: string,
    search_title?: string,
    tags?: string[],
    venue_id?: string,
    track_id?: string,
    kind?: string,
    category?: string,
    pinned?: string | number,
    skip_recurring?: string | number,
    owner_id?: string,           // TSID or username — events a user hosts
    attendee_id?: string,        // TSID or username — events a user attends
    co_host_id?: string,         // TSID or username — events with this user as an EventRole item
    starred_id?: string,         // TSID or username — events this user has starred
    /** 'unlisted' with group_id: the group's unlisted events (its managers only; others get the normal list). */
    visibility?: 'unlisted',
    page?: number,
}

/**
 * Browse/schedule listing. Public; pass authToken to get
 * is_attending/is_starred/is_owner flags on each event.
 */
export const getEvents = async ({params: {filters, authToken, limit, noCache, revalidate}, clientMode}: SolaSdkFunctionParams<{
    filters: EventListFilterProps,
    authToken?: string,
    limit?: number
    /** Defaults true (always fresh). Pass false to allow soon's own
     *  Cache-Control (public, anonymous-only) to govern via the standard
     *  fetch cache — not Next.js's fetch cache — for high-traffic public
     *  reads like the schedule views. */
    noCache?: boolean
    /** See RequestOptions — only for an anonymous visitor's render. */
    revalidate?: number
}>) => {
    const res = await request<Paginated<EventWithJoinStatus>>('/events', {
        params: {...filters, limit: limit || 100},
        authToken,
        clientMode,
        noCache: noCache ?? true,
        revalidate
    })
    return res.data
}

/** An event as a schedule card draws it (GET /events?view=schedule). The
 *  rest — cover, tickets, description — comes from getEventDetailById. */
export interface ScheduleEvent {
    id: string
    title: string
    start_time: string
    end_time: string
    timezone: string | null
    tags: string[] | null
    pinned: boolean
    recurring_id: string | null
    external_url: string | null
    meeting_url: string | null
    group_id: string
    owner: {id: string, name: string, nickname: string | null, image_url: string | null} | null
    track: EventTrackRef | null
    venue: EventVenueRef | null
    place: {name: string | null, latitude: number | null, longitude: number | null, place_id: string | null} | null
    /** Where to show and open in a map: the event's place, else its venue's. */
    map_place?: MapPlace | null
    is_attending?: boolean
    is_starred?: boolean
    is_owner?: boolean
}

/**
 * A schedule's events: the slim schedule view, and with `overlap` the events
 * that started before the window but are still on in it (multi-day events).
 * Without filters.timezone the group's own timezone reads the dates.
 */
export const getScheduleEvents = async ({params: {filters, authToken, limit, noCache}, clientMode}: SolaSdkFunctionParams<{
    filters: EventListFilterProps,
    authToken?: string,
    limit?: number,
    noCache?: boolean
}>) => {
    const res = await request<Paginated<ScheduleEvent>>('/events', {
        params: {...filters, view: 'schedule', overlap: 1, limit: limit || 100},
        authToken,
        clientMode,
        noCache: noCache ?? true
    })
    return res.data
}

/**
 * The local dates ('YYYY-MM-DD', in filters.timezone) on which matching events
 * start: what the schedule's day strip needs to mark days, without loading
 * the events. Same filters as getEvents plus the two the schedule applies
 * itself. start_date..end_date must be at most 62 days.
 */
export const getEventDays = async ({params: {filters, joined, skipMultiDay, authToken}, clientMode}: SolaSdkFunctionParams<{
    filters: EventListFilterProps,
    joined?: boolean,
    skipMultiDay?: boolean,
    authToken?: string
}>) => {
    const res = await request<{days: string[]}>('/events/days', {
        params: {...filters, overlap: 1, joined: joined ? 1 : undefined, skip_multi_day: skipMultiDay ? 1 : undefined},
        authToken,
        clientMode,
        noCache: false
    })
    return res.days
}

export const getEventDetailById = async ({params: {eventId, authToken, includeParticipants, revalidate}, clientMode}: SolaSdkFunctionParams<{
    eventId: string,
    authToken?: string
    /** Pass false to leave the attendee array out of the response. It grows
     *  with every RSVP and the detail page keeps it behind a tab, so the page
     *  asks for it separately via getEventParticipants. `current_participant`
     *  comes back either way. */
    includeParticipants?: boolean
    /** See RequestOptions — only for an anonymous visitor's render. */
    revalidate?: number
}>) => {
    const query = includeParticipants === false ? '?include_participants=false' : ''
    return await requestOrNull<EventDetail>(`/events/${eventId}${query}`, {authToken, clientMode, noCache: true, revalidate})
}

/**
 * The attendee list.
 *
 * Paged through to the end: the embedded array this replaces was
 * unpaginated, so stopping at the first page would quietly shorten the list
 * for exactly the large events where fetching it separately is worth doing.
 */
export const getEventParticipants = async ({params: {eventId, authToken, status, includeEmail}, clientMode}: SolaSdkFunctionParams<{
    eventId: string
    authToken?: string
    status?: 'pending' | 'waitlisted'
    includeEmail?: boolean
}>) => {
    return await requestAllPages<Participant>(`/events/${eventId}/participants`, {
        authToken, clientMode, noCache: true, params: {status, include_email: includeEmail ? 'true' : undefined}
    }, includeEmail ? Infinity : undefined)
}

/**
 * Events pending the caller's review (manager dashboard inbox). `groupId`
 * (TSID or handle) narrows it to one community; the API still only returns
 * groups the caller manages.
 */
export const getMyPendingApprovalEvent = async ({params: {authToken, groupId}, clientMode}: SolaSdkFunctionParams<{
    authToken: string,
    groupId?: string
}>) => {
    if (!authToken) {
        throw new Error('authToken is required')
    }
    try {
        const res = await request<Paginated<EventWithJoinStatus>>('/events/pending_approval', {
            authToken, clientMode, noCache: true,
            params: groupId ? {group_id: groupId} : undefined
        })
        return res.data.sort(sortEventsByTime).slice(0, 30)
    } catch (e: unknown) {
        console.error(e)
        return []
    }
}

/** Profile event tabs accept a user ID or username; each request must retain its user filter. */
/** The event lists on a profile, keyed the way the profile's `list` param is. */
export type ProfileEventList = 'attended' | 'created' | 'cohosting' | 'star'

const PROFILE_EVENT_LIST_FILTER: Record<ProfileEventList, 'attendee_id' | 'owner_id' | 'co_host_id' | 'starred_id'> = {
    attended: 'attendee_id',
    created: 'owner_id',
    cohosting: 'co_host_id',
    star: 'starred_id',
}

/**
 * One of a user's event lists, sorted by time. With authToken each event
 * carries the VIEWER's is_attending / is_starred / is_owner, so no separate
 * fetch of the viewer's own lists is needed to mark them.
 */
export const getProfileEventList = async ({params: {name, list, authToken, limit}, clientMode}: SolaSdkFunctionParams<{
    name: string,
    list: ProfileEventList,
    authToken?: string,
    limit?: number
}>): Promise<EventWithJoinStatus[]> => {
    if (!name?.trim()) throw new Error('A profile ID or username is required')
    try {
        const events = await getEvents({params: {filters: {[PROFILE_EVENT_LIST_FILTER[list]]: name}, authToken, limit}, clientMode})
        return events.sort(sortEventsByTime)
    } catch {
        return []
    }
}

/** All four lists at once — four requests. Pages showing one list should use getProfileEventList. */
export const getProfileEventByName = async ({params: {name, authToken}, clientMode}: SolaSdkFunctionParams<{
    name: string,
    authToken?: string
}>) => {
    const [attends, hosting, coHosting, starred] = await Promise.all(
        (['attended', 'created', 'cohosting', 'star'] as const).map(list =>
            getProfileEventList({params: {name, list, authToken}, clientMode}))
    )

    return {
        attends,
        hosting,
        coHosting,
        starred,
    }
}

export const getGroupEventByName = async ({params: {name, collection, authToken}, clientMode}: SolaSdkFunctionParams<{
    name: string,
    collection?: EventCollectionType
    /** Marks each event with the viewer's is_attending / is_starred / is_owner. */
    authToken?: string
}>) => {
    try {
        const res = await request<Paginated<EventWithJoinStatus>>('/events', {
            params: {group_id: name, collection: collection || 'past', limit: 100},
            authToken,
            clientMode
        })
        return res.data
    } catch {
        return [] as EventWithJoinStatus[]
    }
}

/** Calendar-subscription links for a group's public .ics feed. */
export const getEventIcsUrl = ({params: {groupIdOrName}, clientMode}: SolaSdkFunctionParams<{
    groupIdOrName: string
}>) => {
    const url = `${getSdkConfig(clientMode).api}/api/v1/groups/${encodeURIComponent(groupIdOrName)}/calendar.ics`
    const googleCalendarLink = `https://www.google.com/calendar/render?cid=${encodeURIComponent(url.replace('https', 'http'))}`
    const outlookCalendarLink = `https://outlook.live.com/calendar/0/addcalendar?url=${encodeURIComponent(url)}`
    const systemCalendarLink = url.replace(/^https?/, 'webcal')

    return {
        url,
        googleCalendarLink,
        outlookCalendarLink,
        systemCalendarLink
    }
}

export const sendEventFeedback = async ({params, clientMode}: SolaSdkFunctionParams<{
    eventId: string,
    feedback: string,
    authToken: string
}>) => {
    await request('/comments', {
        method: 'POST',
        body: {
            comment: {
                comment_type: 'feedback',
                item_type: 'Event',
                item_id: params.eventId,
                content: params.feedback,
                content_type: 'text'
            }
        },
        authToken: params.authToken,
        clientMode
    })
}

export const attendEventWithoutTicket = async ({params, clientMode}: SolaSdkFunctionParams<{
    eventId: string,
    authToken: string,
    formAnswers?: Array<{ field_id: string, value: string }>
}>) => {
    return await request<Participant>(`/events/${params.eventId}/participants`, {
        method: 'POST',
        body: {
            participant: {status: 'attending'},
            ...(params.formAnswers ? {form_answers: params.formAnswers} : {})
        },
        authToken: params.authToken,
        clientMode
    })
}

/** Leave an event: find own participant record and delete it. */
export const cancelAttendEvent = async ({params: {eventId, authToken}, clientMode}: SolaSdkFunctionParams<{
    eventId: string,
    authToken: string
}>) => {
    const event = await getEventDetailById({params: {eventId, authToken, includeParticipants: false}, clientMode})
    if (!event?.current_participant) throw new Error('You are not registered for this event')
    await cancelParticipant({params: {eventId, participantId: event.current_participant.id, authToken}, clientMode})
}

/**
 * Withdraw a participant record we already have the id of — which the event
 * page does, from `current_participant`.
 *
 * Prefer this one wherever the id is already in hand. The API soft-
 * deletes: the row survives as `cancelled` (so a paid order stays refundable)
 * and re-registering later reuses it.
 */
export const cancelParticipant = async ({params, clientMode}: SolaSdkFunctionParams<{
    eventId: string,
    participantId: string,
    authToken: string
}>) => {
    await request(`/events/${params.eventId}/participants/${params.participantId}`, {
        method: 'DELETE', authToken: params.authToken, clientMode
    })
}

// --- forms (keyed by event, not form) ---

export const saveEventForm = async ({params, clientMode}: SolaSdkFunctionParams<{
    eventId: string,
    title?: string,
    fields: Array<{
        id?: string,
        label: string,
        field_type: string,
        required: boolean,
        for_admin?: boolean,
        position: number,
        options?: string[]
    }>,
    /** Publishing the answers is a property of the FORM. Left undefined the
     *  API keeps whatever the form had, so an older caller cannot silently
     *  unpublish a wall of answers. */
    publicSubmissions?: boolean,
    authToken: string
}>) => {
    return await request<EventForm>(`/events/${params.eventId}/form`, {
        method: 'POST',
        body: {
            title: params.title,
            fields: params.fields,
            ...(params.publicSubmissions === undefined
                ? {}
                : {public_submissions: params.publicSubmissions})
        },
        authToken: params.authToken,
        clientMode
    })
}

export const clearEventForm = async ({params, clientMode}: SolaSdkFunctionParams<{
    eventId: string,
    authToken: string
}>) => {
    await request(`/events/${params.eventId}/form`, {
        method: 'DELETE',
        authToken: params.authToken,
        clientMode
    })
}

export const getEventForm = async ({params, clientMode}: SolaSdkFunctionParams<{
    eventId: string,
    authToken?: string
}>) => {
    const data = await request<EventForm | { form: null }>(`/events/${params.eventId}/form`, {
        authToken: params.authToken, clientMode, noCache: true
    })
    if (!data || (data as any).form === null) return null
    return data as EventForm
}

export const getFormSubmission = async ({params, clientMode}: SolaSdkFunctionParams<{
    eventId: string,
    userId: string,
    authToken: string
}>) => {
    const data = await request<FormSubmission | { submission: null }>(`/events/${params.eventId}/form/submission`, {
        params: {user_id: params.userId},
        authToken: params.authToken,
        clientMode,
        noCache: true
    })
    if (!data || (data as any).submission === null) return null
    return data as FormSubmission
}

/** My own answers on an EVENT's application form, without needing my user id.
 *  Named apart from the standalone form/'s getMyFormSubmission, which is keyed
 *  by slug — the two address different endpoints. */
export const getMyEventFormSubmission = async ({params, clientMode}: SolaSdkFunctionParams<{
    eventId: string,
    authToken: string
}>) => {
    const data = await request<FormSubmission | {submission: null}>(
        `/events/${params.eventId}/form/my_submission`,
        {authToken: params.authToken, clientMode, noCache: true}
    )
    if (!data || (data as {submission: null}).submission === null) return null
    return data as FormSubmission
}

/**
 * Correct my own application answers while it is still under review.
 *
 * NOT attendEventWithoutTicket, which is what the edit dialog used to call:
 * that is participants#create, and it refuses anyone already participating —
 * so every "save" came back "User can only participate once per event" and
 * nothing was ever edited. The API refuses this once the organizer has
 * decided, because by then those answers are what they decided on.
 */
export const updateMyFormSubmission = async ({params, clientMode}: SolaSdkFunctionParams<{
    eventId: string,
    formAnswers: Array<{field_id: string, value: string}>,
    authToken: string
}>) => {
    return await request<FormSubmission>(`/events/${params.eventId}/form/submission`, {
        method: 'PATCH',
        body: {form_answers: params.formAnswers},
        authToken: params.authToken,
        clientMode
    })
}

export const listFormSubmissions = async ({params, clientMode}: SolaSdkFunctionParams<{
    eventId: string,
    authToken: string
}>) => {
    return await request<FormSubmission[]>(`/events/${params.eventId}/form/submissions`, {
        authToken: params.authToken, clientMode, noCache: true
    })
}

// --- event create/update orchestration ---

// Only these keys go into the {event: {...}} payload; roles/tickets/location
// are handled by their own endpoints. image_url (cover) and notes are set in the
// editor and must round-trip. pinned is sent too but the API only honors it for
// group managers (non-managers can't feature their own event).
const eventBody = (draft: EventDraftType, placeId: string | null) => ({
    title: draft.title,
    content: draft.content,
    notes: draft.notes,
    image_url: draft.image_url,
    image_note: draft.image_note,
    pinned: draft.pinned,
    start_time: draft.start_time,
    end_time: draft.end_time,
    timezone: draft.timezone,
    status: draft.status,
    visibility: draft.visibility,
    place_id: placeId,
    venue_id: draft.venue_id,
    track_id: draft.track_id,
    meeting_url: draft.meeting_url,
    external_url: draft.external_url,
    max_participant: draft.max_participant,
    require_approval: draft.require_approval,
    category: draft.category,
    kind: draft.kind,
    tags: draft.tags || [],
    requirement_tags: draft.requirement_tags
})

const ticketBody = (t: TicketDraft, groupId: string | null) => ({
    title: t.title,
    content: t.content,
    check_badge_class_id: t.check_badge_class_id,
    check_group_ids: t.check_group_ids || [],
    quantity: t.quantity,
    end_time: t.end_time,
    need_approval: t.need_approval,
    status: t.status,
    ticket_type: t.ticket_type,
    group_id: groupId,
    start_date: t.start_date,
    end_date: t.end_date,
    days_allowed: t.days_allowed || [],
    tracks_allowed: t.tracks_allowed || [],
    membership_duration_days: t.membership_duration_days,
    payment_methods_attributes: (t.payment_methods || []).map(pm => ({
        id: pm.id,
        _destroy: pm._destroy,
        chain: pm.chain,
        kind: pm.kind,
        token_name: pm.token_name,
        token_address: pm.token_address,
        receiver_address: pm.receiver_address,
        price: pm.price,
        protocol: pm.protocol,
        chains: pm.chains,
        currency: pm.currency,
        stripe_setting_id: pm.stripe_setting_id
    }))
})

const createEventTickets = async (eventId: string, tickets: TicketDraft[], groupId: string | null, authToken: string, clientMode?: any) => {
    for (const t of tickets) {
        if (t._destroy) continue
        const created = await request<{ id: string }>(`/events/${eventId}/tickets`, {
            method: 'POST',
            body: {ticket: ticketBody(t, groupId)},
            authToken,
            clientMode
        })
        // Write the server id back onto the draft object so callers (e.g.
        // syncEventTickets) can tell this ticket apart from an orphan.
        t.id = created.id
    }
}

/**
 * Diff draft tickets against the server's and create/update/delete to match,
 * mirroring syncEventRoles. The API retires sold-out tickets (status→inactive)
 * on DELETE rather than destroying them, so removing a ticket that already has
 * buyers is safe.
 */
const syncEventTickets = async (eventId: string, draftTickets: TicketDraft[], groupId: string | null, authToken: string, clientMode?: any, originalTickets?: TicketDraft[]) => {
    const originalQuantities = new Map(originalTickets?.map(t => [t.id, t.quantity]))
    for (const t of draftTickets) {
        if (t.id && t._destroy) {
            await request(`/events/${eventId}/tickets/${t.id}`, {
                method: 'DELETE', authToken, clientMode
            })
        } else if (t.id) {
            const body = ticketBody(t, groupId)
            const quantityUnchanged = originalQuantities.has(t.id) && originalQuantities.get(t.id) === t.quantity
            await request(`/events/${eventId}/tickets/${t.id}`, {
                method: 'PATCH',
                body: {ticket: {...body, quantity: quantityUnchanged ? undefined : body.quantity}},
                authToken, clientMode
            })
        } else if (!t._destroy) {
            await createEventTickets(eventId, [t], groupId, authToken, clientMode)
        }
    }

    // Tickets dropped from the draft entirely (no _destroy marker) are deleted too.
    // (tickets#index is paginated; a single event never has more than a handful
    // of ticket types, so one generous page covers it.)
    const draftIds = new Set(draftTickets.filter(t => t.id && !t._destroy).map(t => t.id))
    const existingRes = await request<Paginated<{ id: string }>>(`/events/${eventId}/tickets`, {
        params: {limit: 200}, authToken, clientMode, noCache: true
    })
    for (const ticket of existingRes.data) {
        if (ticket.id && !draftIds.has(ticket.id) && !draftTickets.some(t => t.id === ticket.id)) {
            await request(`/events/${eventId}/tickets/${ticket.id}`, {
                method: 'DELETE', authToken, clientMode
            })
        }
    }
}

/**
 * Who a role is about, for matching a draft entry to a saved one. The API
 * allows one role per account per event (event_roles item_id uniqueness), so a
 * linked account is the key whatever its role; account-less entries (email
 * invites, hand-typed hosts) key on role + email, else role + name.
 */
const roleKey = (r: EventRole): string =>
    r.item_id ? `${r.item_type}:${r.item_id}`
        : r.email ? `${r.role}:email:${r.email.trim().toLowerCase()}`
            : `${r.role}:name:${(r.display_name || '').trim()}`

/** The roles a draft asks for: no _destroy markers, no empty rows, no repeats. */
export const desiredEventRoles = (draftRoles: EventRole[]): EventRole[] => {
    const seen = new Set<string>()
    return draftRoles.filter(r => {
        if (r._destroy || !(r.item_id || r.email || r.display_name)) return false
        const key = roleKey(r)
        if (seen.has(key)) return false
        seen.add(key)
        return true
    })
}

const roleBody = (role: EventRole) => ({
    event_role: {
        item_id: role.item_id,
        item_type: role.item_type,
        role: role.role,
        email: role.email,
        display_name: role.display_name,
        image_url: role.image_url
    }
})

/**
 * Make the event's roles match the draft.
 *
 * The editor (EventRoleInput) never edits a saved role in place: it marks every
 * saved one _destroy and re-adds the people as id-less rows. Replaying that
 * literally — POST before DELETE — collided with the still-present row for
 * anyone kept (422 "can only have one role per item per event") and the throw
 * skipped every role after it, so adding a second co-host failed outright.
 * So match by who the role is about instead: a kept person's saved row is
 * updated in place, only genuinely new people are created, the rest deleted —
 * deletions first, so a person moving between roles never collides either.
 * Every change is attempted; failures are reported together at the end.
 */
const syncEventRoles = async (eventId: string, draftRoles: EventRole[], authToken: string, clientMode?: any) => {
    const existing = await request<EventRole[]>(`/events/${eventId}/event_roles`, {
        authToken, clientMode, noCache: true
    })
    const existingByKey = new Map(existing.filter(r => r.id).map(r => [roleKey(r), r]))

    const toUpdate: [EventRole, EventRole][] = []
    const toCreate: EventRole[] = []
    for (const role of desiredEventRoles(draftRoles)) {
        const saved = (role.id && existing.find(r => r.id === role.id)) || existingByKey.get(roleKey(role))
        if (saved) {
            toUpdate.push([saved, role])
            existingByKey.delete(roleKey(saved))
        } else {
            toCreate.push(role)
        }
    }
    const kept = new Set(toUpdate.map(([saved]) => saved.id))
    const toDelete = existing.filter(r => r.id && !kept.has(r.id))

    const errors: string[] = []
    const attempt = async (call: () => Promise<unknown>) => {
        try {
            await call()
        } catch (e) {
            errors.push(e instanceof Error ? e.message : String(e))
        }
    }
    for (const role of toDelete) {
        await attempt(() => request(`/events/${eventId}/event_roles/${role.id}`, {
            method: 'DELETE', authToken, clientMode
        }))
    }
    for (const [saved, role] of toUpdate) {
        const unchanged = (['role', 'email', 'display_name', 'image_url'] as const)
            .every(f => (saved[f] || null) === (role[f] || null))
        if (unchanged) continue
        await attempt(() => request(`/events/${eventId}/event_roles/${saved.id}`, {
            method: 'PATCH', body: roleBody({...role, item_id: saved.item_id, item_type: saved.item_type}),
            authToken, clientMode
        }))
    }
    for (const role of toCreate) {
        await attempt(() => request(`/events/${eventId}/event_roles`, {
            method: 'POST', body: roleBody(role), authToken, clientMode
        }))
    }
    if (errors.length) throw new Error(errors.join('; '))
}

export const createEvent = async ({params, clientMode}: SolaSdkFunctionParams<{
    eventDraft: EventDraftType,
    authToken: string
}>) => {
    const placeId = await resolvePlaceId({params: {...params.eventDraft, authToken: params.authToken}, clientMode})

    // Roles and tickets are sent inline so the API commits the whole event in one
    // transaction. This is atomic (a bad ticket rolls the event back) and
    // retry-safe (a failure leaves no partial event for a retry to duplicate).
    const roles = desiredEventRoles(params.eventDraft.event_roles || [])
        .map(r => ({
            item_id: r.item_id,
            item_type: r.item_type,
            role: r.role,
            email: r.email,
            display_name: r.display_name,
            image_url: r.image_url
        }))
    const tickets = (params.eventDraft.tickets || [])
        .filter(t => !t._destroy)
        .map(t => ticketBody(t, params.eventDraft.group_id ?? null))

    return await request<Event>('/events', {
        method: 'POST',
        body: {
            event: {...eventBody(params.eventDraft, placeId), group_id: params.eventDraft.group_id},
            ...(roles.length ? {event_roles: roles} : {}),
            ...(tickets.length ? {tickets} : {}),
            // Group-level state, so the API gates it on group-manager rights
            // and ignores it for anyone else. Omitted entirely when undefined
            // so an ordinary save never clears an existing designation.
            ...(params.eventDraft.is_group_ticket_event === undefined
                ? {} : {is_group_ticket_event: params.eventDraft.is_group_ticket_event})
        },
        authToken: params.authToken,
        clientMode
    })
}

export const updateEvent = async ({params, clientMode}: SolaSdkFunctionParams<{
    eventDraft: EventDraftType,
    originalTickets?: TicketDraft[],
    authToken: string
}>) => {
    if (!params.eventDraft.id) {
        throw new Error('eventDraft.id is required')
    }
    const placeId = await resolvePlaceId({params: {...params.eventDraft, authToken: params.authToken}, clientMode})

    const event = await request<Event>(`/events/${params.eventDraft.id}`, {
        method: 'PATCH',
        body: {
            event: eventBody(params.eventDraft, placeId),
            ...(params.eventDraft.is_group_ticket_event === undefined
                ? {} : {is_group_ticket_event: params.eventDraft.is_group_ticket_event})
        },
        authToken: params.authToken,
        clientMode
    })

    if (params.eventDraft.event_roles) {
        await syncEventRoles(event.id, params.eventDraft.event_roles, params.authToken, clientMode)
    }
    if (params.eventDraft.tickets) {
        await syncEventTickets(event.id, params.eventDraft.tickets, params.eventDraft.group_id ?? null, params.authToken, clientMode, params.originalTickets)
    }

    return event
}

/** Soft-cancels the event (status → cancelled; attendees get a CANCEL .ics). */
export const cancelEvent = async ({params: {eventId, authToken}, clientMode}: SolaSdkFunctionParams<{
    eventId: string,
    authToken: string
}>) => {
    return await request<{status: 'cancelling'} | undefined>(`/events/${eventId}`, {method: 'DELETE', authToken, clientMode})
}

// --- venue conflict ---

export type GetOccupiedTimeEventProps = {
    startTime: string,
    endTime: string,
    timezone: string,
    venueId: string | null,
    excludeEventId?: string,
    /**
     * Required: VenuesController only skips authentication for `show`, so a
     * tokenless conflict check 401s. It did, on every venue+time change in the
     * event editor — swallowed by the caller's catch, so the double-booking
     * warning simply never appeared.
     */
    authToken?: string
}

export const getEventBookingConflict = async ({
    params: {startTime, endTime, venueId, excludeEventId, authToken},
    clientMode
}: SolaSdkFunctionParams<GetOccupiedTimeEventProps>) => {
    if (!venueId) return {event: null, conflict: false}
    const data = await request<{ event: Event | null, conflict?: boolean }>(`/venues/${venueId}/conflict`, {
        params: {start_time: startTime, end_time: endTime, exclude_event_id: excludeEventId},
        clientMode,
        authToken,
        noCache: true
    })
    return {event: data.event, conflict: data.conflict ?? !!data.event}
}

// --- participant management ---

export const checkInEventForParticipant = async ({params, clientMode}: SolaSdkFunctionParams<{
    authToken: string,
    eventId: string,
    userId: string
}>) => {
    return await request<Participant>(`/events/${params.eventId}/participants/check_in`, {
        method: 'POST',
        body: {user_id: params.userId},
        authToken: params.authToken,
        clientMode
    })
}

export const approveParticipant = async ({params, clientMode}: SolaSdkFunctionParams<{
    eventId: string,
    participantId: string,
    authToken: string
}>) => {
    return await request<Participant>(`/events/${params.eventId}/participants/${params.participantId}/approve`, {
        method: 'POST',
        authToken: params.authToken,
        clientMode
    })
}

export const rejectParticipant = async ({params, clientMode}: SolaSdkFunctionParams<{
    eventId: string,
    participantId: string,
    authToken: string
}>) => {
    return await request<Participant>(`/events/${params.eventId}/participants/${params.participantId}/reject`, {
        method: 'POST',
        authToken: params.authToken,
        clientMode
    })
}

// --- recurring events ---

export interface CreateRecurringEventParams {
    eventDraft: EventDraftType,
    authToken: string,
    eventCount: number,
    interval: 'day' | 'week' | 'month' | string,
}

export const createRecurringEvent = async ({params, clientMode}: SolaSdkFunctionParams<CreateRecurringEventParams>) => {
    const placeId = await resolvePlaceId({params: {...params.eventDraft, authToken: params.authToken}, clientMode})
    const d = params.eventDraft

    // /recurring takes flat params (not wrapped in {event}).
    return await request<Recurring>('/recurring', {
        method: 'POST',
        body: {
            group_id: d.group_id,
            interval: params.interval,
            event_count: params.eventCount,
            timezone: d.timezone,
            start_time: d.start_time,
            end_time: d.end_time,
            venue_id: d.venue_id,
            title: d.title,
            content: d.content,
            status: d.status,
            visibility: d.visibility,
            place_id: placeId,
            track_id: d.track_id,
            meeting_url: d.meeting_url,
            external_url: d.external_url,
            max_participant: d.max_participant,
            require_approval: d.require_approval,
            category: d.category,
            kind: d.kind,
            image_url: d.image_url,
            image_note: d.image_note,
            tags: d.tags || [],
            requirement_tags: d.requirement_tags || []
        },
        authToken: params.authToken,
        clientMode
    })
}

export const getRecurringById = async ({params: {recurringId, authToken}, clientMode}: SolaSdkFunctionParams<{
    recurringId: string
    authToken?: string
}>) => {
    return await requestOrNull<Recurring>(`/recurring/${recurringId}`, {clientMode, authToken, noCache: true})
}

export const getEventByRecurringId = async ({params: {recurringId, authToken}, clientMode}: SolaSdkFunctionParams<{
    recurringId: string
    authToken?: string
}>) => {
    const recurring = await getRecurringById({params: {recurringId, authToken}, clientMode})
    return (recurring?.events || [])
        .sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime())
}

export type UpdateRecurringEventProps = {
    eventDraft: EventDraftType,
    recurringId: string,
    authToken: string,
    afterEventId?: string
    startTimeDiff: number
    endTimeDiff: number
}

export const updateRecurringEvent = async ({
    params: {startTimeDiff, endTimeDiff, eventDraft, recurringId, afterEventId, authToken},
    clientMode
}: SolaSdkFunctionParams<UpdateRecurringEventProps>) => {
    const placeId = await resolvePlaceId({params: {...eventDraft, authToken}, clientMode})

    await request(`/recurring/${recurringId}`, {
        method: 'PATCH',
        body: {
            selector: afterEventId ? 'after' : 'all',
            after_event_id: afterEventId,
            start_time_diff: startTimeDiff,
            end_time_diff: endTimeDiff,
            venue_id: eventDraft.venue_id,
            title: eventDraft.title,
            content: eventDraft.content,
            timezone: eventDraft.timezone,
            status: eventDraft.status,
            visibility: eventDraft.visibility,
            place_id: placeId,
            track_id: eventDraft.track_id,
            meeting_url: eventDraft.meeting_url,
            external_url: eventDraft.external_url,
            max_participant: eventDraft.max_participant,
            require_approval: eventDraft.require_approval,
            category: eventDraft.category,
            kind: eventDraft.kind,
            image_url: eventDraft.image_url,
            image_note: eventDraft.image_note,
            tags: eventDraft.tags || [],
            requirement_tags: eventDraft.requirement_tags
        },
        authToken,
        clientMode
    })
}

export type CancelRecurringEventProps = Omit<UpdateRecurringEventProps, 'eventDraft' | 'endTimeDiff' | 'startTimeDiff'>

export const cancelRecurringEvent = async ({
    params: {recurringId, afterEventId, authToken},
    clientMode
}: SolaSdkFunctionParams<CancelRecurringEventProps>) => {
    return await request<{cancelled: number, cancelling?: number}>(`/recurring/${recurringId}/cancel`, {
        method: 'POST',
        body: {
            selector: afterEventId ? 'after' : 'all',
            event_id: afterEventId
        },
        authToken,
        clientMode
    })
}

// --- stars / approval ---

export const starEvent = async ({params: {eventId, authToken}, clientMode}: SolaSdkFunctionParams<{
    eventId: string,
    authToken: string
}>) => {
    await request('/comments/star', {
        method: 'POST',
        body: {item_type: 'Event', item_id: eventId},
        authToken,
        clientMode
    })
}

export const unstarEvent = async ({params: {eventId, authToken}, clientMode}: SolaSdkFunctionParams<{
    eventId: string,
    authToken: string
}>) => {
    await request('/comments/unstar', {
        method: 'POST',
        body: {item_type: 'Event', item_id: eventId},
        authToken,
        clientMode
    })
}

/** Group manager turns a pending event down: it is cancelled and the
 *  submitter is told, with the reason if one is given. */
export const rejectEvent = async ({params: {eventId, reason, authToken}, clientMode}: SolaSdkFunctionParams<{
    eventId: string,
    reason?: string,
    authToken: string
}>) => {
    await request(`/events/${eventId}/reject`, {method: 'POST', body: {reason: reason || ''}, authToken, clientMode})
}

/** Group manager publishes a pending event. */
export const approveEvent = async ({params: {eventId, authToken}, clientMode}: SolaSdkFunctionParams<{
    eventId: string,
    authToken: string
}>) => {
    await request(`/events/${eventId}/approve`, {method: 'POST', authToken, clientMode})
}

/** Who an organizer's email to registrants can reach (GET /events/:id/email_recipients). */
export type EventEmailAudience = 'attending' | 'pending' | 'waitlisted'

/**
 * Per-audience counts of registrants with a usable email address. Event owner
 * and group owners/managers only.
 */
export const getEventEmailRecipients = async ({params: {eventId, authToken}, clientMode}: SolaSdkFunctionParams<{
    eventId: string,
    authToken: string
}>) => {
    return await request<Record<EventEmailAudience, number>>(`/events/${eventId}/email_recipients`, {
        authToken, clientMode, noCache: true
    })
}

/**
 * The organizer emails the event's registrants (POST /events/:id/send_email).
 * `test` sends one copy to the sender's own address only. Plain text.
 */
export const sendEmailToEventAttendees = async ({params, clientMode}: SolaSdkFunctionParams<{
    eventId: string,
    subject: string,
    content: string,
    audiences: EventEmailAudience[],
    test?: boolean,
    authToken: string
}>) => {
    const res = await request<{sent_count: number, test: boolean}>(`/events/${params.eventId}/send_email`, {
        method: 'POST',
        clientMode,
        authToken: params.authToken,
        body: {subject: params.subject, content: params.content, audiences: params.audiences, test: params.test || undefined}
    })
    return {sentCount: res.sent_count, isTest: res.test}
}
