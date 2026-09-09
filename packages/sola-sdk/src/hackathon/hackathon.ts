import {SolaSdkFunctionParams} from '../types'
import {request, Paginated, SolaApiError} from '../request'
import {getSdkConfig} from '../client'
import {
    Hackathon, HackathonDetail, HackathonDraft, HackathonStatus,
    HackathonProject, HackathonProjectDetail, HackathonProjectDraft, HackathonProjectStatus,
} from './types'
import {TeamRef} from '../team/team'

/**
 * Hackathons on a group's event home. Same two switches as polls — soon's
 * HACKATHON_ENABLED and the group's `hackathon_enabled` — and either one off
 * makes every endpoint here 404. Treat a 404 as "no hackathons here".
 *
 * Registration is not here: it is the ordinary Event a hackathon points at
 * (`event_id`), with all the usual participant/form/ticket calls.
 */

export const getHackathons = async ({params, clientMode}: SolaSdkFunctionParams<{
    groupId: string,
    status?: HackathonStatus,
    page?: number,
    limit?: number,
    authToken?: string,
}>) => {
    return await request<Paginated<Hackathon>>('/hackathons', {
        params: {group_id: params.groupId, status: params.status, page: params.page, limit: params.limit},
        authToken: params.authToken, clientMode, noCache: true
    })
}

export const getHackathon = async ({params, clientMode}: SolaSdkFunctionParams<{
    hackathonId: string,
    authToken?: string,
}>) => {
    return await request<HackathonDetail>(`/hackathons/${params.hackathonId}`, {
        authToken: params.authToken, clientMode, noCache: true
    })
}

export const createHackathon = async ({params, clientMode}: SolaSdkFunctionParams<{
    draft: HackathonDraft,
    authToken: string,
}>) => {
    return await request<HackathonDetail>('/hackathons', {
        method: 'POST', body: {hackathon: params.draft},
        authToken: params.authToken, clientMode
    })
}

export const updateHackathon = async ({params, clientMode}: SolaSdkFunctionParams<{
    hackathonId: string,
    draft: Partial<HackathonDraft>,
    authToken: string,
}>) => {
    return await request<HackathonDetail>(`/hackathons/${params.hackathonId}`, {
        method: 'PATCH', body: {hackathon: params.draft},
        authToken: params.authToken, clientMode
    })
}

export const deleteHackathon = async ({params, clientMode}: SolaSdkFunctionParams<{
    hackathonId: string,
    authToken: string,
}>) => {
    return await request(`/hackathons/${params.hackathonId}`, {
        method: 'DELETE', authToken: params.authToken, clientMode
    })
}

export const hackathonAction = async ({params, clientMode}: SolaSdkFunctionParams<{
    hackathonId: string,
    action: 'publish' | 'unpublish' | 'flag' | 'unflag' | 'restore',
    reason?: string,
    authToken: string,
}>) => {
    return await request<HackathonDetail>(`/hackathons/${params.hackathonId}/${params.action}`, {
        method: 'POST',
        body: params.reason ? {reason: params.reason} : undefined,
        authToken: params.authToken, clientMode
    })
}

/** Replace the track list. Removing a track a project still uses is refused (422). */
export const updateHackathonTracks = async ({params, clientMode}: SolaSdkFunctionParams<{
    hackathonId: string,
    tracks: NonNullable<HackathonDraft['tracks']>,
    authToken: string,
}>) => {
    return await request<HackathonDetail>(`/hackathons/${params.hackathonId}/tracks`, {
        method: 'PATCH', body: {tracks: params.tracks},
        authToken: params.authToken, clientMode
    })
}

/**
 * Snapshot the registration event's judges into a group Team, so a poll can
 * name them as eligible voters. Re-running diffs the roster. `skipped` lists
 * judges without an account or outside the group.
 */
export const syncJudgesTeam = async ({params, clientMode}: SolaSdkFunctionParams<{
    hackathonId: string,
    authToken: string,
}>) => {
    return await request<{team: TeamRef, added: number, removed: number, skipped: string[]}>(
        `/hackathons/${params.hackathonId}/judges_team`,
        {method: 'POST', authToken: params.authToken, clientMode}
    )
}

/** Projects CSV as text. Not a plain link: the token travels in a header. */
export const exportHackathonCsv = async ({params, clientMode}: SolaSdkFunctionParams<{
    hackathonId: string,
    authToken: string,
}>) => {
    const base = getSdkConfig(clientMode).api
    const resp = await fetch(`${base}/api/v1/hackathons/${params.hackathonId}/export`, {
        headers: {Authorization: `Bearer ${params.authToken}`},
        cache: 'no-store'
    })
    if (!resp.ok) {
        const data = await resp.json().catch(() => ({}))
        throw new SolaApiError((data as any).error || `Request failed (${resp.status})`, resp.status)
    }
    return await resp.text()
}

// ---- projects ----

export const getHackathonProjects = async ({params, clientMode}: SolaSdkFunctionParams<{
    hackathonId: string,
    trackId?: string,
    recruiting?: boolean,
    status?: HackathonProjectStatus,
    sort?: 'stars' | 'newest',
    page?: number,
    limit?: number,
    authToken?: string,
}>) => {
    return await request<Paginated<HackathonProject>>('/hackathon_projects', {
        params: {
            hackathon_id: params.hackathonId, track_id: params.trackId,
            recruiting: params.recruiting ? 'true' : undefined,
            status: params.status, sort: params.sort, page: params.page, limit: params.limit
        },
        authToken: params.authToken, clientMode, noCache: true
    })
}

export const getHackathonProject = async ({params, clientMode}: SolaSdkFunctionParams<{
    projectId: string,
    authToken?: string,
}>) => {
    return await request<HackathonProjectDetail>(`/hackathon_projects/${params.projectId}`, {
        authToken: params.authToken, clientMode, noCache: true
    })
}

export const createHackathonProject = async ({params, clientMode}: SolaSdkFunctionParams<{
    draft: HackathonProjectDraft,
    authToken: string,
}>) => {
    return await request<HackathonProjectDetail>('/hackathon_projects', {
        method: 'POST', body: {hackathon_project: params.draft},
        authToken: params.authToken, clientMode
    })
}

export const updateHackathonProject = async ({params, clientMode}: SolaSdkFunctionParams<{
    projectId: string,
    draft: Partial<HackathonProjectDraft>,
    authToken: string,
}>) => {
    return await request<HackathonProjectDetail>(`/hackathon_projects/${params.projectId}`, {
        method: 'PATCH', body: {hackathon_project: params.draft},
        authToken: params.authToken, clientMode
    })
}

/** Drafts only; a submitted project cannot be deleted by its author. */
export const deleteHackathonProject = async ({params, clientMode}: SolaSdkFunctionParams<{
    projectId: string,
    authToken: string,
}>) => {
    return await request(`/hackathon_projects/${params.projectId}`, {
        method: 'DELETE', authToken: params.authToken, clientMode
    })
}

/**
 * One call for every project verb. Each returns the refreshed detail so the
 * caller can replace its state wholesale. `unsubmit`, `unstar` and `leave`
 * are the DELETE forms of `submit` and `star`; `leave` is DELETE on the
 * join path (there is no self-join — the owner adds members).
 */
export const hackathonProjectAction = async ({params, clientMode}: SolaSdkFunctionParams<{
    projectId: string,
    action: 'submit' | 'unsubmit' | 'star' | 'unstar' | 'leave',
    authToken: string,
}>) => {
    const del: Record<string, string> = {unsubmit: 'submit', unstar: 'star', leave: 'join'}
    const path = del[params.action] || params.action
    return await request<HackathonProjectDetail>(`/hackathon_projects/${params.projectId}/${path}`, {
        method: del[params.action] ? 'DELETE' : 'POST',
        authToken: params.authToken, clientMode
    })
}

export const reviewHackathonProject = async ({params, clientMode}: SolaSdkFunctionParams<{
    projectId: string,
    decision: 'approve' | 'reject',
    note?: string,
    authToken: string,
}>) => {
    return await request<HackathonProjectDetail>(`/hackathon_projects/${params.projectId}/review`, {
        method: 'POST', body: {decision: params.decision, note: params.note},
        authToken: params.authToken, clientMode
    })
}

export const awardHackathonProject = async ({params, clientMode}: SolaSdkFunctionParams<{
    projectId: string,
    award: string | null,
    authToken: string,
}>) => {
    return await request<HackathonProjectDetail>(`/hackathon_projects/${params.projectId}/award`, {
        method: 'POST', body: {award: params.award},
        authToken: params.authToken, clientMode
    })
}

export const addHackathonProjectMember = async ({params, clientMode}: SolaSdkFunctionParams<{
    projectId: string,
    userId: string,
    authToken: string,
}>) => {
    return await request<HackathonProjectDetail>(`/hackathon_projects/${params.projectId}/members`, {
        method: 'POST', body: {user_id: params.userId},
        authToken: params.authToken, clientMode
    })
}

export const removeHackathonProjectMember = async ({params, clientMode}: SolaSdkFunctionParams<{
    projectId: string,
    userId: string,
    authToken: string,
}>) => {
    return await request<HackathonProjectDetail>(`/hackathon_projects/${params.projectId}/members/${params.userId}`, {
        method: 'DELETE', authToken: params.authToken, clientMode
    })
}

export const transferHackathonProject = async ({params, clientMode}: SolaSdkFunctionParams<{
    projectId: string,
    userId: string,
    authToken: string,
}>) => {
    return await request<HackathonProjectDetail>(`/hackathon_projects/${params.projectId}/transfer`, {
        method: 'POST', body: {user_id: params.userId},
        authToken: params.authToken, clientMode
    })
}

export const flagHackathonProject = async ({params, clientMode}: SolaSdkFunctionParams<{
    projectId: string,
    action: 'flag' | 'unflag',
    reason?: string,
    authToken: string,
}>) => {
    return await request(`/hackathon_projects/${params.projectId}/${params.action}`, {
        method: 'POST', body: params.reason ? {reason: params.reason} : undefined,
        authToken: params.authToken, clientMode
    })
}
