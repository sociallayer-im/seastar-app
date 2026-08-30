import {GroupDetail, EventWithJoinStatus} from '@sola/sdk'
import dayjs from '@/libs/dayjs'
import {useMemo} from 'react'
import CardEvent from '@/components/CardEvent'
import NoData from '@/components/NoData'
import {Dictionary} from '@/lang'

export default function EventListGroupedByDate({group, events, highlightedEvents, lang, langType, isManager}: {
    lang: Dictionary,
    langType: string,
    group?: GroupDetail,
    events: EventWithJoinStatus[],
    highlightedEvents: EventWithJoinStatus[],
    isManager?: boolean
}) {

    const pinnedEvents = highlightedEvents
    const listGroupedByDate = useMemo(() => {
        const res: {
            date: string,
            events: EventWithJoinStatus[]
        }[] = []

        const timezone = dayjs.tz.guess()
        events
            .forEach((event) => {
                const zoned = dayjs.tz(new Date(event.start_time!).getTime(), group?.timezone || timezone)
                const date = langType === 'zh'
                    ? zoned.locale('zh').format('M月D日 ddd')
                    : zoned.locale('en').format('DD MMMM, ddd')
                const index = res.findIndex(r => r.date === date)
                if (index === -1) {
                    res.push({
                        date,
                        events: [event]
                    })
                } else {
                    res[index].events.push(event)
                }
            })

        return res
    }, [group, events, langType])

    return <div className="grid grid-cols-1 gap-3">
        {!listGroupedByDate.length && <NoData/>}
        {!!pinnedEvents.length && <div className="relative">
            <div className="text-lg font-semibold mb-2">{lang['Highlighted Events']}</div>
            {
                pinnedEvents.map((event, index) => {
                    return <CardEvent className="mb-3" key={index} event={event} lang={lang} highlight={true} isManager={isManager}/>
                })
            }
        </div>

        }
        {listGroupedByDate.map((item, index) => {
            return <div className="pl-4 mb-5 relative" key={index}>
                <i className="block w-4 h-4 border-4 z-10 absolute rounded-full left-0 top-1.5 bg-background translate-x-[-7px]"/>
                <i className="block w-px h-[calc(100%-12px)] absolute left-0 top-3 border-l-2 border-dashed"/>
                <div className="text-lg font-semibold mb-2">{item.date}</div>
                {
                    item.events.map((event, index) => {
                        return <CardEvent className="mb-3" key={index} event={event} lang={lang} highlight={event.pinned} isManager={isManager}/>
                    })
                }
            </div>
        })}
    </div>
}