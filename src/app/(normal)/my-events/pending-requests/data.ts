import {getCurrProfile, getServerSideAuth} from '@/app/actions'
import {redirect} from 'next/navigation'
import {ProfileEventListData} from '@/app/(normal)/profile/[handle]/TabEvents/data'
import {getMyPendingApprovalEvent, getProfileEventByName} from '@sola/sdk'
import {setEventAttendedStatus} from '@/utils'
import {CLIENT_MODE} from '@/app/config'

export default async function MyEventsPendingRequestPageData(groupId?: string) {
    const currProfile = await getCurrProfile()

    if (!currProfile) {
        redirect('/404')
    }

    const profileEvents = await getProfileEventByName({
        params: {name: currProfile.id, authToken: await getServerSideAuth()},
        clientMode: CLIENT_MODE
    })
    const pendingRequestEvents = await getMyPendingApprovalEvent({
        params: {authToken: (await getServerSideAuth())!, groupId},
        clientMode: CLIENT_MODE
    })

    const pendingRequests = setEventAttendedStatus({
        events: pendingRequestEvents,
        currProfileAttends: profileEvents.attends,
        currProfileStarred: profileEvents.starred,
        currProfile
    })

    return {
        currProfile,
        pendingRequests
    }
}