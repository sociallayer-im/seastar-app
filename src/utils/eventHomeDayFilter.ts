import type { EventCollectionType, EventListFilterProps } from '@sola/sdk'

export interface WeekDayItem {
    ymd: string
    dayNum: string
    weekday: string
}

const YMD_RE = /^(\d{4})-(\d{2})-(\d{2})$/
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const

function parseYmd(value?: string | null): { year: number; month: number; day: number } | null {
    if (!value) return null
    const match = YMD_RE.exec(value)
    if (!match) return null
    const year = Number(match[1])
    const month = Number(match[2])
    const day = Number(match[3])
    if (month < 1 || month > 12 || day < 1 || day > 31) return null
    const utc = new Date(Date.UTC(year, month - 1, day))
    if (
        utc.getUTCFullYear() !== year ||
        utc.getUTCMonth() + 1 !== month ||
        utc.getUTCDate() !== day
    ) {
        return null
    }
    return { year, month, day }
}

function formatUtcDateYmd(date: Date): string {
    const year = String(date.getUTCFullYear()).padStart(4, '0')
    const month = String(date.getUTCMonth() + 1).padStart(2, '0')
    const day = String(date.getUTCDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
}

/**
 * Returns today's calendar date ('YYYY-MM-DD') in the given IANA timezone.
 * Falls back to the runtime's local timezone (or UTC) if the timezone is empty or unsupported.
 */
export function getTodayYmd(timezone?: string, now: Date = new Date()): string {
    const formatWithZone = (timeZone?: string): string => {
        const parts = new Intl.DateTimeFormat('en-US', {
            timeZone,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
        }).formatToParts(now)
        const year = parts.find(p => p.type === 'year')?.value ?? ''
        const month = parts.find(p => p.type === 'month')?.value ?? ''
        const day = parts.find(p => p.type === 'day')?.value ?? ''
        return `${year}-${month}-${day}`
    }

    if (timezone) {
        try {
            return formatWithZone(timezone)
        } catch {
            // Fall through to default timezone if an unrecognized IANA zone is provided.
        }
    }

    try {
        return formatWithZone(undefined)
    } catch {
        return formatUtcDateYmd(now)
    }
}

/**
 * Shifts a 'YYYY-MM-DD' calendar date by `deltaDays` without DST or local-timezone drift.
 */
export function shiftYmd(ymd: string, deltaDays: number): string {
    const parsed = parseYmd(ymd)
    if (!parsed) {
        throw new Error(`Invalid YYYY-MM-DD date: ${ymd}`)
    }
    const utc = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day + deltaDays))
    return formatUtcDateYmd(utc)
}

/**
 * Returns 'YYYY-MM-DD' when `startDate` and `endDate` represent a single calendar day
 * matching the format produced by `buildSingleDayFilter`, otherwise `null`.
 */
export function getSelectedSingleDay(
    startDate?: string,
    endDate?: string,
    timezone?: string
): string | null {
    void timezone
    if (!startDate || !endDate || startDate !== endDate) return null
    return parseYmd(startDate) ? startDate : null
}

/**
 * Builds an EventListFilterProps for filtering a group's event list to a single calendar day.
 * Clears `collection` so selecting any day (past, today, or future) returns all events on that day.
 */
export function buildSingleDayFilter(
    filterOpts: EventListFilterProps,
    dateYmd: string,
    timezone?: string
): EventListFilterProps {
    return {
        ...filterOpts,
        start_date: dateYmd,
        end_date: dateYmd,
        collection: undefined,
        page: 1,
        ...(timezone ? { timezone } : {}),
    }
}

/**
 * Clears the single-day (or date-range) filter, resets pagination to page 1,
 * and restores `collection` to `fallbackCollection` or `'upcoming'`.
 */
export function clearDayFilter(
    filterOpts: EventListFilterProps,
    fallbackCollection?: EventCollectionType
): EventListFilterProps {
    return {
        ...filterOpts,
        start_date: undefined,
        end_date: undefined,
        collection: fallbackCollection || 'upcoming',
        page: 1,
    }
}

/**
 * Returns the 7 days (Monday through Sunday) of the week containing `anchorYmd`.
 */
export function getWeekDays(anchorYmd: string): WeekDayItem[] {
    const parsed = parseYmd(anchorYmd)
    if (!parsed) {
        throw new Error(`Invalid YYYY-MM-DD anchor date: ${anchorYmd}`)
    }
    const anchorUtc = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day))
    const offsetFromMonday = (anchorUtc.getUTCDay() + 6) % 7
    const mondayDay = parsed.day - offsetFromMonday

    const days: WeekDayItem[] = []
    for (let i = 0; i < 7; i++) {
        const d = new Date(Date.UTC(parsed.year, parsed.month - 1, mondayDay + i))
        const ymd = formatUtcDateYmd(d)
        const dayNum = String(d.getUTCDate()).padStart(2, '0')
        const weekday = WEEKDAYS[d.getUTCDay()]
        days.push({ ymd, dayNum, weekday })
    }
    return days
}

/**
 * Formats the month/year header for a week (e.g. "Dec 2026", "Nov – Dec 2026", "Dec 2026 – Jan 2027").
 */
export function formatWeekMonthHeader(weekDays: Pick<WeekDayItem, 'ymd'>[], locale: 'en' | 'zh' = 'en'): string {
    if (!weekDays.length) return ''
    const first = parseYmd(weekDays[0].ymd)
    const last = parseYmd(weekDays[weekDays.length - 1].ymd)
    if (!first || !last) return ''

    if (locale === 'zh') {
        const firstLabel = `${first.year}年${first.month}月`
        if (first.year === last.year && first.month === last.month) return firstLabel
        if (first.year === last.year) return `${firstLabel} – ${last.month}月`
        return `${firstLabel} – ${last.year}年${last.month}月`
    }

    const firstMonth = SHORT_MONTHS[first.month - 1]
    const lastMonth = SHORT_MONTHS[last.month - 1]
    if (first.year === last.year && first.month === last.month) {
        return `${firstMonth} ${first.year}`
    }
    if (first.year === last.year) {
        return `${firstMonth} – ${lastMonth} ${first.year}`
    }
    return `${firstMonth} ${first.year} – ${lastMonth} ${last.year}`
}
