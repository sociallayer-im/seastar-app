'use client'

import {useEffect, useMemo, useRef, useState} from 'react'
import type {FloorPlan, GroupDetail, VenueDetail} from '@sola/sdk'
import dayjs from '@/libs/dayjs'
import {Dictionary, fill} from '@/lang'
import {cfImage} from '@/utils'
import {getAuth} from '@/utils'
import DatePicker from '@/components/client/DatePicker'
import {Input} from '@/components/shadcn/Input'
import {toast} from '@/components/shadcn/Toast/use-toast'
import FloorPlanSvg from '@/components/client/FloorPlan/FloorPlanSvg'
import {freeSlots, zoneStates, ZONE_STROKE, ZoneStatus} from '@/components/client/FloorPlan/status'
import ScheduleViewSwitcher from '../../ScheduleViewSwitcher'
import {IframeSchedulePageData, IframeSchedulePageDataType, IframeSchedulePageSearchParams, replaceUrlSearchParams} from '../../utils'

/** Free times offered for booking fall within these hours. */
const OPEN_HOUR = 8
const CLOSE_HOUR = 22

export default function ScheduleFloorPlanView({data: initialData, groupDetail, plan, artUrl, venues, lang}: {
    data: IframeSchedulePageDataType
    groupDetail: GroupDetail
    plan: FloorPlan
    artUrl?: string | null
    venues: VenueDetail[]
    lang: Dictionary
}) {
    const tz = groupDetail.timezone || 'UTC'
    const [data, setData] = useState(initialData)
    const [loading, setLoading] = useState(false)
    const requestSeq = useRef(0)
    const [selected, setSelected] = useState<string | null>(null)
    const panelRef = useRef<HTMLDivElement>(null)
    // Below the plan on a phone: bring the picked area's details into view.
    const select = (zoneId: string | null) => {
        setSelected(zoneId)
        if (zoneId && window.innerWidth < 1024) {
            requestAnimationFrame(() => panelRef.current?.scrollIntoView({behavior: 'smooth', block: 'start'}))
        }
    }

    const day = dayjs.tz(data.currDate, tz).startOf('day')
    const isToday = day.isSame(dayjs.tz(new Date(), tz), 'day')
    const defaultMinute = () => {
        if (dayjs.tz(data.currDate, tz).isSame(dayjs.tz(new Date(), tz), 'day')) {
            const now = dayjs.tz(new Date(), tz)
            return now.hour() * 60 + now.minute()
        }
        const first = data.events.filter(e => e.venue).map(e => dayjs.tz(new Date(e.start_time), tz))
            .filter(t => t.isSame(day, 'day')).sort((a, b) => a.valueOf() - b.valueOf())[0]
        return first ? first.hour() * 60 + first.minute() : 10 * 60
    }
    const [minute, setMinute] = useState(defaultMinute)
    const [followNow, setFollowNow] = useState(isToday)

    // While showing "now" on today, keep up with the clock.
    useEffect(() => {
        if (!followNow) return
        const timer = setInterval(() => {
            const now = dayjs.tz(new Date(), tz)
            setMinute(now.hour() * 60 + now.minute())
        }, 60 * 1000)
        return () => clearInterval(timer)
    }, [followNow, tz])

    const at = day.add(minute, 'minute')
    const states = useMemo(() => zoneStates(plan, venues, data.events, at.toDate()),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [plan, venues, data.events, at.valueOf()])

    const statusLabel: Record<ZoneStatus, string> = {
        busy: lang['In use'],
        soon: lang['Starts soon'],
        free: lang['Vacant'],
        unbookable: lang['Not bookable'],
        none: lang['Not bookable'],
    }
    const zoneName = (zoneId: string) => states[zoneId]?.venue?.name || plan.zones.find(z => z.id === zoneId)?.name || zoneId
    const zoneTitle = (zoneId: string) => {
        const s = states[zoneId]
        const event = s?.status === 'busy' || s?.status === 'soon' ? ` · ${s.event!.title}` : ''
        return `${zoneName(zoneId)} · ${statusLabel[s?.status || 'none']}${event}`
    }

    const changeDate = async (date: string) => {
        const seq = ++requestSeq.current
        setLoading(true)
        try {
            const url = new URL(location.href)
            url.searchParams.set('start_date', date)
            const searchParams = Object.fromEntries(url.searchParams.entries()) as IframeSchedulePageSearchParams
            const next = await IframeSchedulePageData({
                searchParams, groupDetail, view: 'floorplan', authToken: getAuth(),
                currPath: window.location.pathname, noCache: false
            })
            if (seq !== requestSeq.current) return
            setData(next)
            replaceUrlSearchParams(searchParams)
            const today = dayjs.tz(date, tz).isSame(dayjs.tz(new Date(), tz), 'day')
            setFollowNow(today)
            if (today) {
                const now = dayjs.tz(new Date(), tz)
                setMinute(now.hour() * 60 + now.minute())
            }
        } catch (error) {
            toast({description: error instanceof Error ? error.message : 'Unknown error', variant: 'destructive'})
        } finally {
            if (seq === requestSeq.current) setLoading(false)
        }
    }
    const stepDay = (offset: number) => changeDate(day.add(offset, 'day').format('YYYY-MM-DD'))

    const datePicker = <div className="flex-row-item-center">
        <button type="button" aria-label="previous day" onClick={() => stepDay(-1)}
                className="w-8 h-8 flex-row-item-center justify-center rounded-lg hover:bg-gray-100">
            <i className="uil-angle-left text-2xl"/>
        </button>
        <DatePicker initDate={data.currDate} onChange={changeDate}>
            <Input type="text" inputSize="sm" className="text-base! w-[140px]!" readOnly value={data.currDate}
                   endAdornment={<i className="uil-calender text-base"/>}/>
        </DatePicker>
        <button type="button" aria-label="next day" onClick={() => stepDay(1)}
                className="w-8 h-8 flex-row-item-center justify-center rounded-lg hover:bg-gray-100">
            <i className="uil-angle-right text-2xl"/>
        </button>
    </div>

    const switcher = (dropdown: boolean) => <ScheduleViewSwitcher
        dropdown={dropdown}
        venueUrl={data.venueUrl}
        compactUrl={data.compactUrl}
        weeklyUrl={data.weeklyUrl}
        listingUrl={data.listingUrl}
        floorplanUrl={data.floorplanUrl || '#'}
        floorplanLabel={lang['Floor plan']}
        currView="floorplan"/>

    const linkTarget = data.isIframe ? '_blank' : '_self'
    const timeOf = (iso: string) => dayjs.tz(new Date(iso), tz).format('HH:mm')

    const selectedState = selected ? states[selected] : null
    const selectedVenue = selectedState?.venue || null
    const dayEvents = (venue: VenueDetail) => data.events
        .filter(e => e.venue?.id === venue.id)
        .sort((a, b) => a.start_time.localeCompare(b.start_time))

    const panel = selected
        ? <div>
            <div className="flex items-start justify-between gap-2">
                <div className="font-semibold text-lg">{zoneName(selected)}</div>
                <button type="button" aria-label={lang['Close']} onClick={() => setSelected(null)}
                        className="w-8 h-8 shrink-0 flex-row-item-center justify-center rounded-lg hover:bg-gray-100">
                    <i className="uil-times text-xl"/>
                </button>
            </div>
            <StatusChip status={selectedState?.status || 'none'} label={statusLabel[selectedState?.status || 'none']}/>
            {(selectedVenue?.featured_image_url || selectedVenue?.image_urls?.[0]) &&
                <img className="mt-3 w-full aspect-[4/3] object-cover rounded-lg" alt=""
                     src={cfImage(selectedVenue.featured_image_url || selectedVenue.image_urls![0], {width: 640, height: 480, fit: 'cover'})}/>}
            {!!selectedVenue?.capacity &&
                <div className="mt-3 text-sm text-gray-600">{fill(lang['Capacity {n}'], {n: selectedVenue.capacity})}</div>}
            {!!selectedVenue?.about && <div className="mt-1 text-sm text-gray-600 whitespace-pre-line">{selectedVenue.about}</div>}

            {(!selectedVenue || selectedVenue.bookable === false) && dayEvents(selectedVenue || {id: ''} as VenueDetail).length === 0
                ? <div className="mt-4 text-sm text-gray-500">{lang['This space does not host events']}</div>
                : <>
                    <div className="mt-5 font-semibold">{lang['Events on this day']}</div>
                    {dayEvents(selectedVenue!).length === 0 &&
                        <div className="mt-1 text-sm text-gray-500">{lang['No events on this day']}</div>}
                    {dayEvents(selectedVenue!).map(e => {
                        const on = selectedState?.status === 'busy' && selectedState.event?.id === e.id
                        return <a key={e.id} href={`/event/detail/${e.id}`} target={linkTarget}
                                  className={`mt-2 block rounded-lg border px-3 py-2 hover:bg-gray-50 ${on ? 'border-red-300 bg-red-50' : 'border-gray-200'}`}>
                            <div className="text-xs text-gray-500">{timeOf(e.start_time)} – {timeOf(e.end_time)}</div>
                            <div className="text-sm font-semibold">{e.title}</div>
                        </a>
                    })}
                    {selectedVenue!.bookable !== false && <>
                        <div className="mt-5 font-semibold">{lang['Free times']}</div>
                        {freeSlots(dayEvents(selectedVenue!), day.add(OPEN_HOUR, 'hour').toDate(), day.add(CLOSE_HOUR, 'hour').toDate())
                            .filter(slot => slot.end.getTime() > Date.now())
                            .map(slot => {
                                const start = new Date(Math.max(slot.start.getTime(), Date.now()))
                                const startAt = dayjs(start).minute() % 15 ? dayjs(start).add(15 - dayjs(start).minute() % 15, 'minute').second(0).millisecond(0) : dayjs(start).second(0).millisecond(0)
                                if (startAt.valueOf() >= slot.end.getTime()) return null
                                const endAt = dayjs(Math.min(startAt.add(1, 'hour').valueOf(), slot.end.getTime()))
                                const create = `/event/${groupDetail.name}/create?venue_id=${encodeURIComponent(selectedVenue!.id)}&start_time=${encodeURIComponent(startAt.toISOString())}&end_time=${encodeURIComponent(endAt.toISOString())}`
                                return <div key={slot.start.toISOString()} className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-[#F1FBF7] px-3 py-2">
                                    <span className="text-sm">{dayjs.tz(startAt.valueOf(), tz).format('HH:mm')} – {dayjs.tz(slot.end.getTime(), tz).format('HH:mm')}</span>
                                    <a href={create} target={linkTarget} className="text-sm font-semibold text-[#3FBF93] whitespace-nowrap">
                                        {lang['Create an event here']}
                                    </a>
                                </div>
                            })}
                    </>}
                </>}
        </div>
        : <div>
            <div className="text-sm text-gray-500 mb-2">{lang['Tap an area on the plan to see its events']}</div>
            {plan.zones.filter(z => states[z.id]?.venue)
                .sort((a, b) => order(states[a.id].status) - order(states[b.id].status))
                .map(z => {
                    const s = states[z.id]
                    return <button key={z.id} type="button" onClick={() => select(z.id)}
                                   className="w-full text-left flex items-center gap-2 rounded-lg px-2 py-2 hover:bg-gray-50">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{background: ZONE_STROKE[s.status]}}/>
                        <span className="min-w-0 flex-1">
                            <span className="block text-sm font-semibold truncate">{s.venue!.name}</span>
                            {(s.status === 'busy' || s.status === 'soon') &&
                                <span className="block text-xs text-gray-500 truncate">
                                    {timeOf(s.event!.start_time)} – {timeOf(s.event!.end_time)} · {s.event!.title}
                                </span>}
                        </span>
                        <span className="text-xs text-gray-500 shrink-0">{statusLabel[s.status]}</span>
                    </button>
                })}
        </div>

    return <div className="w-full flex flex-col min-h-svh">
        <div className="relative bg-[#F8F9F8] shrink-0">
            <div className="schedule-bg"></div>
            <div className="page-width z-10 relative pb-3">
                <div className="py-3 sm:py-5 max-w-[100vw] flex flex-row justify-between items-center">
                    <div className="sm:text-2xl text-xl">
                        <a href={data.eventHomeUrl} className="font-semibold text-[#6CD7B2] mr-2" target={linkTarget}>
                            {data.group.nickname || data.group.handle}
                        </a>
                        <span className="whitespace-nowrap">{lang['Floor plan']}</span>
                    </div>
                    <div className="sm:hidden">{switcher(true)}</div>
                </div>
                <div className="flex-row justify-between items-center flex">
                    {datePicker}
                    <div className="hidden sm:block">{switcher(false)}</div>
                </div>
            </div>
        </div>
        {loading && <div className="h-0.5 bg-[#6CD7B2] animate-pulse shrink-0"/>}

        <div className={`page-width w-full py-4 flex flex-col lg:flex-row gap-6 duration-150 ${loading ? 'opacity-50' : ''}`}>
            <div className="flex-1 min-w-0">
                <div className="flex items-center gap-3 mb-3">
                    <span className="text-sm font-semibold w-[52px] tabular-nums">{at.format('HH:mm')}</span>
                    <input type="range" min={0} max={24 * 60 - 15} step={15} value={minute}
                           aria-label={lang['Time']}
                           className="flex-1 accent-[#6CD7B2]"
                           onChange={e => { setFollowNow(false); setMinute(Number(e.target.value)) }}/>
                    {isToday &&
                        <button type="button"
                                className={`text-sm px-3 h-8 rounded-lg ${followNow ? 'bg-[#6CD7B2] text-white' : 'bg-gray-100'}`}
                                onClick={() => {
                                    const now = dayjs.tz(new Date(), tz)
                                    setMinute(now.hour() * 60 + now.minute()); setFollowNow(true)
                                }}>{lang['Now']}</button>}
                </div>
                <div className="rounded-xl border border-gray-200 overflow-hidden bg-white">
                    <FloorPlanSvg plan={plan} artUrl={artUrl} states={states} selected={selected}
                                  onSelect={id => select(id === selected ? null : id)}
                                  zoneTitle={zoneTitle} className="w-full h-auto block"/>
                </div>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-600">
                    {(['busy', 'soon', 'free', 'unbookable'] as ZoneStatus[]).map(s =>
                        <span key={s} className="flex items-center gap-1.5">
                            <span className="w-3 h-3 rounded-sm" style={{background: ZONE_STROKE[s]}}/>
                            {statusLabel[s]}
                        </span>)}
                </div>
                {venues.filter(v => v.bookable !== false && !plan.zones.some(z => z.id === v.floor_plan_zone)).length > 0 &&
                    <div className="mt-4">
                        <div className="text-sm font-semibold mb-1">{lang['Not on the floor plan']}</div>
                        <div className="flex flex-wrap gap-2">
                            {venues.filter(v => v.bookable !== false && !plan.zones.some(z => z.id === v.floor_plan_zone)).map(v => {
                                const on = data.events.find(e => e.venue?.id === v.id &&
                                    new Date(e.start_time).getTime() <= at.valueOf() && at.valueOf() < new Date(e.end_time).getTime())
                                return <span key={v.id} className="text-xs rounded-full px-3 py-1 border"
                                             style={{borderColor: on ? ZONE_STROKE.busy : ZONE_STROKE.free}}>
                                    {v.name}{on ? ` · ${on.title}` : ''}
                                </span>
                            })}
                        </div>
                    </div>}
            </div>
            <div ref={panelRef} className="lg:w-[340px] shrink-0 scroll-mt-4">{panel}</div>
        </div>
    </div>
}

function order(status: ZoneStatus) {
    return ['busy', 'soon', 'free', 'unbookable', 'none'].indexOf(status)
}

function StatusChip({status, label}: {status: ZoneStatus, label: string}) {
    return <span className="inline-flex items-center gap-1.5 mt-1 text-xs rounded-full px-2.5 py-0.5"
                 style={{background: `${ZONE_STROKE[status]}22`, color: '#272928'}}>
        <span className="w-2 h-2 rounded-full" style={{background: ZONE_STROKE[status]}}/>
        {label}
    </span>
}
