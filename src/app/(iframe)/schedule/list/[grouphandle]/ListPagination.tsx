'use client'

import dayjs, {DayjsType} from "@/libs/dayjs"
import {useMemo, useRef} from "react"
import { IframeSchedulePageSearchParams } from "@/app/(iframe)/schedule/utils"
import {Dictionary} from "@/lang"
import {datePattern, withLocale} from "@/utils"

interface WeeklyPaginationProps {
    currStartDate: string,
    timezone: string,
    lang: Dictionary,
    /** Days of this week that have events, as the list keys them ('MMM DD', English).
     *  Omit when unknown (a one-day view): then no day is marked or dimmed. */
    eventDays?: string[],
    /** A one-day view: the phone strip's arrows step a day instead of a week
     *  (a swipe on the strip still moves a week). */
    stepByDay?: boolean,
    /** Only the phone strip (the week view keeps its own desktop header). */
    phoneOnly?: boolean,

    onChange?: (searchParams: IframeSchedulePageSearchParams) => void
    onSelectDate?: (searchParams: IframeSchedulePageSearchParams) => void
}

export default function ListPagination({currStartDate, timezone, lang, eventDays, stepByDay, phoneOnly, onChange, onSelectDate}: WeeklyPaginationProps) {
    const toNextWeek = () => {
        const nextWeek = dayjs.tz(currStartDate, timezone).add(1, 'week').startOf('week').format('YYYY-MM-DD')
        const url = new URL(location.href)
        url.searchParams.set('start_date', nextWeek)
        if (!!onChange) {
            onChange(Object.fromEntries(url.searchParams.entries()) as IframeSchedulePageSearchParams)
        } else {
            location.href = url.toString()
        }
    }

    const toPrevWeek = () => {
        const prevWeek = dayjs.tz(currStartDate, timezone).subtract(1, 'week').startOf('week').format('YYYY-MM-DD')
        const url = new URL(location.href)
        url.searchParams.set('start_date', prevWeek)
        if (!!onChange) {
            onChange(Object.fromEntries(url.searchParams.entries()) as IframeSchedulePageSearchParams)
        } else {
            location.href = url.toString()
        }
    }

    const toSelected = (date: DayjsType) => {
        const selected = date.format('YYYY-MM-DD')
        const url = new URL(location.href)
        url.searchParams.set('start_date', selected)
        if (!!onSelectDate) {
            onSelectDate(Object.fromEntries(url.searchParams.entries()) as IframeSchedulePageSearchParams)
        } else {
            location.href = url.toString()
        }
    }

    const toDay = (offset: number) => toSelected(dayjs.tz(currStartDate, timezone).add(offset, 'day'))
    const phonePrev = stepByDay ? () => toDay(-1) : toPrevWeek
    const phoneNext = stepByDay ? () => toDay(1) : toNextWeek

    const interval = useMemo(() => {
        const interval = []
        const curr = dayjs.tz(currStartDate, timezone).startOf('week')
        for (let i = 0; i < 7; i++) {
            interval.push(curr.add(i, 'day'))
        }
        return interval
    }, [timezone, currStartDate])

    const today = dayjs.tz(new Date(), timezone).format('YYYY-MM-DD')
    const withEvents = eventDays ? new Set(eventDays) : null

    // A horizontal swipe on the phone strip changes the week.
    const touchStart = useRef<{x: number, y: number} | null>(null)
    const onTouchStart = (e: React.TouchEvent) => {
        touchStart.current = {x: e.touches[0].clientX, y: e.touches[0].clientY}
    }
    const onTouchEnd = (e: React.TouchEvent) => {
        const start = touchStart.current
        touchStart.current = null
        if (!start) return
        const dx = e.changedTouches[0].clientX - start.x
        const dy = e.changedTouches[0].clientY - start.y
        if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return
        if (dx < 0) toNextWeek()
        else toPrevWeek()
    }

    return <div className={`sticky top-0 left-0 right-0 z-999 my-3 sm:my-6 bg-[#F8F9F8] ${phoneOnly ? 'sm:hidden' : ''}`}>
        {/* Desktop: one wide cell per day. */}
        {!phoneOnly && <div className="hidden sm:flex flex-row items-center">
            <button className="btn btn-ghost h-[54px] rounded-xs" onClick={toPrevWeek}>
                <i className="uil-angle-left text-3xl"></i>
            </button>
            <div className="flex-row-item-center bg-[#F8F9F8] w-[1000px] flex-1 overflow-auto h-[54px] overflow-y-hidden">
                {
                    interval.map((day, index) => {
                        const isSelected = day.format('YYYY-MM-DD') === currStartDate
                        return <div
                            onClick={() => toSelected(day)}
                            id={isSelected ? 'selected' : ''}
                            style={isSelected ? {backgroundColor: '#EFFFF9'} : {}}
                            className="hover:bg-[#cdcfd2] hover:border-[#cdcfd2] px-8 flex-1 shrink-0 cursor-pointer h-[52px] leading-[52px] text-center border border-[#F1F1F1]"
                            key={index}>
                            <strong>{day.format('DD')}</strong>
                            <span className="ml-1">{day.format('ddd')}</span>
                        </div>
                    })
                }
            </div>
            <button className="btn btn-ghost h-[52px] rounded-xs" onClick={toNextWeek}>
                <i className="uil-angle-right text-3xl"></i>
            </button>
        </div>}

        {/* Phone: the whole week fits the screen (no hidden horizontal
            scroll); swipe or tap the arrows for the next week. */}
        <div className="sm:hidden py-1" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
            <div className="text-xs text-gray-500 text-center">
                {withLocale(interval[0], lang).format(datePattern('yearMonth', lang))}
                {interval[6].month() !== interval[0].month() &&
                    ` – ${withLocale(interval[6], lang).format(datePattern('yearMonth', lang))}`}
            </div>
            <div className="flex flex-row items-center">
                <button className="w-8 h-12 shrink-0 flex items-center justify-center" onClick={phonePrev}
                        aria-label={stepByDay ? 'previous day' : 'previous week'}>
                    <i className="uil-angle-left text-2xl"></i>
                </button>
                <div className="flex-1 min-w-0 grid grid-cols-7 gap-0.5">
                    {interval.map((day, index) => {
                        const date = day.format('YYYY-MM-DD')
                        const isSelected = date === currStartDate
                        const isToday = date === today
                        const hasEvents = !withEvents || withEvents.has(day.locale('en').format('MMM DD'))
                        const showDot = !!withEvents && hasEvents
                        return <button
                            key={index}
                            onClick={() => toSelected(day)}
                            className={`h-12 rounded-lg flex flex-col items-center justify-center leading-none
                                ${isSelected ? 'bg-[#6CD7B2] text-white' : isToday ? 'border border-[#6CD7B2]' : ''}
                                ${!isSelected && !hasEvents ? 'text-gray-400' : ''}`}>
                            <span className="text-[11px]">{withLocale(day, lang).format('dd')}</span>
                            <span className="text-base font-semibold mt-1">{day.format('D')}</span>
                            <span className={`w-1 h-1 rounded-full mt-0.5 ${showDot ? (isSelected ? 'bg-white' : 'bg-[#6CD7B2]') : 'bg-transparent'}`}/>
                        </button>
                    })}
                </div>
                <button className="w-8 h-12 shrink-0 flex items-center justify-center" onClick={phoneNext}
                        aria-label={stepByDay ? 'next day' : 'next week'}>
                    <i className="uil-angle-right text-2xl"></i>
                </button>
            </div>
        </div>
    </div>
}
