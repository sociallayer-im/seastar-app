import {formatEventTime} from '@/utils'
import {Dictionary} from '@/lang'

export default function FormatEventTime({dateTimeStr, tz, lang}: {dateTimeStr: string, tz?: null | string, lang?: Dictionary}) {
    return <span>{formatEventTime(dateTimeStr, tz, lang)}</span>
}