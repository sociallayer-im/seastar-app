import dayjs from '@/libs/dayjs'
import {PopupCity} from '@sola/sdk'

export type PopupCityStatus = 'ongoing' | 'upcoming' | 'past' | 'undated'

// A pop-up city's dates are calendar dates ("2026-11-29"), so they are compared
// as strings against today's date — no Date objects, no timezone to shift
// them by a day.
const ymd = (value?: string | null) => value?.slice(0, 10) || ''

export const todayYmd = () => dayjs().format('YYYY-MM-DD')

export function popupCityStatus(city: PopupCity, today = todayYmd()): PopupCityStatus {
    const start = ymd(city.start_date)
    const end = ymd(city.end_date)
    if (!start || !end) return 'undated'
    if (end < today) return 'past'
    if (start > today) return 'upcoming'
    return 'ongoing'
}

const isFeatured = (city: PopupCity) => !!city.group_tags?.includes('featured')

const STATUS_ORDER: Record<PopupCityStatus, number> = {ongoing: 0, upcoming: 1, past: 2, undated: 3}

/**
 * The order the pop-up city lists show: featured cities first (an admin put
 * them there on purpose — dated or not), then what is on now (latest start
 * first), what is coming (soonest first), what is over (latest end first),
 * and cities with no dates last.
 *
 * Sorting by start date alone, as before, put every undated city at the very
 * end — including a featured one with no dates set, which is how muShenzhen
 * ended up below cities from 2023.
 */
export function sortPopupCities<T extends PopupCity>(cities: T[], today = todayYmd()): T[] {
    return [...cities].sort((a, b) => {
        if (isFeatured(a) !== isFeatured(b)) return isFeatured(a) ? -1 : 1
        const sa = popupCityStatus(a, today)
        const sb = popupCityStatus(b, today)
        if (sa !== sb) return STATUS_ORDER[sa] - STATUS_ORDER[sb]
        if (sa === 'ongoing') return ymd(b.start_date).localeCompare(ymd(a.start_date))
        if (sa === 'upcoming') return ymd(a.start_date).localeCompare(ymd(b.start_date))
        if (sa === 'past') return ymd(b.end_date).localeCompare(ymd(a.end_date))
        return 0
    })
}

/** The start date's format: with its year when the city runs into the next one. */
export const popupCityStartFormat = (city: PopupCity) =>
    ymd(city.start_date).slice(0, 4) !== ymd(city.end_date).slice(0, 4) ? 'MMM DD, YYYY' : 'MMM DD'
