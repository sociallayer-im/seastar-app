import {
    getEvents, EventListFilterProps, GroupDetail, EventWithJoinStatus,
    getCategories, Category
} from '@sola/sdk'
import {redirect} from 'next/navigation'
import {getCurrProfile, getServerSideAuth} from '@/app/actions'
import {
    analyzeGroupMembershipAndCheckProfilePermissions, getTimePropsFromRange,
    setEventIsOwnerStatus,
} from '@/utils'
import {GoogleMapMarkerProps} from '@/components/client/Map'
import {CLIENT_MODE, DISCUSSION, HACKATHON, POLL, SOCIAL_PROFILE} from '@/app/config'

export type GroupEventHomeParams = {
    grouphandle?: string
}

export const PAGE_SIZE = 25

export type GroupEventHomeSearchParams = Omit<EventListFilterProps, 'group_id' | 'timezone'>

export type GroupEventHomeDataProps = {
    searchParams: GroupEventHomeSearchParams
    groupDetail?: GroupDetail | null
}

export default async function GroupEventHomeData({
                                                     searchParams,
                                                     groupDetail
                                                 }: GroupEventHomeDataProps) {
    if (!groupDetail) {
        redirect('/404')
    }

    const currProfile = await getCurrProfile()

    const {
        isManager,
        isOwner,
        isMember,
        isIssuer,
        currMembershipExpiresAt,
        canPublishEvent,
        canSubmitEvent
    } = analyzeGroupMembershipAndCheckProfilePermissions(groupDetail, currProfile)

    const filterOpts: EventListFilterProps = {
        group_id: groupDetail.id,
        timezone: groupDetail.timezone || undefined,
        ...searchParams
    }
    if (!filterOpts.collection) {
        filterOpts.collection = 'upcoming'
    }

    const authToken = await getServerSideAuth()

    const [highlightedEvents, filteredEvents, categories] = await Promise.all([
        getEvents({
            params: {
                filters: {
                    collection: undefined,
                    group_id: groupDetail.id,
                    ...getTimePropsFromRange(groupDetail.timezone || '', 'today'),
                    page: 1,
                    pinned: 1,
                },
                authToken, limit: 100
            },
            clientMode: CLIENT_MODE,
        }),
        getEvents({
            params: {filters: {...filterOpts, page: 1}, authToken, limit: PAGE_SIZE * (filterOpts.page ?? 1)},
            clientMode: CLIENT_MODE,
        }),
        // The boards this viewer may see. Fetched here so the tab bar can be
        // rendered in the first paint rather than appearing a moment later, but
        // only when both switches are on — otherwise it is a request that is
        // certain to 404.
        DISCUSSION && groupDetail.discussion_enabled
            ? getCategories({
                params: {groupId: groupDetail.id, authToken},
                clientMode: CLIENT_MODE
            }).catch(() => null)
            : Promise.resolve<Category[] | null>(null)
    ])

    // Events already embed their track (soon EventBlueprint).
    const eventsWithTrack = filteredEvents as EventWithJoinStatus[]

    const highlightedEventsWithTrack = highlightedEvents
        .filter(e => {
            // check the event is past
            return new Date(e.end_time).getTime() >= new Date().getTime()
        }) as EventWithJoinStatus[]

    if (Object.keys(searchParams).length === 0 && filteredEvents.length === 0) {
        const pastEvents = await getEvents({
            params: {filters: {...filterOpts, page: 1, collection: 'past'}, authToken, limit: PAGE_SIZE * (filterOpts.page ?? 1)},
            clientMode: CLIENT_MODE,
        })
        if (!!pastEvents.length) {
            redirect(`/event/${groupDetail.name}?collection=past`)
        }
    }

    // Mirrors soon's TopicPolicy#create?: the group tier, which a board's own
    // visibility can narrow further. The server decides for real; this only
    // decides whether to draw the button.
    const canPostTopic = !!currProfile && (
        isManager || isOwner ||
        (groupDetail.can_post_topic === 'everyone') ||
        (groupDetail.can_post_topic !== 'manager' && isMember)
    )

    // Mirrors soon's PollPolicy#create?. Voting is not gated here — any member
    // may vote, and the detail page gets `can_vote` from the server.
    const canCreatePoll = !!currProfile && (
        isManager || isOwner ||
        (groupDetail.can_create_poll === 'everyone') ||
        (groupDetail.can_create_poll !== 'manager' && isMember)
    )

    // Mirrors soon's HackathonPolicy#create?. Default tier is manager.
    const canCreateHackathon = !!currProfile && (
        isManager || isOwner ||
        (groupDetail.can_create_hackathon === 'everyone') ||
        (groupDetail.can_create_hackathon === 'member' && isMember)
    )

    // Mirrors soon's SocialProfilePolicy.can_view_group?: managers always,
    // otherwise the group's tier (default member). The list endpoint 404s for
    // anyone left out, so the tab is only drawn for people who can use it.
    const socialProfileViewTier = groupDetail.can_view_social_profile || 'member'
    const canViewSocialProfile = isManager || isOwner ||
        socialProfileViewTier === 'everyone' ||
        (socialProfileViewTier === 'member' && isMember)

    // Geo now lives on each event's place.
    const mapMarkers: GoogleMapMarkerProps[] = []
    const mapEvents = filteredEvents.filter((e) => e.place?.latitude && e.place?.longitude)
    mapEvents.reverse().forEach((event) => {
        if (!mapMarkers.find((m) => {
            return m.position.lng === event.place!.longitude! && m.position.lat === event.place!.latitude!
        })) {
            mapMarkers.push({
                position: {
                    lat: event.place!.latitude!,
                    lng: event.place!.longitude!
                },
                title: event.title,
            })
        }
    })

    return {
        mapMarkers,
        filterOpts,
        // Without the roster even if an older server sent one: the page only
        // shows a member count, and the roster was ~30% of this page's HTML.
        groupDetail: {...groupDetail, memberships: undefined},
        currProfile,
        highlightedEvents: setEventIsOwnerStatus({events: highlightedEventsWithTrack, currProfile}),
        events: setEventIsOwnerStatus({events: eventsWithTrack, currProfile}),
        memberCount: groupDetail.memberships_count ?? groupDetail.memberships?.length ?? 0,
        isManager,
        isOwner,
        isMember,
        isIssuer,
        currMembershipExpiresAt,
        canPublishEvent,
        canSubmitEvent,
        categories,
        canPostTopic,
        showPoll: POLL && !!groupDetail.poll_enabled,
        canCreatePoll,
        showHackathon: HACKATHON && !!groupDetail.hackathon_enabled,
        canCreateHackathon,
        showSocialProfile: SOCIAL_PROFILE && !!groupDetail.social_profile_enabled && canViewSocialProfile,
        // Writing a card needs an active membership (soon SocialProfilePolicy#create?).
        canWriteSocialProfile: !!currProfile && isMember,
        enableGoogleMap: process.env.NEXT_PUBLIC_ENABLE_GOOGLE_MAP === 'true' && groupDetail.map_enabled,
    }
}
