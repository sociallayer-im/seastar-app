import type {Dictionary} from '@/lang'
import {eventCoverTimeStr} from '@/utils'

// The generated cover for an event without an image: a 452px card scaled down
// to fit the caller's box.
export default function DefaultEventCover({title, startTime, timezone, location, scale, lang}: {
    title: string
    startTime: string
    timezone: string
    location?: string | null
    scale: number
    lang: Dictionary
}) {
    const {date, time} = eventCoverTimeStr(startTime, timezone, lang)
    return <div className="default-cover w-[452px] h-[452px]" style={{transform: `scale(${scale})`}}>
        <div className="webkit-box-clamp-2 font-semibold text-[27px] max-h-[80px] w-[312px] absolute left-[76px] top-[78px]">
            {title}
        </div>
        <div className="text-lg absolute font-semibold left-[76px] top-[178px]">
            {date}
            <br/>
            {time}
        </div>
        <div className="text-lg absolute font-semibold left-[76px] top-[240px]">
            {location}
        </div>
    </div>
}
