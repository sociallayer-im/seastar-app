'use client'

import {useEffect, useState} from 'react'
import {useRouter} from 'next/navigation'
import {Dictionary} from '@/lang'
import {
    Group, GroupDetail, PollDetail, PollType, PollVisibility, PollResults, Team,
    createPoll, updatePoll, getTeams, getGroupDetailByName
} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import {getAuth} from '@/utils'
import {Button} from '@/components/shadcn/Button'
import {useToast} from '@/components/shadcn/Toast/use-toast'
import dayjs from '@/libs/dayjs'

/**
 * Create and edit share one form. On edit, whatever the server has locked
 * (type, range, options and title after the grace window; visibility after
 * the first vote) is shown disabled rather than hidden — the person should
 * see what the poll is, even where they can no longer change it.
 */
export default function PollForm({lang, group, poll}: {
    lang: Dictionary,
    group: GroupDetail,
    poll?: PollDetail
}) {
    const router = useRouter()
    const {toast} = useToast()

    const editing = !!poll
    const locked = editing && !poll.editable
    const visibilityLocked = editing && poll.votes_count > 0

    const [title, setTitle] = useState(poll?.title ?? '')
    const [content, setContent] = useState(poll?.content ?? '')
    const [pollType, setPollType] = useState<PollType>(poll?.poll_type ?? 'single')
    const [options, setOptions] = useState<{id?: string, title: string}[]>(
        poll?.options.map(o => ({id: o.id, title: o.title})) ?? [{title: ''}, {title: ''}]
    )
    const [minValue, setMinValue] = useState(poll?.min_value ?? 1)
    const [maxValue, setMaxValue] = useState(poll?.max_value ?? 10)
    const [visibility, setVisibility] = useState<PollVisibility>(poll?.visibility ?? 'public')
    const [results, setResults] = useState<PollResults>(poll?.results ?? 'always')
    const [closeAt, setCloseAt] = useState(poll?.close_at ? dayjs(poll.close_at).format('YYYY-MM-DDTHH:mm') : '')
    const [saving, setSaving] = useState(false)

    // Who may vote. 'members' is the default (no ids sent); 'custom' names
    // groups and/or teams. Teams are this group's own; groups can be the
    // parent, a child, or any handle typed in.
    const hasCustom = !!poll && (poll.eligible_group_ids.length > 0 || poll.eligible_team_ids.length > 0)
    const [eligibility, setEligibility] = useState<'members' | 'custom'>(hasCustom ? 'custom' : 'members')
    const [teams, setTeams] = useState<Team[]>([])
    const [teamIds, setTeamIds] = useState<string[]>(poll?.eligible_team_ids ?? [])
    const [groupPicks, setGroupPicks] = useState<Group[]>(poll?.eligible_groups ?? [])
    const [handleInput, setHandleInput] = useState('')
    const [searching, setSearching] = useState(false)
    useEffect(() => {
        const token = getAuth()
        if (!token) return
        getTeams({params: {groupId: group.id, authToken: token}, clientMode: CLIENT_MODE})
            .then(setTeams).catch(() => setTeams([]))
    }, [group.id])
    const nearbyGroups: Group[] = [group, ...(group.parent ? [group.parent] : []), ...(group.children ?? [])]
        .filter((g, i, all) => all.findIndex(x => x.id === g.id) === i)
    const toggleGroup = (g: Group) => setGroupPicks(ps =>
        ps.some(p => p.id === g.id) ? ps.filter(p => p.id !== g.id) : [...ps, g])
    const addByHandle = async () => {
        const handle = handleInput.trim()
        if (!handle) return
        setSearching(true)
        try {
            const found = await getGroupDetailByName({params: {groupName: handle}, clientMode: CLIENT_MODE})
            if (!found) toast({variant: 'destructive', title: 'Group not found'})
            else { if (!groupPicks.some(p => p.id === found.id)) setGroupPicks([...groupPicks, found]); setHandleInput('') }
        } finally {
            setSearching(false)
        }
    }

    const cleanOptions = options.map(o => ({...o, title: o.title.trim()})).filter(o => o.title)
    const eligibilityValid = eligibility === 'members' || teamIds.length > 0 || groupPicks.length > 0
    const valid = !!title.trim() && eligibilityValid && (pollType === 'number' ? minValue < maxValue : cleanOptions.length >= 2)

    const submit = async () => {
        const authToken = getAuth()
        if (!authToken) {
            router.push(`/signin?return=/event/${group.name}/poll/create`)
            return
        }
        if (!valid) return

        const draft = {
            title, content, results,
            close_at: closeAt ? new Date(closeAt).toISOString() : null,
            // Locked fields are left out entirely: sending an unchanged value
            // is harmless, but sending options at all after the grace window
            // is refused, so the list only travels while it may change.
            ...(locked ? {} : {
                poll_type: pollType,
                eligible_group_ids: eligibility === 'custom' ? groupPicks.map(g => g.id) : [],
                eligible_team_ids: eligibility === 'custom' ? teamIds : [],
                ...(pollType === 'number'
                    ? {min_value: minValue, max_value: maxValue}
                    : {options: cleanOptions})
            }),
            ...(visibilityLocked ? {} : {visibility})
        }

        setSaving(true)
        try {
            const saved = editing
                ? await updatePoll({params: {pollId: poll.id, draft, authToken}, clientMode: CLIENT_MODE})
                : await createPoll({params: {draft: {...draft, group_id: group.id}, authToken}, clientMode: CLIENT_MODE})
            router.push(`/event/${group.name}/poll/${saved.id}`)
            router.refresh()
        } catch (e: unknown) {
            toast({variant: 'destructive', title: e instanceof Error ? e.message : 'Failed'})
        } finally {
            setSaving(false)
        }
    }

    const input = 'w-full border border-gray-200 rounded-lg px-3 py-2 text-sm mt-1 disabled:bg-gray-50 disabled:text-gray-400'

    return <div className="max-w-[560px] mx-auto">
        <div className="text-xl font-semibold mb-4">{editing ? lang['Edit Poll'] : lang['New Poll']}</div>

        <label className="text-sm text-gray-500">{lang['Poll Title']}</label>
        <input className={input} maxLength={200} disabled={locked} value={title} onChange={e => setTitle(e.target.value)}/>

        <label className="text-sm text-gray-500 block mt-4">{lang['Description']}</label>
        <textarea className={`${input} min-h-[100px]`} value={content} onChange={e => setContent(e.target.value)}/>

        <label className="text-sm text-gray-500 block mt-4">{lang['Poll Type']}</label>
        <div className="flex-row-item-center gap-2 mt-1 flex-wrap">
            {(['single', 'multiple', 'number'] as PollType[]).map(t =>
                <Chip key={t} active={pollType === t} disabled={locked} onClick={() => setPollType(t)}>
                    {t === 'single' ? lang['Single choice'] : t === 'multiple' ? lang['Multiple choice'] : lang['Score']}
                </Chip>
            )}
        </div>

        {pollType === 'number'
            ? <div className="flex-row-item-center gap-3 mt-4">
                <div className="flex-1">
                    <label className="text-sm text-gray-500">{lang['Min']}</label>
                    <input type="number" className={input} disabled={locked} value={minValue}
                        onChange={e => setMinValue(Number(e.target.value))}/>
                </div>
                <div className="flex-1">
                    <label className="text-sm text-gray-500">{lang['Max']}</label>
                    <input type="number" className={input} disabled={locked} value={maxValue}
                        onChange={e => setMaxValue(Number(e.target.value))}/>
                </div>
            </div>
            : <div className="mt-4">
                <label className="text-sm text-gray-500">{lang['Options']}</label>
                {options.map((o, i) =>
                    <div key={o.id ?? `new-${i}`} className="flex-row-item-center gap-2">
                        <input className={input} maxLength={200} disabled={locked} value={o.title}
                            placeholder={`${lang['Option']} ${i + 1}`}
                            onChange={e => setOptions(options.map((x, j) => j === i ? {...x, title: e.target.value} : x))}/>
                        {!locked && options.length > 2 &&
                            <button className="text-gray-400 mt-1" onClick={() => setOptions(options.filter((_, j) => j !== i))}>✕</button>}
                    </div>
                )}
                {!locked && options.length < 20 &&
                    <button className="text-sm text-blue-500 underline mt-2" onClick={() => setOptions([...options, {title: ''}])}>
                        {lang['Add Option']}
                    </button>}
            </div>
        }

        <label className="text-sm text-gray-500 block mt-4">{lang['Who can vote']}</label>
        <div className="flex-row-item-center gap-2 mt-1 flex-wrap">
            <Chip active={eligibility === 'members'} disabled={locked} onClick={() => setEligibility('members')}>
                {lang['Members of this group']}
            </Chip>
            <Chip active={eligibility === 'custom'} disabled={locked} onClick={() => setEligibility('custom')}>
                {lang['Selected groups or teams']}
            </Chip>
        </div>
        {eligibility === 'custom' &&
            <div className="mt-2 rounded-lg border border-gray-200 p-3 text-sm">
                {!!teams.length && <>
                    <div className="text-xs text-gray-500 mb-1">{lang['Teams']}</div>
                    <div className="flex-row-item-center gap-3 flex-wrap mb-3">
                        {teams.map(t =>
                            <label key={t.id} className="flex-row-item-center gap-1 cursor-pointer">
                                <input type="checkbox" disabled={locked} checked={teamIds.includes(t.id)}
                                    onChange={() => setTeamIds(ids => ids.includes(t.id) ? ids.filter(i => i !== t.id) : [...ids, t.id])}/>
                                {t.name}
                            </label>
                        )}
                    </div>
                </>}
                <div className="text-xs text-gray-500 mb-1">{lang['Groups']}</div>
                <div className="flex-row-item-center gap-3 flex-wrap">
                    {[...nearbyGroups, ...groupPicks.filter(p => !nearbyGroups.some(g => g.id === p.id))].map(g =>
                        <label key={g.id} className="flex-row-item-center gap-1 cursor-pointer">
                            <input type="checkbox" disabled={locked} checked={groupPicks.some(p => p.id === g.id)}
                                onChange={() => toggleGroup(g)}/>
                            {g.nickname || g.name}
                        </label>
                    )}
                </div>
                {!locked &&
                    <div className="flex-row-item-center gap-2 mt-2">
                        <input className="flex-1 border border-gray-200 rounded-lg px-3 py-1.5 text-sm"
                            placeholder={lang['Add a group by handle']} value={handleInput}
                            onChange={e => setHandleInput(e.target.value)}
                            onKeyDown={e => { if (e.key === 'Enter') addByHandle() }}/>
                        <Button variant="secondary" size="sm" disabled={searching || !handleInput.trim()} onClick={addByHandle}>
                            {lang['Add']}
                        </Button>
                    </div>
                }
                <div className="text-xs text-gray-400 mt-2">{lang['Managers of this group can always vote.']}</div>
            </div>
        }

        <label className="text-sm text-gray-500 block mt-4">{lang['Who can see who voted']}</label>
        <select className={input} disabled={visibilityLocked} value={visibility}
            onChange={e => setVisibility(e.target.value as PollVisibility)}>
            <option value="public">{lang['Everyone sees names and choices']}</option>
            <option value="participants">{lang['Everyone sees names, not choices']}</option>
            <option value="secret">{lang['Anonymous']}</option>
        </select>
        <div className="text-xs text-gray-400 mt-1">{lang['Managers can always see everything.']}</div>

        <label className="text-sm text-gray-500 block mt-4">{lang['When are results shown']}</label>
        <select className={input} value={results} onChange={e => setResults(e.target.value as PollResults)}>
            <option value="always">{lang['Always']}</option>
            <option value="on_vote">{lang['After voting']}</option>
            <option value="on_close">{lang['After the poll closes']}</option>
            <option value="manager_only">{lang['Managers only']}</option>
        </select>

        <label className="text-sm text-gray-500 block mt-4">{lang['Closes at (optional)']}</label>
        <input type="datetime-local" className={input} value={closeAt} onChange={e => setCloseAt(e.target.value)}/>

        <Button variant="special" className="mt-6" disabled={saving || !valid} onClick={submit}>
            {editing ? lang['Save'] : lang['Create Poll']}
        </Button>
    </div>
}

function Chip({active, disabled, onClick, children}: {
    active: boolean, disabled?: boolean, onClick: () => void, children: React.ReactNode
}) {
    return <button onClick={onClick} disabled={disabled}
        className={`shrink-0 text-sm rounded-full px-3 py-1 border duration-200 disabled:opacity-50 ${
            active ? 'bg-gray-900 text-white border-gray-900' : 'border-gray-200 hover:border-gray-400'}`}>
        {children}
    </button>
}
