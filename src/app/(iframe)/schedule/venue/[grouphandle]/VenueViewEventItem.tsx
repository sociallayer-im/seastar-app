'use client'
import { getLabelColor, getLightColor } from "@/utils/label_color"
import { IframeSchedulePageDataEventDetail } from "../../compact/[grouphandle]/data"
import useScheduleEventPopup from '@/hooks/useScheduleEventPopup'
import { Dictionary } from "@/lang"
import Avatar from "@/components/Avatar"
import { displayProfileName } from "@/utils"
import { memo, useState } from "react"

function VenueViewEventItem({ event, height, top, left, lang, width , log}: {
    event: IframeSchedulePageDataEventDetail,
    height: string,
    top: string,
    left: string,
    lang: Dictionary,
    width: number,
    log?: string
}) {

    const [highlighted, setHighlighted] = useState(event.pinned)
    const borderColor = event.tags?.[0] ? getLabelColor(event.tags?.[0]) : '#666'
    const bg = highlighted ? '#FFF7E8' : '#fff'

    const { showPopup } = useScheduleEventPopup()

    const groupHostRole = event.event_roles?.find(r => r.role === 'group_host')
    const customHostRole = event.event_roles?.find(r => r.role === 'custom_host')
    const host = customHostRole ?
        {
            image_url: customHostRole.image_url,
            nickname: customHostRole.display_name,
            name: customHostRole.display_name || '',
            id: customHostRole.item_id!
        }
        : groupHostRole ? {
            image_url: groupHostRole.image_url,
            nickname: groupHostRole.display_name,
            name: groupHostRole.display_name || '',
            id: groupHostRole.item_id!
        } : event.owner

    return (
        <div onClick={() => showPopup(event.id, event.group.id, event.is_starred, lang, (highlighted) => {
            setHighlighted(highlighted)
        })}
            className="border-2 border-gray-200 absolute rounded-lg p-2 overflow-hidden flex flex-col justify-between"
            style={{
                width: `${width}px`,
                height: height,
                top: top,
                left: left,
                backgroundColor: bg,
                borderColor: borderColor,
            }}>
            <div className="font-semibold leading-[16px] text-xs"> {event.title} </div>
            <div>{log}</div>
            <div className="flex-row-item-center text-xs truncate">
                by <Avatar profile={host} size={16}
                    className="mx-1" />
                <div className="truncate  w-[80px]">{displayProfileName(host)}</div>
            </div>
        </div>
    )
}

// ScheduleVenueView re-renders every 60s (the "now" cursor tick) — position
// props are computed from events/venues only, not `now`, so a memoized item
// list (see the useMemo around this map in ScheduleVenueView) plus this memo
// means the ~event count of items skip re-rendering on every tick, not just
// the cursor line that actually changes.
export default memo(VenueViewEventItem)