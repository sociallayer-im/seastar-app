import {calculateGridPosition} from "./data"
import ScheduleCompactView from "./ScheduleCompactView"
import {generateScheduleMetadata, loadSchedulePage, SchedulePageProps} from "../../schedulePage"

export const generateMetadata = generateScheduleMetadata

export default async function IframeScheduleCompactPage(props: SchedulePageProps) {
    const {groupDetail, searchParams, lang, currPath, authToken} = await loadSchedulePage(props)

    const {events, data} = await calculateGridPosition({
        groupDetail,
        searchParams,
        currPath,
        authToken
    })

    return <ScheduleCompactView
        data={data}
        groupDetail={groupDetail}
        events={events}
        lang={lang}
        authToken={authToken}
    />
}
