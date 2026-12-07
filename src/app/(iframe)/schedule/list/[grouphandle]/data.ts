import {IframeSchedulePageDataEvent, IframeSchedulePageSearchParams} from "@/app/(iframe)/schedule/utils"
import Dayjs from '@/libs/dayjs'
import { IframeSchedulePageData } from "../../utils"
import { GroupDetail, ScheduleEvent } from "@sola/sdk"


export interface IframeSchedulePageDataEventDetail extends IframeSchedulePageDataEvent {
    date: string
}

interface ListViewDataProps {
    searchParams: IframeSchedulePageSearchParams,
    groupDetail: GroupDetail,
    currPath: string,
    authToken: string | null | undefined
    /** Pass false only from a browser-side call — see compact's data.ts. */
    noCache?: boolean
    prefetched?: Promise<ScheduleEvent[]> | null
}

export async function ListViewData({
    searchParams,
    groupDetail,
    currPath,
    authToken,
    noCache,
    prefetched
}: ListViewDataProps) {

    const data = await IframeSchedulePageData({searchParams, groupDetail, authToken, currPath, view: 'list', noCache, prefetched})
    const timezone = groupDetail.timezone || 'UTC'
    // An event that began before this week (multi-day) lists under its first day in it.
    const weekStart = Dayjs.tz(data.currDate, timezone).startOf('week')

    const dayEvents = [] as IframeSchedulePageDataEventDetail[]
    data.events.forEach(event => {
        const start = Dayjs.tz(new Date(event.start_time).getTime(), timezone)
        dayEvents.push({
            ...event,
            date: (start.isBefore(weekStart) ? weekStart : start).format('MMM DD')
        })
    })


    const groupedEventByStartDate = dayEvents
        .reduce((acc, event) => {
        if (!acc[event.date]) {
            acc[event.date] = []
        }
        acc[event.date].push(event)
        return acc
    }, {} as {[key: string]: IframeSchedulePageDataEventDetail[]})

    // The events travel once, grouped; the view never reads data.events.
    return {
        data: {...data, events: []},
        groupedEventByStartDate
    }
}
