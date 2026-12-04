/**
 * Community profiles ("社区名片", soon design/SOCIAL_PROFILE.md): one card per
 * member per group. Name and avatar come from the user; the card carries no
 * contact details.
 *
 * The tag vocabulary is Sola Agent's (sola-agent/src/profile-v2.ts) and soon's
 * SocialProfile::ROLE_TAGS / FIELD_TAGS — change all three together. soon
 * silently drops values outside it.
 */
export const SOCIAL_PROFILE_ROLE_TAGS = [
    'founder', 'engineer', 'designer', 'researcher', 'investor', 'product',
    'student', 'artist', 'marketing', 'operator', 'creator',
] as const

export const SOCIAL_PROFILE_FIELD_TAGS = [
    'ai', 'hardware', 'robotics', 'web3', 'biotech', 'health', 'education', 'media',
    'games', 'climate', 'finance', 'social_impact', 'consumer', 'enterprise', 'art',
] as const

export type SocialProfileRoleTag = typeof SOCIAL_PROFILE_ROLE_TAGS[number]
export type SocialProfileFieldTag = typeof SOCIAL_PROFILE_FIELD_TAGS[number]

/** Limits enforced by soon's SocialProfile model. */
export const SOCIAL_PROFILE_LIMITS = {
    headline: 120,
    intro: 2000,
    offering: 1000,
    seeking: 1000,
    want_to_meet: 500,
    role_tags: 3,
    field_tags: 5,
    links: 8,
    link_name: 40,
    link_url: 500,
} as const

/** page — written on sola.day; agent — drafted by Sola Agent through OAuth (always a draft). */
export type SocialProfileSource = 'page' | 'agent'

export interface SocialProfileUser {
    id: string,
    name: string | null,
    nickname: string | null,
    image_url: string | null,
}

/** SocialProfileBlueprint. */
export interface SocialProfile {
    id: string,
    group_id: string,
    headline: string | null,
    intro: string | null,
    role_tags: string[],
    field_tags: string[],
    offering: string | null,
    seeking: string | null,
    want_to_meet: string | null,
    /** name → http(s) URL */
    links: Record<string, string>,
    source: SocialProfileSource,
    /** null while a draft */
    published_at: string | null,
    created_at?: string,
    updated_at?: string,
    published: boolean,
    /** Taken down by a group manager. Only the author and managers ever see a hidden card. */
    hidden: boolean,
    user: SocialProfileUser,
    /** The viewer is the author and an active member. */
    can_edit: boolean,
    /** The viewer manages the group (may hide/unhide). */
    can_manage: boolean,
}

/** Body of PUT .../social_profiles/mine. Omitted keys are left unchanged. */
export interface SocialProfileDraft {
    headline?: string,
    intro?: string,
    role_tags?: string[],
    field_tags?: string[],
    offering?: string,
    seeking?: string,
    want_to_meet?: string,
    links?: Record<string, string>,
}
