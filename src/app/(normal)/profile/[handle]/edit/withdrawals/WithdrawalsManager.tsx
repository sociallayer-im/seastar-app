'use client'

import {Dictionary} from '@/lang'
import {Button} from '@/components/shadcn/Button'
import {Input} from '@/components/shadcn/Input'
import {useToast} from '@/components/shadcn/Toast/use-toast'
import {useEffect, useState} from 'react'
import {formatOrderAmount, getAuth} from '@/utils'
import {refundFeeRuleText} from '@/utils/refund_fee'
import {CLIENT_MODE} from '@/app/config'
import {
    Withdrawal,
    WithdrawalGroup,
    createWithdrawal,
    getGroupWithdrawals,
    getWithdrawalBalance,
    getWithdrawalPools
} from '@sola/sdk'

// A pool is a group's shared balance or the caller's own share in a group
// (revenue a manager routed to them as an event's organizer), so the group
// id alone does not name one.
const poolKey = (g: WithdrawalGroup) => `${g.personal ? 'me' : 'group'}:${g.id}`

const STATUS_LABEL: Record<Withdrawal['status'], string> = {
    pending: 'Awaiting settlement',
    completed: 'Settled',
    rejected: 'Rejected'
}

const STATUS_TONE: Record<Withdrawal['status'], string> = {
    pending: 'bg-blue-50 text-blue-700',
    completed: 'bg-green-50 text-green-700',
    rejected: 'bg-red-50 text-red-600'
}

/**
 * WeChat Pay runs single-merchant mode: every group's WeChat revenue sits in
 * the platform's own merchant account, not the organizer's, so it is settled
 * out by hand rather than transferred automatically. A withdrawal always
 * requests the group's entire available balance and is settled offline —
 * there is no live payout status beyond pending/completed/rejected.
 *
 * Balance is pooled per GROUP: a group can have more than one manager, and
 * the balance any of them sees is the same shared pool, not a personal cut
 * — so this starts with a group picker rather than a single balance. A
 * member whose event revenue a manager routed to them also sees their own
 * pool in that group here, and only they can withdraw it.
 *
 * The page is built around the two things a manager is unsure of when asking
 * for money: "is this number right?" (the breakdown) and "is it going to the
 * right account?" (a review step, with the account from last time filled in
 * rather than typed again from memory).
 */
export default function WithdrawalsManager({lang}: { lang: Dictionary }) {
    const {toast} = useToast()
    const [groups, setGroups] = useState<WithdrawalGroup[] | null>(null)
    const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null)
    const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([])
    const [step, setStep] = useState<'idle' | 'form' | 'review'>('idle')
    const [bankName, setBankName] = useState('')
    const [bankAccountNumber, setBankAccountNumber] = useState('')
    const [bankAccountName, setBankAccountName] = useState('')
    const [prefilled, setPrefilled] = useState(false)
    const [showErrors, setShowErrors] = useState(false)
    const [busy, setBusy] = useState(false)

    const selectedGroup = groups?.find(g => poolKey(g) === selectedGroupId) ?? null
    const personal = !!selectedGroup?.personal
    const money = (minor?: number | null) => formatOrderAmount(minor ?? 0, selectedGroup?.currency || 'cny')

    const loadGroups = async () => {
        const authToken = getAuth()
        if (!authToken) return
        try {
            const list = await getWithdrawalPools({params: {authToken}, clientMode: CLIENT_MODE})
            setGroups(list)
            // Open on the pool that has money waiting, not merely the first.
            setSelectedGroupId(prev => prev && list.some(g => poolKey(g) === prev)
                ? prev
                : (() => { const g = list.find(g => g.available_amount > 0) ?? list[0]; return g ? poolKey(g) : null })())
        } catch (e) {
            // Backend without WECHAT_PAY_ENABLED 404s — render nothing useful.
            console.error(e)
            setGroups([])
        }
    }

    const loadWithdrawals = async (pool: WithdrawalGroup) => {
        const authToken = getAuth()
        if (!authToken) return
        try {
            setWithdrawals(await getGroupWithdrawals({params: {groupId: pool.id, personal: pool.personal, authToken}, clientMode: CLIENT_MODE}))
        } catch (e) {
            console.error(e)
            setWithdrawals([])
        }
    }

    const refreshSelectedGroupBalance = async (pool: WithdrawalGroup) => {
        const authToken = getAuth()
        if (!authToken) return
        try {
            const bal = await getWithdrawalBalance({params: {groupId: pool.id, personal: pool.personal, authToken}, clientMode: CLIENT_MODE})
            setGroups(prev => prev?.map(g => poolKey(g) === poolKey(pool) ? {...g, ...bal} : g) ?? prev)
        } catch (e) {
            console.error(e)
        }
    }

    useEffect(() => {
        loadGroups()
    }, [])

    useEffect(() => {
        setStep('idle')
        setWithdrawals([])
        if (selectedGroup) loadWithdrawals(selectedGroup)
    }, [selectedGroupId])

    // The account this group was last paid to (a rejected request's account
    // is exactly the one not to offer again).
    const lastAccount = withdrawals.find(w => w.status !== 'rejected')

    const openForm = () => {
        if (lastAccount) {
            setBankName(lastAccount.bank_name)
            setBankAccountNumber(lastAccount.bank_account_number)
            setBankAccountName(lastAccount.bank_account_name)
        }
        setPrefilled(!!lastAccount)
        setShowErrors(false)
        setStep('form')
    }

    const complete = !!bankName.trim() && !!bankAccountNumber.trim() && !!bankAccountName.trim()

    const handleWithdraw = async () => {
        if (!selectedGroup || !complete) return
        const authToken = getAuth()
        if (!authToken) return
        setBusy(true)
        try {
            await createWithdrawal({
                params: {
                    groupId: selectedGroup.id,
                    personal,
                    bankName: bankName.trim(),
                    bankAccountNumber: bankAccountNumber.trim(),
                    bankAccountName: bankAccountName.trim(),
                    authToken
                },
                clientMode: CLIENT_MODE
            })
            setStep('idle')
            toast({description: lang['Withdrawal requested'], variant: 'success'})
        } catch (e: unknown) {
            toast({
                description: e instanceof Error ? e.message : lang['Withdrawal request failed'],
                variant: 'destructive'
            })
        } finally {
            // Also after a failure: the usual reason is that a co-manager
            // just withdrew the same pool, and the balance shown is stale.
            await Promise.all([loadWithdrawals(selectedGroup), refreshSelectedGroupBalance(selectedGroup)])
            setBusy(false)
        }
    }

    if (groups === null) return null

    const hasBreakdown = selectedGroup?.gross_amount !== undefined
    const pendingAmount = selectedGroup?.pending_amount
        ?? withdrawals.filter(w => w.status === 'pending').reduce((sum, w) => sum + w.amount, 0)
    const required = (value: string) => showErrors && !value.trim()
        ? <div className="err-msg text-red-500 text-xs mt-1">{lang['Required']}</div> : null

    return <div className="max-w-lg mx-auto px-4 py-6">
        <div className="font-semibold text-lg mb-1">{lang['WeChat Pay Withdrawals']}</div>
        <div className="text-xs text-gray-500 mb-4">{lang['WeChat Pay withdrawal intro']}</div>

        {!groups.length &&
            <div className="text-sm text-gray-400 py-8 text-center">{lang['No groups to manage withdrawals for']}</div>
        }

        {groups.length > 1 &&
            <select
                className="w-full mb-4 border border-gray-200 rounded-lg p-2 text-sm"
                value={selectedGroupId ?? ''}
                disabled={busy}
                onChange={e => setSelectedGroupId(e.target.value)}>
                {groups.map(g => <option key={poolKey(g)} value={poolKey(g)}>
                    {g.name}{g.personal ? ` · ${lang['My event revenue']}` : ''} · {formatOrderAmount(g.available_amount, g.currency)}
                </option>)}
            </select>
        }

        {!!selectedGroup &&
            <div className="border border-gray-200 rounded-lg p-4 mb-4">
                {personal &&
                    <div className="text-xs text-gray-500 mb-2">
                        {lang['Personal pool note'].replace('{group}', selectedGroup.name)}
                    </div>}
                <div className="text-xs text-gray-500">{lang['Available to withdraw']}</div>
                <div className="text-2xl font-semibold mt-1">{money(selectedGroup.available_amount)}</div>

                {hasBreakdown &&
                    <div className="mt-3 text-xs text-gray-600 border-t border-gray-100 pt-3 space-y-1">
                        <BreakdownRow label={lang['Withdrawal received']} value={money(selectedGroup.gross_amount)}/>
                        {!!selectedGroup.refunded_amount &&
                            <BreakdownRow label={lang['Withdrawal refunded']} value={`− ${money(selectedGroup.refunded_amount)}`}/>}
                        {!!selectedGroup.refunding_amount &&
                            <BreakdownRow label={lang['Withdrawal refunding']} value={`− ${money(selectedGroup.refunding_amount)}`}/>}
                        <BreakdownRow
                            label={lang['Withdrawal fee'].replace('{pct}', String(selectedGroup.fee_percent ?? ''))}
                            value={`− ${money(selectedGroup.fee_amount)}`}/>
                        {!!selectedGroup.refund_fee_amount &&
                            <BreakdownRow label={lang['Withdrawal refund fees']} value={`− ${money(selectedGroup.refund_fee_amount)}`}/>}
                        {!!selectedGroup.held_amount &&
                            <BreakdownRow label={lang['Withdrawal held']} value={`− ${money(selectedGroup.held_amount)}`}/>}
                        {!!selectedGroup.total_withdrawn &&
                            <BreakdownRow label={lang['Cumulative withdrawn']} value={`− ${money(selectedGroup.total_withdrawn)}`}/>}
                        {!!pendingAmount &&
                            <BreakdownRow label={lang['Awaiting settlement']} value={`− ${money(pendingAmount)}`}/>}
                    </div>
                }
                {!!selectedGroup.overdrawn_amount &&
                    <div className="text-xs text-amber-700 bg-amber-50 rounded-sm p-2 mt-3">
                        {lang['Withdrawal overdrawn notice'].replace('{amount}', money(selectedGroup.overdrawn_amount))}
                    </div>
                }
                {!hasBreakdown &&
                    <div className="text-xs text-gray-500 mt-2">
                        {lang['Cumulative withdrawn']}: {money(selectedGroup.total_withdrawn)}
                    </div>
                }

                {hasBreakdown && <>
                    {/* The two rules that decide this number and are not
                        visible in it: when revenue unlocks, and what a refund
                        costs. An organizer should not find either out from a
                        balance that is lower than they expected. */}
                    <div className="text-xs text-gray-500 mt-3">
                        {lang['Withdrawal held note'].replace('{days}', String(selectedGroup.hold_days_without_event ?? 7))}
                    </div>
                    <div className="text-xs text-gray-500 mt-1">
                        {refundFeeRuleText(lang, selectedGroup.refund_fee_mode, selectedGroup.fee_percent)}{' '}
                        {lang['Refund fee rule set by platform']}
                    </div>
                </>}

                {/* This balance is shared: any manager of this group sees and can
                    draw against the same pool, not a personal cut of it. */}
                {!personal &&
                    <div className="text-xs text-gray-400 mt-2">{lang['This balance is shared with the group\'s other managers.']}</div>}

                {!!pendingAmount &&
                    <div className="text-xs text-blue-700 bg-blue-50 rounded-sm p-2 mt-3">
                        {lang['Withdrawal pending notice'].replace('{amount}', money(pendingAmount))}
                    </div>
                }

                {step === 'idle' && <>
                    <Button
                        variant={'primary'}
                        size={'sm'}
                        className="mt-3"
                        disabled={selectedGroup.available_amount <= 0}
                        onClick={openForm}>
                        {lang['Withdraw All']}
                    </Button>
                    {selectedGroup.available_amount <= 0 &&
                        <div className="text-xs text-gray-400 mt-2">
                            {pendingAmount ? lang['Withdrawal nothing more yet'] : lang['Withdrawal nothing yet']}
                        </div>
                    }
                </>}

                {step === 'form' &&
                    <div className="mt-4">
                        <div className="text-sm font-semibold mb-2">{lang['Withdrawal where to send']}</div>
                        {prefilled &&
                            <div className="text-xs text-gray-500 mb-2">{lang['Withdrawal prefilled']}</div>}
                        <div className="text-sm mb-1">{lang['Bank Name']}</div>
                        <Input inputSize={'md'} className="w-full" value={bankName} maxLength={80}
                            onChange={e => setBankName(e.target.value)}/>
                        {required(bankName)}
                        <div className="text-sm mb-1 mt-2">{lang['Bank Account Number']}</div>
                        <Input inputSize={'md'} className="w-full" value={bankAccountNumber} maxLength={64}
                            inputMode="text" autoComplete="off"
                            onChange={e => setBankAccountNumber(e.target.value)}/>
                        {required(bankAccountNumber)}
                        <div className="text-sm mb-1 mt-2">{lang['Bank Account Holder Name']}</div>
                        <Input inputSize={'md'} className="w-full" value={bankAccountName} maxLength={80}
                            onChange={e => setBankAccountName(e.target.value)}/>
                        {required(bankAccountName)}
                        <div className="flex-row-item-center mt-3">
                            <Button variant={'primary'} size={'sm'} onClick={() => {
                                setShowErrors(true)
                                if (complete) setStep('review')
                            }}>
                                {lang['Withdrawal review']}
                            </Button>
                            <Button variant={'secondary'} size={'sm'} className="ml-2" onClick={() => setStep('idle')}>
                                {lang['Cancel']}
                            </Button>
                        </div>
                    </div>
                }

                {step === 'review' &&
                    <div className="mt-4">
                        <div className="text-sm font-semibold mb-2">{lang['Withdrawal check details']}</div>
                        <div className="bg-gray-50 rounded-sm p-3 text-sm space-y-1">
                            <BreakdownRow label={lang['Withdrawal amount']} value={money(selectedGroup.available_amount)} strong/>
                            <BreakdownRow label={lang['Bank Name']} value={bankName.trim()}/>
                            <BreakdownRow label={lang['Bank Account Number']} value={bankAccountNumber.trim()}/>
                            <BreakdownRow label={lang['Bank Account Holder Name']} value={bankAccountName.trim()}/>
                        </div>
                        <div className="text-xs text-gray-500 mt-2">{lang['Withdrawal review note']}</div>
                        <div className="flex-row-item-center mt-3">
                            <Button variant={'primary'} size={'sm'} disabled={busy} onClick={handleWithdraw}>
                                {lang['Confirm Withdrawal']}
                            </Button>
                            <Button variant={'secondary'} size={'sm'} className="ml-2" disabled={busy}
                                    onClick={() => setStep('form')}>
                                {lang['Back']}
                            </Button>
                        </div>
                    </div>
                }
            </div>
        }

        {!!selectedGroup && <>
            <div className="font-semibold text-sm mb-2">{lang['Withdrawal Records']}</div>
            {!withdrawals.length && <div className="text-sm text-gray-400 py-4 text-center">{lang['No withdrawal records yet']}</div>}
            {withdrawals.map(w =>
                <div key={w.id} className="border-b border-gray-100 py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                        <div className="text-sm font-semibold">{formatOrderAmount(w.amount, w.currency)}</div>
                        <div className="text-xs text-gray-400 mt-0.5 break-all">
                            {w.bank_name} · {w.bank_account_number} · {w.bank_account_name}
                        </div>
                        <div className="text-xs text-gray-400">
                            {!!w.requested_by && `${lang['Requested by']} ${w.requested_by} · `}
                            {new Date(w.created_at).toLocaleString()}
                        </div>
                        {w.status !== 'pending' && !!w.processed_at &&
                            <div className="text-xs text-gray-400">
                                {lang[STATUS_LABEL[w.status] as keyof typeof lang] || w.status} · {new Date(w.processed_at).toLocaleString()}
                            </div>
                        }
                        {!!w.note && <div className="text-xs text-gray-600 mt-0.5">{w.note}</div>}
                        {w.status === 'rejected' &&
                            <div className="text-xs text-gray-500 mt-0.5">{lang['Withdrawal rejected note']}</div>}
                    </div>
                    <span className={`text-xs px-1.5 py-0.5 rounded-sm whitespace-nowrap ${STATUS_TONE[w.status]}`}>
                        {lang[STATUS_LABEL[w.status] as keyof typeof lang] || w.status}
                    </span>
                </div>
            )}
        </>}
    </div>
}

function BreakdownRow({label, value, strong}: { label: string, value: string, strong?: boolean }) {
    return <div className={`flex items-start justify-between gap-4 ${strong ? 'font-semibold' : ''}`}>
        <span className="text-gray-500">{label}</span>
        <span className="text-right break-all">{value}</span>
    </div>
}
