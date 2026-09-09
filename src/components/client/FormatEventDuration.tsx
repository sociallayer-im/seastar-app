import {formatEventDuration} from '@/utils'
import {Dictionary} from '@/lang'

export default function FormatEventDuration(props: {startDate: string, endDate: string, tz?: null | string, lang?: Dictionary}) {
    return formatEventDuration(props.startDate, props.endDate, props.tz, props.lang)
}