import {getCouponByEventId, getEventDetailById, getGroupDetailById} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import {redirect} from 'next/navigation'
import {getCurrProfile, getServerSideAuth} from '@/app/actions'
import {analyzeGroupMembershipAndCheckProfilePermissions, canOperateEvent} from '@/utils'

export interface PromoCodePageParams {
    eventid: string;
}

export interface PromoCodePageProps {
    params: PromoCodePageParams;
}

export default async function PromoCodePageData({params}: PromoCodePageProps) {
    const {eventid} = params
    const authToken = await getServerSideAuth()

    // Signed in, so the detail carries can_edit.
    const eventDetail = await getEventDetailById({
        params: {eventId: eventid, authToken: authToken || undefined, includeParticipants: false},
        clientMode: CLIENT_MODE
    })

    if (!eventDetail) {
       redirect('/404')
    }

    const groupDetail = await getGroupDetailById({
        params: {groupId: eventDetail.group!.id, authToken: authToken || undefined},
        clientMode: CLIENT_MODE
    })

    if (!groupDetail) {
        redirect(`/event/detail/${eventDetail.id}`)
    }

    const currProfile = await getCurrProfile()
    if (!currProfile) {
        redirect(`/event/detail/${eventDetail.id}`)
    }

    const {
        isManager: isGroupManager,
    } = analyzeGroupMembershipAndCheckProfilePermissions(groupDetail, currProfile)

    const isEventOperator = canOperateEvent(eventDetail, isGroupManager, currProfile)

    // Promo codes are ticketing: a speaker may edit the event, not these.
    if (!isEventOperator || eventDetail.can_manage_tickets === false) {
        redirect(`/event/detail/${eventDetail.id}`)
    }

    const coupons = await getCouponByEventId({
        params: {eventId: eventid, authToken: authToken!},
        clientMode: CLIENT_MODE
    })

    return {
        groupDetail,
        currProfile,
        eventDetail,
        coupons
    }
}