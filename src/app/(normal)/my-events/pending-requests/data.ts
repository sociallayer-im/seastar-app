import {getCurrProfile, getServerSideAuth} from '@/app/actions'
import {redirect} from 'next/navigation'
import {getMyPendingApprovalEvent} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'

export default async function MyEventsPendingRequestPageData(groupId?: string) {
    const currProfile = await getCurrProfile()

    if (!currProfile) {
        redirect('/404')
    }

    // The API marks each event with the viewer's own going / starred state.
    const pendingRequests = await getMyPendingApprovalEvent({
        params: {authToken: (await getServerSideAuth())!, groupId},
        clientMode: CLIENT_MODE
    })

    return {
        currProfile,
        pendingRequests
    }
}
