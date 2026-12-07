import {ListViewData} from "./data"
import ScheduleListView from "./ScheduleListView"
import {generateScheduleMetadata, loadSchedulePage, SchedulePageProps} from "../../schedulePage"

export const generateMetadata = generateScheduleMetadata

export default async function IframeScheduleListPage(props: SchedulePageProps) {
    const {groupDetail, searchParams, lang, currPath, authToken, prefetched} = await loadSchedulePage(props, 'list')

    const {groupedEventByStartDate, data} = await ListViewData({
        groupDetail,
        searchParams,
        currPath,
        authToken,
        prefetched
    })

    return <ScheduleListView
        groupDetail={groupDetail}
        groupedEventByStartDate={groupedEventByStartDate}
        data={data}
        lang={lang}
        authToken={authToken}/>
}
