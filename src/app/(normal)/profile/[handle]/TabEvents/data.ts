import {getProfileEventList, type ProfileEventList} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import {getServerSideAuth} from '@/app/actions'

export const PROFILE_EVENT_LISTS: ProfileEventList[] = ['attended', 'created', 'cohosting', 'star']

export const pickProfileEventList = (value?: string): ProfileEventList =>
    PROFILE_EVENT_LISTS.includes(value as ProfileEventList) ? value as ProfileEventList : 'attended'

/**
 * The one list a profile's Events tab is showing. Signed in, the API marks
 * each event with the viewer's own going / starred / hosting state, so the
 * viewer's lists are not fetched to work that out.
 *
 * `hasStarred` decides whether the Starred tab is offered at all (it is only
 * shown when there is something in it) — one event is enough to know.
 */
export const ProfileEventListData = async function (handle: string, list: ProfileEventList) {
    const authToken = await getServerSideAuth()
    const [events, starredProbe] = await Promise.all([
        getProfileEventList({params: {name: handle, list, authToken}, clientMode: CLIENT_MODE}),
        list === 'star'
            ? Promise.resolve(null)
            : getProfileEventList({params: {name: handle, list: 'star', authToken, limit: 1}, clientMode: CLIENT_MODE})
    ])
    return {
        events,
        hasStarred: list === 'star' ? events.length > 0 : !!starredProbe?.length
    }
}
