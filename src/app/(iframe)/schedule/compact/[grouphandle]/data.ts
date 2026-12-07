import dayjs from "@/libs/dayjs"
import {IframeSchedulePageData, IframeSchedulePageDataEvent, IframeSchedulePageSearchParams} from "@/app/(iframe)/schedule/utils"
import { GroupDetail, ScheduleEvent } from "@sola/sdk"


export interface IframeSchedulePageDataEventDetail extends IframeSchedulePageDataEvent {
    isAllDay: boolean,
    timeStr: string,
    endTimeStr: string
}

interface CalculateGridPositionProps {
    groupDetail: GroupDetail,
    searchParams: IframeSchedulePageSearchParams,
    currPath: string,
    authToken: string | null | undefined
    /** Only meaningful client-side (a browser fetch, never touched by
     *  Next.js's server fetch cache) — pass false from a filter change to let
     *  soon's own Cache-Control govern via standard HTTP caching. Leave
     *  default (true) for the server-rendered initial load. */
    noCache?: boolean
    /** The venue view shares this loader. */
    view?: 'compact' | 'venue'
    prefetched?: Promise<ScheduleEvent[]> | null
}

export async function calculateGridPosition({
    groupDetail,
    searchParams,
    currPath,
    authToken,
    noCache,
    view = 'compact',
    prefetched
}: CalculateGridPositionProps) {
    const data = await IframeSchedulePageData({searchParams, groupDetail, authToken, currPath, view, noCache, prefetched})
    const timezone = groupDetail.timezone || 'UTC'
    const current = dayjs.tz(data.currDate, timezone)

    const dayEvents: IframeSchedulePageDataEventDetail[] = data.events.map(event => {
        const start = dayjs.tz(new Date(event.start_time).getTime(), timezone)
        const end = dayjs.tz(new Date(event.end_time).getTime(), timezone)
        return {
            ...event,
            isAllDay: start.isBefore(current, 'day') && end.isAfter(current, 'day'),
            timeStr: start.format('HH:mm'),
            endTimeStr: end.format('HH:mm')
        }
    })

    // sort event, if is an all day event, put it at the first
    dayEvents.sort((a, b) => {
        if (a.isAllDay) {
            return -1
        } else if (b.isAllDay) {
            return 1
        } else {
            return a.start_time.localeCompare(b.start_time)
        }
    })

    // The events travel once, as `events`; the views never read data.events.
    return {
        events: dayEvents,
        data: {...data, events: []}
    }
}
