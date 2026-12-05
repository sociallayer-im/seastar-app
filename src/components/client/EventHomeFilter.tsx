'use client'

import {EventListFilterProps, GroupDetail, VenueDetail} from '@sola/sdk'
import {Input} from '@/components/shadcn/Input'
import {Button, buttonVariants} from '@/components/shadcn/Button'
import AddToCalendarAppBtn from '@/components/client/AddtoCalendarApp'
import {Dictionary} from '@/lang'
import {useState} from 'react'
import useModal from '@/components/client/Modal/useModal'
import DialogEventHomeFilter from '@/components/client/DialogEventHomeFilter'

export interface EventHomeFilterProps {
    filterOpts: EventListFilterProps
    groupDetail: GroupDetail
    unionVenues: VenueDetail[]
    lang: Dictionary
    isManager?: boolean
    onFilterChange: (filter: EventListFilterProps) => void
    isFiltered?: boolean
}

export default function EventHomeFilter({filterOpts, groupDetail, lang, isManager, unionVenues,  isFiltered ,onFilterChange}: EventHomeFilterProps) {
    const [search, setSearch] = useState(filterOpts.search_title || '')
    const {openModal} = useModal()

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
                    if (e.key === 'Enter') {
                        const keyword = e.currentTarget.value.trim()
                        onFilterChange?.({...filterOpts, search_title: keyword || undefined})
                    }
                }}
                startAdornment={<i className="uil-search text-lg"/>}
                placeholder={'Search...'}/>
            <Button variant="outline"
                    onClick={showFilterDialog}
                    className="ml-3 relative">
                <i className="uil-filter text-lg"/>
                {isFiltered &&
                    <i className="w-2.5 h-2.5 bg-red-500 rounded-full block absolute right-1.5 top-1.5"/>
                }
            </Button>
            <a className={`ml-3 ${buttonVariants({variant: 'outline'})}`}
               href={`/event/${groupDetail.name}/schedule/list`}>
                <i className="uil-calender text-lg"/>
            </a>
            <AddToCalendarAppBtn groupHandle={groupDetail.name} lang={lang}/>
        </div>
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
