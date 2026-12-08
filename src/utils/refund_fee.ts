import type {Dictionary} from '@/lang'
import type {RefundFeeMode} from '@sola/sdk'
import {fill} from '@/lang'

export type {RefundFeeMode}

const RULE_KEY: Record<RefundFeeMode, keyof Dictionary> = {
    none: 'Refund fee rule none',
    organizer: 'Refund fee rule organizer',
    buyer: 'Refund fee rule buyer'
}

/**
 * The group's WeChat refund-fee rule, as a sentence for the organizer. One
 * place, because the same rule is shown wherever an organizer makes a decision
 * it affects: pricing a ticket, the withdrawals page, the payment settings.
 *
 * `mode` undefined (an older backend, or a caller who may not read the
 * group's balance) still says a fee may apply — silence would read as "none".
 */
export function refundFeeRuleText(lang: Dictionary, mode?: RefundFeeMode | null, percent?: number | null) {
    const key = mode && RULE_KEY[mode] ? RULE_KEY[mode] : 'Refund fee rule unknown'
    return fill(lang[key], {pct: String(percent ?? 4)})
}
