'use client'

import {useEffect, useState} from 'react'
import {EventListFilterProps} from '@sola/sdk'
import dayjs from '@/libs/dayjs'
import {Dictionary, langTypeOf} from '@/lang'

const WEEKDAYS = {
    en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    zh: ['一', '二', '三', '四', '五', '六', '日'],
}

/**
 * One week of days under the event list's search bar: tap a day to list only
 * that day's events, tap it again (or All) to go back to the list as it was.
 * For pop-up cities running for weeks, where the list is otherwise one long
 * scroll to reach a given day.
 *
 * A day is start_date = end_date = that date, read in the group's timezone by
 * the API, with no collection: a past day is "past" and a future one
 * "upcoming", so either would hide half the days. The collection in use
 * before is put back when the day is cleared.
 */
export default function EventHomeDayStrip({filterOpts, timezone, lang, onFilterChange}: {
    filterOpts: EventListFilterProps
    timezone: string
    lang: Dictionary
    onFilterChange: (filter: EventListFilterProps) => void
}) {
    const today = dayjs.tz(Date.now(), timezone).format('YYYY-MM-DD')
    const selected = filterOpts.start_date && filterOpts.start_date === filterOpts.end_date
        ? filterOpts.start_date.slice(0, 10) : undefined

    const [lastCollection, setLastCollection] = useState(filterOpts.collection || 'upcoming')
    useEffect(() => {
        if (filterOpts.collection) setLastCollection(filterOpts.collection)
    }, [filterOpts.collection])

    // Monday of the week shown; follows the selected day when it changes.
    const mondayOf = (ymd: string) => {
        const day = dayjs(ymd)
        return day.subtract((day.day() + 6) % 7, 'day').format('YYYY-MM-DD')
    }
    const [monday, setMonday] = useState(mondayOf(selected || today))
    useEffect(() => {
        if (selected) setMonday(mondayOf(selected))
    }, [selected])

    const days = Array.from({length: 7}, (_, i) => dayjs(monday).add(i, 'day'))
    const names = WEEKDAYS[langTypeOf(lang)]
    const showsToday = days.some(day => day.format('YYYY-MM-DD') === today)

    const clear = () => onFilterChange({...filterOpts, start_date: undefined, end_date: undefined, collection: lastCollection})
    const pick = (ymd: string) => ymd === selected
        ? clear()
        : onFilterChange({...filterOpts, start_date: ymd, end_date: ymd, collection: undefined})

    const shift = (weeks: number) => setMonday(dayjs(monday).add(weeks, 'week').format('YYYY-MM-DD'))

    const pill = 'shrink-0 rounded-lg text-xs cursor-pointer transition-colors'

    return <div className="mb-3">
        <div className="flex-row-item-center justify-between mb-1 text-xs text-gray-500">
            <span>{langTypeOf(lang) === 'zh' ? days[0].format('YYYY年M月') : days[0].format('MMM YYYY')}</span>
            {!showsToday &&
                <button type="button" className="cursor-pointer underline" onClick={() => setMonday(mondayOf(today))}>
                    {lang['Today']}
                </button>
            }
        </div>
        <div className="flex-row-item-center gap-1">
            <button type="button" onClick={clear}
                    className={`${pill} h-12 px-3 font-semibold ${!selected ? 'bg-foreground text-background' : 'bg-gray-100 hover:bg-gray-200'}`}>
                {lang['All']}
            </button>
            <button type="button" aria-label="Previous week" onClick={() => shift(-1)}
                    className={`${pill} h-12 w-6 hover:bg-gray-100`}>
                <i className="uil-angle-left text-lg"/>
            </button>
            <div className="flex-1 grid grid-cols-7 gap-1 min-w-0">
                {days.map((day, i) => {
                    const ymd = day.format('YYYY-MM-DD')
                    const active = ymd === selected
                    return <button key={ymd} type="button" onClick={() => pick(ymd)}
                                   className={`${pill} h-12 flex flex-col items-center justify-center ${
                                       active ? 'bg-foreground text-background' : 'bg-gray-100 hover:bg-gray-200'}`}>
                        <span className="opacity-70">{names[i]}</span>
                        <span className={`font-semibold text-sm ${ymd === today && !active ? 'text-[#6CD7B2]' : ''}`}>{day.date()}</span>
                    </button>
                })}
            </div>
            <button type="button" aria-label="Next week" onClick={() => shift(1)}
                    className={`${pill} h-12 w-6 hover:bg-gray-100`}>
                <i className="uil-angle-right text-lg"/>
            </button>
        </div>
    </div>
}
