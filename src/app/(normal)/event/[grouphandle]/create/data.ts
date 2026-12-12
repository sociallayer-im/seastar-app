import {canonicalTimezone} from "@/libs/timezones"
import {
  analyzeGroupMembershipAndCheckProfilePermissions,
  getPrefillEventDateTime,
} from "@/utils"
import { redirect } from "next/navigation"
import { getCurrProfile, getServerSideAuth } from "@/app/actions"
import {
  getGroupDetailByName,
  getVenueDetailById,
  Group,
  PaymentMethod,
  Profile,
  TicketDraft,
  GroupDetail,
  Track,
  EventDraftType,
  VenueDetail,
  Venue,
  getTrackDetailById,
  Recurring,
  ProfileDetail,
} from "@sola/sdk"
import { CLIENT_MODE } from "@/app/config"

/** From the floor plan's "create an event here": a venue and a free slot. */
export interface CreateEventPrefill {
  venue_id?: string
  start_time?: string
  end_time?: string
}

function prefilledSlot(prefill: CreateEventPrefill | undefined, venues: VenueDetail[]): Partial<EventDraftType> {
  if (!prefill) return {}
  const slot: Partial<EventDraftType> = {}
  if (prefill.venue_id && venues.some(v => v.id === prefill.venue_id)) slot.venue_id = prefill.venue_id
  const start = prefill.start_time ? new Date(prefill.start_time) : null
  const end = prefill.end_time ? new Date(prefill.end_time) : null
  if (start && end && !isNaN(start.getTime()) && !isNaN(end.getTime()) && end > start) {
    slot.start_time = start.toISOString()
    slot.end_time = end.toISOString()
  }
  return slot
}

export interface CreateEventPageDataProps {
  grouphandle: string
}

export interface CreateEventDataProps {
  params: CreateEventPageDataProps
}

export interface CreateEventPageDataType {
  currProfile: ProfileDetail
  eventDraft: EventDraftType
  groupDetail: GroupDetail
  isGroupOwner: boolean
  isGroupManager: boolean
  isGroupMember: boolean
  isGroupIssuer: boolean
  availableHost: Array<Profile | Group>
  /** False for a speaker editing the event: tickets, hosts and people are
   *  not theirs to change, so the form leaves those sections out. */
  canManageTickets: boolean
  /** Judges are offered as a role only where the group runs hackathons. */
  hackathonEnabled: boolean
  tracks: Track[]
  venues: VenueDetail[]
  tags: string[]
  recurring: Recurring | null
}

export const emptyEvent: EventDraftType = {
  group_id: "",
  image_url: "",
  title: "",
  track_id: null,
  content: "",
  notes: null,
  venue_id: null,
  geo_lat: null,
  geo_lng: null,
  formatted_address: null,
  location: null,
  location_data: null,
  start_time: getPrefillEventDateTime().initStartTime.toISOString(),
  end_time: getPrefillEventDateTime().initEndTime.toISOString(),
  timezone: null,
  meeting_url: "",
  event_roles: [],
  tags: [],
  max_participant: null,
  pinned: false,
  require_approval: null,
  status: "published",
  tickets: [],
  recurring_id: null,
  requirement_tags: [],
  kind: null
}

export const emptyPaymentMethod: PaymentMethod = {
  chain: "",
  token_name: null,
  token_address: null,
  receiver_address: "",
  price: 1,
  protocol: "",
}

export const emptyTicket: TicketDraft = {
  title: "",
  content: "",
  check_badge_class_id: null,
  check_group_ids: [],
  quantity: null,
  end_time: null,
  payment_methods: [],
  tracks_allowed: [],
  ticket_type: "event",
  membership_duration_days: 30,
}

/**
 * Venues restricted to specific tracks are only offered to managers or users
 * holding a role in one of those tracks (roles come from each track's
 * :with_roles detail).
 */
export async function filterVenuesForProfile(
  groupDetail: GroupDetail,
  currProfile: Profile | null | undefined,
  isManager: boolean,
  authToken?: string,
  /** The event's current venue, kept even when it no longer takes bookings. */
  keepVenueId?: string | null
): Promise<VenueDetail[]> {
  // The group payload embeds the light Venue view; the event form needs
  // availabilities/track_ids, so hydrate each venue's detail. Both callers are
  // signed in, so the token goes along.
  const lightVenues = (groupDetail.venues || []) as Venue[]
  // A venue that is not bookable is on the floor plan only (soon refuses it).
  const venues = ((await Promise.all(lightVenues.map(v =>
    getVenueDetailById({ params: { venueId: v.id, authToken }, clientMode: CLIENT_MODE }).catch(() => null)
  ))).filter(Boolean) as VenueDetail[]).filter(v => v.bookable !== false || v.id === keepVenueId)
  if (isManager) return venues

  const restrictedTrackIds = Array.from(new Set(
    venues.flatMap(v => v.track_ids || [])
  ))
  const myTrackIds = new Set<string>()
  if (currProfile && restrictedTrackIds.length) {
    const details = await Promise.all(restrictedTrackIds.map(trackId =>
      getTrackDetailById({ params: { trackId, authToken }, clientMode: CLIENT_MODE }).catch(() => null)
    ))
    details.forEach(track => {
      if (track?.track_roles?.some(role => role.user.id === currProfile.id)) {
        myTrackIds.add(track.id)
      }
    })
  }

  return venues.filter(venue =>
    !venue.track_ids ||
    venue.track_ids.length === 0 ||
    venue.track_ids.some(trackId => myTrackIds.has(trackId))
  )
}

export default async function CreateEventPageData({
  params,
  prefill,
}: CreateEventDataProps & { prefill?: CreateEventPrefill }) {
  const currProfile = await getCurrProfile()
  if (!currProfile) {
    redirect("/")
  }

  const authToken = await getServerSideAuth()
  const groupDetail = await getGroupDetailByName({
    params: { groupName: params.grouphandle, authToken },
    clientMode: CLIENT_MODE,
  })

  if (!groupDetail) {
    redirect("/404")
  }

  const { isManager, isOwner, isMember, isIssuer } =
    analyzeGroupMembershipAndCheckProfilePermissions(groupDetail, currProfile)

  // Just the creator. The groups they could host as are fetched by the host
  // dropdown when it is opened (EventHostInput) — most events never open it.
  const availableHost: Array<Profile | Group> = [currProfile]

  const availableVenues = await filterVenuesForProfile(groupDetail, currProfile, isOwner || isManager, authToken)

  return {
    currProfile,
    recurring: null,
    eventDraft: {
      ...emptyEvent,
      group_id: groupDetail.id,
      timezone: canonicalTimezone(groupDetail.timezone),
      ...prefilledSlot(prefill, availableVenues),
    },
    groupDetail,
    isGroupOwner: isOwner,
    isGroupManager: isManager,
    isGroupMember: isMember,
    isGroupIssuer: isIssuer,
    availableHost,
    canManageTickets: true,
    hackathonEnabled: !!groupDetail?.hackathon_enabled,
    tracks: groupDetail?.tracks || [],
    venues: availableVenues,
    tags: groupDetail?.event_tag_list || [],
  } as CreateEventPageDataType
}
