'use client'

import {useEffect, useMemo, useRef, useState} from 'react'
import {EventCollectionType, EventListFilterProps} from '@sola/sdk'
import {Dictionary, langTypeOf} from '@/lang'
import {
    buildSingleDayFilter,
    clearDayFilter,
    formatWeekMonthHeader,
    getSelectedSingleDay,
    getTodayYmd,
    getWeekDays,
    shiftYmd,
} from '@/utils/eventHomeDayFilter'

export interface EventHomeDayStripProps {
    filterOpts: EventListFilterProps
    timezone: string
    lang: Dictionary
    onFilterChange: (filter: EventListFilterProps, opts?: {quiet?: boolean}) => void
}

export default function EventHomeDayStrip({
    filterOpts,
    timezone,
    lang,
    onFilterChange,
}: EventHomeDayStripProps) {
    const todayYmd = getTodayYmd(timezone)
    const selectedDay = getSelectedSingleDay(filterOpts.start_date, filterOpts.end_date, timezone)

    const lastCollection = useRef<EventCollectionType>(filterOpts.collection || 'upcoming')
    useEffect(() => {
        if (filterOpts.collection) {
            lastCollection.current = filterOpts.collection
        }
    }, [filterOpts.collection])

    const [anchorYmd, setAnchorYmd] = useState<string>(selectedDay || todayYmd)

    useEffect(() => {
        if (selectedDay) {
            setAnchorYmd(selectedDay)
        }
    }, [selectedDay])

    const weekDays = useMemo(() => getWeekDays(anchorYmd), [anchorYmd])
    const isCurrentWeek = useMemo(
        () => weekDays.some((day) => day.ymd === todayYmd),
        [weekDays, todayYmd]
    )
    const monthHeader = useMemo(
        () => formatWeekMonthHeader(weekDays, langTypeOf(lang)),
        [weekDays, lang]
    )

    const handlePrevWeek = () => setAnchorYmd((prev) => shiftYmd(prev, -7))
    const handleNextWeek = () => setAnchorYmd((prev) => shiftYmd(prev, 7))
    const handleJumpToday = () => setAnchorYmd(todayYmd)

    const handleClearDay = () => {
        if (!selectedDay) return
        onFilterChange(clearDayFilter(filterOpts, lastCollection.current))
    }

    const handleSelectDay = (ymd: string) => {
        if (selectedDay === ymd) {
            onFilterChange(clearDayFilter(filterOpts, lastCollection.current))
            return
        }
        onFilterChange(buildSingleDayFilter(filterOpts, ymd, timezone))
    }

    return (
        <div className="bg-[#F8F9F8] border border-[#F1F1F1] rounded-lg px-2 py-2 mb-3">
            <div className="flex items-center justify-between px-1 mb-1.5">
                <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-gray-600">{monthHeader}</span>
                    {!isCurrentWeek && (
                        <button
                            type="button"
                            onClick={handleJumpToday}
                            className="text-xs font-medium text-[#6CD7B2] hover:underline cursor-pointer"
                        >
                            {lang['Today']}
                        </button>
                    )}
                </div>

                <button
                    type="button"
                    aria-pressed={!selectedDay}
                    onClick={handleClearDay}
                    className={`px-2.5 py-0.5 rounded-full text-xs border transition-colors cursor-pointer ${
                        !selectedDay
                            ? 'bg-[#EFFFF9] border-[#6CD7B2] font-semibold text-gray-900'
                            : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-100'
                    }`}
                >
                    {lang['All']}
                </button>
            </div>

            <div className="flex items-center gap-1">
                <button
                    type="button"
                    onClick={handlePrevWeek}
                    aria-label="Previous week"
                    className="w-7 h-10 shrink-0 rounded-md flex items-center justify-center text-gray-600 hover:bg-[#ECEEEC] cursor-pointer"
                >
                    <i className="uil-angle-left text-xl"/>
                </button>

                <div className="flex-1 min-w-0 grid grid-cols-7 gap-1">
                    {weekDays.map((day) => {
                        const isSelected = selectedDay === day.ymd
                        const isToday = day.ymd === todayYmd
                        return (
                            <button
                                key={day.ymd}
                                type="button"
                                aria-pressed={isSelected}
                                aria-label={`${day.weekday}, ${day.ymd}`}
                                onClick={() => handleSelectDay(day.ymd)}
                                className={`relative h-10 rounded-md border flex flex-col sm:flex-row items-center justify-center sm:gap-1 leading-tight transition-colors cursor-pointer text-xs ${
                                    isSelected
                                        ? 'bg-[#EFFFF9] border-[#6CD7B2] font-semibold text-gray-900'
                                        : isToday
                                            ? 'bg-white border-[#6CD7B2]/60 text-gray-900 hover:bg-[#EFFFF9]/50'
                                            : 'bg-white border-transparent text-gray-700 hover:bg-[#F1F3F1]'
                                }`}
                            >
                                <span>{day.dayNum}</span>
                                <span
                                    className={
                                        isSelected
                                            ? 'text-gray-800'
                                            : 'text-gray-500 text-[11px] sm:text-xs'
                                    }
                                >
                                    {day.weekday}
                                </span>
                                {isToday && (
                                    <span
                                        aria-hidden="true"
                                        className="w-1 h-1 rounded-full bg-[#6CD7B2] absolute bottom-1 left-1/2 -translate-x-1/2"
                                    />
                                )}
                            </button>
                        )
                    })}
                </div>

                <button
                    type="button"
                    onClick={handleNextWeek}
                    aria-label="Next week"
                    className="w-7 h-10 shrink-0 rounded-md flex items-center justify-center text-gray-600 hover:bg-[#ECEEEC] cursor-pointer"
                >
                    <i className="uil-angle-right text-xl"/>
                </button>
            </div>
        </div>
    )
}
