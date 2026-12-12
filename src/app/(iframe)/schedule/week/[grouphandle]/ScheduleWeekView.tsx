'use client'

import { GroupDetail } from "@sola/sdk"
import { IframeSchedulePageDataType, IframeSchedulePageSearchParams, scheduleDays, replaceUrlSearchParams, scheduleFilterLabels } from "../../utils"
import { Dictionary } from "@/lang"
import ShareScheduleBtn from "@/components/client/ShareScheduleBtn"
import WeeklyPagination from "./WeeklyPagination"
import JoinedFilterBtn from "../../JoinedFilterBtn"
import FilterBtn from "../../FilterBtn"
import ScheduleViewSwitcher from "../../ScheduleViewSwitcher"
import { getAuth, withLocale, datePattern} from "@/utils"
import { useEffect, useMemo, useState } from "react"
import { calculateGridPosition, IframeSchedulePageDataEventDetail } from "./data"
import WeeklyViewEventItem from "./WeeklyViewEventItem"
import MobileWeekView from "./MobileWeekView"
import dayjs from "@/libs/dayjs"
import useModal from "@/components/client/Modal/useModal"
import { useToast } from "@/components/shadcn/Toast/use-toast"

export interface ScheduleWeekViewProps {
    groupDetail: GroupDetail,
    data: IframeSchedulePageDataType,
    disPlayEvents: IframeSchedulePageDataEventDetail[],
    lang: Dictionary,
    authToken: string | null | undefined
    /** The server's guess from the user agent; corrected from the screen width. */
    initialMobile?: boolean
}

// Below Tailwind's sm breakpoint the phone layout is used.
const PHONE_QUERY = '(max-width: 639px)'

export default function ScheduleWeekView({ groupDetail, data: initialData, lang, authToken, disPlayEvents, initialMobile = false }: ScheduleWeekViewProps) {
    const [mobile, setMobile] = useState(initialMobile)
    useEffect(() => {
        const query = window.matchMedia(PHONE_QUERY)
        setMobile(query.matches)
        const onChange = () => setMobile(query.matches)
        query.addEventListener('change', onChange)
        return () => query.removeEventListener('change', onChange)
    }, [])

    const [events, setEvents] = useState<IframeSchedulePageDataEventDetail[]>(disPlayEvents)
    const [data, setData] = useState<IframeSchedulePageDataType>(initialData)

    const {closeModal, showLoading} = useModal()
    const labels = scheduleFilterLabels(lang)
    const {toast} = useToast()

    const interval = useMemo(() => scheduleDays(data.currDate, 'week', groupDetail.timezone!), [data.currDate])

   
    const handleFilterChange = async (searchParams: IframeSchedulePageSearchParams) => {
        showLoading()
        try {
            const {data, events} = await calculateGridPosition({
                searchParams,
                groupDetail,
                authToken: getAuth(),
                currPath: window.location.pathname,
                // Browser-side fetch, never touched by Next.js's server fetch
                // cache — safe to let soon's own Cache-Control govern.
                noCache: false
            })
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
            closeModal()
        }
    }

    // The desktop grid needs 1024px; below sm the phone layout takes over, so
    // the page is not forced wider than the screen there.
    const thisWeek = dayjs.tz(new Date(), groupDetail.timezone || 'UTC').startOf('week').format('YYYY-MM-DD')
    const showingThisWeek = interval[0].format('YYYY-MM-DD') === thisWeek

    return <div className="min-h-svh relative pb-12 bg-[#F8F9F8] sm:min-w-[1024px]!">
        <div className="schedule-bg sm:min-w-[1024px]!"></div>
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
                    view="week" />
            </div>

            <div className="desk-tool-bar sm:flex-row flex-col sm:justify-between flex">
                <div className="hidden sm:flex flex-row items-center">
                    <div
                        className="schedule-month text-base sm:text-lg mr-2 font-semibold">{withLocale(interval[0], lang).format(datePattern('yearMonth', lang))}</div>
                    <div className="flex-row-item-center">
                        <WeeklyPagination
                            onChange={handleFilterChange}
                            timezone={data.group.timezone}
                            currStartDate={interval[0].format('YYYY-MM-DD')} />
                    </div>
                </div>
                <div className="flex-row flex-nowrap items-center hidden sm:flex mt-0">
                    {!!authToken &&
                        <JoinedFilterBtn 
                            checked={data.filters.applied} 
                            label={lang['Joined']} 
                            onChange={handleFilterChange}
                        />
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
                        }} />

                    <ScheduleViewSwitcher
                        venueUrl={data.venueUrl}
                                floorplanUrl={data.floorplanUrl}
                                floorplanLabel={lang['Floor plan']}
                        compactUrl={data.compactUrl}
                        weeklyUrl={data.weeklyUrl}
                        listingUrl={data.listingUrl}
                        currView={'week'} />
                </div>

                <div className="flex-row flex-nowrap items-center flex sm:hidden mt-3">
                    {!showingThisWeek &&
                        <button type="button" className="mr-3 h-8 px-3 rounded-lg bg-white shadow-sm text-sm whitespace-nowrap"
                                onClick={() => {
                                    const url = new URL(location.href)
                                    url.searchParams.set('start_date', thisWeek)
                                    handleFilterChange(Object.fromEntries(url.searchParams.entries()) as IframeSchedulePageSearchParams)
                                }}>
                            {lang['Schedule this week']}
                        </button>}
                    <div className="mr-3">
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
                            }} />
                    </div>

                    <div className="mr-3">
                        <ShareScheduleBtn
                            lang={lang}
                            compact={true}
                            className="sm:hidden block"
                            groupHandle={groupDetail.name}
                            view="week" />
                    </div>

                    <div className="mr-3">
                        <ScheduleViewSwitcher
                            venueUrl={data.venueUrl}
                                floorplanUrl={data.floorplanUrl}
                                floorplanLabel={lang['Floor plan']}
                            dropdown={true}
                            compactUrl={data.compactUrl}
                            weeklyUrl={data.weeklyUrl}
                            listingUrl={data.listingUrl}
                            currView={'week'} />
                    </div>
                </div>
            </div>
            {mobile ? <MobileWeekView
                events={events}
                interval={interval}
                groupTimezone={data.group.timezone}
                lang={lang}
                onWeekChange={handleFilterChange}/>
            : <div>
            <div className="grid gap-2 sticky top-0 z-999 grid-cols-7 bg-[#F8F9F8] w-[1000px]">
                {
                    interval.map((day, index) => {
                        return <div className="h-[52px] leading-[52px] text-center" key={index}>
                            <span>{day.format('ddd')}</span>
                            <strong className="ml-1">{day.format('DD')}</strong>
                        </div>
                    })
                }
            </div>
            <div className="grid gap-2 grid-cols-7 w-[1000px]">
                {
                    events.map((event, index) => {
                        return <WeeklyViewEventItem
                            lang={lang}
                            event={event} key={index}
                            timezone={data.group.timezone || event.timezone} />
                    })
                }
            </div>
            </div>}
        </div>
    </div>
}