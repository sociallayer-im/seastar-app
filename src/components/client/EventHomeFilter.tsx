'use client'

import {EventListFilterProps, GroupDetail, VenueDetail} from '@sola/sdk'
import {Input} from '@/components/shadcn/Input'
import {Button, buttonVariants} from '@/components/shadcn/Button'
import AddToCalendarAppBtn from '@/components/client/AddtoCalendarApp'
import {Dictionary} from '@/lang'
import {useEffect, useRef, useState} from 'react'
import useModal from '@/components/client/Modal/useModal'
import DialogEventHomeFilter from '@/components/client/DialogEventHomeFilter'
import EventHomeDayStrip from '@/components/client/EventHomeDayStrip'

export interface EventHomeFilterProps {
    filterOpts: EventListFilterProps
    groupDetail: GroupDetail
    unionVenues: VenueDetail[]
    lang: Dictionary
    isManager?: boolean
    /** quiet: a search-as-you-type refresh, which should not block the page. */
    onFilterChange: (filter: EventListFilterProps, opts?: {quiet?: boolean}) => void
    isFiltered?: boolean
}

export default function EventHomeFilter({filterOpts, groupDetail, lang, isManager, unionVenues,  isFiltered ,onFilterChange}: EventHomeFilterProps) {
    const [search, setSearch] = useState(filterOpts.search_title || '')
    // The tab to return to when the search box is cleared: a search covers
    // upcoming and ended events together, so it runs without a collection.
    const lastCollection = useRef(filterOpts.collection || 'upcoming')
    if (filterOpts.collection) lastCollection.current = filterOpts.collection

    const runSearch = (value: string, quiet: boolean) => {
        const keyword = value.trim()
        if (keyword === (filterOpts.search_title || '')) return
        onFilterChange?.(keyword
            ? {...filterOpts, search_title: keyword, collection: undefined}
            : {...filterOpts, search_title: undefined, collection: lastCollection.current}, {quiet})
    }

    // Search as you type, once typing pauses.
    useEffect(() => {
        const timer = setTimeout(() => runSearch(search, true), 300)
        return () => clearTimeout(timer)
    }, [search])
    const {openModal} = useModal()
    const pickedDay = filterOpts.start_date && filterOpts.start_date === filterOpts.end_date
        ? filterOpts.start_date.slice(0, 10) : undefined

    const showFilterDialog = () => {
        openModal({
            content: (close) => <DialogEventHomeFilter
                lang={lang}
                filterOpts={filterOpts}
                groupDetail={groupDetail}
                unionVenues={unionVenues}
                onFilterChange={onFilterChange}
                close={close!}/>
        })
    }
    return <>
        <div className="flex-row-item-center">
            <FilterTab href="?collection=upcoming" label={lang['Upcoming']} active={filterOpts.collection === 'upcoming'}/>
            <FilterTab href="?collection=past" label={lang['Past']} active={filterOpts.collection === 'past'}/>
            {isManager &&
                <FilterTab href="?private_event=1" label={lang['Private']}
                           active={!!(filterOpts as EventListFilterProps & {private_event?: string}).private_event}/>
            }
            {isManager &&
                <FilterTab href="?collection=pending" label={lang['Pending']} active={filterOpts.collection === 'pending'}/>
            }
        </div>

        <div className="flex-row-item-center my-3">
            <Input
                type={'search'}
                className="flex-1"
                value={search}
                onInput={(e) => setSearch(e.currentTarget.value)}
                onKeyUp={(e) => {
                    if (e.key === 'Enter') runSearch(e.currentTarget.value, false)
                }}
                startAdornment={<i className="uil-search text-lg"/>}
                placeholder={lang['Search group events']}/>
            <Button variant="outline"
                    onClick={showFilterDialog}
                    className="ml-3 relative">
                <i className="uil-filter text-lg"/>
                {isFiltered &&
                    <i className="w-2.5 h-2.5 bg-red-500 rounded-full block absolute right-1.5 top-1.5"/>
                }
            </Button>
            {/* Labelled: as a bare calendar icon few people found the schedule.
                A day picked below opens the schedule on that day. */}
            <a className={`ml-3 shrink-0 gap-1! ${buttonVariants({variant: 'outline'})}`}
               href={`/event/${groupDetail.name}/schedule/list${pickedDay ? `?start_date=${pickedDay}` : ''}`}>
                <i className="uil-calender text-lg"/>
                <span className="hidden sm:inline text-sm">{lang['Event Schedule']}</span>
            </a>
            <AddToCalendarAppBtn groupHandle={groupDetail.name} lang={lang}/>
        </div>

        <EventHomeDayStrip filterOpts={filterOpts}
                           timezone={groupDetail.timezone || 'UTC'}
                           lang={lang}
                           onFilterChange={onFilterChange}/>
    </>
}

function FilterTab({href, label, active}: {href: string, label: string, active: boolean}) {
    return <a href={href} className={`relative mr-4${active ? ' font-semibold text-2xl' : ''}`}>
        {label}
        {active &&
            <img src="/images/title_hightlight.png"
                 className="absolute left-0 top-0 translate-x-[-12px]"
                 alt=""/>
        }
    </a>
}
