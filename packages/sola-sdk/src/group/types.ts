import type {Place} from '../place'
import {Profile, SocialMedia} from '../profile'
import {TeamRef} from '../team/team'

export interface Group {
    id: string
    name: string
    nickname: string | null
    image_url: string | null
    logo_url: string | null
    created_at?: string
    /** Who bears the service fee on a WeChat Pay refund. Set by platform admins only. */
    wechat_refund_fee_mode?: 'none' | 'organizer' | 'buyer'
    wechat_refund_fee_percent?: number
}

/**
 * The :detail view — the full group-page payload.
 */
export interface GroupDetail extends Group {
    bio: string | null
    location: string | null
    timezone: string | null
    start_date: string | null
    end_date: string | null
    active: boolean
    home_banner?: string | null
    home_banner_link?: string | null
    banner_image_url: string | null
    banner_link_url: string | null
    banner_text: string | null
    featured_image_url: string | null
    social_links: SocialMedia | null
    group_tags: string[] | null
    /**
     * The homepage pop-up city request: null (never asked), pending,
     * approved (shown on the homepage) or rejected. Asking is filling in the
     * group's city and dates; a platform admin decides.
     */
    popup_city_status?: PopupCityStatus | null
    popup_city_requested_at?: string | null
    event_tag_list: string[] | null
    requirement_tag_list: string[] | null
    venue_tag_list: string[] | null
    self_service_ticket_refunds?: boolean
    can_publish_event: string
    can_join_event: string
    can_view_event: string
    /** When true, an event created by anyone but a manager/owner is forced into
     *  "pending" status server-side and needs a manager's #approve before it's
     *  visible to anyone but its owner. */
    require_event_approval: boolean
    /** Whether this group shows discussion boards. Off unless a manager turns
     *  it on — and the deployment's own DISCUSSION_ENABLED is authoritative
     *  above it, so true here still means nothing where the feature is off. */
    discussion_enabled: boolean
    /** manager | member | everyone — who may start a topic. A board's own
     *  visibility narrows this further; the two are ANDed, not ORed. */
    can_post_topic: string
    /** Per-group opt-in for the Google Maps display (marker map, event map,
     *  group-home map view). The deployment's own NEXT_PUBLIC_ENABLE_GOOGLE_MAP
     *  is the other half of the gate — both must be true for a map to render. */
    map_enabled: boolean
    /** Polls, gated the same way as discussion: this AND the deployment's
     *  POLL_ENABLED / NEXT_PUBLIC_POLL. */
    poll_enabled: boolean
    /** manager | member | everyone — who may create a poll. Voting is looser:
     *  any member may vote while a poll is open. */
    can_create_poll: string
    /** Hackathons, gated the same way: this AND HACKATHON_ENABLED / NEXT_PUBLIC_HACKATHON. */
    community_projects_enabled?: boolean
    community_projects_intro?: string | null
    hackathon_enabled: boolean
    /** manager | member | everyone — who may create a hackathon. Defaults to manager. */
    can_create_hackathon: string
    /** Community profiles ("People" tab), gated the same way: this AND
     *  SOCIAL_PROFILE_ENABLED / NEXT_PUBLIC_SOCIAL_PROFILE. */
    social_profile_enabled?: boolean
    /** manager | member | everyone — who may read published cards. Defaults to member. */
    can_view_social_profile?: string
    /** Managers' note shown at the top of the People tab. */
    social_profile_intro?: string | null
    /** The one event whose tickets grant membership in this group; null until a
     *  manager designates one. At most one per group. */
    group_ticket_event_id: string | null
    memberships_count: number
    events_count: number
    parent_id: string | null
    parent: Group | null
    children: Group[]
    tracks: Track[]
    venues: Venue[]
    /** The floor plan itself is getGroupFloorPlan. */
    has_floor_plan?: boolean
    // No roster: pages that list members fetch getMembershipByGroupId.
    owner?: Profile | null
    managers_count?: number
    /** The signed-in viewer's own membership: null for a non-member, absent
     *  when the group was fetched without the viewer's authToken. */
    current_membership?: Membership | null
}

/**
 * A group as the homepage community list renders it — the API's `:card` view.
 * Narrower than GroupDetail (no memberships/tracks/venues sub-resources) but
 * wider than Group, which lacks the two counts the card puts on screen.
 */
export interface Community extends Group {
    bio: string | null
    location: string | null
    active: boolean
    memberships_count: number
    events_count: number
    parent_id: string | null
    /** Curation tags (pin/top/featured) — what the admin controls read and write. */
    group_tags: string[] | null
}

export interface Membership {
    id: string
    role: string
    active: boolean
    /**
     * Whether this owner/manager gets emailed when someone who isn't a group
     * admin creates an event in the group. Meaningless on a plain member row —
     * the backend refuses to set it there. Defaults to true.
     */
    admin_notification: boolean
    created_at: string
    /** Null = permanent. Set only by a membership_card purchase; past this time, Member status no longer applies. */
    expires_at: string | null
    user: Profile
    /**
     * The teams this person is in, within THIS group. Sent with the roster so
     * the badges and the team filter need no second request — the roster is
     * fetched whole and filtered in the browser, exactly like the name search.
     */
    teams: TeamRef[]
}

/**
 * The :with_group view — memberships listed from a user's perspective.
 */
export interface MembershipDetail extends Omit<Membership, 'user'> {
    user?: Profile
    group: Group
}

export interface GroupWithOwner extends Group {
    owner?: Profile
    role?: string
}

export type Weekday = 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday'

export interface VenueAvailability {
    id?: string
    day_of_week: Weekday | null   // weekly slot; null for date-specific overrides
    day: string | null            // 'YYYY-MM-DD'; null for weekly slots
    intervals: [string, string][] // e.g. [["09:30","21:00"]]; empty = closed
    role_required?: string | null
}

export interface Venue {
    id: string
    name: string
    capacity: number | null
    website: string | null
    about: string | null
    amenities: string[] | null
    tags: string[] | null
    featured_image_url: string | null
    /** Overall booking window — a venue with no bounds here is bookable any date. */
    start_date: string | null
    end_date: string | null
    archived: boolean
    /** false: shown on the floor plan and venue list, but events cannot book it. */
    bookable?: boolean
    /** The zone of the group's floor plan (FloorPlan.zones[].id) that is this venue. */
    floor_plan_zone?: string | null
    /** Where the venue is (address and map links). */
    place?: Place | null
}

/**
 * A group's floor plan, drawn as SVG (FloorPlanSvg). Coordinates are in a
 * width × height box. Data, not markup: soon accepts only these keys.
 * A compact read (pages) leaves out the static layer — art, texts, quads,
 * circles — which is then GroupFloorPlan.art_url, a cached SVG image.
 */
export interface FloorPlan {
    version: 1
    width: number
    height: number
    /** Line art: one path, filled even-odd. */
    art?: string
    texts?: {text: string, x: number, y: number, size: number, rotate?: number, length?: number, outline?: boolean, cjk?: boolean}[]
    quads?: [number, number][][]
    circles?: {cx: number, cy: number, r: number, dashed?: boolean}[]
    zones: {id: string, name: string, points: [number, number][]}[]
}

export interface GroupFloorPlan {
    group_id: string
    floor_plan: FloorPlan | null
    /** The static layer as SVG; changes whenever the plan does. */
    art_path?: string | null
    /** art_path on the API host (set by getGroupFloorPlan). */
    art_url?: string | null
    venues: VenueDetail[]
}

/**
 * The :with_availability view (venue detail), plus the writable fields.
 */
export interface VenueDetail extends Venue {
    availabilities: VenueAvailability[]
    group_id?: string
    place_id?: string | null
    require_approval?: boolean
    image_urls?: string[]
    track_ids?: string[]
}

export interface TrackRole {
    id: string
    role: string
    created_at?: string
    user: Profile
}

export interface Track {
    id: string
    name: string
    title: string
    description: string | null
    image_url: string | null
    is_private: boolean | null
    start_date: string | null
    end_date: string | null
    created_at?: string
    group?: Group
}

export interface TrackDetail extends Track {
    track_roles: TrackRole[]
}

export type PopupCityStatus = 'pending' | 'approved' | 'rejected'

/** GET /handles/check — see soon's HandleCheck. */
export type HandleCheckReason =
    'blank' | 'invalid_characters' | 'too_short' | 'too_long' | 'hyphen_edge' | 'hyphen_repeat' | 'reserved' | 'taken'

export interface HandleCheckResult {
    name: string
    available: boolean
    reason: HandleCheckReason | null
    suggestions: string[]
}
