import {Profile} from '../profile/types'
import {Group} from '../group/types'
import {TeamRef} from '../team/team'

/** single: one option; multiple: any number; number: a score on a slider. */
export type PollType = 'single' | 'multiple' | 'number'

/**
 * Who may see who voted / what they chose (soon design/POLL_MODULE.md §2.4):
 *   public       — roster and each person's choice
 *   participants — roster only; choices stay aggregate
 *   secret       — aggregate only
 * Managers see everything regardless.
 */
export type PollVisibility = 'public' | 'participants' | 'secret'

/** When the aggregate counts become visible. */
export type PollResults = 'always' | 'on_vote' | 'on_close' | 'manager_only'

/** PollBlueprint default view — the list card. */
export interface Poll {
    id: string,
    group_id: string,
    title: string,
    poll_type: PollType,
    min_value: number | null,
    max_value: number | null,
    visibility: PollVisibility,
    results: PollResults,
    close_at: string | null,
    closed_at: string | null,
    /** Derived: closed_at set, or close_at in the past. */
    closed: boolean,
    /** Distinct voters, whatever the type. */
    votes_count: number,
    flagged: boolean,
    flag_reason: string | null,
    /** Who may vote. Both empty = members of the poll's group. */
    eligible_group_ids: string[],
    eligible_team_ids: string[],
    user: Profile,
    created_at: string,
    updated_at: string,
}

export interface PollOption {
    id: string,
    title: string,
    position: number,
    /** null when this viewer may not see results — not 0. */
    votes_count: number | null,
}

export interface PollNumberStats {
    count: number,
    average: number | null,
    median: number | null,
    /** value → how many chose it */
    histogram: Record<string, number>,
}

/** A row of the roster; `choice` present only where choices are visible. */
export interface PollVoter extends Profile {
    voted_at: string,
    choice?: string | string[] | number,
}

/** PollBlueprint :detail. `my_vote` is an option id, option ids, or a number by type. */
export interface PollDetail extends Poll {
    content: string | null,
    /** Title/options still editable — false once the post-first-vote grace expires. */
    editable: boolean,
    can_vote: boolean,
    /** The eligibility lists as names, for the page to explain who may vote. */
    eligible_groups: Group[],
    eligible_teams: TeamRef[],
    can_edit: boolean,
    can_manage: boolean,
    can_see_results: boolean,
    my_vote: string | string[] | number | null,
    options: PollOption[],
    stats: PollNumberStats | null,
    /** Absent (null) when the roster is hidden from this viewer. */
    voters: PollVoter[] | null,
}

export interface PollDraft {
    group_id?: string,
    title: string,
    content?: string,
    poll_type?: PollType,
    min_value?: number | null,
    max_value?: number | null,
    visibility?: PollVisibility,
    results?: PollResults,
    close_at?: string | null,
    /** The full desired list; an entry with an id renames, one without creates. */
    options?: {id?: string, title: string}[],
    eligible_group_ids?: string[],
    eligible_team_ids?: string[],
}
