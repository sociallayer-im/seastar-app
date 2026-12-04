import {SolaSdkFunctionParams} from '../types'
import {request, Paginated} from '../request'
import {SocialProfile, SocialProfileDraft} from './types'

/**
 * Community profiles on a group's event home. Same two switches as polls and
 * hackathons — soon's SOCIAL_PROFILE_ENABLED and the group's
 * `social_profile_enabled` — and either one off makes every endpoint here
 * 404. So does a viewer the group's `can_view_social_profile` leaves out.
 * Treat a 404 as "no profiles here".
 */

export const getSocialProfiles = async ({params, clientMode}: SolaSdkFunctionParams<{
    groupId: string,
    roleTag?: string,
    fieldTag?: string,
    /** Matched against headline, intro, offering, seeking and want_to_meet. */
    q?: string,
    page?: number,
    limit?: number,
    authToken?: string,
}>) => {
    return await request<Paginated<SocialProfile>>(`/groups/${params.groupId}/social_profiles`, {
        params: {
            role_tag: params.roleTag, field_tag: params.fieldTag, q: params.q,
            page: params.page, limit: params.limit
        },
        authToken: params.authToken, clientMode, noCache: true
    })
}

/** The viewer's own card in this group — draft, hidden or published. null when they have none. */
export const getMySocialProfile = async ({params, clientMode}: SolaSdkFunctionParams<{
    groupId: string,
    authToken: string,
}>) => {
    const res = await request<SocialProfile | null>(`/groups/${params.groupId}/social_profiles/mine`, {
        authToken: params.authToken, clientMode, noCache: true
    })
    return res || null
}

/**
 * Create or update the viewer's card. `publish` true publishes, false turns it
 * back into a draft, omitted leaves the published state as it is. Needs an
 * active membership (403 otherwise).
 */
export const upsertMySocialProfile = async ({params, clientMode}: SolaSdkFunctionParams<{
    groupId: string,
    draft?: SocialProfileDraft,
    publish?: boolean,
    authToken: string,
}>) => {
    return await request<SocialProfile>(`/groups/${params.groupId}/social_profiles/mine`, {
        method: 'PUT',
        body: {social_profile: params.draft, publish: params.publish},
        authToken: params.authToken, clientMode
    })
}

export const deleteMySocialProfile = async ({params, clientMode}: SolaSdkFunctionParams<{
    groupId: string,
    authToken: string,
}>) => {
    return await request(`/groups/${params.groupId}/social_profiles/mine`, {
        method: 'DELETE', authToken: params.authToken, clientMode
    })
}

export const getSocialProfile = async ({params, clientMode}: SolaSdkFunctionParams<{
    profileId: string,
    authToken?: string,
}>) => {
    return await request<SocialProfile>(`/social_profiles/${params.profileId}`, {
        authToken: params.authToken, clientMode, noCache: true
    })
}

/** Group managers only. Returns the refreshed card. */
export const hideSocialProfile = async ({params, clientMode}: SolaSdkFunctionParams<{
    profileId: string,
    authToken: string,
}>) => {
    return await request<SocialProfile>(`/social_profiles/${params.profileId}/hide`, {
        method: 'POST', authToken: params.authToken, clientMode
    })
}

export const unhideSocialProfile = async ({params, clientMode}: SolaSdkFunctionParams<{
    profileId: string,
    authToken: string,
}>) => {
    return await request<SocialProfile>(`/social_profiles/${params.profileId}/unhide`, {
        method: 'POST', authToken: params.authToken, clientMode
    })
}
