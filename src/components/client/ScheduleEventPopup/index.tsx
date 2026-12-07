import {
    checkEventPermissionsForProfile,
    checkProcess,
    clientToSignIn, eventCoverTimeStr,
    formatEventDuration,
    genGoogleMapLink,
    getAvatar
} from "@/utils"
import { getLabelColor } from "@/utils/label_color"
import RichTextDisplayer from "@/components/client/RichTextDisplayerClient"
import { Button, buttonVariants } from "@/components/shadcn/Button"
import { Badge } from '@/components/shadcn/Badge'
import { EventDetail, GroupDetail, Participant, Profile } from '@sola/sdk'
import { Dictionary } from '@/lang'
import StarEventBtn from '@/components/client/StarEventBtn'
import AttendEventBtn from '@/components/client/AttendEventBtn'
import { useState } from 'react'
import HighLightEventBtn from '@/components/client/HighLightEventBtn'
import useConfirmDialog from '@/hooks/useConfirmDialog'

export interface ScheduleEventPopupProps {
    event: EventDetail
    lang: Dictionary
    timezone: string
    starred?: boolean
    groupDetail: GroupDetail
    profile?: Profile,
    onHighlighted?: (highlighted: boolean) => void
    // After an RSVP made here, so the schedule can mark the event at once.
    onAttended?: (participant: Participant) => void
    close?: () => void
}

export default function ScheduleEventPopup({ event, timezone, lang, starred, profile, groupDetail, onHighlighted, onAttended, close }: ScheduleEventPopupProps) {
    const { showConfirmDialog } = useConfirmDialog()
    const eventProcess = checkProcess(event.start_time, event.end_time)

    const groupHostRole = event.event_roles?.find(r => r.role === 'group_host')
    const customHostRole = event.event_roles?.find(r => r.role === 'custom_host')
    const host: Solar.ProfileSample = customHostRole ?
        {
            image_url: customHostRole.image_url,
            nickname: customHostRole.display_name,
            name: customHostRole.display_name!,
            id: customHostRole.item_id!
        }
        : groupHostRole ?
            {
                image_url: groupHostRole.image_url,
                nickname: groupHostRole.display_name,
                name: groupHostRole.display_name!,
                id: groupHostRole.item_id!
            }
            : event.owner || (event as any).profile

    const { canAccess, isEventOperator, attended, checkedIn } = checkEventPermissionsForProfile(event!, groupDetail!, profile)
    // Whether a group pass is needed and whether this viewer's passes cover
    // the event come from the API, worked out for the viewer (EventPolicy).
    // This used to send every RSVP in a pass-gated group (muShenzhen) to the
    // detail page, pass or no pass.
    const groupPassDenied = event.group_pass_required === true && event.group_pass_allows_join !== true
    const isClosed = eventProcess === 'past' || ['cancelling', 'cancelled', 'closed', 'archived'].includes(event.status || '')
    const hasTickets = !!event.tickets?.length
    const [attendedEvent, setAttendedEvent] = useState(attended)
    const [waitlisted, setWaitlisted] = useState(event.current_participant?.status === 'waitlisted')
    const [underReview, setUnderReview] = useState(
        event.current_participant?.status === 'pending' && event.current_participant?.payment_status !== 'pending')
    const registered = attendedEvent || waitlisted || underReview || !!checkedIn
    // RSVP right here — unless the event sells tickets or asks for a
    // registration form, both of which live on the detail page.
    const canRsvpHere = canAccess && !groupPassDenied && !!profile && !registered && !isClosed && !hasTickets && !event.form_id
    const rsvpOnDetail = canAccess && !groupPassDenied && !!profile && !registered &&
        (hasTickets ? !['cancelling', 'cancelled', 'closed', 'archived'].includes(event.status || '') : !isClosed && !!event.form_id)

    return <div className="flex flex-col max-h-[90svh] sm:max-w-[725px] max-w-[365px] w-[95vw] shadow-sm bg-(--background) sm:p-9 rounded-lg p-3">
        <div className="flex flex-row flex-nowrap shrink-0">
            <div className="flex-1">
                <div className="text-xs font-semibold sm:my-3 my-2">{formatEventDuration(event.start_time, event.end_time, event.timezone, lang)}</div>
                <div className="flex-row-item-center sm:my-2 my-1">
                    {eventProcess === 'ongoing' && <Badge variant='ongoing'>Ongoing</Badge>}
                    {eventProcess === 'past' && <Badge variant='past'>Past</Badge>}
                    {eventProcess === 'upcoming' && <Badge variant='upcoming'>Upcoming</Badge>}
                </div>
                <div className="sm:text-base text-sm font-semibold sm:my-2 my-1">{event.title}</div>
                {!!event.tags &&
                    <div className="flex flex-row flex-wrap sm:my-2 my-1 sm:text-base text-xs">
                        {event.tags.filter(t => !t.startsWith(':')).map((tag, index) => {
                            return <div key={index} className="flex-row-item-center inline-flex! mr-4">
                                <i className='mr-1 w-2 h-2 shrink-0 rounded-full'
                                    style={{ background: getLabelColor(tag) }}></i>
                                {tag}
                            </div>
                        })}
                    </div>
                }
                {!!host &&
                    <div className="flex-row-item-center text-xs">
                        {event.track &&
                            <div><span style={{ color: getLabelColor(event.track.title) }}>{event.track.title}</span><span className="mx-1">|</span></div>
                        }
                        <img className="mr-1 w-4 h-4 shrink-0 rounded-full" src={getAvatar(host.id, host.image_url)} alt="" />
                        <span className="mr-1">by</span>
                        <span>{host.nickname || host.name}</span>
                    </div>
                }
                {!!event.place?.name && event.place.longitude != null && event.place.latitude != null &&
                    <a target="_blank"
                        className="text-xs flex-row-item-center mt-1 ml-1 hover:underline"
                        href={genGoogleMapLink(event.place.latitude!, event.place.longitude!, (event.place.data as any)?.place_id ?? null)}>
                        <i className="uil-location-point mr-1" />
                        <span className="w-[180px] sm:w-auto overflow-hidden text-ellipsis whitespace-nowrap">{event.place.name}</span>
                    </a>
                }
            </div>
            <div
                className="sm:w-[160px] sm:h-[160px] w-[99px] h-[99px] rounded-sm overflow-hidden grow-0 shrink-0 relative">
                {!!event.image_url
                    ? <img src={event.image_url} className="w-full h-full object-cover" alt="" />
                    : <div className="default-cover w-[452px] h-[452px] sm:scale-[0.356] scale-[0.22]">
                        <div className="font-semibold text-[27px] webkit-box-clamp-2 max-h-[80px] w-[312px] absolute left-[76px] top-[78px]">
                            {event.title}
                        </div>
                        <div className="text-lg absolute font-semibold left-[76px] top-[178px]">
                            {eventCoverTimeStr(event.start_time!, event.timezone!, lang).date}
                            <br />
                            {eventCoverTimeStr(event.start_time!, event.timezone!, lang).time}
                        </div>
                        <div className="text-lg absolute font-semibold left-[76px] top-[240px]">
                            {event.place?.name}
                        </div>
                    </div>
                }
            </div>
        </div>

        <div className="my-3 overflow-y-auto flex-1 min-h-0">
            <RichTextDisplayer markdownStr={event.content || ''} />
        </div>

        {groupPassDenied && !!profile && !registered && !isClosed &&
            <div className="mt-3 px-3 py-2 rounded-md bg-amber-50 border border-amber-200 text-xs sm:text-sm text-amber-900 flex flex-wrap items-center justify-between gap-2 shrink-0">
                <span>{lang['This event requires a group pass valid for its dates.']}</span>
                {!!groupDetail.group_ticket_event_id &&
                    <a href={`/event/detail/${groupDetail.group_ticket_event_id}`} className="font-semibold underline whitespace-nowrap">
                        {lang['Group passes']}
                    </a>
                }
            </div>
        }

        <div className="mt-3 flex sm:flex-row flex-col sm:justify-between w-full shrink-0">
            <div className="sm:order-1 order-2 flex mt-3 justify-center sm:justify-start">
                {isEventOperator &&
                    <a href={`/event/edit/${event.id}`} className={`${buttonVariants({ variant: 'ghost' })} text-primary-foreground font-normal!  gap-1.5!`}>
                        <i className="uil-edit-alt" />
                        {lang['Edit']}
                    </a>
                }

                <StarEventBtn
                    kind={'small'}
                    starred={!!starred}
                    eventId={event.id}
                    label={lang['Star']} />

                {isEventOperator &&
                    <HighLightEventBtn
                        event={event}
                        lang={lang}
                        onHighlighted={onHighlighted}
                        className="" />
                }
            </div>
            <div className="sm:order-2 order-1 flex sm:flex-row flex-col items-center flex-wrap">
                {canRsvpHere &&
                    <AttendEventBtn
                        onAttended={participant => {
                            if (participant.status === 'waitlisted') setWaitlisted(true)
                            else if (participant.status === 'pending') setUnderReview(true)
                            else setAttendedEvent(true)
                            onAttended?.(participant)
                            // Back to the schedule where the click came from;
                            // the button's toast confirms the RSVP.
                            close?.()
                        }}
                        requireApproval={!!event.require_approval}
                        showWaitlist={event.waitlist_enabled && event.registration_full}
                        eventId={event.id}
                        lang={lang}
                        className="sm:mr-3 mt-3 sm:w-auto w-full" />
                }

                {underReview && <a href={`/event/detail/${event.id}`} className="px-3 py-2 text-sm underline">{lang['Under review']}</a>}

                {waitlisted && <a href={`/event/detail/${event.id}`} className="px-3 py-2 text-sm underline">{lang['Waitlisted']}</a>}

                {rsvpOnDetail &&
                    <a href={`/event/detail/${event.id}${hasTickets ? '?tab=tickets' : ''}`}
                        className={`${buttonVariants({ variant: 'special' })} sm:mr-3 mt-3 sm:w-auto w-full`}>
                        {hasTickets ? lang['Buy Tickets'] : lang['Join Event(RSVP)']}
                    </a>
                }

                {!canAccess && !groupPassDenied && !!profile && !!(groupDetail as GroupDetail & {ticket_link?: string | null}).ticket_link && event.status !== 'cancelled' && event.status !== 'closed' &&
                    <Button variant={'special'}
                        className="sm:mr-3 mt-3 sm:w-auto w-full"
                        onClick={() => {
                            close?.()
                            showConfirmDialog({
                                lang,
                                title: '购票或加入社区 / Purchase Ticket or Join',
                                // JSX, not an HTML string: ticket_link is set by
                                // the group's managers and used to be interpolated
                                // straight into an href.
                                content: <>
                                    请购票或申请加入社区 Please purchase a ticket or apply to join the community.
                                    <div className="mt-3">
                                        <a className="text-[#097eff] underline whitespace-nowrap"
                                           href={(groupDetail as GroupDetail & {ticket_link?: string | null}).ticket_link || undefined}
                                           target="_blank" rel="noreferrer">前往购票 / Go to Purchase</a>
                                    </div>
                                </>,
                                type: 'info'
                            })
                        }}>
                        {lang['Join Event(RSVP)']}
                    </Button>
                }

                {!checkedIn && attendedEvent && !underReview && !isEventOperator &&
                    <a className={`${buttonVariants({ variant: 'primary' })} sm:mr-3 mt-3 sm:w-auto w-full`}
                        href={`/event/checkin/${event.id}`}>
                        <span>{lang['Check In']}</span>
                    </a>
                }

                {!profile &&
                    <Button variant={'primary'}
                        className="sm:mr-3 mt-3 sm:w-auto w-full"
                        onClick={() => { clientToSignIn() }}>
                        {lang['Sign In to Attend']}
                    </Button>
                }
                <a href={`/event/detail/${event.id}`}
                    className={`${buttonVariants({ variant: 'normal' })} mt-3 sm:w-auto w-full`}
                    rel="nofollow">{lang['View Details']}</a>
            </div>
        </div>
    </div>
}
