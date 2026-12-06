'use client'

import { getLabelColor } from "@/utils/label_color"
import { cfImage, checkProcess, eventCoverTimeStr, parseMeetingLink } from "@/utils"
import { Badge } from "@/components/shadcn/Badge"
import { ReactElement, ReactNode, useState } from "react"
import dynamic from 'next/dynamic'
import { Dictionary } from '@/lang'
import { EventWithJoinStatus, EventRole } from '@sola/sdk'
import EventKindLabel from "@/components/EventKind"
import Img from '@/components/Img'
import Link from 'next/link'

const DynamicEventCardStarBtn = dynamic(() => import('@/components/client/StarEventBtn'), { ssr: false })
const DynamicFormatEventDuration = dynamic(() => import('@/components/client/FormatEventDuration'), { ssr: false })
const DynamicHighLightEventBtn = dynamic(() => import('@/components/client/HighLightEventBtn'), { ssr: false })

export default function CardEvent({ event, className, id, lang, highlight, additionalElement, isManager, title }: {
    event: EventWithJoinStatus,
    /** Replaces the plain title text, e.g. with search matches marked. */
    title?: ReactNode,
    lang: Dictionary,
    className?: string,
    highlight?: boolean,
    id?: string,
    additionalElement?: ReactElement,
    isManager?: boolean
}) {
    const eventProcess = checkProcess(event.start_time, event.end_time)
    const meetingLink = parseMeetingLink(event.meeting_url)
    const status = event.status
    const [highlighted, setHighlighted] = useState(highlight)

    // event_roles only arrive on the detail payload; list cards fall back to the owner
    const eventRoles = (event as EventWithJoinStatus & {event_roles?: EventRole[]}).event_roles
    const customHost = eventRoles?.find(r => r.role === 'custom_host')
    const groupHost = eventRoles?.find(r => r.role === 'group_host')
    const cohosts = eventRoles?.filter(r => r.role === 'co_host')
    const host = customHost?.display_name || groupHost?.display_name || event.owner?.nickname || event.owner?.name

    // The card goes straight to the event page. It used to intercept the click
    // and open a modal instead, which meant waiting on the event detail, the
    // group detail and the viewer's profile before anything appeared — three
    // requests to show a preview of the page the link already pointed at. The
    // schedule views still use the popup: there a card is a block in a grid the
    // reader is scanning, and leaving the grid to check one event loses their
    // place. A list has no such geometry to preserve.
    return <Link href={`/event/detail/${event.id}`}
        id={id}
        style={{background: highlighted ? '#fff7e9' : '#fff'}}
        className={`overflow-hidden relative shadow-sm flex rounded-lg p-3 xs:flex-row flex-col flex-nowrap bg-background duration-200 hover:scale-[1.02] ${className} ${highlight ? 'bg-[#f1f1f1]' : ''}`}>
        <DynamicEventCardStarBtn eventId={event.id} starred={event.is_starred} />
        {isManager &&
            <DynamicHighLightEventBtn
                onHighlighted={(highlighted) => {
                    setHighlighted(highlighted)
                }}
                event={event}
                lang={lang}
                className="absolute right-11 top-[18px] z-10"
                compact />
        }
        <div className="flex-1 mr-2 order-2 xs:order-1">
            <div className="flex-row-item-center flex-wrap scale-90 sm:scale-100 origin-top-left">
                {eventProcess === 'past' && <Badge variant='past' className="mr-1">{lang['Past']}</Badge>}
                {event.visibility === 'unlisted' && <Badge variant='private' className="mr-1">{lang['Unlisted']}</Badge>}
                {status === 'pending' && <Badge variant='pending' className="mr-1">{lang['Pending']}</Badge>}
                {status === 'cancelled' && <Badge variant='cancel' className="mr-1">{lang['Cancelled']}</Badge>}

                {eventProcess === 'ongoing' && <Badge variant='ongoing' className="mr-1">{lang['Ongoing']}</Badge>}
                {eventProcess === 'upcoming' && <Badge variant='upcoming' className="mr-1">{lang['Upcoming']}</Badge>}

                {event.is_owner && <Badge variant='hosting' className="mr-1">{lang['Hosting']}</Badge>}
                {event.is_attending && <Badge variant='joining' className="mr-1">{lang['Attended']}</Badge>}

            </div>
            <div className="my-1 flex-row-item-center font-semibold text-sm sm:text-base webkit-box-clamp-2">
                <EventKindLabel kind={event.kind} />{title ?? event.title}
            </div>
            <div className="flex-row-item-center flex-wrap! text-xs mt-1 mb-3">
                {
                    event.tags?.filter(tag => !tag.startsWith(':'))
                        .map((tag, i) => {
                            return <div key={i} className="flex-row-item-center mr-2 shrink-0">
                                <i className="w-2 h-2 rounded-full mr-1" style={{ background: getLabelColor(tag) }} />
                                <span>{tag}</span>
                            </div>
                        })
                }
            </div>
            <div className="flex flex-col text-xs sm:text-sm my-1">
                {event.track &&
                    <div>
                        <span style={{ color: getLabelColor(event.track.title) }}>{event.track.title}</span>
                    </div>
                }
                <div>{lang['hosted by']} {host}{!!cohosts && !!cohosts.length ? `, ${cohosts.map(c => c.display_name).join(', ')}` : ''}</div>
            </div>
            <div className="min-h-6 flex text-xs sm:text-sm">
                <i className="uil-calendar-alt mr-1 text-sm" />
                <div className="mt-0.5 sm:mt-0"><DynamicFormatEventDuration
                    startDate={event.start_time}
                    endDate={event.end_time}
                    tz={event.timezone}
                    lang={lang} /></div>
            </div>
            {!!event.venue &&
                <div className="h-6 flex-row-item-center text-xs sm:text-sm">
                    <i className="uil-location-point mr-1 text-sm" />
                    <span
                        className="whitespace-nowrap max-w-[160px] overflow-hidden text-ellipsis">{event.venue.name}</span>
                </div>
            }
            {!!event.place?.name && !event.venue &&
                <div className="h-6 flex-row-item-center text-xs sm:text-sm">
                    <i className="uil-location-point mr-1 text-sm" />
                    <span
                        className="whitespace-nowrap max-w-[160px] overflow-hidden text-ellipsis">{event.place?.name}</span>
                </div>
            }
            {!!meetingLink &&
                // Plain text, not a link: the whole card is already an <a> to
                // the event page (nesting an anchor inside it is invalid
                // HTML), and that page is where the real clickable link lives.
                <div className="h-6 flex-row-item-center text-xs sm:text-sm">
                    <i className="uil-link mr-1 text-sm" />
                    <span className="whitespace-nowrap max-w-[160px] overflow-hidden text-ellipsis">
                        {meetingLink.isTencentMeeting
                            ? (meetingLink.meetingCode ? `${lang['Tencent Meeting']} ${meetingLink.meetingCode}` : lang['Tencent Meeting'])
                            : meetingLink.displayText}
                    </span>
                </div>
            }
            {!!(event as any).group &&
                <div className="h-6 flex-row-item-center text-xs sm:text-sm">
                    <i className="uil-users-alt mr-1 text-sm" />
                    <span
                        className="whitespace-nowrap max-w-[160px] overflow-hidden text-ellipsis">
                        {(event as any).group.nickname || (event as any).group.name}</span>
                </div>
            }
            {!!additionalElement &&
                <div className="flex-row-item-center text-xs">
                    {additionalElement}
                </div>}
        </div>
        {
            !!event.image_url ?
                <div className="sm:w-[140px] sm:h-[140px] shrink-0 grow-0 w-[100px] h-[100px] order-1 xs:order-2 xs:mb-0 mb-2">
                    <Img className="w-full h-full object-cover" src={cfImage(event.image_url, { width: 280, height: 280, fit: 'cover' })} alt="" />
                </div>
                : <div className="sm:w-[140px] sm:h-[140px] shrink-0 grow-0 w-[100px] h-[100px] order-1 xs:order-2 xs:mb-0 mb-2">
                    <div className="default-cover w-[452px] h-[452px] sm:scale-[0.309] scale-[0.22]">
                        <div
                            className="webkit-box-clamp-2 font-semibold text-[27px] max-h-[80px] w-[312px] absolute left-[76px] top-[78px]">
                            {event.title}
                        </div>
                        <div className="text-lg absolute font-semibold left-[76px] top-[178px]">
                            {eventCoverTimeStr(event.start_time!, event.timezone!, lang).date}
                            <br />
                            {eventCoverTimeStr(event.start_time!, event.timezone!, lang).time}
                        </div>
                        {!!event.place?.name &&
                            <div className="text-lg absolute font-semibold left-[76px] top-[240px]">
                                {event.place.name}
                            </div>
                        }
                    </div>
                </div>
        }
    </Link>
}
