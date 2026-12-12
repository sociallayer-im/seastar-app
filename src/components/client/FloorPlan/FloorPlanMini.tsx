'use client'

import {useEffect, useState} from 'react'
import {Dictionary} from '@/lang'
import FloorPlanSvg from './FloorPlanSvg'
import {FloorPlanMiniData, loadFloorPlanMini} from './load'
import {zoneStates, ZONE_STROKE} from './status'

/**
 * A thumbnail of the group's floor plan tinted with what is on right now,
 * linking to the floor plan schedule. `initial` (loadFloorPlanMini on the
 * server) puts it in the first paint; without it, it loads after the page.
 */
export default function FloorPlanMini({groupId, groupHandle, timezone, lang, className, initial}: {
    groupId: string
    groupHandle: string
    timezone?: string | null
    lang: Dictionary
    className?: string
    initial?: FloorPlanMiniData
}) {
    const [data, setData] = useState<FloorPlanMiniData | null>(initial || null)
    // The server's clock first, so hydration matches; then the browser's.
    const [now, setNow] = useState(() => new Date(initial?.at ?? Date.now()))

    useEffect(() => {
        if (!initial) {
            loadFloorPlanMini({groupId, timezone}).then(setData).catch(() => {})
        }
        setNow(new Date())
        const timer = setInterval(() => setNow(new Date()), 60 * 1000)
        return () => clearInterval(timer)
    }, [groupId, timezone, initial])

    const plan = data?.plan
    const events = data?.events || []
    if (!plan?.floor_plan) return null
    const floorPlan = plan.floor_plan
    const states = zoneStates(floorPlan, plan.venues, events, now)
    const busy = Object.values(states).filter(s => s.status === 'busy').length
    const free = Object.values(states).filter(s => s.status === 'free').length

    return <a href={`/event/${groupHandle}/schedule/floorplan`} className={`block rounded-lg border border-gray-200 overflow-hidden bg-white hover:shadow-md transition-shadow ${className || ''}`}
              aria-label={lang['Floor plan']}>
        <FloorPlanSvg plan={floorPlan} artUrl={plan.art_url}
                      states={states}
                      className="w-full h-auto block"/>
        <div className="flex items-center justify-between px-3 py-2 text-xs text-gray-600 border-t border-gray-100">
            <span className="font-semibold text-[#272928]">{lang['Floor plan']}</span>
            <span className="flex items-center gap-3">
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full" style={{background: ZONE_STROKE.busy}}/>{lang['In use']} {busy}</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full" style={{background: ZONE_STROKE.free}}/>{lang['Vacant']} {free}</span>
            </span>
            <i className="uil-angle-right text-base"/>
        </div>
    </a>
}
