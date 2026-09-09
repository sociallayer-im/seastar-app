'use client'

import {useState} from 'react'
import Link from 'next/link'
import {useRouter} from 'next/navigation'
import {Dictionary} from '@/lang'
import {
    GroupDetail, Profile, PollDetail as PollDetailType,
    votePoll, retractVote, deletePoll, pollAction, exportPollCsv
} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import {getAuth} from '@/utils'
import {Badge} from '@/components/shadcn/Badge'
import {Button} from '@/components/shadcn/Button'
import {Slider} from '@/components/shadcn/Slider'
import {useToast} from '@/components/shadcn/Toast/use-toast'
import useModal from '@/components/client/Modal/useModal'
import useConfirmDialog from '@/hooks/useConfirmDialog'
import DialogReason from '@/components/client/DialogReason'
import Avatar from '@/components/Avatar'
import dynamic from 'next/dynamic'

const DynamicLocalTime = dynamic(() => import('@/components/client/LocalTime'), {ssr: false})

/**
 * One poll: the question, the vote control for its type, then the results
 * this viewer may see.
 *
 * Every vote call returns the whole refreshed detail, and the page replaces
 * its state with it wholesale — so what is on screen after a click is what
 * the server actually counted, under this viewer's visibility, rather than a
 * local guess that has to be reconciled.
 */
export default function PollDetail({lang, groupDetail, poll: initial, currProfile}: {
    lang: Dictionary,
    groupDetail: GroupDetail,
    poll: PollDetailType,
    currProfile: Profile | null
}) {
    const router = useRouter()
    const {toast} = useToast()
    const {openModal} = useModal()
    const {showConfirmDialog} = useConfirmDialog()

    const [poll, setPoll] = useState(initial)
    const [busy, setBusy] = useState(false)
    const returnTo = `/event/${groupDetail.name}/poll/${poll.id}`

    const tokenOrSignIn = () => {
        const token = getAuth()
        if (!token) router.push(`/signin?return=${returnTo}`)
        return token
    }

    const run = async (fn: () => Promise<unknown>, after?: () => void) => {
        setBusy(true)
        try {
            await fn()
            after?.()
        } catch (e: unknown) {
            toast({variant: 'destructive', title: e instanceof Error ? e.message : 'Failed'})
        } finally {
            setBusy(false)
        }
    }

    const cast = (vote: {optionId?: string, optionIds?: string[], value?: number}) => {
        const token = tokenOrSignIn()
        if (!token) return
        return run(async () => {
            setPoll(await votePoll({params: {pollId: poll.id, ...vote, authToken: token}, clientMode: CLIENT_MODE}))
        })
    }

    const retract = () => {
        const token = tokenOrSignIn()
        if (!token) return
        return run(async () => {
            setPoll(await retractVote({params: {pollId: poll.id, authToken: token}, clientMode: CLIENT_MODE}))
        })
    }

    // single: clicking the chosen option retracts; another option switches.
    const pickSingle = (optionId: string) =>
        poll.my_vote === optionId ? retract() : cast({optionId})

    // multiple: the server takes the full set, so toggle locally and send it.
    const toggleMultiple = (optionId: string) => {
        const current = Array.isArray(poll.my_vote) ? poll.my_vote : []
        const next = current.includes(optionId) ? current.filter(id => id !== optionId) : [...current, optionId]
        return next.length ? cast({optionIds: next}) : retract()
    }

    const action = (name: 'close' | 'flag' | 'unflag', reason?: string) => {
        const token = getAuth()
        if (!token) return
        return run(
            () => pollAction({params: {pollId: poll.id, action: name, reason, authToken: token}, clientMode: CLIENT_MODE}),
            () => router.refresh()
        )
    }

    const closePoll = () => showConfirmDialog({
        lang, title: lang['Close Poll'], content: lang['Close this poll? Nobody can vote after this.'],
        onConfig: () => action('close')
    })

    const hidePoll = () => openModal({
        content: close => <DialogReason lang={lang} title={lang['Hide this poll']}
            description={lang['The author will still see it, along with this reason.']}
            confirmLabel={lang['Hide']} onConfirm={reason => action('flag', reason)} close={close!}/>
    })

    const removePoll = () => {
        const token = getAuth()
        if (!token) return
        showConfirmDialog({
            lang, title: lang['Delete'], content: lang['Delete this permanently?'],
            onConfig: () => run(
                () => deletePoll({params: {pollId: poll.id, authToken: token}, clientMode: CLIENT_MODE}),
                () => { router.push(`/event/${groupDetail.name}?tab=poll`); router.refresh() }
            )
        })
    }

    const download = (by: 'option' | 'voter') => {
        const token = getAuth()
        if (!token) return
        return run(async () => {
            const csv = await exportPollCsv({params: {pollId: poll.id, by, authToken: token}, clientMode: CLIENT_MODE})
            const url = URL.createObjectURL(new Blob([csv], {type: 'text/csv'}))
            const a = document.createElement('a')
            a.href = url
            a.download = `poll-${poll.id}-${by}.csv`
            a.click()
            URL.revokeObjectURL(url)
        })
    }

    const visibilityLabel = poll.visibility === 'public' ? lang['Votes are public']
        : poll.visibility === 'participants' ? lang['Only who voted is shown, not what']
        : lang['Votes are anonymous']

    // The roster with per-person choices is only sent when they may be seen,
    // and only then is the per-voter export offered — the server would 403
    // it otherwise, and a button that always fails is a bug report.
    const canExportVoters = poll.can_edit && !!poll.voters?.length && poll.voters.some(v => 'choice' in v)

    return <div className="max-w-[720px] mx-auto">
        <Link className="text-sm text-blue-500 underline" href={`/event/${groupDetail.name}?tab=poll`}>
            ← {lang['Polls']}
        </Link>

        <div className="flex-row-item-center flex-wrap gap-1 mt-3">
            <Badge variant={poll.closed ? 'past' : 'upcoming'}>{poll.closed ? lang['Poll closed'] : lang['Open']}</Badge>
            {poll.flagged && <Badge variant="private">{lang['Hidden']}</Badge>}
            <span className="text-xs text-gray-500">{visibilityLabel}</span>
        </div>

        <h1 className="text-2xl font-semibold mt-2">{poll.title}</h1>

        <div className="flex-row-item-center gap-2 mt-2 text-sm text-gray-500 flex-wrap">
            <Avatar profile={poll.user} size={20}/>
            <span>{poll.user?.nickname || poll.user?.name}</span>
            <span>·</span>
            <span><DynamicLocalTime value={poll.created_at}/></span>
            {!!poll.close_at && !poll.closed &&
                <span className="ml-auto">{lang['Closes at']} <DynamicLocalTime value={poll.close_at}/></span>}
        </div>

        {poll.flagged &&
            <div className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mt-3">
                {lang['This poll is hidden']}
                {!!poll.flag_reason && <div className="mt-1 text-xs">{poll.flag_reason}</div>}
            </div>
        }

        {!!poll.content && <div className="text-sm mt-4 whitespace-pre-wrap leading-6">{poll.content}</div>}

        <div className="mt-6">
            {poll.poll_type === 'number'
                ? <NumberVote poll={poll} lang={lang} busy={busy} onVote={value => cast({value})} onRetract={retract}/>
                : <ChoiceVote poll={poll} lang={lang} busy={busy}
                    onPick={poll.poll_type === 'multiple' ? toggleMultiple : pickSingle}/>
            }
        </div>

        <div className="text-xs text-gray-500 mt-3 flex-row-item-center gap-2 flex-wrap">
            <span>{poll.votes_count} {lang['Voters']}</span>
            {!poll.can_see_results && <span>· {lang['Results are hidden for now']}</span>}
            {!currProfile && !poll.closed &&
                <Link className="text-blue-500 underline ml-auto" href={`/signin?return=${returnTo}`}>{lang['Sign in to vote']}</Link>}
            {!!currProfile && !poll.can_vote && !poll.closed &&
                <span className="ml-auto">{lang['You are not eligible to vote']}</span>}
        </div>
        <div className="text-xs text-gray-500 mt-1">
            {lang['Who can vote']}: {
                poll.eligible_groups.length || poll.eligible_teams.length
                    ? [...poll.eligible_groups.map(g => g.nickname || g.name), ...poll.eligible_teams.map(t => t.name)].join(', ')
                    : lang['Members of this group']
            }
        </div>

        {!!poll.voters?.length &&
            <div className="mt-6">
                <div className="text-sm font-semibold mb-2">{lang['Voters']}</div>
                <div className="flex flex-col gap-2">
                    {poll.voters.map(v =>
                        <div key={v.id} className="flex-row-item-center gap-2 text-sm">
                            <Avatar profile={v} size={20}/>
                            <span>{v.nickname || v.name}</span>
                            {'choice' in v &&
                                <span className="text-gray-500 ml-auto">{describeChoice(poll, v.choice)}</span>}
                        </div>
                    )}
                </div>
            </div>
        }

        {(poll.can_edit || poll.can_manage) &&
            <div className="flex-row-item-center gap-2 mt-8 flex-wrap">
                {poll.editable && poll.can_edit &&
                    <Link href={`/event/${groupDetail.name}/poll/${poll.id}/edit`}
                        className="text-sm text-blue-500 underline">{lang['Edit']}</Link>}
                {!poll.closed &&
                    <Button variant="secondary" disabled={busy} onClick={closePoll}>{lang['Close Poll']}</Button>}
                {poll.can_manage &&
                    <Button variant="secondary" disabled={busy} onClick={() => poll.flagged ? action('unflag') : hidePoll()}>
                        {poll.flagged ? lang['Unhide'] : lang['Hide']}
                    </Button>}
                <Button variant="secondary" disabled={busy} onClick={removePoll}>{lang['Delete']}</Button>
                <Button variant="secondary" disabled={busy} onClick={() => download('option')}>{lang['Export results']}</Button>
                {canExportVoters &&
                    <Button variant="secondary" disabled={busy} onClick={() => download('voter')}>{lang['Export votes']}</Button>}
            </div>
        }
    </div>
}

function describeChoice(poll: PollDetailType, choice: string | string[] | number | undefined) {
    if (choice === undefined || choice === null) return ''
    if (typeof choice === 'number') return String(choice)
    const ids = Array.isArray(choice) ? choice : [choice]
    return ids.map(id => poll.options.find(o => o.id === id)?.title ?? '').filter(Boolean).join(', ')
}

/** single = radio semantics, multiple = checkbox semantics; one row per option. */
function ChoiceVote({poll, lang, busy, onPick}: {
    poll: PollDetailType, lang: Dictionary, busy: boolean, onPick: (optionId: string) => void
}) {
    const chosen = new Set(Array.isArray(poll.my_vote) ? poll.my_vote : poll.my_vote ? [String(poll.my_vote)] : [])
    const total = poll.votes_count
    return <div className="flex flex-col gap-2">
        {poll.poll_type === 'multiple' &&
            <div className="text-xs text-gray-400">{lang['Choose any that apply']}</div>}
        {poll.options.map(o => {
            const picked = chosen.has(o.id)
            const pct = o.votes_count === null || !total ? null : Math.round(o.votes_count * 100 / total)
            return <button key={o.id} disabled={busy || !poll.can_vote}
                onClick={() => onPick(o.id)}
                className={`relative overflow-hidden text-left rounded-lg border px-3 py-2 duration-200 ${
                    picked ? 'border-gray-900' : 'border-gray-200'} ${poll.can_vote ? 'hover:border-gray-400' : 'cursor-default'}`}>
                {pct !== null &&
                    <div className="absolute inset-y-0 left-0 bg-gray-100 -z-0" style={{width: `${pct}%`}}/>}
                <div className="relative flex-row-item-center gap-2 text-sm">
                    <i className={`text-lg ${poll.poll_type === 'multiple'
                        ? (picked ? 'uil-check-square' : 'uil-square')
                        : (picked ? 'uil-check-circle' : 'uil-circle')}`}/>
                    <span className="flex-1">{o.title}</span>
                    {o.votes_count !== null &&
                        <span className="text-xs text-gray-500">{o.votes_count}{pct !== null && ` · ${pct}%`}</span>}
                </div>
            </button>
        })}
    </div>
}

/**
 * A slider, not a number field: dragging updates the shown value locally and
 * only letting go submits, so a drag is one request rather than one per step.
 */
function NumberVote({poll, lang, busy, onVote, onRetract}: {
    poll: PollDetailType, lang: Dictionary, busy: boolean,
    onVote: (value: number) => void, onRetract: () => void
}) {
    const min = poll.min_value ?? 0
    const max = poll.max_value ?? 10
    const mine = typeof poll.my_vote === 'number' ? poll.my_vote : null
    const [local, setLocal] = useState<number>(mine ?? Math.round((min + max) / 2))

    return <div>
        <div className="flex-row-item-center gap-3">
            <span className="text-xs text-gray-500">{min}</span>
            <Slider className="flex-1" min={min} max={max} step={1}
                value={[local]}
                disabled={busy || !poll.can_vote}
                onValueChange={v => setLocal(v[0])}
                onValueCommit={v => onVote(v[0])}/>
            <span className="text-xs text-gray-500">{max}</span>
            <span className="w-8 text-right font-semibold">{local}</span>
        </div>
        <div className="flex-row-item-center gap-3 text-xs text-gray-500 mt-2 flex-wrap">
            {mine !== null && <span>{lang['Your score']}: {mine}</span>}
            {mine !== null && poll.can_vote &&
                <button className="underline" disabled={busy} onClick={onRetract}>{lang['Retract Vote']}</button>}
            {!!poll.stats && poll.stats.count > 0 &&
                <span className="ml-auto">{lang['Average']} {poll.stats.average} · {lang['Median']} {poll.stats.median}</span>}
        </div>
        {!!poll.stats && poll.stats.count > 0 &&
            <div className="flex items-end gap-1 h-16 mt-3">
                {Array.from({length: max - min + 1}, (_, i) => min + i).map(v => {
                    const n = poll.stats!.histogram[String(v)] ?? 0
                    const peak = Math.max(...Object.values(poll.stats!.histogram))
                    return <div key={v} className="flex-1 flex flex-col items-center justify-end h-full" title={`${v}: ${n}`}>
                        <div className="w-full bg-gray-300 rounded-t-sm" style={{height: `${peak ? n * 100 / peak : 0}%`}}/>
                        <span className="text-[10px] text-gray-400">{v}</span>
                    </div>
                })}
            </div>
        }
    </div>
}
