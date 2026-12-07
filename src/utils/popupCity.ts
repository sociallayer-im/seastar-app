import type {PopupCity} from '@sola/sdk'

export type PopupCityFilter = 'all' | 'ongoing' | 'upcoming' | 'past'
export type PopupCityStatus = 'ongoing' | 'upcoming' | 'past' | 'unscheduled'

interface CalendarDate {
    year: number
    month: number // 1-12
    day: number   // 1-31
}

const MONTH_NAMES = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
]

/**
 * Extracts a timezone-independent calendar date (YYYY-MM-DD) from an ISO or
 * date-only string. Pop-up city start/end dates are calendar dates, so parsing
 * them without UTC-to-local shifting prevents off-by-one-day bugs for viewers
 * in negative UTC offsets.
 */
export function parseCalendarDate(dateStr: string | null | undefined): CalendarDate | null {
    if (!dateStr) return null
    const match = dateStr.trim().match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/)
    if (match) {
        const year = Number(match[1])
        const month = Number(match[2])
        const day = Number(match[3])
        if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
            return {year, month, day}
        }
    }
    const fallback = new Date(dateStr)
    if (Number.isNaN(fallback.getTime())) return null
    return {
        year: fallback.getFullYear(),
        month: fallback.getMonth() + 1,
        day: fallback.getDate(),
    }
}

function toDayStartMs(date: CalendarDate): number {
    return new Date(date.year, date.month - 1, date.day, 0, 0, 0, 0).getTime()
}

function toDayEndMs(date: CalendarDate): number {
    return new Date(date.year, date.month - 1, date.day, 23, 59, 59, 999).getTime()
}

function formatCalendarDate(date: CalendarDate, includeYear: boolean): string {
    const month = MONTH_NAMES[date.month - 1]
    const day = String(date.day).padStart(2, '0')
    return includeYear ? `${month} ${day}, ${date.year}` : `${month} ${day}`
}

/**
 * Formats a pop-up city date range cleanly:
 * - Same year:      "Nov 29 - Dec 18, 2026"
 * - Different year: "Nov 11, 2026 - Jan 03, 2027"
 * - Single date:    "Nov 29, 2026"
 */
export function formatPopupCityDateRange(
    startDate: string | null | undefined,
    endDate: string | null | undefined,
): string | null {
    const start = parseCalendarDate(startDate)
    const end = parseCalendarDate(endDate)

    if (start && end) {
        const sameYear = start.year === end.year
        return `${formatCalendarDate(start, !sameYear)} - ${formatCalendarDate(end, true)}`
    }
    if (start) return formatCalendarDate(start, true)
    if (end) return formatCalendarDate(end, true)
    return null
}

export function isFeaturedPopupCity(city: Pick<PopupCity, 'group_tags'>): boolean {
    return city.group_tags?.some(tag => tag === 'featured' || tag === ':featured') ?? false
}

export function isTopPopupCity(city: Pick<PopupCity, 'group_tags'>): boolean {
    return city.group_tags?.some(tag => tag === 'top' || tag === ':top') ?? false
}

export function getPopupCityStatus(
    city: Pick<PopupCity, 'start_date' | 'end_date'>,
    now: Date = new Date(),
): PopupCityStatus {
    const start = parseCalendarDate(city.start_date)
    const end = parseCalendarDate(city.end_date)
    if (!start || !end) return 'unscheduled'

    const nowMs = now.getTime()
    if (nowMs < toDayStartMs(start)) return 'upcoming'
    if (nowMs > toDayEndMs(end)) return 'past'
    return 'ongoing'
}

function comparePriorityTags(a: PopupCity, b: PopupCity): number {
    const aFeatured = isFeaturedPopupCity(a) ? 1 : 0
    const bFeatured = isFeaturedPopupCity(b) ? 1 : 0
    if (aFeatured !== bFeatured) return bFeatured - aFeatured

    const aTop = isTopPopupCity(a) ? 1 : 0
    const bTop = isTopPopupCity(b) ? 1 : 0
    if (aTop !== bTop) return bTop - aTop

    return 0
}

function startMsOr(city: PopupCity, fallback: number): number {
    const d = parseCalendarDate(city.start_date)
    return d ? toDayStartMs(d) : fallback
}

function endMsOr(city: PopupCity, fallback: number): number {
    const d = parseCalendarDate(city.end_date)
    return d ? toDayEndMs(d) : fallback
}

/**
 * Filters and sorts pop-up cities so live/active cities appear first,
 * upcoming cities are ordered soonest-first, and past cities are ordered
 * most-recently-ended-first. Featured/top tags boost non-past cities within
 * their bucket (and keep featured cities without dates at the top instead of
 * burying them at the very bottom).
 */
export function filterAndSortPopupCities(
    cities: PopupCity[],
    filter: PopupCityFilter = 'all',
    now: Date = new Date(),
): PopupCity[] {
    const withStatus = cities.map((city, index) => ({
        city,
        index,
        status: getPopupCityStatus(city, now),
    }))

    const filtered = filter === 'all'
        ? withStatus
        : withStatus.filter(item => item.status === filter)

    const bucketRank = (item: {city: PopupCity, status: PopupCityStatus}): number => {
        if (item.status === 'ongoing') return 0
        if (item.status === 'unscheduled' && isFeaturedPopupCity(item.city)) return 0
        if (item.status === 'upcoming') return 1
        if (item.status === 'unscheduled') return 2
        return 3 // past
    }

    return filtered
        .sort((a, b) => {
            const rankDiff = bucketRank(a) - bucketRank(b)
            if (rankDiff !== 0) return rankDiff

            const bucket = bucketRank(a)
            if (bucket === 0) {
                const tagDiff = comparePriorityTags(a.city, b.city)
                if (tagDiff !== 0) return tagDiff
                // Most recently started ongoing city first (puts active short-term
                // pop-up cities ahead of multi-year permanent hubs).
                const startDiff = startMsOr(b.city, -Infinity) - startMsOr(a.city, -Infinity)
                if (startDiff !== 0) return startDiff
            } else if (bucket === 1) {
                const tagDiff = comparePriorityTags(a.city, b.city)
                if (tagDiff !== 0) return tagDiff
                // Soonest upcoming city first.
                const startDiff = startMsOr(a.city, Infinity) - startMsOr(b.city, Infinity)
                if (startDiff !== 0) return startDiff
            } else if (bucket === 2) {
                const tagDiff = comparePriorityTags(a.city, b.city)
                if (tagDiff !== 0) return tagDiff
            } else {
                // Most recently ended past city first.
                const endDiff = endMsOr(b.city, -Infinity) - endMsOr(a.city, -Infinity)
                if (endDiff !== 0) return endDiff
            }

            return a.index - b.index
        })
        .map(item => item.city)
}
