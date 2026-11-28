import type { EventDraftType, Track } from "@sola/sdk"
import dayjs from "../libs/dayjs"

export const checkTrackSuitable = (event: EventDraftType, track?: Track, groupTimezone?: string | null): string => {
    if (!track) return ''
    // Track limits are inclusive calendar dates in the hosting group's timezone.
    const zone = groupTimezone || event.timezone || 'UTC'
    if (track.start_date && event.start_time && dayjs.utc(event.start_time).tz(zone).format('YYYY-MM-DD') < track.start_date) {
        return `The event start date cannot be earlier than the track start date: ${track.start_date}`
    }
    if (track.end_date && event.end_time && dayjs.utc(event.end_time).tz(zone).format('YYYY-MM-DD') > track.end_date) {
        return `The event end date cannot be later than the track end date: ${track.end_date}`
    }
    return ''
}
