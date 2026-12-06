import {
    Event, SearchAllResult, SearchEvent, SearchPage, SearchTab, SearchType, Community, SearchUser,
    discoverData, searchAll, searchByType
} from '@sola/sdk'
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

export const SEARCH_TABS: SearchTab[] = ['all', 'event', 'group', 'user']
// How many of each type the "All" tab shows, and the page size of the others.
export const ALL_TAB_LIMIT = 5
export const PAGE_LIMIT = 20

export type SearchLists = {
    event?: SearchPage<SearchEvent>
    group?: SearchPage<Community>
    user?: SearchPage<SearchUser>
}

export interface SearchPageData {
    keyword: string
    tab: SearchTab
    all: SearchAllResult | null
    lists: SearchLists
    /** Shown when nothing matched. */
    suggestions: Event[]
    failed: boolean
}

// Links from before the search page had an "All" tab: badges are no longer
// searched here, and the user tab was called "profile".
const LEGACY_TABS: Record<string, SearchTab> = {badge: 'all', profile: 'user'}

export const parseTab = (value?: string): SearchTab => {
    if (!value) return 'all'
    if (LEGACY_TABS[value]) return LEGACY_TABS[value]
    return (SEARCH_TABS as string[]).includes(value) ? value as SearchTab : 'all'
}

export default async function SearchPageData({searchParams}: SearchPageProps): Promise<SearchPageData> {
    const keyword = (pickSearchParam(searchParams.keyword) || '').trim()
    const tab = parseTab(pickSearchParam(searchParams.tab))
    const empty: SearchPageData = {keyword, tab, all: null, lists: {}, suggestions: [], failed: false}
    if (keyword.length < 2) return empty

    // Signed in, each event carries the viewer's is_attending / is_starred / is_owner.
    const authToken = await getServerSideAuth()
    try {
        const [all, page] = await Promise.all([
            searchAll({params: {keyword, tab, limit: ALL_TAB_LIMIT, authToken}, clientMode: CLIENT_MODE}),
            tab === 'all'
                ? Promise.resolve(null)
                : searchByType({params: {keyword, type: tab as SearchType, limit: PAGE_LIMIT, authToken}, clientMode: CLIENT_MODE})
        ])
        const nothing = !all.counts.events && !all.counts.groups && !all.counts.users
        const suggestions = nothing
            ? (await discoverData({clientMode: CLIENT_MODE}).catch(() => null))?.events.slice(0, 6) || []
            : []
        return {...empty, all, lists: page ? {[tab]: page} : {}, suggestions}
    } catch (e) {
        console.error('[search]', e)
        return {...empty, failed: true}
    }
}
