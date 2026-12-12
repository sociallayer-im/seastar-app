import {getGroupFloorPlan, getScheduleEvents, GroupFloorPlan, ScheduleEvent} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import dayjs from '@/libs/dayjs'

/** What FloorPlanMini shows: the plan (compact) and the day's events. */
export interface FloorPlanMiniData {
    plan: GroupFloorPlan | null
    events: ScheduleEvent[]
    /** When the events were read (ms), so the server and browser agree on the tints. */
    at: number
}

/** Loads FloorPlanMini's data, on the server for the first paint or in the browser. */
export async function loadFloorPlanMini({groupId, timezone, withEvents = true}: {
    groupId: string
    timezone?: string | null
    withEvents?: boolean
}): Promise<FloorPlanMiniData> {
    const tz = timezone || 'UTC'
    const today = dayjs.tz(new Date(), tz).format('YYYY-MM-DD')
    const [plan, events] = await Promise.all([
        getGroupFloorPlan({params: {groupId, compact: true}, clientMode: CLIENT_MODE}).catch(() => null),
        withEvents
            ? getScheduleEvents({
                params: {filters: {group_id: groupId, start_date: today, end_date: today, timezone: tz}, limit: 400},
                clientMode: CLIENT_MODE
            }).catch(() => [] as ScheduleEvent[])
            : Promise.resolve([] as ScheduleEvent[]),
    ])
    return {plan, events, at: Date.now()}
}
