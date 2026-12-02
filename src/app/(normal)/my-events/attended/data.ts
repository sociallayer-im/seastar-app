import {getCurrProfile, getServerSideAuth} from '@/app/actions'
import {redirect} from 'next/navigation'
import {getMyRestrictedEventOrders, getProfileEventByName, SolaApiError} from '@sola/sdk'
import {setEventAttendedStatus} from '@/utils'
import {CLIENT_MODE} from '@/app/config'

export default async function MyEventsAttendedPageData() {
    const currProfile = await getCurrProfile()

    if (!currProfile) {
        redirect('/404')
    }

    const authToken = await getServerSideAuth()
    const [profileEvents, restrictedOrders] = await Promise.all([
        getProfileEventByName({params: {name: currProfile.id, authToken}, clientMode: CLIENT_MODE}),
        authToken
            ? getMyRestrictedEventOrders({params: {authToken}, clientMode: CLIENT_MODE}).catch(error => {
                if (error instanceof SolaApiError && error.status === 404) return []
                throw error
            })
            : Promise.resolve([])
    ])

    const attends = setEventAttendedStatus({
        events: profileEvents.attends,
        currProfileAttends: profileEvents.attends,
        currProfileStarred: profileEvents.starred,
        currProfile
    })

    return {
        currProfile,
        attends,
        restrictedOrders
    }
}