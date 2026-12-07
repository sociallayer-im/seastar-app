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
import { EventDetail, EventForm, GroupDetail, Participant, Profile } from '@sola/sdk'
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
    profile?: Profile
    form?: EventForm | null
    onHighlighted?: (highlighted: boolean) => void
    onAttended?: (eventId: string, participant: Participant) => void
    close?: () => void
}

export default function ScheduleEventPopup({ event, timezone, lang, starred, profile, groupDetail, form, onHighlighted, onAttended, close }: ScheduleEventPopupProps) {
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

    const { canAccess: baseCanAccess, isEventOperator, attended, checkedIn } = checkEventPermissionsForProfile(event!, groupDetail!, profile)
    const isGroupTicketEvent = groupDetail.group_ticket_event_id === event.id
    const groupPassDenied = event.group_pass_required === true && event.group_pass_allows_join !== true
    const canAccess = baseCanAccess || isGroupTicketEvent || event.visibility === 'open_registration'
    const isEventClosed = ['cancelling', 'cancelled', 'closed', 'archived'].includes(event.status || '')
    const isEventOpenForRsvp = eventProcess !== 'past' && !isEventClosed
    const hasTickets = !!event.tickets?.length
    const needsDetailForForm = !!event.form_id && !form

    const [attendedEvent, setAttendedEvent] = useState(attended)
    const [pendingApproval, setPendingApproval] = useState(
        event.current_participant?.status === 'pending' && event.current_participant?.payment_status !== 'pending'
    )
    const [waitlisted, setWaitlisted] = useState(event.current_participant?.status === 'waitlisted')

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

        {groupPassDenied && !!profile && !attendedEvent && !pendingApproval && !waitlisted && !checkedIn && isEventOpenForRsvp &&
            <div className="mt-3 px-3 py-2 rounded-md bg-amber-50 border border-amber-200 text-xs sm:text-sm text-amber-900 flex flex-wrap items-center justify-between gap-2 shrink-0">
                <span>{lang['This event requires a group pass valid for its dates.']}</span>
                <a
                    href={`/event/detail/${groupDetail.group_ticket_event_id || event.id}`}
                    className="font-semibold underline whitespace-nowrap"
                >
                    {lang['Group passes']}
                </a>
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
                {canAccess && !groupPassDenied && !!profile && !attendedEvent && !pendingApproval && !waitlisted && !checkedIn && isEventOpenForRsvp && !hasTickets && !needsDetailForForm &&
                    <AttendEventBtn
                        onAttended={participant => {
                            if (participant.status === 'waitlisted') setWaitlisted(true)
                            else if (participant.status === 'pending') setPendingApproval(true)
                            else setAttendedEvent(true)
                            onAttended?.(event.id, participant)
                            close?.()
                        }}
                        form={form}
                        requireApproval={!!event.require_approval}
                        showWaitlist={event.waitlist_enabled && event.registration_full}
                        eventId={event.id}
                        lang={lang}
                        className="sm:mr-3 mt-3 sm:w-auto w-full" />
                }

                {pendingApproval && <a href={`/event/detail/${event.id}`} className="px-3 py-2 text-sm underline">{lang['Under review']}</a>}

                {waitlisted && <a href={`/event/detail/${event.id}`} className="px-3 py-2 text-sm underline">{lang['Waitlisted']}</a>}

                {canAccess && !groupPassDenied && !!profile && !attendedEvent && !pendingApproval && !waitlisted && !checkedIn &&
                    ((hasTickets && !isEventClosed) || (!hasTickets && needsDetailForForm && isEventOpenForRsvp)) &&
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

                {!checkedIn && attendedEvent && !pendingApproval && !isEventOperator &&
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
