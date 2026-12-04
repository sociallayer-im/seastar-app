import {Dictionary} from '@/lang'
import {SocialProfileUser} from '@sola/sdk'

/**
 * Display name of a role or field tag. Labels are Sola Agent's TAG_LABELS
 * (sola-agent/src/profile-v2.ts); a value the dictionary does not know (a
 * newer vocabulary than this build) is shown as-is rather than dropped.
 */
export function tagLabel(lang: Dictionary, tag: string): string {
    const key = `Profile tag: ${tag}` as keyof Dictionary
    return (lang[key] as string | undefined) || tag
}

export function profileUserName(user: SocialProfileUser): string {
    return user.nickname || user.name || 'Sola member'
}
