import {getCurrProfile, getServerSideAuth} from '@/app/actions'
import {redirect} from 'next/navigation'
import {getMyRestrictedEventOrders, getProfileEventList, SolaApiError} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'

export default async function MyEventsAttendedPageData() {
    const currProfile = await getCurrProfile()

    if (!currProfile) {
        redirect('/404')
    }

    const authToken = await getServerSideAuth()
    const [attends, restrictedOrders] = await Promise.all([
        getProfileEventList({params: {name: currProfile.id, list: 'attended', authToken}, clientMode: CLIENT_MODE}),
        authToken
            ? getMyRestrictedEventOrders({params: {authToken}, clientMode: CLIENT_MODE}).catch(error => {
                if (error instanceof SolaApiError && error.status === 404) return []
                throw error
            })
            : Promise.resolve([])
    ])

    return {
        currProfile,
        attends,
        restrictedOrders
    }
}