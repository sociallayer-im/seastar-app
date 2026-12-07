'use client'

import {Dictionary} from '@/lang'
import {
    Community, EventWithJoinStatus, SEARCH_COUNT_CAP, SearchEvent, SearchTab, SearchType, SearchUser,
    reportSearchClick, searchByType
} from '@sola/sdk'
import {Input} from '@/components/shadcn/Input'
import {ReactNode, useCallback, useEffect, useRef, useState} from 'react'
import {useRouter} from 'next/navigation'
import Link from 'next/link'
import {Button} from '@/components/shadcn/Button'
import CardEvent from '@/components/CardEvent'
import Avatar from '@/components/Avatar'
import Highlight from '@/components/search/Highlight'
import {displayProfileName, getAuth, profilePath} from '@/utils'
import {addRecentSearch} from '@/utils/recent_searches'
import {CLIENT_MODE} from '@/app/config'
import {PAGE_LIMIT, SEARCH_TABS, SearchLists, SearchPageData} from '@/app/(normal)/search/data'

const countLabel = (count: number) => count >= SEARCH_COUNT_CAP ? `${SEARCH_COUNT_CAP}+` : String(count)

const isEnded = (event: SearchEvent) => !!event.end_time && new Date(event.end_time).getTime() < Date.now()

export default function SearchResult({lang, data}: { lang: Dictionary, data: SearchPageData }) {
    const router = useRouter()
    const {keyword, all} = data
    const [input, setInput] = useState(keyword)
    const [tab, setTab] = useState<SearchTab>(data.tab)
    const [lists, setLists] = useState<SearchLists>(data.lists)
    const [loading, setLoading] = useState(false)
    const [failed, setFailed] = useState(data.failed)

    useEffect(() => {
        if (keyword) addRecentSearch(keyword)
    }, [keyword])

    const submit = () => {
        const value = input.trim()
        if (value.length < 2) return
        router.push(`/search?keyword=${encodeURIComponent(value)}&tab=${tab}`)
    }

    // Loads the next page of a type (the first, when nothing is loaded yet).
    const loadMore = useCallback(async (type: SearchType) => {
        const current = lists[type]
        if (loading || (current && !current.nextPage)) return
        setLoading(true)
        try {
            const page = await searchByType({
                params: {keyword, type, page: current?.nextPage || 1, limit: PAGE_LIMIT, authToken: getAuth()},
                clientMode: CLIENT_MODE
            })
            setLists(prev => ({
                ...prev,
                [type]: {...page, items: [...(prev[type]?.items || []), ...page.items]}
            }))
            setFailed(false)
        } catch {
            setFailed(true)
        } finally {
            setLoading(false)
        }
    }, [keyword, lists, loading])

    // The tab lives in the URL without a server round trip; replace, not push,
    // so Back leaves the search instead of stepping through tabs.
    const changeTab = (next: SearchTab) => {
        setTab(next)
        const url = new URL(location.href)
        url.searchParams.set('tab', next)
        window.history.replaceState(null, '', url.toString())
        if (next !== 'all' && !lists[next]) loadMore(next)
    }

    const report = (type: SearchType, position: number) => {
        if (all?.searchId) reportSearchClick({params: {searchId: all.searchId, type, position}, clientMode: CLIENT_MODE})
    }

    const counts = all?.counts
    const nothing = !!all && !counts!.events && !counts!.groups && !counts!.users
    const tabLabels: Record<SearchTab, string> = {
        all: lang['Search All'],
        event: lang['Search Events'],
        group: lang['Search Groups'],
        user: lang['Search Users']
    }
    const tabCount = (t: SearchTab) => !counts ? null
        : t === 'all' ? null
            : countLabel(counts[`${t}s` as 'events' | 'groups' | 'users'])

    return <div className="min-h-svh w-full">
        <div className="pt-8 pb-4 sticky top-8 z-200 bg-background">
            <div className="page-width-md">
                <form className="flex-row-item-center" onSubmit={e => {
                    e.preventDefault()
                    submit()
                }}>
                    <Input
                        type="search"
                        autoFocus={!keyword}
                        placeholder={lang['Search placeholder']}
                        className="flex-1"
                        value={input}
                        onChange={e => setInput(e.target.value)}/>
                    <Button type="submit" variant={'special'} className="h-[48px] ml-3">
                        <i className="uil-search text-lg w-10"></i>
                    </Button>
                </form>
                {input.trim().length === 1 &&
                    <div className="text-xs text-gray-500 mt-1">{lang['Search Keyword too short']}</div>}
                {!!keyword &&
                    <div className="flex gap-2 mt-3 overflow-x-auto">
                        {SEARCH_TABS.map(t => {
                            const count = tabCount(t)
                            return <Button key={t}
                                           variant={tab === t ? 'normal' : 'ghost'} size={'sm'}
                                           onClick={() => changeTab(t)}>
                                {tabLabels[t]}
                                {count !== null && <span className="ml-1 text-xs opacity-60">{count}</span>}
                            </Button>
                        })}
                    </div>
                }
            </div>
        </div>
        <div className="page-width-md min-h-svh px-3 pt-0! pb-16!">
            {failed && <div className="py-8 text-center text-sm text-gray-500">{lang['Search Failed']}</div>}

            {nothing &&
                <div>
                    <div className="py-8 text-center text-gray-500">
                        {lang['Search No results'].replace('{keyword}', keyword)}
                    </div>
                    {!!data.suggestions.length &&
                        <div className="grid grid-cols-1 gap-3">
                            <div className="font-semibold">{lang['Search Try upcoming']}</div>
                            {data.suggestions.map(event =>
                                <CardEvent key={event.id} event={event as EventWithJoinStatus} lang={lang}/>)}
                        </div>
                    }
                </div>
            }

            {!!all && !nothing && tab === 'all' &&
                <div className="flex flex-col gap-8">
                    <Section title={lang['Search Events']} count={counts!.events} lang={lang}
                             onViewAll={() => changeTab('event')} shown={all.events.length}>
                        {all.events.map((event, i) =>
                            <EventRow key={event.id} event={event} keyword={keyword} lang={lang}
                                      onClick={() => report('event', i)}/>)}
                    </Section>
                    <Section title={lang['Search Groups']} count={counts!.groups} lang={lang}
                             onViewAll={() => changeTab('group')} shown={all.groups.length}>
                        {all.groups.map((group, i) =>
                            <GroupRow key={group.id} group={group} keyword={keyword} lang={lang}
                                      onClick={() => report('group', i)}/>)}
                    </Section>
                    <Section title={lang['Search Users']} count={counts!.users} lang={lang}
                             onViewAll={() => changeTab('user')} shown={all.users.length}>
                        {all.users.map((user, i) =>
                            <UserRow key={user.id} user={user} keyword={keyword}
                                     onClick={() => report('user', i)}/>)}
                    </Section>
                </div>
            }

            {!!all && !nothing && tab === 'event' && <EventTab
                page={lists.event} keyword={keyword} lang={lang} loading={loading}
                onMore={() => loadMore('event')} onClick={i => report('event', i)}/>}

            {!!all && !nothing && tab === 'group' &&
                <PagedList page={lists.group} loading={loading} lang={lang} keyword={keyword}
                           onMore={() => loadMore('group')}>
                    {lists.group?.items.map((group, i) =>
                        <GroupRow key={group.id} group={group} keyword={keyword} lang={lang}
                                  onClick={() => report('group', i)}/>)}
                </PagedList>
            }

            {!!all && !nothing && tab === 'user' &&
                <PagedList page={lists.user} loading={loading} lang={lang} keyword={keyword}
                           onMore={() => loadMore('user')}>
                    {lists.user?.items.map((user, i) =>
                        <UserRow key={user.id} user={user} keyword={keyword}
                                 onClick={() => report('user', i)}/>)}
                </PagedList>
            }
        </div>
    </div>
}

/** One type's block on the "All" tab. Hidden when that type found nothing. */
function Section({title, count, shown, lang, onViewAll, children}: {
    title: string, count: number, shown: number, lang: Dictionary, onViewAll: () => void, children: ReactNode
}) {
    if (!count) return null
    return <div className="grid grid-cols-1 gap-3">
        <div className="flex-row-item-center justify-between">
            <div className="font-semibold">{title} <span className="text-gray-500 text-sm">{countLabel(count)}</span></div>
            {count > shown &&
                <button type="button" className="text-sm text-primary-foreground" onClick={onViewAll}>
                    {lang['Search View all'].replace('{count}', countLabel(count))}
                </button>}
        </div>
        {children}
    </div>
}

function EventRow({event, keyword, lang, onClick}: {
    event: SearchEvent, keyword: string, lang: Dictionary, onClick: () => void
}) {
    const series = event.recurring_count && event.recurring_count > 1
        ? <span className="text-gray-500">{lang['Search Series count'].replace('{count}', String(event.recurring_count))}</span>
        : undefined
    return <div onClickCapture={onClick}>
        <CardEvent event={event} lang={lang} title={<Highlight text={event.title} keyword={keyword}/>}
                   additionalElement={series}/>
    </div>
}

/** The event tab: not-yet-ended events first, then the ended ones (the API's order). */
function EventTab({page, keyword, lang, loading, onMore, onClick}: {
    page: SearchLists['event'], keyword: string, lang: Dictionary, loading: boolean,
    onMore: () => void, onClick: (position: number) => void
}) {
    const items = page?.items || []
    const firstEnded = items.findIndex(isEnded)
    const upcoming = firstEnded === -1 ? items : items.slice(0, firstEnded)
    const ended = firstEnded === -1 ? [] : items.slice(firstEnded)

    return <PagedList page={page} loading={loading} lang={lang} keyword={keyword} onMore={onMore}>
        {!!upcoming.length &&
            <GroupTitle title={lang['Search Upcoming and ongoing']} count={page?.upcoming}/>}
        {upcoming.map((event, i) =>
            <EventRow key={event.id} event={event} keyword={keyword} lang={lang} onClick={() => onClick(i)}/>)}
        {!!ended.length &&
            <GroupTitle title={lang['Search Ended']} count={page?.ended}/>}
        {ended.map((event, i) =>
            <EventRow key={event.id} event={event} keyword={keyword} lang={lang}
                      onClick={() => onClick(upcoming.length + i)}/>)}
    </PagedList>
}

function GroupTitle({title, count}: { title: string, count?: number }) {
    return <div className="font-semibold mt-2">
        {title}{count !== undefined && <span className="ml-1 text-gray-500 text-sm">{countLabel(count)}</span>}
    </div>
}

/** A list that loads its next page when its end scrolls into view. */
function PagedList({page, loading, lang, keyword, onMore, children}: {
    page?: { nextPage: number | null, items: unknown[] }, loading: boolean, lang: Dictionary, keyword: string,
    onMore: () => void, children: ReactNode
}) {
    const sentinel = useRef<HTMLDivElement>(null)
    const hasMore = !page || !!page.nextPage

    useEffect(() => {
        const el = sentinel.current
        if (!el || !hasMore || loading || typeof IntersectionObserver === 'undefined') return
        const observer = new IntersectionObserver(entries => {
            if (entries.some(e => e.isIntersecting)) onMore()
        }, {rootMargin: '400px'})
        observer.observe(el)
        return () => observer.disconnect()
    }, [hasMore, loading, onMore])

    return <div className="grid grid-cols-1 gap-3">
        {children}
        {!!page && !page.items.length &&
            <div className="py-8 text-center text-gray-500">{lang['Search No results'].replace('{keyword}', keyword)}</div>}
        {loading && <div className="py-4 text-center text-sm text-gray-500">{lang['Search Loading']}</div>}
        {hasMore && <div ref={sentinel} className="h-1"/>}
    </div>
}

function GroupRow({group, keyword, lang, onClick}: {
    group: Community, keyword: string, lang: Dictionary, onClick: () => void
}) {
    return <Link href={`/group/${group.name}`} onClick={onClick}
                 className="flex-row-item-center shadow-sm rounded-lg px-4 py-3 duration-200 hover:scale-[1.02] bg-background">
        <Avatar profile={group} size={40}/>
        <div className="ml-3 min-w-0 flex-1">
            <div className="font-semibold truncate"><Highlight text={displayProfileName(group)} keyword={keyword}/></div>
            <div className="text-xs text-gray-500 truncate">
                @<Highlight text={group.name} keyword={keyword}/>
                {!!group.memberships_count &&
                    <span className="ml-2">{lang['Search Members count'].replace('{count}', String(group.memberships_count))}</span>}
            </div>
            {!!group.bio && <div className="text-xs text-gray-500 truncate">{group.bio.split('\n')[0]}</div>}
        </div>
    </Link>
}

function UserRow({user, keyword, onClick}: { user: SearchUser, keyword: string, onClick: () => void }) {
    // Thousands of accounts have no handle; the profile page also resolves an id.
    return <Link href={profilePath(user)} onClick={onClick}
                 className="flex-row-item-center shadow-sm rounded-lg px-4 py-3 duration-200 hover:scale-[1.02] bg-background">
        <Avatar profile={user} size={40}/>
        <div className="ml-3 min-w-0 flex-1">
            <div className="font-semibold truncate"><Highlight text={displayProfileName(user)} keyword={keyword}/></div>
            {!!user.name &&
                <div className="text-xs text-gray-500 truncate">@<Highlight text={user.name} keyword={keyword}/></div>}
            {!!user.bio && <div className="text-xs text-gray-500 truncate">{user.bio.split('\n')[0]}</div>}
        </div>
    </Link>
}
