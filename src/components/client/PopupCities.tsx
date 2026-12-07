'use client'

import {cfImage, displayProfileName, prefixUrl} from '@/utils'
import {
    filterAndSortPopupCities,
    formatPopupCityDateRange,
    getPopupCityStatus,
    type PopupCityFilter,
} from '@/utils/popupCity'
import Avatar from '@/components/Avatar'
import Img from '@/components/Img'
import {Button} from '@/components/shadcn/Button'
import {useMemo, useState} from 'react'
import {PopupCity as SolaPopupCity} from '@sola/sdk'
import type {Dictionary} from '@/lang'

interface PopupCitiesProps {
    popupCities: SolaPopupCity[]
    lang: Dictionary
}

export default function PopupCities({popupCities, lang}: PopupCitiesProps) {
    const [filter, setFilter] = useState<PopupCityFilter>('all')

    const {filteredCities, counts} = useMemo(() => {
        const now = new Date()
        const statusCounts = {all: popupCities.length, ongoing: 0, upcoming: 0, past: 0}
        for (const city of popupCities) {
            const status = getPopupCityStatus(city, now)
            if (status === 'ongoing') statusCounts.ongoing += 1
            else if (status === 'upcoming') statusCounts.upcoming += 1
            else if (status === 'past') statusCounts.past += 1
        }
        return {
            filteredCities: filterAndSortPopupCities(popupCities, filter, now),
            counts: statusCounts,
        }
    }, [popupCities, filter])

    // Nothing curated as a pop-up city: hide the whole section — heading,
    // filter buttons and all — rather than show a titled empty box. Keyed on
    // the input rather than `filteredCities`, so a filter that happens to
    // match nothing still leaves the controls on screen to undo it.
    if (!popupCities.length) return null

    const filterTabs: {key: PopupCityFilter, label: string, count: number}[] = [
        {key: 'all', label: lang['All'], count: counts.all},
        {key: 'ongoing', label: lang['Ongoing'], count: counts.ongoing},
        {key: 'upcoming', label: lang['Upcoming'], count: counts.upcoming},
        {key: 'past', label: lang['Past'], count: counts.past},
    ]

    return (
        <div>
            <h2 className="text-2xl font-semibold mb-3 md:flex-row flex items-center justify-between flex-col">
                <div>{lang['Pop-up Cities']}</div>
                <a href="/popup-city" className="flex-row-item-center text-sm">
                    <span>{lang['See all Pop-up Cities events']}</span>
                    <i className="uil-arrow-right text-2xl ml-1"/>
                </a>
            </h2>

            <div className="flex flex-wrap gap-2 mb-4">
                {filterTabs.map(tab => {
                    const active = filter === tab.key
                    return (
                        <Button
                            key={tab.key}
                            variant={'outline'}
                            size={'sm'}
                            style={!active ? {borderColor: "#EDEDED"} : undefined}
                            className={`text-xs gap-1.5 ${active ? 'border-foreground bg-gray-100 font-semibold' : ''}`}
                            onClick={() => setFilter(tab.key)}
                        >
                            <span>{tab.label}</span>
                            <span className="text-[11px] text-gray-500 font-normal">{tab.count}</span>
                        </Button>
                    )
                })}
            </div>

            {filteredCities.length === 0 ? (
                <div className="rounded-sm border border-dashed border-gray-200 py-10 text-center text-sm text-gray-500">
                    {lang['No pop-up cities in this category']}
                </div>
            ) : (
                <div className="grid md:grid-cols-4 sm:grid-cols-3 grid-cols-2 gap-2">
                    {filteredCities.map((popupCity) => {
                        const dateRange = formatPopupCityDateRange(popupCity.start_date, popupCity.end_date)
                        const status = getPopupCityStatus(popupCity)
                        const website = (popupCity as typeof popupCity & {website?: string | null}).website

                        return (
                            <a
                                key={popupCity.id}
                                href={`/event/${popupCity.group.name}`}
                                className="rounded-sm shadow-sm p-3 duration-200 hover:translate-y-[-6px]"
                            >
                                <div className="relative rounded-sm aspect-3/2 mb-3 overflow-hidden bg-gray-100">
                                    <Img
                                        className="object-cover w-full h-full rounded-sm"
                                        width={227}
                                        height={148}
                                        src={cfImage(popupCity.image_url || popupCity.group.image_url || '', { width: 454, height: 296, fit: 'cover' })}
                                        alt=""
                                    />
                                    {status === 'ongoing' && (
                                        <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-emerald-600/90 text-white px-2 py-0.5 text-[11px] font-medium shadow-xs backdrop-blur-xs">
                                            <span className="w-1.5 h-1.5 rounded-full bg-white" />
                                            {lang['Ongoing']}
                                        </span>
                                    )}
                                    {status === 'upcoming' && (
                                        <span className="absolute top-2 left-2 inline-flex items-center rounded-full bg-black/70 text-white px-2 py-0.5 text-[11px] font-medium shadow-xs backdrop-blur-xs">
                                            {lang['Upcoming']}
                                        </span>
                                    )}
                                </div>
                                {dateRange && (
                                    <div className="webkit-box-clamp-1 sm:text-sm text-xs text-gray-600">
                                        {dateRange}
                                    </div>
                                )}
                                <div className="webkit-box-clamp-2 text-lg font-semibold leading-5 h-10 mb-4">
                                    {popupCity.title}
                                </div>

                                <div className="flex items-end flex-row justify-between">
                                    <div className="flex-1 min-w-0">
                                        {!!popupCity.location && (
                                            <div className="flex-row-item-center text-xs">
                                                <i className={'uil-location-point mr-0.5'}></i>
                                                <div className="webkit-box-clamp-1 break-all">{popupCity.location}</div>
                                            </div>
                                        )}
                                        <div className="flex-row-item-center text-xs">
                                            <Avatar profile={popupCity.group} size={14} className="mr-0.5"/>
                                            <div className="webkit-box-clamp-1">by {displayProfileName(popupCity.group)}</div>
                                        </div>
                                    </div>
                                    {!!website && (
                                        <div
                                            onClick={(e) => {
                                                e.preventDefault()
                                                window.open(prefixUrl(website), '_blank')
                                            }}
                                            className="whitespace-nowrap text-xs bg-[#EEF2FE] py-1.5 px-2 rounded-lg ml-1"
                                        >
                                            <i className="uil-link-alt text-[#7492EF]" />
                                        </div>
                                    )}
                                </div>
                            </a>
                        )
                    })}
                </div>
            )}
        </div>
    )
}