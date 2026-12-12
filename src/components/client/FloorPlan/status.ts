import type {FloorPlan, VenueDetail} from '@sola/sdk'

/** What an area of the floor plan shows at a moment. */
export type ZoneStatus = 'busy' | 'soon' | 'free' | 'unbookable' | 'none'

export interface PlanEvent {
    id: string
    title: string
    start_time: string
    end_time: string
    venue?: {id: string} | null
}

export interface ZoneState {
    status: ZoneStatus
    venue: VenueDetail | null
    /** The event on now (busy) or next (soon). */
    event: PlanEvent | null
}

/** "Starts soon" when the next event is this close. */
export const SOON_MS = 60 * 60 * 1000

/**
 * Each zone's state at `at`: busy while an event there is on, soon within
 * SOON_MS of the next, otherwise free; a venue that takes no bookings is
 * unbookable, a zone no venue claims is none.
 */
export function zoneStates(plan: FloorPlan, venues: VenueDetail[], events: PlanEvent[], at: Date): Record<string, ZoneState> {
    const t = at.getTime()
    const states: Record<string, ZoneState> = {}
    for (const zone of plan.zones) {
        const venue = venues.find(v => v.floor_plan_zone === zone.id) || null
        if (!venue) { states[zone.id] = {status: 'none', venue: null, event: null}; continue }
        const here = events.filter(e => e.venue?.id === venue.id)
            .sort((a, b) => a.start_time.localeCompare(b.start_time))
        const on = here.find(e => new Date(e.start_time).getTime() <= t && t < new Date(e.end_time).getTime())
        const next = here.find(e => new Date(e.start_time).getTime() > t)
        if (on) states[zone.id] = {status: 'busy', venue, event: on}
        else if (venue.bookable === false) states[zone.id] = {status: 'unbookable', venue, event: null}
        else if (next && new Date(next.start_time).getTime() - t <= SOON_MS) states[zone.id] = {status: 'soon', venue, event: next}
        else states[zone.id] = {status: 'free', venue, event: next || null}
    }
    return states
}

/**
 * The open stretches of [dayStart, dayEnd) between `events`, at least
 * `minMinutes` long.
 */
export function freeSlots(events: PlanEvent[], dayStart: Date, dayEnd: Date, minMinutes = 30) {
    const busy = events
        .map(e => [Math.max(new Date(e.start_time).getTime(), dayStart.getTime()), Math.min(new Date(e.end_time).getTime(), dayEnd.getTime())])
        .filter(([s, e]) => e > s)
        .sort((a, b) => a[0] - b[0])
    const slots: {start: Date, end: Date}[] = []
    let cursor = dayStart.getTime()
    for (const [s, e] of busy) {
        if (s - cursor >= minMinutes * 60000) slots.push({start: new Date(cursor), end: new Date(s)})
        cursor = Math.max(cursor, e)
    }
    if (dayEnd.getTime() - cursor >= minMinutes * 60000) slots.push({start: new Date(cursor), end: dayEnd})
    return slots
}

export const ZONE_FILL: Record<ZoneStatus, string> = {
    busy: 'rgba(239, 68, 68, 0.28)',
    soon: 'rgba(245, 158, 11, 0.28)',
    free: 'rgba(108, 215, 178, 0.30)',
    unbookable: 'rgba(156, 163, 175, 0.16)',
    none: 'rgba(156, 163, 175, 0.06)',
}

export const ZONE_STROKE: Record<ZoneStatus, string> = {
    busy: '#EF4444',
    soon: '#F59E0B',
    free: '#3FBF93',
    unbookable: '#9CA3AF',
    none: '#D1D5DB',
}
