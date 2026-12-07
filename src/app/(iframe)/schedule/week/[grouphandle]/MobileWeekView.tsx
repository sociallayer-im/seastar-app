'use client'

import {useEffect, useMemo, useRef, useState} from 'react'
import dayjs, {DayjsType} from '@/libs/dayjs'
import {Dictionary} from '@/lang'
import {datePattern, withLocale} from '@/utils'
import {getLabelColor} from '@/utils/label_color'
import useScheduleEventPopup from '@/hooks/useScheduleEventPopup'
import ListPagination from '../../list/[grouphandle]/ListPagination'
import {IframeSchedulePageSearchParams} from '../../utils'
import {IframeSchedulePageDataEventDetail} from './data'

type Event = IframeSchedulePageDataEventDetail

/**
 * The week view on a phone. The desktop grid is 1000px wide (seven 136px
 * columns of fixed 220px cards), which a phone could only show as a page you
 * drag sideways. Here the days are columns that snap, two to a screen with
 * the third peeking in; each column stacks its own events with compact cards,
 * events spanning days sit in a block at the top of every day they cover, and
 * the shared week strip on top follows the scroll and jumps to a day on tap.
 */
export default function MobileWeekView({events, interval, groupTimezone, lang, onWeekChange}: {
    events: Event[],
    interval: DayjsType[],
    /** May be unset; then days are UTC and each time shows in its event's zone, as on desktop. */
    groupTimezone?: string | null,
    lang: Dictionary,
    onWeekChange: (searchParams: IframeSchedulePageSearchParams) => void
}) {
    const timezone = groupTimezone || 'UTC'
    const displayZone = (event: Event) => groupTimezone || event.timezone || 'UTC'
    const days = useMemo(() => interval.map(d => d.startOf('day')), [interval])
    const key = (d: DayjsType) => d.format('YYYY-MM-DD')

    // Per day: events that start and end that day, and events spanning days.
    const columns = useMemo(() => days.map(day => {
        const single: Event[] = []
        const multi: Event[] = []
        events.forEach(event => {
            const start = dayjs.tz(new Date(event.start_time).getTime(), timezone)
            const end = dayjs.tz(new Date(event.end_time).getTime(), timezone)
            const spans = !start.isSame(end, 'day')
            if (spans) {
                if (!day.isBefore(start, 'day') && !day.isAfter(end, 'day')) multi.push(event)
            } else if (start.isSame(day, 'day')) {
                single.push(event)
            }
        })
        single.sort((a, b) => a.start_time.localeCompare(b.start_time))
        return {day, single, multi}
    }), [days, events, timezone])

    const eventDays = columns
        .filter(c => c.single.length || c.multi.length)
        .map(c => c.day.locale('en').format('MMM DD'))

    const today = key(dayjs.tz(new Date(), timezone))
    const todayIndex = days.findIndex(d => key(d) === today)
    const [selected, setSelected] = useState(Math.max(todayIndex, 0))
    const scroller = useRef<HTMLDivElement>(null)

    const columnWidth = () => {
        const first = scroller.current?.firstElementChild as HTMLElement | null
        return first ? first.offsetWidth + 8 : 1
    }

    // While a tap scrolls the columns, the scroll position must not pick the
    // day: the last days cannot scroll to the left edge.
    const scrollingTo = useRef<number | null>(null)
    const scrollToDay = (index: number, smooth = true) => {
        scrollingTo.current = index
        setTimeout(() => { if (scrollingTo.current === index) scrollingTo.current = null }, 700)
        scroller.current?.scrollTo({left: index * columnWidth(), behavior: smooth ? 'smooth' : 'auto'})
        setSelected(index)
    }

    // A new week opens on today when it is in it, else on its first day.
    useEffect(() => {
        scrollToDay(Math.max(todayIndex, 0), false)
    }, [key(days[0])])

    // ?popup=<id> (a shared link) opens that event; on desktop the grid's
    // cards do this, and they are not rendered here.
    const {showPopup} = useScheduleEventPopup()
    useEffect(() => {
        const id = new URLSearchParams(window.location.search).get('popup')
        const event = id && events.find(e => e.id.toString() === id)
        if (event) showPopup(event.id, event.group.id, event.is_starred, lang, undefined, event)
    }, [])

    const onScroll = () => {
        const el = scroller.current
        if (!el || scrollingTo.current !== null) return
        const index = Math.min(days.length - 1, Math.round(el.scrollLeft / columnWidth()))
        if (index !== selected) setSelected(index)
    }

    return <div>
        <ListPagination
            phoneOnly
            lang={lang}
            timezone={timezone}
            eventDays={eventDays}
            currStartDate={key(days[selected])}
            onChange={onWeekChange}
            onSelectDate={params => {
                const index = days.findIndex(d => key(d) === params.start_date)
                if (index !== -1) scrollToDay(index)
            }}/>

        <div ref={scroller} onScroll={onScroll}
             className="flex gap-2 overflow-x-auto snap-x snap-mandatory pb-4 -mx-3 px-3 scroll-px-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {columns.map(({day, single, multi}, index) =>
                <div key={key(day)} className="w-[45%] shrink-0 snap-start">
                    <div className={`text-sm font-semibold mb-2 ${index === selected ? 'text-[#3AAE86]' : ''}`}>
                        {withLocale(day, lang).format(datePattern('dayShort', lang))}
                    </div>
                    {!!multi.length &&
                        <div className="mb-2 pb-2 border-b border-dashed border-gray-300 grid gap-2">
                            <div className="text-[11px] text-gray-500">{lang['Schedule multi-day events']}</div>
                            {multi.map(event =>
                                <MobileEventCard key={event.id} event={event} timezone={displayZone(event)} lang={lang} spansDays/>)}
                        </div>}
                    <div className="grid gap-2">
                        {single.map(event =>
                            <MobileEventCard key={event.id} event={event} timezone={displayZone(event)} lang={lang}/>)}
                        {!single.length && !multi.length &&
                            <div className="text-xs text-gray-400 py-6 text-center">{lang['Schedule day no events']}</div>}
                    </div>
                </div>)}
        </div>
    </div>
}

/** Time, title (two lines), first tag and where — the rest is one tap away in the popup. */
function MobileEventCard({event, timezone, lang, spansDays}: {
    event: Event, timezone: string, lang: Dictionary, spansDays?: boolean
}) {
    const {showPopup} = useScheduleEventPopup()
    const start = withLocale(dayjs.tz(new Date(event.start_time).getTime(), timezone), lang)
    const end = withLocale(dayjs.tz(new Date(event.end_time).getTime(), timezone), lang)
    const when = spansDays
        ? `${start.format(datePattern('dayMonth', lang))} – ${end.format(datePattern('dayMonth', lang))}`
        : `${start.format('HH:mm')} – ${end.format('HH:mm')}`
    const tags = (event.tags || []).filter(tag => !tag.startsWith(':'))
    // The desktop card's rule: the first tag's colour, else the track's.
    const color = tags[0] ? getLabelColor(tags[0]) : event.track ? getLabelColor(event.track.title) : '#CECED3'
    const where = event.location || (event.meeting_url ? lang['Schedule online'] : '')

    return <button type="button"
                   onClick={() => showPopup(event.id, event.group.id, event.is_starred, lang, undefined, event)}
                   className="relative text-left rounded-md p-2 pl-3 text-xs shadow-sm overflow-hidden"
                   style={{background: event.pinned ? '#FFF7E8' : '#fff'}}>
        <span className="absolute left-0 top-0 bottom-0 w-[3px]" style={{background: color}}/>
        <div className="text-gray-500">{when}</div>
        <div className="font-semibold text-[13px] leading-[18px] mt-0.5 webkit-box-clamp-2 break-words">{event.title}</div>
        {!!tags[0] &&
            <div className="flex items-center mt-1 min-w-0">
                <i className="w-1.5 h-1.5 rounded-full mr-1 shrink-0" style={{background: color}}/>
                <span className="truncate">{tags[0]}</span>
                {tags.length > 1 && <span className="ml-1 shrink-0 text-gray-400">+{tags.length - 1}</span>}
            </div>}
        {!!where && <div className="text-gray-500 mt-0.5 truncate">{where}</div>}
    </button>
}
