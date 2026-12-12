'use client'

import { GroupDetail, getEventDays } from "@sola/sdk"
import { IframeSchedulePageDataType, IframeSchedulePageSearchParams, scheduleDays, replaceUrlSearchParams, scheduleFilterLabels } from "@/app/(iframe)/schedule/utils"
import { Dictionary, fill } from "@/lang"
import { calculateGridPosition, IframeSchedulePageDataEventDetail } from "./data"
import ShareScheduleBtn from "@/components/client/ShareScheduleBtn"
import MonthlyPagination from "./MonthlyPagination"
import FilterBtn from "../../FilterBtn"
import ScheduleViewSwitcher from "../../ScheduleViewSwitcher"
import JoinedFilterBtn from "../../JoinedFilterBtn"
import { useEffect, useMemo, useRef, useState } from "react"
import dayjs from "@/libs/dayjs"
import { CLIENT_MODE } from "@/app/config"
import { getAuth, withLocale, datePattern} from "@/utils"
import ListPagination from "../../list/[grouphandle]/ListPagination"
import CompactViewEventItem from "./CompactViewEventItem"
import { useToast } from "@/components/shadcn/Toast/use-toast"

interface ScheduleCompactViewProps {
    data: IframeSchedulePageDataType,
    groupDetail: GroupDetail,
    events: IframeSchedulePageDataEventDetail[],
    lang: Dictionary,
    authToken: string | null | undefined
}

export default function ScheduleCompactView({data: initialData, groupDetail, events: initialEvents, lang, authToken}: ScheduleCompactViewProps) {
    
    const [events, setEvents] = useState<IframeSchedulePageDataEventDetail[]>(initialEvents)
    const [data, setData] = useState<IframeSchedulePageDataType>(initialData)
    
    const interval = useMemo(() => scheduleDays(data.currDate, 'compact', groupDetail.timezone!), [data.currDate])

    const timezone = groupDetail.timezone || 'UTC'
    // No full-screen loader when the day changes: the list dims and a thin
    // bar shows, and the old day stays until the new one arrives.
    const [loading, setLoading] = useState(false)
    // Only the latest request may update the view (taps and swipes can overlap).
    const requestSeq = useRef(0)
    const labels = scheduleFilterLabels(lang)
    const {toast} = useToast()
   
    const handleFilterChange = async (searchParams: IframeSchedulePageSearchParams) => {
        const seq = ++requestSeq.current
        setLoading(true)
        try {
            const {data, events} = await calculateGridPosition({
                searchParams,
                groupDetail,
                authToken: getAuth(),
                currPath: window.location.pathname,
                // Runs in the browser — a plain fetch, never touched by
                // Next.js's server fetch cache — so it's safe to let soon's
                // own Cache-Control (standard HTTP caching) govern here.
                noCache: false
            })
            if (seq !== requestSeq.current) return
            setData(data)
            setEvents(events)
            replaceUrlSearchParams(searchParams)
        } catch (error) {
            console.error(error)
            toast({
                description: error instanceof Error ? error.message : 'Unknown error',
                variant: 'destructive'
            })
        } finally {
            if (seq === requestSeq.current) setLoading(false)
        }
    }

    const goToDay = (offset: number) => {
        const url = new URL(location.href)
        url.searchParams.set('start_date', interval[0].add(offset, 'day').format('YYYY-MM-DD'))
        handleFilterChange(Object.fromEntries(url.searchParams.entries()) as IframeSchedulePageSearchParams)
    }

    // Which days of the shown week have events, for the strip's dots: dates
    // only (GET /events/days), fetched once per week and filter change.
    const weekStart = interval[0].startOf('week').format('YYYY-MM-DD')
    const {tags, trackId, venueId, applied, skipRecurring, skipMultiDay} = data.filters
    const filterKey = JSON.stringify([tags, trackId, venueId, applied, skipRecurring, skipMultiDay])
    const [eventDays, setEventDays] = useState<string[] | undefined>(undefined)
    useEffect(() => {
        let cancelled = false
        getEventDays({
            params: {
                filters: {
                    group_id: groupDetail.id,
                    start_date: weekStart,
                    end_date: dayjs(weekStart).add(6, 'day').format('YYYY-MM-DD'),
                    timezone,
                    tags: tags?.length ? tags : undefined,
                    track_id: trackId || undefined,
                    venue_id: venueId || undefined,
                    skip_recurring: skipRecurring ? 1 : undefined,
                },
                joined: applied,
                skipMultiDay,
                authToken: getAuth()
            },
            clientMode: CLIENT_MODE
        })
            .then(days => !cancelled && setEventDays(days.map(d => dayjs(d).locale('en').format('MMM DD'))))
            .catch(() => !cancelled && setEventDays(undefined))
        return () => { cancelled = true }
    }, [weekStart, filterKey])

    // A horizontal swipe over the day's events moves one day.
    const touchStart = useRef<{x: number, y: number} | null>(null)
    const onTouchStart = (e: React.TouchEvent) => {
        touchStart.current = {x: e.touches[0].clientX, y: e.touches[0].clientY}
    }
    const onTouchEnd = (e: React.TouchEvent) => {
        const start = touchStart.current
        touchStart.current = null
        if (!start) return
        const dx = e.changedTouches[0].clientX - start.x
        const dy = e.changedTouches[0].clientY - start.y
        if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return
        goToDay(dx < 0 ? 1 : -1)
    }
    
    return <div className="min-h-svh relative pb-12 bg-[#F8F9F8] w-full">
    <div className="schedule-bg"></div>
    <div className="page-width z-10 relative">
        <div className="py-3 sm:py-5 max-w-[100vw] flex flex-row justify-between">
            <div className="sm:text-2xl text-xl">
                <a href={data.eventHomeUrl} className="font-semibold text-[#6CD7B2] mr-2" target={data.isIframe ? "_blank" : "_self"}>
                        {data.group.nickname || data.group.handle}
                </a>
                <span className="whitespace-nowrap">{lang['Event Schedule']}</span>
            </div>
            <ShareScheduleBtn 
            lang={lang} 
            className="sm:block hidden" 
            groupHandle={groupDetail.name} 
            view="compact"/>
        </div>

        <div className="desk-tool-bar flex-row justify-between hidden sm:flex">
            <div className="flex-row-item-center">
                <div className="schedule-month text-base sm:text-lg mr-2 font-semibold">{withLocale(interval[0], lang).format(datePattern('yearMonth', lang))}</div>
                <div className="flex-row-item-center">
                    <MonthlyPagination
                        onChange={handleFilterChange}
                        timezone={data.group.timezone}
                        currStartDate={interval[0].format('YYYY-MM-DD')}/>
                </div>
            </div>
            <div className="flex-row-item-center mt-3 sm:mt-0">
                {!!authToken &&
                    <JoinedFilterBtn
                        onChange={handleFilterChange}
                        checked={data.filters.applied} 
                        label={lang['Joined']}/>
                }

                <FilterBtn
                    onChange={handleFilterChange}
                    isFiltered={data.isFiltered}
                    filters={data.filters}
                    labels={labels}
                    list={{
                        tags: data.tags,
                        venues: data.venues,
                        tracks: data.tracks
                    }}/>

                <ScheduleViewSwitcher
                    venueUrl={data.venueUrl}
                                floorplanUrl={data.floorplanUrl}
                                floorplanLabel={lang['Floor plan']}
                    compactUrl={data.compactUrl}
                    weeklyUrl={data.weeklyUrl}
                    listingUrl={data.listingUrl}
                    currView={'compact'} />
            </div>
        </div>
        <div className="mobile-tool-bar flex-row flex sm:hidden">
            <div className="flex-row-item-center">
                <div className="schedule-month text-base sm:text-lg mr-2 font-semibold">{withLocale(interval[0], lang).format(datePattern('yearMonth', lang))}</div>
            </div>
            <div className="ml-3">
                <FilterBtn
                    onChange={handleFilterChange}
                    compact={true}
                    isFiltered={data.isFiltered}
                    filters={data.filters}
                    labels={labels}
                    list={{
                        tags: data.tags,
                        venues: data.venues,
                        tracks: data.tracks
                    }}/>
            </div>
            <div className="ml-3">
                <ShareScheduleBtn 
                lang={lang} 
                compact={true} 
                className="sm:hidden block"
                groupHandle={groupDetail.name}
                view="compact"/>
            </div>

            <div className="ml-3">
                <ScheduleViewSwitcher
                    venueUrl={data.venueUrl}
                                floorplanUrl={data.floorplanUrl}
                                floorplanLabel={lang['Floor plan']}
                    dropdown={true}
                    compactUrl={data.compactUrl}
                    weeklyUrl={data.weeklyUrl}
                    listingUrl={data.listingUrl}
                    currView={'compact'} />
            </div>
        </div>
        <ListPagination
            onChange={handleFilterChange}
            onSelectDate={handleFilterChange}
            timezone={data.group.timezone}
            lang={lang}
            eventDays={eventDays}
            stepByDay
            currStartDate={interval[0].format('YYYY-MM-DD')}/>

        {loading && <div className="h-0.5 -mt-2 mb-2 bg-[#6CD7B2] animate-pulse rounded-full"/>}
        <div onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}
             className={`min-h-[50vh] duration-150 ${loading ? 'opacity-50' : ''}`}>
            <div className="flex-row-item-center justify-between mb-3">
                <div className="font-semibold">{withLocale(interval[0], lang).format(datePattern('dayShort', lang))}</div>
                {!!events.length &&
                    <div className="text-sm text-gray-500">
                        {fill(lang['Schedule day events count'], {count: String(events.length)})}
                    </div>}
            </div>
            {events.length
                ? events.map((event, index) =>
                    <CompactViewEventItem
                        lang={lang}
                        lastEvent={events[index - 1]}
                        key={event.id}
                        event={event} />)
                : <div className="py-16 text-center text-gray-500">{lang['Schedule day no events']}</div>}
        </div>
    </div>
</div>
}
