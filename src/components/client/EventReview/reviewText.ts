import {Dictionary, fill} from '@/lang'

/**
 * Why an event is held for review, as sentences: the group's rule, the venue's
 * rule, or both. One wording for the form, the event page, the reviewer's
 * list — so submitter and reviewer read the same explanation.
 */
export function reviewReasonLines(reasons: string[] | null | undefined, lang: Dictionary, names: {
    group: string, venue?: string | null
}): string[] {
    const lines: string[] = []
    if (reasons?.includes('group')) lines.push(fill(lang['Review reason group'], {group: names.group}))
    if (reasons?.includes('venue')) lines.push(fill(lang['Review reason venue'], {venue: names.venue || lang['Venue']}))
    return lines
}
