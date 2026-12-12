'use client'

import {buttonVariants} from '@/components/shadcn/Button'
import DropdownMenu from '@/components/client/DropdownMenu'

export default function ScheduleViewSwitcher({weeklyUrl, compactUrl, listingUrl, currView, dropdown, venueUrl, floorplanUrl, floorplanLabel}: {
    weeklyUrl: string,
    listingUrl: string,
    compactUrl: string,
    venueUrl: string,
    /** Only for a group with a floor plan. */
    floorplanUrl?: string,
    floorplanLabel?: string,
    currView: 'week' | 'day' | 'list' | 'compact' | 'venue' | 'floorplan',
    dropdown?: boolean
}) {
    const activeStyle = {
        background: '#fff',
        color:'#272928',
        boxShadow: '0px 1.988px 18px 0px rgba(0, 0, 0, 0.10)'
    }

    const opts = [
        {label: 'Compact', value: 'compact', href: compactUrl},
        {label: 'Venue', value: 'venue', href: venueUrl},
        {label: 'List', value: 'list', href: listingUrl},
        {label: 'Week', value: 'week', href: weeklyUrl},
        ...(floorplanUrl ? [{label: floorplanLabel || 'Floor plan', value: 'floorplan', href: floorplanUrl}] : []),
    ]

    const selected = opts.find(({value}) => value === currView)

    return !dropdown ? <div className="flex-row-item-center rounded-[8px] bg-[#ececec] py-[5px] px-[5px] ml-4">
            {
                opts.map(({label, value, href}) => {
                    return <a className={`${buttonVariants({ variant: "ghost", size: 'sm' })} ${value==='compact' || value==='floorplan' ? 'w-[94px]': 'w-[74px]'} rounded-[6px] text-[#C3C7C3] hover:text-[#272928]`}
                              href={href}
                              key={value}
                              style={currView === value ? activeStyle : {}}>{label}</a>
                })
            }
    </div>
        : <DropdownMenu
            options={opts}
            valueKey={'label'}
            value={[selected!]}
            renderOption={(opt) => <div>{opt.label}</div>}
            onSelect={(opt) => {window.location.href=opt[0].href}}
        >
            <div className={`${buttonVariants({variant: 'ghost', size: 'sm'})} bg-white`}>
                {selected!.label}
                <i className="uil-angle-down text-lg" />
            </div>
        </DropdownMenu>
}

