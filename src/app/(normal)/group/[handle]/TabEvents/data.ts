import {getGroupEventByName} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import {getServerSideAuth} from '@/app/actions'

// Signed in, the API marks each event with the viewer's own going / starred /
// hosting state — no need to fetch the viewer's lists to work it out.
export const GroupEventListData = async function (handle: string) {
    return getGroupEventByName({
        params: {name: handle, authToken: await getServerSideAuth()},
        clientMode: CLIENT_MODE
    })
}
