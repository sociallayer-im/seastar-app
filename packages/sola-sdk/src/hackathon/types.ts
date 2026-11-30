import {Profile} from '../profile/types'
import {Event} from '../event/types'

/**
 * Who may see submitted projects (soon design/HACKATHON_MODULE.md §3.3):
 *   always       — as soon as submitted
 *   after_submit — once the submission window closes
 *   after_review — once an organiser approves
 * Organisers and a project's own members always see it.
 */
export type HackathonProjectsVisibility = 'always' | 'after_submit' | 'after_review'

/** Who may create a project or be added to one: attending participants of the registration
 *  event, any group member, or anyone signed in. */
export type HackathonSubmitTier = 'participant' | 'member' | 'everyone'

export type HackathonStatus = 'draft' | 'published'

/** A track. Ids are minted by soon and stable across renames — reference by id, never by index. */
export interface HackathonTrack {
    id: string,
    title: string,
    description?: string | null,
    color?: string | null,
}

/** HackathonBlueprint default view — the list card. */
export interface Hackathon {
    id: string,
    group_id: string,
    /** The event that handles registration; null for a hackathon with no sign-up step. */
    event_id: string | null,
    title: string,
    tagline: string | null,
    cover_url: string | null,
    status: HackathonStatus,
    start_at: string | null,
    end_at: string | null,
    submit_open_at: string | null,
    submit_close_at: string | null,
    /** Derived: published and inside the submission window. */
    submission_open: boolean,
    /** Submitted projects. */
    projects_count: number,
    flagged: boolean,
    flag_reason: string | null,
    user: Profile,
    created_at: string,
    updated_at: string,
}

/** HackathonBlueprint :detail. */
export interface HackathonDetail extends Hackathon {
    content: string | null,
    projects_visibility: HackathonProjectsVisibility,
    can_submit_project: HackathonSubmitTier,
    tracks: HackathonTrack[],
    can_manage: boolean,
    /** May this viewer create a project (or be added to one). */
    can_submit: boolean,
    /** participant tier but the registration event has been deleted. */
    event_missing: boolean,
    /** The one project this viewer is on here, if any. */
    my_project_id: string | null,
    event: Event | null,
}

export interface HackathonDraft {
    group_id?: string,
    event_id?: string | null,
    title: string,
    tagline?: string,
    content?: string,
    cover_url?: string,
    start_at?: string | null,
    end_at?: string | null,
    submit_open_at?: string | null,
    submit_close_at?: string | null,
    projects_visibility?: HackathonProjectsVisibility,
    can_submit_project?: HackathonSubmitTier,
    /** The full desired list; an entry with an id keeps it, one without mints a new id. */
    tracks?: {id?: string, title: string, description?: string, color?: string}[],
}

export type HackathonProjectStatus = 'draft' | 'submitted' | 'approved' | 'rejected'

/** HackathonProjectBlueprint default view — the project wall card. */
export interface HackathonProject {
    id: string,
    hackathon_id: string,
    track_id: string | null,
    track_ids?: string[],
    title: string,
    tagline: string | null,
    cover_url: string | null,
    tech: string[],
    seeking: string[],
    recruiting: boolean,
    submitted_at: string | null,
    award: string | null,
    stars_count: number,
    members_count: number,
    status: HackathonProjectStatus,
    flagged: boolean,
    flag_reason: string | null,
    /** The owner. */
    user: Profile,
    created_at: string,
    updated_at: string,
}

export interface HackathonProjectMember extends Profile {
    role: 'owner' | 'member',
}

export interface HackathonProjectDetail extends HackathonProject {
    content: string | null,
    repo_links?: string[],
    demo_links?: string[],
    video_links?: string[],
    repo_url: string | null,
    demo_url: string | null,
    video_url: string | null,
    approved_at: string | null,
    rejected_at: string | null,
    /** Present only for the owner and organisers. */
    review_note?: string | null,
    track: HackathonTrack | null,
    tracks?: HackathonTrack[],
    members: HackathonProjectMember[],
    starred_by_me: boolean,
    can_edit: boolean,
    can_submit: boolean,
    can_unsubmit: boolean,
    can_manage: boolean,
    is_owner: boolean,
    is_member: boolean,
}

export interface HackathonProjectDraft {
    hackathon_id?: string,
    track_id?: string | null,
    track_ids?: string[],
    repo_links?: string[],
    demo_links?: string[],
    video_links?: string[],
    title: string,
    tagline?: string,
    content?: string,
    cover_url?: string,
    repo_url?: string,
    demo_url?: string,
    video_url?: string,
    tech?: string[],
    seeking?: string[],
    recruiting?: boolean,
}
