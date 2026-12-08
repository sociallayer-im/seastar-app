import {CANONICAL_ORIGIN, WECHAT_PAY_ENABLED} from '@/app/config'
import WechatPayeeSetting from './WechatPayeeSetting'
import EventReviewBanner from '@/components/client/EventReview/EventReviewBanner'
import EventDetailPage, {
    EventDetailPageDataProps,
    EventDetailPageSearchParams
} from "@/app/(normal)/event/detail/[eventid]/data"
import {
    cfImage,
    displayProfileName,
    genGoogleMapLink,
    getAvatar,
    getEventDetailPageTimeStr, normalizeGroupPermission, pickSearchParam, profilePath,
    eventRoleHref,
} from "@/utils"
import { selectLang } from "@/app/actions"
import { Button, buttonVariants } from "@/components/shadcn/Button"
import RichTextDisplayer from '@/components/RichTextDisplayer'
import Img from "@/components/Img"
import MeetingLinkText from '@/components/MeetingLinkText'
import Avatar from '@/components/Avatar'
import AddSingleEventToCalendarApp from '@/components/client/AddSingleEventToCalendarAppBtn'
import EventFeedbackBtn from '@/components/EventFeedbackBtn'
import AttendEventBtn from '@/components/client/AttendEventBtn'
import { Badge } from '@/components/shadcn/Badge'
import SignInPanel from '@/components/SignInPanel'
import RecurringListBtn from '@/app/(normal)/event/detail/[eventid]/RecurringListBtn'
import GoogleMap from '@/components/client/Map'
import ClickToCopy from '@/components/client/ClickToCopy'
import removeMarkdown from '@/utils/remove_markdown'
import {groupPassDates} from "@/utils/groupPasses"
import GrantGroupPasses from "./GrantGroupPasses"
import ManagePrivateTrackPasses from "./ManagePrivateTrackPasses"
import TicketList from '@/app/(normal)/event/detail/[eventid]/TicketList'
import MyTicketList from '@/app/(normal)/event/detail/[eventid]/MyTicketList'
import PaymentReturn from '@/app/(normal)/event/detail/[eventid]/PaymentReturn'
import JoinTicketEventBtn from '@/app/(normal)/event/detail/[eventid]/JoinTicketEventBtn'
import CommentPanel from '@/components/client/CommentPanel'
import { cache, type ReactNode } from 'react'
import { redirect } from 'next/navigation'
import EventParticipantTab from '@/app/(normal)/event/detail/[eventid]/EventParticipantTab'
import EventTabs from '@/app/(normal)/event/detail/[eventid]/EventTabs'
import VenueDetailBtn from '@/components/client/VenueDetailBtn'
import { getLabelColor } from '@/utils/label_color'
import EventKindLabel from "@/components/EventKind"
import CancelRegistrationBtn from '@/components/client/CancelRegistrationBtn'
import SelfServiceTicketCancellation from '@/components/client/SelfServiceTicketCancellation'
import MyApplicationBtn from '@/components/client/MyApplicationBtn'

import DynamicEventCardStarBtn from '@/components/client/StarEventBtnClientOnly'
import DefaultEventCover from '@/app/(normal)/event/DefaultEventCover'
import EventBackBtn from './EventBackBtn'

const cachedEventDetailPage = cache(EventDetailPage)

export async function generateMetadata(
    props: {
        params: Promise<EventDetailPageDataProps>,
        searchParams: Promise<EventDetailPageSearchParams>
    }
) {
    const searchParams = await props.searchParams

    const {
        tab
    } = searchParams

    const params = await props.params

    const {
        eventid
    } = params

    const { eventDetail } = await cachedEventDetailPage(eventid, pickSearchParam(tab))

    const description = removeMarkdown(eventDetail.content || '').slice(0, 200)
    return {
        title: `${eventDetail.title} | ${process.env.NEXT_PUBLIC_APP_TITLE || "Social Layer"}`,
        openGraph: {
            title: `${eventDetail.title} | ${process.env.NEXT_PUBLIC_APP_TITLE || "Social Layer"}`,
            description: description,
            type: 'website',
            url: `${CANONICAL_ORIGIN}/event/detail/${eventDetail.id}`,
            images: eventDetail.image_url || '/images/facaster_default_cover.png',
        }
    }
}

export default async function EventDetail(
    props: {
        params: Promise<EventDetailPageDataProps>,
        searchParams: Promise<EventDetailPageSearchParams & { payment?: string | string[] }>
    }
) {
    const searchParams = await props.searchParams

    const {
        tab: _tab,
        payment
    } = searchParams

    const params = await props.params

    const {
        eventid
    } = params

    // History was a tab here until it moved to its own page; keep old links working.
    if (pickSearchParam(_tab) === 'history') redirect(`/event/detail/${eventid}/history`)

    const paymentReturn = pickSearchParam(payment)
    const {
        eventDetail,
        groupDetail,
        currProfile,
        groupHost,
        customHost,
        owner,
        tab,
        isEventCreator,
        isEventOperator,
        isGroupOwner,
        isGroupManager,
        canGrantGroupPasses,
        canAccess,
        currProfileAttended,
        currProfilePending,
        currProfileWaitlisted,
        currProfilePaymentPending,
        currProfileParticipant,
        pendingOrders,
        cancellableOrders,
        hasConfirmedEventTicket,
        currProfileCheckedIn,
        isTicketEvent,
        groupPassDenied,
        isGroupTicketEvent,
        eventProcess,
        isEventClosed,
        showParticipants,
        avNeeds,
        externalCatering,
        seatingStyle,
        recurring,
        ticketsPurchased,
        currProfileStarred,
        enableGoogleMap,
        canPublishEvent,
        canViewAllSubmissions,
        form
    } = await cachedEventDetailPage(eventid, pickSearchParam(_tab))
    const { lang } = await selectLang()
    const tickets = eventDetail.tickets ?? []
    const hasTicketsRequiringApproval = tickets.some(ticket => ticket.need_approval)
    const registrationRequiresApproval = !!eventDetail.require_approval ||
        (hasTicketsRequiringApproval && tickets.every(ticket => ticket.need_approval))

    // Geo/address now live on the event's place (soon PlaceBlueprint).
    let locationInfo: {
        location: string | null
        formatted_address: string | null
        geo_lat: number | null
        geo_lng: number | null
    } = {
        location: '',
        formatted_address: null,
        geo_lat: null,
        geo_lng: null,
    }

    if (!!eventDetail.venue) {
        locationInfo = {
            location: eventDetail.venue.name,
            formatted_address: eventDetail.place?.address || null,
            geo_lat: eventDetail.place?.latitude || null,
            geo_lng: eventDetail.place?.longitude || null
        }
    } else if (!!eventDetail.place) {
        locationInfo = {
            location: eventDetail.place.name,
            formatted_address: eventDetail.place.address,
            geo_lat: eventDetail.place.latitude,
            geo_lng: eventDetail.place.longitude
        }
    }

    return <div className="page-width pt-4! pb-12!">
        {eventDetail.status === 'pending' && (isEventOperator || isGroupManager || isGroupOwner) &&
            <EventReviewBanner lang={lang} eventId={eventDetail.id} title={eventDetail.title}
                               groupName={displayProfileName(groupDetail)}
                               venueName={eventDetail.venue?.name}
                               submitter={displayProfileName(eventDetail.owner)}
                               reasons={eventDetail.review_reasons}
                               canReview={isGroupManager || isGroupOwner}/>}
        <div className="flex flex-row items-center justify-between sm:mb-8 mb-4">
            <div className="flex-row-item-center gap-2 min-w-0">
                <EventBackBtn eventId={eventDetail.id} groupHandle={groupDetail.name} label={lang['Back']} />
                <a href={`/event/${groupDetail.name}`} className="flex-row-item-center min-w-0 hover:underline">
                    <Avatar size={24} profile={groupDetail} className="mr-1 shrink-0" />
                    <span
                        className="font-semibold font-sm overflow-hidden text-ellipsis whitespace-nowrap max-w-[120px] sm:max-w-max">
                        {displayProfileName(groupDetail)}
                    </span>
                </a>
            </div>

            <div className="flex-row-item-center">
                {!!eventDetail.tickets?.length && isEventOperator && eventDetail.can_manage_tickets !== false &&
                    <a href={`/event/detail/${eventDetail.id}/promo-code`}
                        className="cursor-pointer hover:bg-gray-300 flex-row-item-center ml-2 h-8 font-semibold text-base bg-gray-200 rounded-lg px-2">
                        <i className="uil-ticket text-lg" />
                        <span className="sm:inline hidden ml-1 ">{lang['Promo Code']}</span>
                    </a>
                }
                {/* Its own page, not a tab: few organizers need it, and a tab
                    sat in the bar everyone uses. The API only sends
                    activity_history_categories to viewers allowed to read it. */}
                {!!eventDetail.activity_history_categories?.length &&
                    <a href={`/event/detail/${eventDetail.id}/history`}
                        title={lang['Activity history']}
                        className="cursor-pointer hover:bg-gray-300 flex-row-item-center ml-2 h-8 font-semibold text-base bg-gray-200 rounded-lg px-2">
                        <i className="uil-clock-three" />
                        <span className="sm:inline hidden ml-1 ">{lang['Activity history']}</span>
                    </a>}
                {isEventOperator &&
                    <a href={`/event/edit/${eventDetail.id}`}
                        className="cursor-pointer hover:bg-gray-300 flex-row-item-center ml-2 h-8 font-semibold text-base bg-gray-200 rounded-lg px-2">
                        <i className="uil-edit-alt" />
                        <span className="sm:inline hidden ml-1 ">{lang['Edit']}</span>
                    </a>}
                <DynamicEventCardStarBtn
                    label={lang['Star']}
                    eventId={eventDetail.id}
                    starred={currProfileStarred}
                    kind={'normal'} />
                <a href={`/event/share/${eventDetail.id}`}
                    className="cursor-pointer hover:bg-gray-300 flex-row-item-center ml-2 h-8 font-semibold text-base bg-gray-200 rounded-lg px-2">
                    <i className="uil-external-link-alt " />
                    <span className="sm:inline hidden ml-1 ">{lang['Share']}</span>
                </a>
            </div>
        </div>

        <div className="flex flex-col sm:flex-row">
            <div className="min-w-[324px] sm:max-w-[324px] mb-8 order-1 sm:order-2 sm:mb-0">
                {
                    !!eventDetail.image_url
                        ? <img className="max-w-[450px] w-full mx-auto"
                            src={cfImage(eventDetail.image_url, { width: 900, format: 'auto', quality: 85 })} alt="" />
                        :
                        <div className="w-[324px] h-[324px] overflow-hidden mx-auto">
                            <DefaultEventCover title={eventDetail.title}
                                startTime={eventDetail.start_time!} timezone={eventDetail.timezone!}
                                location={eventDetail.place?.name} scale={0.716814} lang={lang}/>
                        </div>
                }

                {currProfile ?
                    <div className="border-gray-200 border rounded-lg p-4 mt-6">
                        <div className="flex-row-item-center text-sm">
                            <Avatar profile={currProfile!} size={24} className="mr-1" />
                            <span>{displayProfileName(currProfile!)}</span>
                        </div>

                        {currProfileAttended &&
                            <div className="my-2">{lang['You have registered for the event.']}</div>}
                        {/* The API only includes image_note for the organizer
                            and settled attendees, so presence == permission —
                            no client-side gating to get wrong. */}
                        {currProfileAttended && !!eventDetail.image_note &&
                            <div className="my-2">
                                <div className="text-xs text-gray-500 mb-1">{lang['Event Note']}</div>
                                <Img src={eventDetail.image_note} width={480} height={480}
                                    alt="" className="w-full max-w-[240px] h-auto rounded-lg" />
                            </div>}
                        {currProfilePending &&
                            <div className="my-2">{lang['Your registration is under review.']}</div>}
                        {!currProfileAttended && !currProfilePending && !currProfileWaitlisted && canAccess &&
                            <div className="my-2">{lang['Welcome! To join the event, please register below.']}</div>}
                        {/* canAccess is false for two unrelated reasons — the
                            group's join scope, or the event being closed or
                            cancelled. Saying "only for managers" about a closed
                            event that anyone could have joined is just wrong. */}
                        {groupPassDenied &&
                            <div className="my-2">
                                {lang['This event requires a group pass valid for its dates.']}
                                {!!groupDetail.group_ticket_event_id &&
                                    <a className="underline block mt-1" href={`/event/detail/${groupDetail.group_ticket_event_id}`}>
                                        {lang['Group passes']}
                                    </a>}
                            </div>}
                        {!canAccess && !groupPassDenied && (normalizeGroupPermission(groupDetail.can_join_event) === 'everyone'
                            ? <div className="my-2">{lang['Closed']}</div>
                            : <div className="my-2">{lang['This event is only for {}']
                                .replace('{}', normalizeGroupPermission(groupDetail.can_join_event) === 'member'
                                    ? lang['members'] : lang['managers'])}</div>)}

                        <div className="flex-row-item-center">
                            <AddSingleEventToCalendarApp
                                event={eventDetail}
                                lang={lang}
                                className="text-xs flex-1" />
                            <EventFeedbackBtn eventId={eventDetail.id}
                                lang={lang}
                                className="text-xs flex-1 ml-2" />
                        </div>

                        {!isTicketEvent && !currProfileAttended && !currProfilePending && !currProfileWaitlisted && canAccess &&
                            <div className="flex-row-item-center mt-2">
                                <AttendEventBtn eventId={eventDetail.id} lang={lang}
                                    form={form}
                                    requireApproval={!!eventDetail.require_approval}
                                    showWaitlist={eventDetail.waitlist_enabled && eventDetail.registration_full}
                                    className="text-xs flex-1" />
                            </div>
                        }

                        {/* Applied, not decided: the button's job is to say so,
                            not to offer a second application — but the
                            applicant must be able to back out, or "under
                            review" is a state they can never leave. */}
                        {currProfilePending &&
                            <div className="flex-row-item-center mt-2 gap-2">
                                <Button disabled={true} variant={'secondary'} className="text-xs flex-1">
                                    {lang['Under review']}
                                </Button>
                                {!!currProfileParticipant &&
                                    <CancelRegistrationBtn
                                        lang={lang}
                                        kind="application"
                                        eventId={eventDetail.id}
                                        participantId={currProfileParticipant.id}
                                        className="text-xs flex-1"/>
                                }
                            </div>
                        }

                        {currProfileWaitlisted && currProfileParticipant && <>
                            <p className="my-2 text-sm">{lang['You are on the waitlist. We will notify you if a spot opens.']}</p>
                            <CancelRegistrationBtn lang={lang} kind="waitlist" eventId={eventDetail.id}
                                participantId={currProfileParticipant.id} className="mt-2 w-full text-xs"/>
                        </>}

                        {currProfileAttended && !!currProfileParticipant && !hasConfirmedEventTicket &&
                            <div className="flex-row-item-center mt-2">
                                <CancelRegistrationBtn lang={lang} kind="participation"
                                    eventId={eventDetail.id} participantId={currProfileParticipant.id}
                                    className="text-xs flex-1" />
                            </div>
                        }

                        {cancellableOrders.map(order =>
                            <SelfServiceTicketCancellation key={order.id} order={order} lang={lang}
                                title={eventDetail.tickets?.find(ticket => ticket.id === order.ticket_id)?.title || lang['Tickets']}/>
                        )}

                        {/* Reaching your own answers used to mean finding
                            yourself in the participants tab — which a ticketed
                            event hides from everyone but the organizer, so on
                            exactly the events people pay to apply to there was
                            no way in at all. Editable while under review;
                            read-only once the organizer has decided on them. */}
                        {!!form && !!currProfileParticipant &&
                            (currProfilePending || currProfileAttended || currProfileWaitlisted) &&
                            <div className="flex-row-item-center mt-2">
                                <MyApplicationBtn
                                    eventId={eventDetail.id}
                                    lang={lang}
                                    editable={currProfilePending}
                                    className="text-xs flex-1"/>
                            </div>
                        }

                        {isTicketEvent && (isGroupTicketEvent || (!currProfileAttended && !currProfilePending && !currProfileWaitlisted)) && canAccess && !pendingOrders.length && !currProfilePaymentPending &&
                            <div className="flex-row-item-center mt-2">
                                <JoinTicketEventBtn
                                    eventDetail={eventDetail}
                                    lang={lang}
                                    currProfile={currProfile}
                                    form={form}
                                    className="text-xs flex-1" />
                            </div>
                        }

                        {/* An order is already in flight — finishing it is the
                            action, not starting another. Abandoning it is the
                            other legitimate action: without it the buyer is
                            stuck here until the sweeper expires the order,
                            because the API refuses a second one for the same
                            ticket. */}
                        {isTicketEvent && (!!pendingOrders.length || (!currProfileAttended && currProfilePaymentPending)) &&
                            <div className="mt-2">
                                <div className="text-xs text-blue-700 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2">
                                    {lang[['cancelling', 'cancelled'].includes(eventDetail.status || '') ? 'Cancellation payment notice' : 'Order awaiting payment']}
                                </div>
                                {!!pendingOrders.length &&
                                    <a className={buttonVariants({variant: 'secondary'})}
                                       href={`/event/detail/${eventDetail.id}?tab=tickets`}>
                                        {lang['View unpaid orders']}
                                    </a>}
                            </div>
                        }

                        {isEventOperator &&
                            <div className="flex-row-item-center mt-2">
                                <a className={`${buttonVariants({ variant: 'secondary' })} text-xs flex-1`}
                                    href={`/event/checkin-for-participants/${eventDetail.id}`}>
                                    <span>{lang['Check-In For Participants']}</span>
                                </a>
                            </div>
                        }

                        {/* Same audience as the API's email_attendees? rule:
                            the event's owner and the group's owners/managers. */}
                        {(isEventCreator || isGroupManager || isGroupOwner) &&
                            <div className="flex-row-item-center mt-2">
                                <a className={`${buttonVariants({ variant: 'secondary' })} text-xs flex-1`}
                                    href={`/event/detail/${eventDetail.id}/email-attendees`}>
                                    <i className="uil-envelope text-base" />
                                    <span>{lang['Email Attendees']}</span>
                                </a>
                            </div>
                        }

                        {WECHAT_PAY_ENABLED && (isGroupManager || isGroupOwner) && !isEventCreator && !!eventDetail.owner &&
                            <WechatPayeeSetting eventId={eventDetail.id} lang={lang}
                                initial={eventDetail.wechat_payee === 'owner' ? 'owner' : 'group'}
                                ownerName={displayProfileName(eventDetail.owner)}/>
                        }
                        {WECHAT_PAY_ENABLED && isEventCreator && eventDetail.wechat_payee === 'owner' && !!currProfile &&
                            <div className="mt-3 text-xs text-gray-500">
                                {lang['WeChat payee is you']}{' '}
                                <a className="text-blue-600" href={`${profilePath(currProfile)}/edit/withdrawals`}>
                                    {lang['WeChat Pay Withdrawals']}
                                </a>
                            </div>
                        }

                        {!currProfileCheckedIn && currProfileAttended && !isEventOperator &&
                            <div className="flex-row-item-center mt-2">
                                <a className={`${buttonVariants({ variant: 'primary' })} text-xs flex-1`}
                                    href={`/event/checkin/${eventDetail.id}`}>
                                    <span>{lang['Check In']}</span>
                                </a>
                            </div>
                        }

                        {currProfileCheckedIn &&
                            <div className="flex-row-item-center mt-2">
                                <Button disabled={true} variant={'secondary'}
                                    className="text-xs flex-1">
                                    {lang['Checked']}
                                </Button>
                            </div>
                        }

                        {(paymentReturn === 'success' || paymentReturn === 'cancelled') && !!currProfile &&
                            <div className="mt-3">
                                <PaymentReturn
                                    lang={lang}
                                    eventId={eventDetail.id}
                                    profileName={currProfile.name}
                                    result={paymentReturn}/>
                            </div>
                        }

                        {isGroupTicketEvent && canGrantGroupPasses &&
                            tickets.some(ticket => ticket.ticket_type === 'group') &&
                            <>
                                <GrantGroupPasses groupId={groupDetail.id} lang={lang}
                                    tickets={tickets.filter(ticket => ticket.ticket_type === 'group')} />
                                <ManagePrivateTrackPasses groupId={groupDetail.id} lang={lang}
                                    tickets={tickets.filter(ticket => ticket.ticket_type === 'group')}
                                    tracks={groupDetail.tracks.filter(track => track.is_private)} />
                            </>}

                        {!!eventDetail.current_group_passes?.length &&
                            <section className="mt-3">
                                <h2 className="text-sm font-semibold">{lang['My group passes']}</h2>
                                <ul className="mt-2 space-y-2">
                                    {eventDetail.current_group_passes.map(pass =>
                                        <li key={pass.id} className="rounded-lg border border-gray-200 p-2 text-sm">
                                            <div>{pass.title}</div>
                                            <div className="text-xs text-gray-500">{groupPassDates(pass, lang)}</div>
                                        </li>
                                    )}
                                </ul>
                            </section>}
                        {!isGroupTicketEvent && !!ticketsPurchased.length &&
                            <div className="mt-3">
                                <MyTicketList tickets={ticketsPurchased} lang={lang} />
                            </div>
                        }

                        {canPublishEvent &&
                            <div className="flex-row-item-center mt-2">
                                <a href={`/event/${groupDetail.name}/create`}
                                    className={`${buttonVariants({ variant: 'secondary' })} text-xs flex-1`}>
                                    <i className="uil-plus mr-1" />
                                    <span>{lang['Create Event']}</span>
                                </a>
                            </div>
                        }
                    </div>
                    : <SignInPanel lang={lang} />
                }

                {/* Outside the signed-in card on purpose: an organizer who
                    published the answers meant them to be public, and a visitor
                    who has not signed in is exactly who that is for. Without
                    this the responses page was reachable only by knowing its
                    URL, which makes the setting one with no visible effect. */}
                {!!form?.public_submissions && !!form.slug &&
                    <div className="flex-row-item-center mt-3">
                        <a className={`${buttonVariants({ variant: 'secondary' })} text-xs flex-1`}
                            href={`/forms/${form.slug}/responses`}>
                            <span>{lang['View responses']}</span>
                        </a>
                    </div>
                }
            </div>

            <div className="flex-1 sm:mr-9 order-2 sm:order-1">
                <div className="text-4xl font-semibold w-full">
                    <EventKindLabel kind={eventDetail.kind} />{eventDetail.title}
                </div>

                {eventDetail.track && <div className="flex-row-item-center gap-1.5 text-lg mt-1"
                    style={{ color: getLabelColor(eventDetail.track.title) }}>
                    {eventDetail.track.title}
                </div>}


                <div className="flex-row-item-center my-3 gap-3 overflow-auto flex-wrap!">
                    {/* This event's tickets grant group membership. Derived from
                        the group's pointer, the single source of truth. */}
                    {groupDetail.group_ticket_event_id === eventDetail.id &&
                        <Badge variant='hosting' className="mr-1"
                            title={lang['Group ticket event intro']}>
                            {lang['Group ticket event']}
                        </Badge>}
                    {eventProcess === 'past' && <Badge variant='past' className="mr-1">{lang['Past']}</Badge>}
                    {eventDetail.visibility === 'unlisted' &&
                        <Badge variant='private' className="mr-1">{lang['Unlisted']}</Badge>}
                    {eventDetail.status === 'pending' &&
                        <Badge variant='pending' className="mr-1">{lang['Pending']}</Badge>}
                    {eventDetail.status === 'cancelling' &&
                        <Badge variant="pending" className="mr-1">{lang['Cancellation in progress']}</Badge>}
                    {eventDetail.status === 'cancelled' &&
                        <Badge variant='cancel' className="mr-1">{lang['Cancelled']}</Badge>}
                    {isEventClosed && <Badge variant='cancel' className="mr-1">Closed</Badge>}

                    {eventProcess === 'ongoing' && <Badge variant='ongoing' className="mr-1">{lang['Ongoing']}</Badge>}
                    {eventProcess === 'upcoming' &&
                        <Badge variant='upcoming' className="mr-1">{lang['Upcoming']}</Badge>}
                    {registrationRequiresApproval &&
                        <Badge variant='pending' className="mr-1">{lang['Registration requires approval']}</Badge>}
                    {!registrationRequiresApproval && hasTicketsRequiringApproval &&
                        <Badge variant='pending' className="mr-1">{lang['Some ticket types require approval']}</Badge>}


                    {isEventCreator && <Badge variant='hosting' className="mr-1">{lang['Hosting']}</Badge>}
                    {currProfileAttended && <Badge variant='joining' className="mr-1">{lang['Attended']}</Badge>}
                    {currProfileWaitlisted && <Badge variant='pending' className="mr-1">{lang['Waitlisted']}</Badge>}
                    {currProfilePending && <Badge variant='pending' className="mr-1">{lang['Under review']}</Badge>}


                    {
                        eventDetail.tags?.map(tag => {
                            const color = getLabelColor(tag)

                            return <div key={tag} className="flex-row-item-center gap-1.5 text-sm">
                                <i className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
                                <div>{tag}</div>
                            </div>
                        })
                    }
                </div>


                <div className="my-4 border-t border-b border-gray-300">
                    <div className="hide-scroll whitespace-nowrap overflow-auto max-w-[640px]">
                        {!!customHost ?
                            <RoleChip key={customHost.id}
                                href={eventRoleHref(customHost)}
                                avatar={<RoleAvatar itemId={customHost.item_id} imageUrl={customHost.image_url}/>}
                                name={customHost.display_name}
                                label={lang['Host']}/>
                            : !!groupHost ?
                                <RoleChip
                                    href={groupHost.item_id ? `/group/${groupHost.item_id}` : undefined}
                                    avatar={<RoleAvatar itemId={groupHost.item_id} imageUrl={groupHost.image_url}/>}
                                    name={groupHost.display_name}
                                    label={lang['Host']}/>
                                : <RoleChip
                                    href={profilePath(owner)}
                                    avatar={<Avatar profile={owner} size={44} className="mr-2" />}
                                    name={displayProfileName(owner)}
                                    label={lang['Host']}/>
                        }

                        {
                            eventDetail.event_roles?.filter(role => role.role === 'co_host').map(role =>
                                <RoleChip key={role.id}
                                    href={eventRoleHref(role)}
                                    avatar={<RoleAvatar itemId={role.item_id} imageUrl={role.image_url}/>}
                                    name={role.display_name}
                                    label={lang['Co-Host']}/>
                            )
                        }
                    </div>

                    {([['speaker', lang['Speaker']], ['judge', lang['Judge']]] as const).map(([roleName, label]) =>
                        <div key={roleName} className="hide-scroll whitespace-nowrap overflow-auto max-w-[640px]">
                            {
                                eventDetail.event_roles?.filter(role => role.role === roleName).map(role =>
                                    <RoleChip key={role.id}
                                        href={eventRoleHref(role)}
                                        avatar={<RoleAvatar itemId={role.item_id} imageUrl={role.image_url}/>}
                                        name={role.display_name}
                                        label={label}/>
                                )
                            }
                        </div>
                    )}
                </div>

                <div>
                    <div className="flex-row-item-center my-4">
                        <div
                            className="mr-2 w-9 h-9 flex flex-row items-center justify-center border border-gray-300 rounded-lg">
                            <i className="uil-calendar-alt text-base"></i>
                        </div>
                        <div>
                            <div className="font-semibold text-base">{getEventDetailPageTimeStr(eventDetail, lang).date}</div>
                            <div className="text-gray-400 text-base">{getEventDetailPageTimeStr(eventDetail, lang).time}</div>
                            {!!recurring &&
                                <RecurringListBtn lang={lang} recurring={recurring} currEventId={eventDetail.id} />
                            }
                        </div>
                    </div>
                    {!!locationInfo.location &&
                        <>
                            <div className="flex-row-item-center my-4">
                                <div
                                    className="mr-2 shrink-0 w-9 h-9 flex flex-row items-center justify-center border border-gray-300 rounded-lg">
                                    <i className="uil-location-point text-base"></i>
                                </div>
                                <div>
                                    <div className="font-semibold text-base">{locationInfo.location}</div>
                                    {locationInfo.formatted_address &&
                                        <div className="text-gray-400 text-base">
                                            {locationInfo.formatted_address}
                                        </div>
                                    }
                                </div>
                            </div>
                        </>
                    }
                    {!!locationInfo.geo_lat && !!locationInfo.geo_lng &&
                        <div className="ml-11 -mt-4">
                            <div className="flex-row-item-center mb-2">
                                <a className="text-xs text-blue-400 cursor-pointer mr-3"
                                    target={'_blank'}
                                    href={genGoogleMapLink(locationInfo.geo_lat!, locationInfo.geo_lng!, eventDetail.place?.data?.place_id)}>{lang['View map']}</a>

                                {!!locationInfo.formatted_address &&
                                    <ClickToCopy text={locationInfo.formatted_address}
                                        className={'text-xs text-blue-400 cursor-pointer mr-3'}>
                                        {lang['Copy Address']}
                                    </ClickToCopy>
                                }

                                {!!eventDetail.venue &&
                                    <VenueDetailBtn
                                        lang={lang}
                                        groupHandle={groupDetail.name}
                                        venueId={eventDetail.venue.id}
                                        className="text-xs text-blue-400 cursor-pointer mr-3"
                                        label={lang['Venue Detail']} />
                                }
                            </div>
                            {enableGoogleMap &&
                                <GoogleMap
                                    style={{ height: '160px', width: '100%' }}
                                    center={{
                                        lng: locationInfo.geo_lng,
                                        lat: locationInfo.geo_lat
                                    }}
                                    markers={[{
                                        title: eventDetail.title,
                                        position: {
                                            lng: locationInfo.geo_lng,
                                            lat: locationInfo.geo_lat
                                        }
                                    }]} />
                            }
                        </div>
                    }

                    {!!eventDetail.meeting_url &&
                        <div className="flex-row-item-center my-4">
                            <div
                                className="mr-2 w-9 h-9 flex flex-row items-center justify-center border border-gray-300 rounded-lg">
                                <i className="uil-link text-base"></i>
                            </div>
                            <div>
                                <div className="font-semibold text-base">{lang['Online Meeting']}</div>
                                <MeetingLinkText meetingUrl={eventDetail.meeting_url} lang={lang}
                                    className="text-gray-400 text-base hover:text-blue-400"/>
                            </div>
                        </div>
                    }

                </div>

                {/* The panels are built here, on the server, and switched in the
                    browser — see EventTabs. `data.ts` never branched on `tab`,
                    so all three panels' data is fetched for every request
                    anyway; navigating between them was re-fetching it. */}
                <EventTabs
                    initialTab={tab}
                    tabs={[
                        {
                            key: 'content',
                            label: lang['Content'],
                            panel: <div>
                                {isEventOperator && ([
                                    [lang['Seating Arrangement Style'], seatingStyle],
                                    [lang['AV Needed'], avNeeds],
                                    ['External Catering', externalCatering]
                                ] as const).map(([title, items]) => !!items?.length &&
                                    <div key={title} className="my-3 text-sm bg-gray-100 p-3 rounded-lg">
                                        <div className="font-semibold">{title}</div>
                                        <div>{items.join(', ')}</div>
                                    </div>
                                )}

                                <div className="editor-wrapper display my-3">
                                    <RichTextDisplayer markdownStr={eventDetail.content || ''} />
                                </div>

                                <div>
                                    <div className="font-semibold">{lang['Comments']}</div>
                                    <div className="py-4">
                                        <CommentPanel lang={lang}
                                            currProfile={currProfile}
                                            itemType={'Event'}
                                            commentType={'comment'}
                                            itemId={eventDetail.id} />
                                    </div>
                                </div>
                            </div>
                        },
                        ...(isTicketEvent ? [{
                            key: 'tickets' as const,
                            label: lang['Tickets'],
                            count: eventDetail.tickets?.length,
                            panel: <TicketList
                                eventDetail={eventDetail}
                                lang={lang}
                                currProfile={currProfile}
                                attended={!isGroupTicketEvent && (currProfileAttended || currProfilePending)}
                                paymentPending={currProfilePaymentPending}
                                pendingOrders={pendingOrders}
                                groupPassDenied={groupPassDenied}
                                form={form}
                                isGroupTicketEvent={isGroupTicketEvent} />
                        }] : []),
                        ...(showParticipants ? [{
                            key: 'participants' as const,
                            label: lang['Participants'],
                            // The backend's own counter, because the attendee
                            // array is no longer downloaded to be counted.
                            count: eventDetail.participant_count || undefined,
                            panel: <EventParticipantTab
                                lang={lang}
                                eventDetail={eventDetail}
                                currProfile={currProfile}
                                isEventOperator={isEventOperator}
                                canViewAllSubmissions={canViewAllSubmissions}
                            />
                        }] : [])
                    ]}
                />
            </div>
        </div>
    </div>
}

function RoleAvatar({itemId, imageUrl}: { itemId?: string | number | null, imageUrl?: string | null }) {
    return <img className="w-11 h-11 rounded-full mr-2"
        src={cfImage(getAvatar(itemId, imageUrl), { width: 48, height: 48, fit: 'cover' })} alt="" />
}

function RoleChip({href, avatar, name, label}: {
    href?: string, avatar: ReactNode, name: ReactNode, label: string
}) {
    return <a className="my-3 shrink-0 grow-0 inline-flex flex-row items-center mr-6 overflow-auto" href={href}>
        {avatar}
        <div>
            <div className="font-semibold text-sm text-nowrap">{name}</div>
            <div className="text-xs text-gray-400">{label}</div>
        </div>
    </a>
}
