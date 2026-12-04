import {BadgeClass, EventWithJoinStatus, Group, Profile, search} from '@sola/sdk'
import {pickSearchParam} from '@/utils'
import {CLIENT_MODE} from '@/app/config'
import {getServerSideAuth} from '@/app/actions'

export interface SearchPageSearchParams {
    keyword: string,
    tab: string,
}

export interface SearchPageProps {
    searchParams: SearchPageSearchParams,
}

export default async function SearchPageData({searchParams}: SearchPageProps) {
    const keyword = pickSearchParam(searchParams.keyword) || ''
    let tab = pickSearchParam(searchParams.tab)

    if (!tab || !['badge', 'event', 'profile', 'group', 'badge'].includes(tab)) {
        tab = 'event'
    }

    if (!keyword) {
        return {
            result: {
                events: [] as EventWithJoinStatus[],
                groups: [] as Group[],
                profiles: [] as Profile[],
                badgeClasses: [] as BadgeClass[]
            },
            tab,
            keyword
        }
    }

    // Signed in, each event carries the viewer's is_attending / is_starred / is_owner.
    const data = await search({params: {keyword, authToken: await getServerSideAuth()}, clientMode: CLIENT_MODE})

    return {
        result: data,
        tab,
        keyword
    }
}