import {redirect} from 'next/navigation'
import {getEventDetailById, getEventEmailRecipients, getGroupDetailById} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import {getCurrProfile, getServerSideAuth, selectLang} from '@/app/actions'
import {analyzeGroupMembershipAndCheckProfilePermissions} from '@/utils'
import EmailAttendeesForm from './EmailAttendeesForm'

/**
 * The organizer writes to the event's registrants — the per-event counterpart
 * of the group's "Email Members" setting. Event owner and group owners/managers
 * only (the API enforces the same rule); co-hosts can edit the event but not
 * mail its attendees.
 */
export default async function EmailAttendeesPage(props: {params: Promise<{eventid: string}>}) {
    const {eventid} = await props.params
    const {lang} = await selectLang()
    const authToken = await getServerSideAuth()
    if (!authToken) redirect(`/event/detail/${eventid}`)

    const [eventDetail, currProfile] = await Promise.all([
        getEventDetailById({params: {eventId: eventid, authToken, includeParticipants: false}, clientMode: CLIENT_MODE}),
        getCurrProfile()
    ])
    if (!eventDetail) redirect('/404')

    const groupDetail = eventDetail.group
        ? await getGroupDetailById({params: {groupId: eventDetail.group.id, authToken}, clientMode: CLIENT_MODE})
        : null
    const isEventCreator = !!currProfile && eventDetail.owner?.id === currProfile.id
    const isManager = !!groupDetail && analyzeGroupMembershipAndCheckProfilePermissions(groupDetail, currProfile).isManager
    if (!isEventCreator && !isManager) redirect(`/event/detail/${eventid}`)

    const counts = await getEventEmailRecipients({params: {eventId: eventid, authToken}, clientMode: CLIENT_MODE})
        .catch(() => null)
    if (!counts) redirect(`/event/detail/${eventid}`)

    return <div className="page-width-md min-h-[calc(100svh-48px)] px-3 pb-12! pt-0">
        <div className="flex-row-item-center py-6 gap-2">
            <a href={`/event/detail/${eventDetail.id}`} aria-label={lang['Back']}
               className="flex-row-item-center h-8 w-8 justify-center rounded-lg bg-gray-200 hover:bg-gray-300 shrink-0">
                <i className="uil-arrow-left text-lg"/>
            </a>
            <div className="min-w-0">
                <div className="font-semibold text-xl">{lang['Email Attendees']}</div>
                <div className="text-sm text-gray-500 truncate">{eventDetail.title}</div>
            </div>
        </div>
        <EmailAttendeesForm eventId={eventDetail.id} counts={counts} lang={lang} senderEmail={currProfile?.email || ''}/>
    </div>
}
