import {calculateGridPosition} from "./data"
import ScheduleWeekView from "./ScheduleWeekView"
import {generateScheduleMetadata, loadSchedulePage, SchedulePageProps} from "../../schedulePage"
import {headers} from "next/headers"

export const generateMetadata = generateScheduleMetadata

export default async function IframeScheduleWeeklyPage(props: SchedulePageProps) {
    const {groupDetail, searchParams, lang, currPath, authToken, prefetched} = await loadSchedulePage(props, 'week')

    const {events, data} = await calculateGridPosition({
        groupDetail,
        searchParams,
        currPath,
        authToken,
        prefetched
    })

    // One layout per page: a phone gets the day columns, anything else the
    // 1000px grid. The browser corrects this from its real width.
    const userAgent = (await headers()).get('user-agent') || ''
    const initialMobile = /iPhone|iPod|Android.*Mobile|Mobile.*Firefox|Windows Phone/i.test(userAgent)

    return <ScheduleWeekView
        initialMobile={initialMobile}
        groupDetail={groupDetail}
        data={data}
        disPlayEvents={events}
        lang={lang}
        authToken={authToken} />
}
