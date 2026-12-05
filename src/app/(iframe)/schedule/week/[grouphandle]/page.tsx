import {calculateGridPosition} from "./data"
import ScheduleWeekView from "./ScheduleWeekView"
import {generateScheduleMetadata, loadSchedulePage, SchedulePageProps} from "../../schedulePage"

export const generateMetadata = generateScheduleMetadata

export default async function IframeScheduleWeeklyPage(props: SchedulePageProps) {
    const {groupDetail, searchParams, lang, currPath, authToken} = await loadSchedulePage(props)

    const {events, data} = await calculateGridPosition({
        groupDetail,
        searchParams,
        currPath,
        authToken
    })

    return <ScheduleWeekView
        groupDetail={groupDetail}
        data={data}
        disPlayEvents={events}
        lang={lang}
        authToken={authToken} />
}
