import {Profile} from '../profile'
import {Group} from '../group'
import {MapPlace, Place} from '../place'

export type EventKind = null | "talk" | "panel" | "workshop" | "activity" | "seminar" | "conference" | "meetup" | "networking" | "training" | "exhibition" | "other" | "hackathon" | "demoday" | "social" | "openmic" | "wellness" | "tour"

/** VenueRefBlueprint — all an embedded event's venue ever carries. Fetch the
 *  venue by id (getVenueDetailById) for capacity/about/amenities/etc. */
export interface EventVenueRef {
    id: string,
    name: string,
}

/** TrackRefBlueprint — all an embedded event's track ever carries. */
export interface EventTrackRef {
    id: string,
    title: string,
}

/**
 * EventBlueprint (default view). Geo lives on `place`
 * (place.latitude/longitude); the event cover image is `image_url`.
 */
export interface Event {
    /** Only on a pending event: why it is held for review — the group's
     *  rule ("group"), the venue's ("venue"), or both. */
    review_reasons?: string[] | null
    id: string,
    title: string,
    start_time: string,
    end_time: string,
    timezone: string | null,
    status: string | null,
    visibility: string | null,
    meeting_url: string | null,
    external_url: string | null,
    category: string | null,
    kind: EventKind,
    tags: string[] | null,
    pinned: boolean,
    max_participant: number | null,
    participant_count: number,
    require_approval: boolean | null,
    image_url: string | null,
    notes: string | null,
    /** Confirmed-attendees-only image (group QR code); the API omits it unless
     *  the viewer is the organizer or a settled attendee. */
    image_note?: string | null,
    recurring_id: string | null,
    form_id: string | null,
    created_at: string,
    group: Group | null,
    place: Place | null,
    /** Where to show and open in a map: the event's place, else its venue's. */
    map_place?: MapPlace | null,
    venue: EventVenueRef | null,
    owner: Profile,
    track: EventTrackRef | null,
}

export interface EventWithJoinStatus extends Event {
    has_tickets?: boolean
    is_attending: boolean
    is_starred: boolean
    is_owner: boolean
}

/** EventBlueprint :extended — GET /events/:id. */
export interface TicketWaitlistEntry {
    ticket_id: string
    status: 'waiting' | 'offered'
}

export interface EventDetail extends Event {
    ticket_waitlist?: {
        ticket_ids: string[]
        current_entry: TicketWaitlistEntry | null
    }
    requirement_tags?: string[] | null
    waitlist_enabled?: boolean
    registration_full?: boolean
    content: string | null
    event_roles: EventRole[] | null
    /** Absent when the event was fetched with `includeParticipants: false` —
     *  fetch the list with getEventParticipants instead. */
    participants?: Participant[] | null
    /** The viewer's own RSVP, or null if they haven't joined. Emitted whenever
     *  the request carried a token, so it survives `participants` being left
     *  out. Undefined for an anonymous request. */
    current_participant?: Participant | null
    /** Event detail only, signed-in: whether the viewer may edit this event —
     *  the API's own rule (EventPolicy#update?). Prefer it to rebuilding the
     *  rule from memberships and roles. */
    can_edit?: boolean
    /** Narrower than can_edit (EventPolicy#manage_tickets?): false for a
     *  speaker, who edits the event but not its tickets, promo codes or roles. */
    can_manage_tickets?: boolean
    /** Registration form answers and their CSV: owner, group admins, hosts and co-hosts. */
    can_view_submissions?: boolean
    group_pass_required?: boolean
    group_pass_allows_join?: boolean
    activity_history_categories?: string[] | null
    current_group_passes?: Ticket[]
    tickets: Ticket[] | null
}

/** TicketBlueprint (+ payment_methods in :extended). */
export interface Ticket {
    id: string,
    title: string | null,
    content: string | null,
    event_id: string,
    check_badge_class_id: string | null,
    /** Membership gate: only members of ANY of these groups may claim. Empty/null = open. */
    check_group_ids: string[] | null,
    quantity: number | null,
    end_time: string | null,
    need_approval: boolean | null,
    status: string,
    ticket_type: string,
    group_id: string | null,
    start_date: string | null,
    end_date: string | null,
    days_allowed: string[] | null,
    tracks_allowed: string[] | null,
    private_track_ids?: string[],
    created_at: string,
    /** Only meaningful when ticket_type is "membership_card" — how long a
     *  purchase grants/extends Member status for. Ignored otherwise. */
    membership_duration_days: number,
    payment_methods?: PaymentMethod[]
}

/** PaymentMethodBlueprint. */
export interface PaymentMethod {
    id?: string
    chain: string | null
    kind?: string | null // 'crypto' | 'fiat' | 'credit'
    token_name: string | null
    token_address?: string | null
    receiver_address: string | null
    price: number
    protocol: string | null
    chains?: string[]
    /** 'usd' | 'cny' on fiat rails; null on crypto, whose unit is token_name.
     *  Set by the backend from the rail, so it never has to be sent on create. */
    currency?: string | null
    /** Which of the owner's Stripe keys this method charges to (chain 'stripe' only). */
    stripe_setting_id?: string | null
    _destroy?: string
}

/** ParticipantBlueprint. */
export interface Participant {
    id: string,
    /** attending | pending (awaiting approval) | waitlisted | declined | maybe | cancelled
     *  (withdrawn — the backend never lists these). Only "attending" holds a seat. */
    status: string | null,
    /** Derived summary of this participant's orders: succeeded | pending |
     *  cancelled, or null when the event has no ticket types. Never set on its own. */
    payment_status: string | null,
    /** When they RSVP'd — NOT a check-in marker. */
    registered_at: string | null,
    /** When a manager scanned them at the door; null until then. */
    checked_in_at: string | null,
    created_at: string | null,
    user: Profile,
}

/** `judge` is a hackathon jury seat: listed on the event, no edit rights (unlike every other role). */
export type EventRoleType = 'speaker' | 'co_host' | 'group_host' | 'custom_host' | 'judge' | 'member' | 'manager'

/** EventRoleBlueprint. */
export interface EventRole {
    id?: string
    event_id?: string | null
    item_id: string | null
    item_type: 'User' | 'Group',
    role: EventRoleType
    email?: string | null
    display_name: string | null
    image_url: string | null
    _destroy?: string
}

export interface TicketDraft extends Pick<Ticket, 'title' | 'content' | 'check_badge_class_id' | 'quantity' | 'end_time' | 'tracks_allowed' | 'ticket_type'> {
    id?: string
    payment_methods: PaymentMethod[]
    need_approval?: boolean | null
    check_group_ids?: string[] | null
    status?: string | null
    start_date?: string | null
    end_date?: string | null
    days_allowed?: string[] | null
    membership_duration_days?: number
    _destroy?: string
    // Form-only: the organizer chose "Payment" for this ticket. Lets the form
    // refuse to save it with no way to pay. Never sent to the API.
    payment_enabled?: boolean
}

/**
 * What the event editor holds. Flat location fields are resolved to a
 * place_id (see resolvePlaceId) before the write hits the API.
 */
export interface EventDraftType {
    id?: string
    title: string
    content: string | null
    notes?: string | null
    start_time: string
    end_time: string
    timezone: string | null
    status?: string | null
    visibility?: string | null
    group_id: string
    venue_id: string | null
    track_id: string | null
    meeting_url: string | null
    external_url?: string | null
    max_participant: number | null
    require_approval?: boolean | null
    category?: string | null
    kind?: EventKind
    tags: string[] | null
    requirement_tags?: string[] | null
    pinned?: boolean
    image_url?: string | null
    image_note?: string | null
    recurring_id?: string | null
    /** The event's application form, loaded so the editor can show it. The
     *  edit page used to omit both of these: `form` being absent made the
     *  application-form section render as OFF on an event that had one, and
     *  `form_id` being absent is the only reason that did not then clear it on
     *  save. Neither absence was intentional. */
    form_id?: string | null
    form?: EventForm | null
    tickets: TicketDraft[]
    event_roles: EventRole[] | null
    /** Designate this event as the group's ticket event (its tickets grant
     *  membership). Group-manager only; leave undefined to keep as-is. */
    is_group_ticket_event?: boolean
    // Flat location fields → resolvePlaceId
    location?: string | null
    formatted_address?: string | null
    geo_lat?: number | string | null
    geo_lng?: number | string | null
    location_data?: string | null
    amap_poi_id?: string | null
    country_code?: string | null
}

/** RecurringBlueprint (:with_events adds events). */
export interface Recurring {
    id: string,
    start_time: string | null,
    end_time: string | null,
    interval: string,
    timezone: string | null,
    event_count: number,
    created_at?: string,
    events?: Event[],
}

/** TicketItemBlueprint (user only present in :with_profile). */
export interface TicketItem {
    self_service_cancellation?: {
        status: 'available' | 'pending' | 'deadline_passed' | 'unavailable'
        deadline: string
        timezone: string
        /** What the buyer will actually be sent. */
        amount: number
        currency: string
        payment_provider: string | null
        /** Service fee withheld from the buyer under the group's rule (0 otherwise). */
        fee_amount?: number
        fee_percent?: number
    } | null
    id: string,
    status: string | null,
    ticket_id: string,
    user_id: string | null,
    event_id: string | null,
    chain: string | null,
    txhash: string | null,
    amount: number | null,
    discount_value: number | null,
    discount_data: string | null,
    participant_id: string | null,
    ticket_type: string,
    group_id: string | null,
    auth_type: string | null,
    tracks_allowed: string[] | null,
    payment_method_id: string | null,
    coupon_id: string | null,
    sender_address: string | null,
    selector_type: string | null,
    selector_address: string | null,
    original_price: number | null,
    protocol: string | null,
    created_at: string | null,
    /** As charged: 'usd' | 'cny' on fiat rails, null on crypto (whose amount is
     *  scaled by the token's decimals, not by 100). An order keeps the currency
     *  it was taken in even if the rail's default later changes. */
    currency?: string | null,
    user?: Profile,
}

/** FormField::FIELD_TYPES.
 *
 *  Every one of these stores a string in the answer's `value`; they differ
 *  only in the control the respondent gets and how the answer is rendered
 *  back. `image` and `file` store the uploaded URL — the upload happens first
 *  and the form only ever carries the link. `date` and `url` are not parsed or
 *  validated anywhere: a question whose type changed after it was answered
 *  still shows whatever was written. */
export type FormFieldType =
    'text' | 'textarea' | 'select' | 'multi_select' | 'date' | 'url' | 'image' | 'file'

/** A multi_select answer is its chosen options joined by this, in the single
 *  `value` every answer has — mirrors FormField::MULTI_VALUE_SEPARATOR. A
 *  single-select answer is therefore already a valid multi_select answer. */
export const MULTI_VALUE_SEPARATOR = '|'

/** FormFieldBlueprint. */
export interface EventFormField {
    id: string,
    label: string,
    field_type: FormFieldType,
    required: boolean,
    for_admin?: boolean,
    position: number,
    options: string[],
}

/** FormBlueprint :extended. */
export interface EventForm {
    id: string,
    title: string,
    description: string | null,
    published?: boolean,
    /** What a shareable /form/<slug> link is built from. */
    slug?: string,
    /** Set when an event uses this form as its registration questions. Such a
     *  form is answered by joining the event — posting to /forms/:slug/submissions
     *  is refused, because that path creates no participant. */
    event_id?: string | null,
    submission_message?: string | null,
    /** When true, anyone may read every submission — see the responses page.
     *  A property of the FORM, event-attached or not. */
    public_submissions?: boolean,
    /** Whether the CALLER may edit this form. A public form has readers who
     *  are signed in and are not its author; they must not be offered an
     *  editor link that only fails when followed. */
    can_edit?: boolean,
    created_at?: string,
    fields: EventFormField[],
}

export interface FormAnswer {
    id: string,
    form_field_id: string,
    value: string | null,
}

/** FormSubmissionBlueprint. */
export interface FormSubmission {
    id: string,
    form_id: string,
    user_id: string,
    status: string,
    starred: boolean,
    admin_note: string | null,
    submitted_at: string,
    /** When the answers were last CHANGED — a submission stays editable, so
     *  this and submitted_at diverge. */
    updated_at?: string,
    answers: FormAnswer[],
    user: Profile | null,
}

export type DiscountType = 'ratio' | 'amount'

/** CouponBlueprint (+code in :with_code). */
export interface Coupon {
    id?: string
    event_id?: string
    selector_type: string,
    code?: string
    label: string | null,
    receiver_address: string | null,
    discount_type: DiscountType,
    discount: number,
    applicable_ticket_ids: string[] | null,
    ticket_item_ids: string[] | null,
    expires_at: string | null,
    max_allowed_usages: number | null
    order_usage_count: number
    _destroy?: string
}
