import dayjs, {DayjsType} from "@/libs/dayjs"
import {getInterval, pickSearchParam} from "@/utils"
import type {Dictionary} from "@/lang"
import type {ScheduleFilterLabels} from "./ScheduleFilter"
import {GroupDetail, Track, EventRole, Profile, EventWithJoinStatus, EventTrackRef, EventVenueRef, MapPlace} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import {Venue, getScheduleEvents, ScheduleEvent} from '@sola/sdk'
import { redirect } from "next/navigation"

export interface IframeSchedulePageSearchParams {
    start_date?: string | string[]
    tags?: string | string[]
    track?: string | string[]
    venue?: string | string[]
    popup?: string | string[]
    profile?: string | string[]
    applied?: string | string[],
    skip_repeat?: string | string[],
    skip_multi_day?: string | string[]
}

export interface IframeSchedulePageParams {
    grouphandle: string
}

export interface IframeSchedulePageDataGroup {
    id: string,
    handle: string,
    timezone: string,
    nickname: string,
    venues: Venue[],
    tracks: Track[],
}

export interface Filter {
    tags: string[]
    venueId?: string
    trackId?: string
    profileId?: string
    applied?: boolean
    skipRecurring?: boolean
    skipMultiDay?: boolean
}

/**
 * The schedule views' event model, built from soon's EventWithJoinStatus
 * (location/cover/geo derived from `place`/`image_url`).
 */
export interface IframeSchedulePageDataEvent {
    id: string,
    title: string,
    start_time: string,
    end_time: string,
    timezone: string,
    meeting_url: null | string,
    location: string,
    cover_url: string,
    tags: string[] | null,
    external_url: null | string,
    group: {
        handle: string,
        id: string,
        nickname: string,
        timezone: string,
        username: string
    },
    geo_lat: string | null,
    geo_lng: string | null,
    owner: Profile,
    track_id: string | null,
    track: EventTrackRef | null,
    recurring_id: string | null,
    pinned: boolean,
    event_roles: EventRole[] | null,
    location_data: string | null,
    is_attending: boolean
    is_starred: boolean
    is_owner: boolean
    venue?: EventVenueRef | null
    /** Where to show and open in a map: the event's place, else its venue's. */
    map_place?: MapPlace | null
}

export interface IframeSchedulePageDataType {
    group: IframeSchedulePageDataGroup
    tags: string[],
    venues: Venue[],
    tracks: Track[],
    events: IframeSchedulePageDataEvent[],
    filters: Filter,
    weeklyUrl: string,
    compactUrl: string,
    listingUrl: string,
    isFiltered: boolean,
    eventHomeUrl: string
    isIframe?: boolean
    currDate: string
    venueUrl: string
    /** '' when the group has no floor plan. */
    floorplanUrl: string
}

export interface IframeSchedulePageDataProps {
    searchParams: IframeSchedulePageSearchParams,
    groupDetail: GroupDetail,
    view: 'week' | 'day' | 'list' | 'compact' | 'venue' | 'floorplan',
    authToken: string | null | undefined,
    currPath: string | null | undefined
    /** See CalculateGridPositionProps.noCache — only pass false from a
     *  browser-side call. */
    noCache?: boolean
    /** The events request, already started by the page (see
     *  prefetchScheduleEvents) so it runs alongside the group's. */
    prefetched?: Promise<ScheduleEvent[]> | null
}

export type ScheduleView = IframeSchedulePageDataProps['view']

function scheduleFilters(searchParams: IframeSchedulePageSearchParams): Filter {
    return {
        tags: searchParams.tags ? pickSearchParam(searchParams.tags)!.split(',') : [],
        trackId: pickSearchParam(searchParams.track) || undefined,
        venueId: pickSearchParam(searchParams.venue) || undefined,
        applied: searchParams.applied === 'true',
        skipRecurring: searchParams.skip_repeat === 'true',
        skipMultiDay: searchParams.skip_multi_day === 'true'
    }
}

/**
 * The schedule's events request. Dates are plain local dates, so a window
 * from ?start_date needs no timezone; without one soon reads the dates in
 * the group's own zone, which is why the page can send this before its group
 * has loaded.
 */
export function fetchScheduleEvents({groupName, searchParams, view, timezone, authToken, noCache}: {
    groupName: string,
    searchParams: IframeSchedulePageSearchParams,
    view: ScheduleView,
    timezone?: string,
    authToken?: string | null,
    noCache?: boolean
}) {
    const filters = scheduleFilters(searchParams)
    const {start, end} = getInterval(pickSearchParam(searchParams.start_date), view, timezone)
    return getScheduleEvents({
        params: {
            filters: {
                group_id: groupName,
                start_date: start,
                end_date: end,
                timezone,
                tags: filters.tags?.length ? filters.tags : undefined,
                track_id: filters.trackId,
                venue_id: filters.venueId,
                skip_recurring: filters.skipRecurring ? 1 : undefined,
            },
            authToken: authToken || undefined,
            limit: 400,
            noCache
        },
        clientMode: CLIENT_MODE
    })
}

function searchParamsToString(searchParams: IframeSchedulePageSearchParams): string {
    const params = new URLSearchParams()

    Object.entries(searchParams).forEach(([key, value]) => {
        if (key === 'popup') {
            return
        }
        if (Array.isArray(value)) {
            value.forEach(v => params.append(key, v))
        } else {
            params.set(key, value)
        }
    })

    const str = params.toString()

    return str ? '?' + str : ''
}

export async function IframeSchedulePageData({   searchParams,
                                                 groupDetail,
                                                 view,
                                                 authToken,
                                                 currPath,
                                                 noCache,
                                                 prefetched
                                             }: IframeSchedulePageDataProps): Promise<IframeSchedulePageDataType> {
    const groupName = groupDetail.name
    const filters = scheduleFilters(searchParams)
    const startDate = pickSearchParam(searchParams.start_date)
    const timezone = groupDetail.timezone || undefined

    // With no date given and nothing today, the page jumps to the next event:
    // ask for it alongside, not after, the day's events.
    const [rawEvents, nextEvents] = await Promise.all([
        prefetched || fetchScheduleEvents({groupName, searchParams, view, timezone, authToken, noCache}),
        startDate ? Promise.resolve([] as ScheduleEvent[]) : getScheduleEvents({
            params: {filters: {group_id: groupDetail.id, timezone, collection: 'upcoming'}, limit: 1},
            clientMode: CLIENT_MODE
        }).catch(() => [] as ScheduleEvent[])
    ])

    const toScheduleEvent = (e: ScheduleEvent): IframeSchedulePageDataEvent => ({
        id: e.id,
        title: e.title,
        start_time: e.start_time,
        end_time: e.end_time,
        timezone: e.timezone || groupDetail.timezone || 'UTC',
        meeting_url: e.meeting_url,
        location: e.venue?.name || e.place?.name || '',
        // Not part of a card; the popup loads the cover with the event.
        cover_url: '',
        tags: e.tags,
        external_url: e.external_url,
        group: {
            handle: groupDetail.name,
            id: groupDetail.id,
            nickname: groupDetail.nickname || groupDetail.name,
            timezone: groupDetail.timezone || '',
            username: groupDetail.name
        },
        geo_lat: e.place?.latitude != null ? String(e.place.latitude) : null,
        geo_lng: e.place?.longitude != null ? String(e.place.longitude) : null,
        owner: (e.owner || {id: '', name: '', nickname: null, image_url: null}) as Profile,
        track_id: e.track?.id || null,
        track: e.track || null,
        recurring_id: e.recurring_id,
        pinned: e.pinned,
        // The schedule view doesn't embed event_roles — host chips render from owner.
        event_roles: null,
        location_data: e.place?.place_id || null,
        is_attending: !!e.is_attending,
        is_starred: !!e.is_starred,
        is_owner: !!e.is_owner,
        venue: e.venue,
        map_place: e.map_place || null
    })

    const data = {events: rawEvents.map(toScheduleEvent)}

    const isIframe = !currPath?.includes('/event/')
    const viewPath = (v: string) => isIframe ? `/schedule/${v}/${groupName}` : `/event/${groupName}/schedule/${v}`
    const query = searchParamsToString(searchParams)
    const weeklyUrl = viewPath('week') + query
    const listingUrl = viewPath('list') + query
    const compactUrl = viewPath('compact') + query
    const venueUrl = `/schedule/venue/${groupName}`
    const floorplanUrl = groupDetail.has_floor_plan ? viewPath('floorplan') + query : ''

    const isMultiDay = (event: IframeSchedulePageDataEvent) => {
        const tz = groupDetail.timezone || 'UTC'
        return !dayjs.tz(event.start_time, tz).isSame(dayjs.tz(event.end_time, tz), 'day')
    }

    const events = data.events
        .filter((event: IframeSchedulePageDataEvent) => {
            if (filters.applied && !event.is_attending) return false
            if (filters.skipMultiDay && isMultiDay(event)) return false
            return true
        })

    if (events.length === 0 && !startDate && nextEvents.length > 0) {
        const newStartDate = dayjs.tz(new Date(nextEvents[0].start_time).getTime(), groupDetail.timezone || 'UTC').format('YYYY-MM-DD')
        redirect(`${viewPath(view)}?start_date=${newStartDate}`)
    }

    const isFiltered = filters.tags.length > 0
        || !!filters.venueId
        || !!filters.trackId
        || !!filters.applied
        || !!filters.skipRecurring
        || !!filters.skipMultiDay


    const eventHomeUrl = `/event/${groupDetail.name}`

    return {
        group: {
            id: groupDetail.id,
            handle: groupDetail.name,
            timezone: groupDetail.timezone || '',
            nickname: groupDetail.nickname || groupDetail.name,
            // The filter lists below are the only copy the views read.
            venues: [],
            tracks: [],
        },
        events,
        tags: groupDetail.event_tag_list || [],
        tracks: groupDetail.tracks || [],
        venues: (groupDetail.venues || []).filter(v => v.bookable !== false),
        filters: filters,
        currDate: startDate ? startDate : dayjs.tz(undefined, groupDetail.timezone || dayjs.tz.guess()).format('YYYY-MM-DD'),
        weeklyUrl,
        listingUrl,
        compactUrl,
        isFiltered,
        eventHomeUrl,
        venueUrl,
        floorplanUrl,
        isIframe
    }
}
/** End-of-day of each day `view` covers around `currDate`, in `timezone`. */
export function scheduleDays(currDate: string | undefined, view: IframeSchedulePageDataProps['view'], timezone: string) {
    const {start, end} = getInterval(currDate, view, timezone || undefined)
    const last = dayjs.tz(end, timezone)
    const days: DayjsType[] = []
    let current = dayjs.tz(start, timezone)
    while (current.isSameOrBefore(last)) {
        days.push(current.endOf('day'))
        current = current.add(1, 'day')
    }
    return days
}

/** Mirror the schedule's search params into the address bar without navigating. */
export function replaceUrlSearchParams(searchParams: IframeSchedulePageSearchParams) {
    const newSearchParams = new URLSearchParams()
    Object.entries(searchParams).forEach(([key, value]) => {
        newSearchParams.set(key, value)
    })
    window.history.replaceState({}, '', `${window.location.pathname}?${newSearchParams.toString()}`)
}

export function scheduleFilterLabels(lang: Dictionary): {filter: string, filterDialog: ScheduleFilterLabels} {
    return {
        filter: lang['Filter'],
        filterDialog: {
            filters: lang['Filters'],
            tags: lang['Tags'],
            venues: lang['Venues'],
            tracks: lang['Tracks'],
            joined: lang['Joined'],
            recurring: lang['Repeating Events'],
            multiDay: lang['Multi-day Events'],
            cancel: lang['Cancel'],
            showEvents: lang['Show Events']
        }
    }
}

/**
 * Only what the schedule views read of a group, for the pages to hand to the
 * browser: the full group detail carried every track and venue with all
 * their fields (8.5 KB of muShenzhen's 9.5 KB), into every schedule page.
 */
export function scheduleGroup(group: GroupDetail): GroupDetail {
    return {
        id: group.id,
        name: group.name,
        nickname: group.nickname,
        image_url: group.image_url,
        timezone: group.timezone,
        has_floor_plan: group.has_floor_plan,
        event_tag_list: group.event_tag_list,
        tracks: (group.tracks || []).map(t => ({id: t.id, name: t.name, title: t.title}) as Track),
        venues: (group.venues || []).map(v => ({
            id: v.id, name: v.name, image_urls: (v as Venue & {image_urls?: string[]}).image_urls,
            bookable: v.bookable
        }) as unknown as Venue),
    } as GroupDetail
}
