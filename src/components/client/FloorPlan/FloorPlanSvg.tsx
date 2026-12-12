'use client'

import {memo} from 'react'
import type {FloorPlan} from '@sola/sdk'
import {ZONE_FILL, ZONE_STROKE, ZoneState} from './status'

const CJK_FONT = "'PingFang SC','Noto Sans CJK SC','Microsoft YaHei',sans-serif"
const LATIN_FONT = "'DIN Alternate','Barlow Semi Condensed','Arial Narrow',Arial,sans-serif"

/**
 * A group's floor plan (soon's FloorPlan data) as SVG, each zone tinted by
 * its state. Zones are under the line art, so walls and labels stay on top;
 * with `onSelect` every zone is a button. The line art is `artUrl` (the
 * API's cached SVG) when given, else drawn from the plan.
 */
export default function FloorPlanSvg({plan, artUrl, states, selected, onSelect, zoneTitle, className}: {
    plan: FloorPlan
    artUrl?: string | null
    states?: Record<string, ZoneState>
    selected?: string | null
    onSelect?: (zoneId: string) => void
    /** Tooltip / accessible name of a zone. */
    zoneTitle?: (zoneId: string) => string
    className?: string
}) {
    return <svg viewBox={`0 0 ${plan.width} ${plan.height}`} className={className}
                role={onSelect ? 'group' : 'img'} xmlns="http://www.w3.org/2000/svg">
        <rect width={plan.width} height={plan.height} fill="#fff"/>
        {plan.zones.map(zone => {
            const status = states?.[zone.id]?.status || 'none'
            const isSelected = selected === zone.id
            const title = zoneTitle ? zoneTitle(zone.id) : zone.name
            return <polygon key={zone.id}
                            points={zone.points.map(p => p.join(',')).join(' ')}
                            fill={ZONE_FILL[status]}
                            stroke={isSelected ? '#111' : ZONE_STROKE[status]}
                            strokeWidth={isSelected ? 4 : 1.5}
                            strokeLinejoin="round"
                            className={onSelect ? 'cursor-pointer outline-none hover:brightness-90 focus-visible:brightness-75 transition-[filter]' : undefined}
                            tabIndex={onSelect ? 0 : undefined}
                            role={onSelect ? 'button' : undefined}
                            aria-label={onSelect ? title : undefined}
                            aria-pressed={onSelect ? isSelected : undefined}
                            onClick={onSelect ? () => onSelect(zone.id) : undefined}
                            onKeyDown={onSelect ? e => {
                                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(zone.id) }
                            } : undefined}>
                <title>{title}</title>
            </polygon>
        })}
        {artUrl
            ? <image href={artUrl} width={plan.width} height={plan.height} pointerEvents="none"/>
            : <StaticLayer plan={plan}/>}
    </svg>
}

/** Walls, shapes and labels: the same for every state, so drawn once per plan. */
const StaticLayer = memo(function StaticLayer({plan}: {plan: FloorPlan}) {
    return <g pointerEvents="none">
        {plan.art && <path d={plan.art} fill="#111" fillRule="evenodd"/>}
        {(plan.quads || []).map((q, i) =>
            <polygon key={i} points={q.map(p => p.join(',')).join(' ')} fill="none" stroke="#111" strokeWidth={1.3}/>)}
        {(plan.circles || []).map((c, i) =>
            <circle key={i} cx={c.cx} cy={c.cy} r={c.r} fill="none" stroke="#111" strokeWidth={1.3}
                    strokeDasharray={c.dashed ? '4 4' : undefined}/>)}
        {(plan.texts || []).map((t, i) =>
            <text key={i} x={t.x} y={t.y} fontSize={t.size}
                  fontFamily={t.cjk ? CJK_FONT : LATIN_FONT}
                  fontWeight={t.cjk ? 500 : 600}
                  textLength={t.length || undefined}
                  lengthAdjust={t.length ? 'spacingAndGlyphs' : undefined}
                  transform={t.rotate ? `rotate(${t.rotate} ${t.x} ${t.y})` : undefined}
                  fill={t.outline ? 'none' : '#111'}
                  stroke={t.outline ? '#111' : undefined}
                  strokeWidth={t.outline ? 1.2 : undefined}>{t.text}</text>)}
    </g>
})
