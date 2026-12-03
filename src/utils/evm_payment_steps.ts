// viem-free part of the EVM payment flow: step labels and pure helpers.
// Kept separate so DialogTicket can render without loading viem — the heavy
// executePayHubPayment in ./evm_payment is dynamically imported on pay click.

export type PaymentStep =
    | 'idle'
    | 'connecting'
    | 'switching_chain'
    | 'checking_allowance'
    | 'approving'
    | 'waiting_approve'
    | 'sending_payment'
    | 'waiting_confirm'
    | 'verifying'
    | 'done'
    | 'error'

export const PAYMENT_STEP_LABEL: Record<PaymentStep, string> = {
    idle: '',
    connecting: 'Connecting wallet...',
    switching_chain: 'Switching network...',
    checking_allowance: 'Checking allowance...',
    approving: 'Approving token spend...',
    waiting_approve: 'Waiting for approval confirmation...',
    sending_payment: 'Sending payment...',
    waiting_confirm: 'Waiting for confirmation...',
    verifying: 'Verifying payment...',
    done: 'Payment successful!',
    error: '',
}

// soon's ids are 13-char TSIDs in soon's own base32 alphabet (lib/tsid.rb:
// "234567abcdefghijklmnopqrstuvwxyz"), encoding a 64-bit integer. PayHub's
// productId/itemId must be that integer, because that is what soon's
// EvmPaymentVerifier decodes the order's ids to and compares against.
//
// This used to decode with the Crockford alphabet and skip characters it did
// not know (i, l, o, u), which produced a different number than the backend
// expected; the backend still accepts that legacy value during the rollout.
// Ids migrated from the old numeric scheme are plain decimal strings.
const SOON_TSID_ALPHABET = '234567abcdefghijklmnopqrstuvwxyz'
const TSID_LENGTH = 13
export function tsidToBigInt(id: string): bigint {
    const value = id.trim().toLowerCase()
    if (value.length !== TSID_LENGTH && /^\d+$/.test(value)) return BigInt(value)

    let acc = BigInt(0)
    for (const ch of value) {
        const idx = SOON_TSID_ALPHABET.indexOf(ch)
        if (idx === -1) throw new Error(`Invalid id for on-chain payment: ${id}`)
        acc = acc * BigInt(32) + BigInt(idx)
    }
    return acc
}

/** Returns token address for the selected chain from a payment method */
export function resolveTokenAddress(
    method: {token_address?: string | null; chain_token_addresses?: Record<string, string> | null},
    chain: string,
): string {
    return method.chain_token_addresses?.[chain] || method.token_address || ''
}
