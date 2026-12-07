import {calculateGridPosition} from "../../compact/[grouphandle]/data"
import ScheduleVenueView from "./ScheduleVenueView"
import {generateScheduleMetadata, loadSchedulePage, SchedulePageProps} from "../../schedulePage"

export const generateMetadata = generateScheduleMetadata

export default async function IframeScheduleVenuePage(props: SchedulePageProps) {
    const {groupDetail, searchParams, lang, currPath, authToken, prefetched} = await loadSchedulePage(props, 'venue')

    const {events, data} = await calculateGridPosition({
        groupDetail,
        searchParams,
        currPath,
        authToken,
        view: 'venue',
        prefetched
    })

    return <ScheduleVenueView
        data={data}
        groupDetail={groupDetail}
        events={events}
        lang={lang}
        authToken={authToken} />
}
