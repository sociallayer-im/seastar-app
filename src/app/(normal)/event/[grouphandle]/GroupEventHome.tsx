'use client'

import { buttonVariants, Button } from "@/components/shadcn/Button"
import GroupEventHomeData from '@/app/(normal)/event/[grouphandle]/data'
import { cfImage, displayProfileName, getAuth, prefixUrl } from '@/utils'
import SelectedBadgeWannaSend from '@/components/client/SelectedBadgeWannaSend'
import SignInPanel from '@/components/SignInPanel'
import Img from '@/components/Img'
import FloorPlanMini from '@/components/client/FloorPlan/FloorPlanMini'
import type { FloorPlanMiniData } from '@/components/client/FloorPlan/load'
import EventHomeFilter from '@/components/client/EventHomeFilter'
import EventListGroupedByDate from '@/components/EventListGroupedByDate'
import dynamic from 'next/dynamic'
// Map code (~68 KB) only loads for a group that actually shows a map.
const EventHomeMap = dynamic(() => import('@/app/(normal)/event/[grouphandle]/EventHomeMap'), {ssr: false})
import { type MouseEvent, useEffect, useRef, useState } from "react"
import { rememberEventList, takeEventList } from "@/utils/eventListReturn"
import CardEvent from "@/components/CardEvent"
import Highlight from "@/components/search/Highlight"
import { EventListFilterProps, EventWithJoinStatus, getEvents, getMyPendingApprovalEvent } from "@sola/sdk"
import { Dictionary, fill } from "@/lang"
import useModal from '@/components/client/Modal/useModal'
import { CLIENT_MODE, DISCUSSION } from "@/app/config"
import DiscussionPanel from '@/app/(normal)/event/[grouphandle]/DiscussionPanel'
import PollPanel from '@/app/(normal)/event/[grouphandle]/PollPanel'
import CommunityProjectsPanel from './CommunityProjectsPanel'
import HackathonPanel from '@/app/(normal)/event/[grouphandle]/HackathonPanel'
import SocialProfilePanel from '@/app/(normal)/event/[grouphandle]/SocialProfilePanel'
import DialogEventHomeFilter from "@/components/client/DialogEventHomeFilter"
import { PAGE_SIZE } from "./data"
import Footer from "@/components/Footer"
import dayjs from "@/libs/dayjs"

interface GroupEventHomeProps {
    lang: Dictionary,
    langType: string,
    data: Awaited<ReturnType<typeof GroupEventHomeData>>
    /** From ?tab=. Anything unrecognised, or a group with discussion off,
     *  falls back to the events tab rather than rendering a blank panel. */
    initialTab?: string
    initialProjectId?: string
    /** From ?tab=people&profile=<id>: open that card's detail. */
    initialProfileId?: string
    /** The sidebar floor plan's data, loaded with the page. */
    floorPlan?: FloorPlanMiniData
}

export default function GroupEventHome({ data, lang, langType, initialTab, initialProjectId, initialProfileId, floorPlan }: GroupEventHomeProps) {
    const {
        groupDetail,
        events,
        currProfile,
        memberCount,
        isManager,
        isOwner,
        isMember,
        currMembershipExpiresAt,
        filterOpts,
        mapMarkers,
        canSubmitEvent,
        highlightedEvents,
        enableGoogleMap,
        categories,
        canPostTopic,
        showPoll,
        canCreatePoll,
        showHackathon,
        canCreateHackathon,
        showSocialProfile,
        canWriteSocialProfile,
    } = data

    const { showLoading, closeModal } = useModal()

    // Both switches have to be on: the deployment's, and this group's. With
    // every optional tab off there is no tab bar at all rather than a disabled
    // tab — a tab bar with one tab is noise, and this page has never had one.
    const showDiscussion = DISCUSSION && groupDetail.discussion_enabled && !!categories
    // How many events wait for this manager's decision — on the button that
    // leads to them, so a queue is seen without having to go and look.
    const [pendingReviews, setPendingReviews] = useState(0)
    useEffect(() => {
        const authToken = getAuth()
        if (!isManager || !authToken) return
        getMyPendingApprovalEvent({params: {authToken, groupId: groupDetail.name}, clientMode: CLIENT_MODE})
            .then(events => setPendingReviews(events.length))
            .catch(() => undefined)
    }, [isManager, groupDetail.name])

    const showProjects = !!groupDetail.community_projects_enabled || isManager
    type Tab = 'event' | 'discussion' | 'poll' | 'hackathon' | 'projects' | 'people'
    const [tab, setTab] = useState<Tab>(
        showDiscussion && initialTab === 'discussion' ? 'discussion'
            : showPoll && initialTab === 'poll' ? 'poll'
            : showHackathon && initialTab === 'hackathon' ? 'hackathon'
            : showProjects && initialTab === 'projects' ? 'projects'
            : showSocialProfile && initialTab === 'people' ? 'people'
            : 'event'
    )

    const [projectId, setProjectId] = useState(initialProjectId)
    const isProjectDetail = tab === 'projects' && !!projectId
    const [profileId, setProfileId] = useState(initialProfileId)

    const switchTab = (next: Tab) => {
        setProjectId(undefined)
        setProfileId(undefined)
        setTab(next)
        // replaceState, not push: switching tabs is not a navigation people
        // expect the back button to undo one step at a time.
        window.history.replaceState({}, '', next === 'event' ? '?' : `?tab=${next}`)
    }

    const [eventList, setEventList] = useState<EventWithJoinStatus[]>(events)
    const [currFilter, setCurrFilter] = useState<EventListFilterProps>(filterOpts)
    const [hasMore, setHasMore] = useState<boolean>(!!events.length)

    // Back from an event opened here: the pages that were loaded, and the
    // scroll position, come back (utils/eventListReturn). Two frames so the
    // restored list is laid out before scrolling to a point inside it.
    useEffect(() => {
        const saved = takeEventList()
        if (!saved) return
        setEventList(saved.events)
        setCurrFilter(prev => ({...prev, page: saved.page}))
        setHasMore(saved.hasMore)
        let second = 0
        const first = requestAnimationFrame(() => {
            second = requestAnimationFrame(() => window.scrollTo({top: saved.scrollY, behavior: 'instant'}))
        })
        return () => {
            cancelAnimationFrame(first)
            cancelAnimationFrame(second)
        }
    }, [])

    const rememberListOnEventClick = (e: MouseEvent<HTMLDivElement>) => {
        const link = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href*="/event/detail/"]')
        const eventId = link?.getAttribute('href')?.match(/\/event\/detail\/([^/?#]+)/)?.[1]
        if (!eventId) return
        rememberEventList(eventId, {
            events: eventList,
            page: currFilter.page ? Number(currFilter.page) : 1,
            hasMore,
            scrollY: window.scrollY,
        })
    }

    const checkUiStatus = (currFilter: EventListFilterProps): {
        isFiltered: boolean,
        showHighlight: boolean
    } => {
        const isFiltered = !!currFilter.skip_recurring
            || !!currFilter.start_date
            || !!currFilter.end_date
            || !!currFilter.venue_id
            || !!currFilter.tags
            || !!currFilter.track_id
        return {
            isFiltered,
            showHighlight: currFilter.collection === 'upcoming' && !currFilter.search_title && !isFiltered
        }
    }

    const [uiStatus, setUiStatus] = useState(checkUiStatus(currFilter))

    // Only the latest request may update the list: search-as-you-type sends
    // one per pause, and an earlier keyword's answer can arrive last.
    const requestSeq = useRef(0)

    const handleFilterChange = async (filter: EventListFilterProps, {quiet = false}: {quiet?: boolean} = {}) => {
        const seq = ++requestSeq.current
        setCurrFilter(filter)
        const searchParams = new URLSearchParams()
        for (const key in filter) {
            const _key = key as keyof typeof filter
            if (filter[_key] && _key !== 'group_id' && _key !== 'timezone') {
                searchParams.append(key, filter[_key].toString())
            }
        }

        window.history.replaceState({}, '', `?${searchParams.toString()}`)

        const loading = quiet ? null : showLoading()
        try {
            const events = await getEvents({
                params: {
                    filters: {
                        ...filter,
                        group_id: groupDetail.id,
                        timezone: groupDetail.timezone || undefined
                    },
                    authToken: getAuth(),
                    limit: PAGE_SIZE
                }, clientMode: CLIENT_MODE
            })
            if (seq !== requestSeq.current) return
            setHasMore(events.length === PAGE_SIZE)
            setEventList(filter.page === 1 ? events : [...eventList, ...events])

            setUiStatus(checkUiStatus(filter))
        } catch (e) {
            console.error(e)
        } finally {
            if (loading) closeModal(loading)
        }
    }

    const homeBanner = groupDetail.home_banner?.trim()
    const homeBannerLink = groupDetail.home_banner_link
    const bannerImage = homeBanner && <img
        className="block h-16 w-full rounded-lg object-cover sm:h-24 md:h-28"
        src={cfImage(homeBanner, {width: 1200})}
        alt=""
    />

    return <div style={{ background: '#fff url(/images/event_home_bg.png) top center repeat-x' }}>
        {homeBanner &&
            <div className="page-width pt-3 sm:pt-4">
                {homeBannerLink && /^https?:\/\//i.test(homeBannerLink)
                    ? <a className="block rounded-lg" href={homeBannerLink} aria-label={lang['Open group home banner link']}>
                        {bannerImage}
                    </a>
                    : bannerImage}
            </div>
        }
        <div className={`page-width min-h-svh pt-3 flex-col flex md:flex-row ${homeBanner ? '' : 'sm:pt-8'}`}>
            <div className={`min-w-0 flex-1 order-2 md:order-1 ${isProjectDetail ? '' : 'md:max-w-[648px]'}`}>
                {(showDiscussion || showPoll || showHackathon || showProjects || showSocialProfile) &&
                    <div className="flex-row-item-center gap-1 overflow-x-auto whitespace-nowrap border-b border-gray-200 mb-3">
                        <TabButton active={tab === 'event'} onClick={() => switchTab('event')}>
                            {lang['Events']}
                        </TabButton>
                        {showDiscussion &&
                            <TabButton active={tab === 'discussion'} onClick={() => switchTab('discussion')}>
                                {lang['Discussion']}
                            </TabButton>
                        }
                        {showPoll &&
                            <TabButton active={tab === 'poll'} onClick={() => switchTab('poll')}>
                                {lang['Polls']}
                            </TabButton>
                        }
                        {showProjects &&
                            <TabButton active={tab === 'projects'} onClick={() => switchTab('projects')}>
                                {lang['Community projects']}
                            </TabButton>
                        }
                        {showSocialProfile &&
                            <TabButton active={tab === 'people'} onClick={() => switchTab('people')}>
                                {lang['People']}
                            </TabButton>
                        }
                        {showHackathon &&
                            <TabButton active={tab === 'hackathon'} onClick={() => switchTab('hackathon')}>
                                {lang['Hackathons']}
                            </TabButton>
                        }
                    </div>
                }

                {tab === 'discussion' && showDiscussion &&
                    <DiscussionPanel
                        lang={lang}
                        group={groupDetail}
                        categories={categories!}
                        canPost={canPostTopic}/>
                }

                {tab === 'poll' && showPoll &&
                    <PollPanel lang={lang} group={groupDetail} canCreate={canCreatePoll}/>
                }

                {tab === 'hackathon' && showHackathon &&
                    <HackathonPanel lang={lang} group={groupDetail} canCreate={canCreateHackathon}/>
                }

                {tab === 'projects' && showProjects &&
                    <CommunityProjectsPanel key={projectId || 'list'} group={groupDetail} projectId={projectId} viewerId={currProfile?.id}
                        canSubmit={!!currProfile && isMember} canManage={isManager} lang={lang} />
                }

                {tab === 'people' && showSocialProfile &&
                    <SocialProfilePanel lang={lang} group={groupDetail}
                        profileId={profileId}
                        onOpenProfile={id => {
                            setProfileId(id)
                            window.history.replaceState({}, '', id ? `?tab=people&profile=${encodeURIComponent(id)}` : '?tab=people')
                            window.scrollTo({top: 0})
                        }}
                        signedIn={!!currProfile}
                        canWrite={canWriteSocialProfile}/>
                }

                {tab === 'event' && <>
                {enableGoogleMap && mapMarkers.length > 0 &&
                    <EventHomeMap
                        mapMarkers={mapMarkers}
                        lang={lang}
                        langType={langType}
                        groupHandle={groupDetail.name}
                    />
                }
                <EventHomeFilter
                    filterOpts={currFilter}
                    onFilterChange={(filter, opts) => handleFilterChange({ ...filter, page: 1 }, opts)}
                    groupDetail={groupDetail}
                    isManager={isManager}
                    unionVenues={[]}
                    isFiltered={uiStatus.isFiltered}
                    lang={lang} />
                <div className="my-3" onClickCapture={rememberListOnEventClick}>
                    {currFilter.search_title
                        ? <SearchResults events={eventList} keyword={currFilter.search_title} lang={lang}
                                         isManager={isManager || isOwner}/>
                        : <EventListGroupedByDate
                            langType={langType}
                            isManager={isManager || isOwner}
                            highlightedEvents={uiStatus.showHighlight ? highlightedEvents : []}
                            events={eventList}
                            group={groupDetail}
                            lang={lang} />}

                    {hasMore && <Button variant="secondary" className="w-full mb-3"
                        onClick={() => handleFilterChange({ ...currFilter, page: currFilter.page ? Number(currFilter.page) + 1 : 2 })}>
                        View More Events
                    </Button>}
                </div>
                </>}
            </div>

            {!isProjectDetail && <div className="md:w-[328px] ml-0 flex-col flex order-1 md:order-2 md:ml-6 mb-6">
                <a className="flex-row-item-center justify-between  p-3 rounded-lg mb-3"
                    href={`/group/${groupDetail.name}?tab=members`}>
                    <div className="flex-row-item-center">
                        <Img src={cfImage((groupDetail.image_url && groupDetail.image_url != "") ? groupDetail.image_url : "/images/default_avatar/avatar_1.png", { width: 32, height: 32, fit: 'cover' })}
                            className="w-4 h-4 rounded-full mr-2" alt="" />
                        <span
                            className="font-semibold text-xs whitespace-nowrap max-w-[150px] overflow-hidden text-ellipsis">
                            {displayProfileName(groupDetail)}
                        </span>
                    </div>
                    <div className='text-xs'>{memberCount} {lang['Members']} <i className="uil-arrow-right" /></div>
                </a>

                {/* Only ever set for a still-valid membership_card grant —
                    isMember already goes false past expiry (analyzeGroupMembershipAndCheckProfilePermissions),
                    and this stays null for permanent members/managers/owners. */}
                {isMember && !!currMembershipExpiresAt &&
                    <div className="text-xs text-gray-500 mb-3 -mt-2">
                        {lang['Member until']} {dayjs(currMembershipExpiresAt).locale(langType === 'zh' ? 'zh' : 'en').format('YYYY/MM/DD')}
                    </div>
                }

                {!!groupDetail.group_ticket_event_id &&
                    <a href={`/event/detail/${groupDetail.group_ticket_event_id}`}
                        className={`${buttonVariants({variant: 'secondary'})} w-full mb-2`}>
                        {currProfile ? lang['Group passes and my tickets'] : lang['Group passes']}
                    </a>}
                <a href={`/event/${groupDetail.name}/schedule/compact`}
                    className={`${buttonVariants({ variant: "warm" })} w-full`}>
                    <i className="uil-calender text-lg" />
                    <span>{lang['Event Schedule']}</span>
                </a>

                {!!groupDetail.banner_image_url &&
                    <a href={groupDetail.banner_link_url ? prefixUrl(groupDetail.banner_link_url) : '/'} className="mt-3">
                        <Img className="w-full h-auto"
                            src={cfImage(groupDetail.banner_image_url, { width: 656, format: 'auto', quality: 85 })} alt="" />
                    </a>
                }

                {!!groupDetail.has_floor_plan &&
                    <FloorPlanMini className="mt-3" groupId={groupDetail.id} groupHandle={groupDetail.name}
                        timezone={groupDetail.timezone} lang={lang} initial={floorPlan}/>
                }

                {!!groupDetail.venues.length &&
                    <a href={`/event/${groupDetail.name}/venues`}
                        className={`${buttonVariants({ variant: "normal" })} w-full mt-3`}
                    >
                        <img src="/images/icon_venue.svg" alt="" />
                        {lang['Venue List']}
                    </a>
                }


                {!!currProfile && <>
                    {canSubmitEvent && groupDetail.active !== false &&
                        <a href={`/event/${groupDetail.name}/create`}
                            className={`${buttonVariants({ variant: "special" })} w-full mt-3`}
                        >{lang['Create an Event']}</a>
                    }

                    <SelectedBadgeWannaSend
                        className={'shrink-0 mt-3'}
                        lang={lang}
                        profileDetail={currProfile}
                        group={groupDetail}>
                        <div className={`${buttonVariants({ variant: "secondary" })} w-full cursor-pointer`}
                        >{lang['Send a badge']}</div>
                    </SelectedBadgeWannaSend>


                    {isManager &&
                        <>
                        <div className="flex-row-item-center mt-3 gap-2">
                            <a href={`/event/${groupDetail.name}/setting`}
                                className={`${buttonVariants({ variant: "secondary" })} flex-1`}>
                                {lang['Settings']}
                            </a>
                        </div>
                        <div className="flex-row-item-center mt-3 gap-2">
                        <a href={`/my-events/pending-requests?group=${encodeURIComponent(groupDetail.name)}`}
                                className={`${buttonVariants({ variant: "secondary" })} flex-1`}>
                                {lang['Event Review']}
                                {pendingReviews > 0 &&
                                    <span className="ml-2 min-w-5 h-5 px-1.5 rounded-full bg-red-500 text-white text-xs inline-flex items-center justify-center"
                                          data-testid="pending-review-count">{pendingReviews}</span>}
                            </a>
                        </div>
                        </>
                    }
                </>}

                {!currProfile && <SignInPanel lang={lang} />}

                {/* The sidebar is otherwise shared between the tabs — it
                    describes the community, not the list. This one panel is
                    the exception: it filters events by date, venue and track,
                    none of which a topic has. */}
                <div className={`mt-6 hidden ${tab === 'event' ? 'sm:block' : ''}`}>
                    <DialogEventHomeFilter
                        filterOpts={currFilter}
                        groupDetail={groupDetail}
                        unionVenues={[]}
                        lang={lang}
                        onFilterChange={(filter) => handleFilterChange({ ...filter, page: 1 })}
                        dialogMode="modal"
                    />
                </div>
            </div>}
        </div>
        <div className="page-width">
            <Footer lang={lang} currProfile={currProfile} />
        </div>
    </div>
}

function TabButton({active, onClick, children}: {
    active: boolean,
    onClick: () => void,
    children: React.ReactNode
}) {
    return <button onClick={onClick}
        className={`px-4 py-2 text-sm font-semibold border-b-2 duration-200 ${
            active ? 'border-gray-900 text-gray-900' : 'border-transparent text-gray-400 hover:text-gray-600'}`}>
        {children}
    </button>
}

/**
 * The search box's results: upcoming and ongoing events first, then the ended
 * ones, in the API's relevance order rather than by date. Every occurrence of
 * a recurring series is listed — here people are often after one session.
 */
function SearchResults({events, keyword, lang, isManager}: {
    events: EventWithJoinStatus[], keyword: string, lang: Dictionary, isManager?: boolean
}) {
    if (!events.length) {
        return <div className="py-8 text-center text-gray-500">{fill(lang['Search No results'], {keyword})}</div>
    }
    const now = Date.now()
    const ended = (e: EventWithJoinStatus) => new Date(e.end_time).getTime() < now
    const groups = [
        {title: lang['Search Upcoming and ongoing'], items: events.filter(e => !ended(e))},
        {title: lang['Search Ended'], items: events.filter(ended)},
    ].filter(g => g.items.length)

    return <div className="grid grid-cols-1 gap-3 mb-3">
        {groups.map(group => <div key={group.title} className="grid grid-cols-1 gap-3">
            <div className="font-semibold">{group.title}</div>
            {group.items.map(event =>
                <CardEvent key={event.id} event={event} lang={lang} isManager={isManager}
                           title={<Highlight text={event.title} keyword={keyword}/>}/>)}
        </div>)}
    </div>
}
