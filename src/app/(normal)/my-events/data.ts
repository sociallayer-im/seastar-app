import {getCurrProfile, getServerSideAuth} from '@/app/actions'
import {redirect} from 'next/navigation'
import {getProfileEventList, ProfileEventList} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'

// One list; with the token the API marks each event with the viewer's own
// going / starred / hosting state.
export default async function myEventList(list: ProfileEventList) {
    const currProfile = await getCurrProfile()

    if (!currProfile) {
        redirect('/404')
    }

    return getProfileEventList({
        params: {name: currProfile.id, list, authToken: await getServerSideAuth()},
        clientMode: CLIENT_MODE
    })
}
