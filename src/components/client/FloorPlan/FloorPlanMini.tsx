'use client'

import {useEffect, useState} from 'react'
import {getGroupFloorPlan, getScheduleEvents, GroupFloorPlan, ScheduleEvent} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import dayjs from '@/libs/dayjs'
import {Dictionary} from '@/lang'
import FloorPlanSvg from './FloorPlanSvg'
import {zoneStates, ZONE_STROKE} from './status'

/**
 * A thumbnail of the group's floor plan tinted with what is on right now,
 * linking to the floor plan schedule. Loads after the page, so it never holds
 * the page up; `highlight` outlines one zone (an event's venue) instead.
 */
export default function FloorPlanMini({groupId, groupHandle, timezone, lang, highlightVenueId, className}: {
    groupId: string
    groupHandle: string
    timezone?: string | null
    lang: Dictionary
    highlightVenueId?: string | null
    className?: string
}) {
    const [plan, setPlan] = useState<GroupFloorPlan | null>(null)
    const [events, setEvents] = useState<ScheduleEvent[]>([])
    const [now, setNow] = useState(() => new Date())

    useEffect(() => {
        const tz = timezone || 'UTC'
        const today = dayjs.tz(new Date(), tz).format('YYYY-MM-DD')
        getGroupFloorPlan({params: {groupId}, clientMode: CLIENT_MODE}).then(setPlan).catch(() => {})
        if (!highlightVenueId) {
            getScheduleEvents({
                params: {filters: {group_id: groupId, start_date: today, end_date: today, timezone: tz}, limit: 400},
                clientMode: CLIENT_MODE
            }).then(setEvents).catch(() => {})
        }
        const timer = setInterval(() => setNow(new Date()), 60 * 1000)
        return () => clearInterval(timer)
    }, [groupId, timezone, highlightVenueId])

    if (!plan?.floor_plan) return null
    const floorPlan = plan.floor_plan
    const states = zoneStates(floorPlan, plan.venues, events, now)
    const highlightZone = highlightVenueId ? plan.venues.find(v => v.id === highlightVenueId)?.floor_plan_zone : null
    if (highlightVenueId && !highlightZone) return null
    const busy = Object.values(states).filter(s => s.status === 'busy').length
    const free = Object.values(states).filter(s => s.status === 'free').length

    return <a href={`/event/${groupHandle}/schedule/floorplan`} className={`block rounded-lg border border-gray-200 overflow-hidden bg-white hover:shadow-md transition-shadow ${className || ''}`}
              aria-label={lang['Floor plan']}>
        <FloorPlanSvg plan={floorPlan}
                      states={highlightZone
                          ? Object.fromEntries(floorPlan.zones.map(z => [z.id, {status: z.id === highlightZone ? 'free' : 'none', venue: null, event: null}]))
                          : states}
                      selected={highlightZone}
                      className="w-full h-auto block"/>
        <div className="flex items-center justify-between px-3 py-2 text-xs text-gray-600 border-t border-gray-100">
            <span className="font-semibold text-[#272928]">{lang['Floor plan']}</span>
            {!highlightZone &&
                <span className="flex items-center gap-3">
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full" style={{background: ZONE_STROKE.busy}}/>{lang['In use']} {busy}</span>
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full" style={{background: ZONE_STROKE.free}}/>{lang['Vacant']} {free}</span>
                </span>}
            <i className="uil-angle-right text-base"/>
        </div>
    </a>
}
