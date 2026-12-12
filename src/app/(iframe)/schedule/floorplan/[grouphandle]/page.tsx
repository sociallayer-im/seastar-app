import {redirect} from 'next/navigation'
import {getGroupFloorPlan} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import dayjs from '@/libs/dayjs'
import {pickSearchParam} from '@/utils'
import {IframeSchedulePageData} from '../../utils'
import {generateScheduleMetadata, loadSchedulePage, SchedulePageProps} from '../../schedulePage'
import ScheduleFloorPlanView from './ScheduleFloorPlanView'

export const generateMetadata = generateScheduleMetadata

/**
 * The schedule on the group's floor plan: which spaces are in use at a
 * moment of the chosen day, and what is on in each.
 */
export default async function IframeScheduleFloorPlanPage(props: SchedulePageProps) {
    const {groupDetail, searchParams, lang, currPath, authToken} = await loadSchedulePage(props, 'floorplan')
    const tz = groupDetail.timezone || 'UTC'
    // Today, not the next day with events: the plan is about "now".
    const startDate = pickSearchParam(searchParams.start_date) || dayjs.tz(undefined, tz).format('YYYY-MM-DD')

    const [data, plan] = await Promise.all([
        IframeSchedulePageData({searchParams: {...searchParams, start_date: startDate}, groupDetail, view: 'floorplan', authToken, currPath}),
        getGroupFloorPlan({params: {groupId: groupDetail.id, compact: true}, clientMode: CLIENT_MODE}),
    ])
    if (!plan?.floor_plan) redirect(data.compactUrl)

    return <ScheduleFloorPlanView
        data={data}
        groupDetail={groupDetail}
        plan={plan.floor_plan}
        artUrl={plan.art_url}
        venues={plan.venues}
        lang={lang}/>
}
