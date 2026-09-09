'use client'

import {useEffect, useState} from 'react'
import {useRouter} from 'next/navigation'
import {Dictionary} from '@/lang'
import {
    Event, GroupDetail, HackathonDetail, HackathonProjectsVisibility, HackathonSubmitTier,
    createHackathon, updateHackathon, getEvents
} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import {getAuth} from '@/utils'
import {Button} from '@/components/shadcn/Button'
import {useToast} from '@/components/shadcn/Toast/use-toast'
import useUploadImage from '@/hooks/useUploadImage'
import dayjs from '@/libs/dayjs'

type TrackRow = {id?: string, title: string, description?: string, color?: string}

const toLocal = (iso: string | null | undefined) => iso ? dayjs(iso).format('YYYY-MM-DDTHH:mm') : ''
const toIso = (local: string) => local ? new Date(local).toISOString() : null

/**
 * Create and edit share one form. Registration is a pick from the group's
 * events, not a set of fields: everything about signing up (form, approval,
 * capacity, tickets, check-in) lives on that event already.
 */
export default function HackathonForm({lang, group, hackathon}: {
    lang: Dictionary,
    group: GroupDetail,
    hackathon?: HackathonDetail
}) {
    const router = useRouter()
    const {toast} = useToast()
    const {uploadImage} = useUploadImage()
    const editing = !!hackathon

    const [title, setTitle] = useState(hackathon?.title ?? '')
    const [tagline, setTagline] = useState(hackathon?.tagline ?? '')
    const [content, setContent] = useState(hackathon?.content ?? '')
    const [coverUrl, setCoverUrl] = useState(hackathon?.cover_url ?? '')
    const [eventId, setEventId] = useState<string>(hackathon?.event_id ?? '')
    const [startAt, setStartAt] = useState(toLocal(hackathon?.start_at))
    const [endAt, setEndAt] = useState(toLocal(hackathon?.end_at))
    const [submitOpenAt, setSubmitOpenAt] = useState(toLocal(hackathon?.submit_open_at))
    const [submitCloseAt, setSubmitCloseAt] = useState(toLocal(hackathon?.submit_close_at))
    const [visibility, setVisibility] = useState<HackathonProjectsVisibility>(hackathon?.projects_visibility ?? 'after_submit')
    const [tier, setTier] = useState<HackathonSubmitTier>(hackathon?.can_submit_project ?? 'participant')
    const [tracks, setTracks] = useState<TrackRow[]>(hackathon?.tracks.map(t => ({...t, description: t.description ?? undefined, color: t.color ?? undefined})) ?? [])
    const [saving, setSaving] = useState(false)

    // The group's events, hackathon-kind first, then newest. Not limited to
    // upcoming ones — registration may already be underway — and not filtered
    // by kind: the organiser may have created the event before thinking of
    // it as one.
    const [events, setEvents] = useState<Event[]>([])
    useEffect(() => {
        getEvents({
            params: {filters: {group_id: group.id}, authToken: getAuth(), limit: 100},
            clientMode: CLIENT_MODE
        }).then(list => {
            const sorted = [...list].sort((a, b) =>
                Number(b.kind === 'hackathon') - Number(a.kind === 'hackathon') ||
                new Date(b.start_time).getTime() - new Date(a.start_time).getTime())
            setEvents(sorted)
        }).catch(() => setEvents([]))
    }, [group.id])

    const cleanTracks = tracks.map(t => ({...t, title: t.title.trim()})).filter(t => t.title)
    const needsClose = visibility === 'after_submit' && !submitCloseAt
    const needsEvent = tier === 'participant' && !eventId
    const valid = !!title.trim() && !needsClose && !needsEvent

    const submit = async () => {
        const authToken = getAuth()
        if (!authToken) {
            router.push(`/signin?return=/event/${group.name}/hackathon/create`)
            return
        }
        if (!valid) return
        const draft = {
            title, tagline, content, cover_url: coverUrl,
            event_id: eventId || null,
            start_at: toIso(startAt), end_at: toIso(endAt),
            submit_open_at: toIso(submitOpenAt), submit_close_at: toIso(submitCloseAt),
            projects_visibility: visibility, can_submit_project: tier,
            tracks: cleanTracks,
        }
        setSaving(true)
        try {
            const saved = editing
                ? await updateHackathon({params: {hackathonId: hackathon.id, draft, authToken}, clientMode: CLIENT_MODE})
                : await createHackathon({params: {draft: {...draft, group_id: group.id}, authToken}, clientMode: CLIENT_MODE})
            router.push(`/event/${group.name}/hackathon/${saved.id}`)
            router.refresh()
        } catch (e: unknown) {
            toast({variant: 'destructive', title: e instanceof Error ? e.message : 'Failed'})
        } finally {
            setSaving(false)
        }
    }

    const input = 'w-full border border-gray-200 rounded-lg px-3 py-2 text-sm mt-1'
    const label = 'text-sm text-gray-500 block mt-4'

    return <div className="max-w-[560px] mx-auto">
        <div className="text-xl font-semibold mb-4">{editing ? lang['Edit Hackathon'] : lang['New Hackathon']}</div>

        <label className="text-sm text-gray-500">{lang['Hackathon Title']}</label>
        <input className={input} maxLength={200} value={title} onChange={e => setTitle(e.target.value)}/>

        <label className={label}>{lang['Tagline']}</label>
        <input className={input} maxLength={300} value={tagline} onChange={e => setTagline(e.target.value)}/>

        <label className={label}>{lang['Cover Image']}</label>
        <div className="flex-row-item-center gap-3 mt-1">
            {coverUrl && <img src={coverUrl} className="w-24 h-24 rounded-lg object-cover" alt=""/>}
            <Button variant="secondary" size="sm" onClick={() => uploadImage().then(setCoverUrl).catch(() => {})}>
                {lang['Upload']}
            </Button>
            {coverUrl && <button className="text-sm text-gray-400" onClick={() => setCoverUrl('')}>✕</button>}
        </div>

        <label className={label}>{lang['Description']}</label>
        <textarea className={`${input} min-h-[160px]`} value={content} onChange={e => setContent(e.target.value)}/>

        <label className={label}>{lang['Registration Event']}</label>
        <select className={input} value={eventId} onChange={e => setEventId(e.target.value)}>
            <option value="">{lang['No registration event']}</option>
            {hackathon?.event && !events.some(e => e.id === hackathon.event!.id) &&
                <option value={hackathon.event.id}>{hackathon.event.title}</option>}
            {events.map(e => <option key={e.id} value={e.id}>{e.title}{e.kind === 'hackathon' ? ' · hackathon' : ''}</option>)}
        </select>
        <div className="text-xs text-gray-400 mt-1">{lang['Registration handles sign-up']}</div>
        {editing && hackathon.event_missing &&
            <div className="text-xs text-red-500 mt-1">{lang['Registration event deleted']}</div>}

        <label className={label}>{lang['Who can submit projects']}</label>
        <select className={input} value={tier} onChange={e => setTier(e.target.value as HackathonSubmitTier)}>
            <option value="participant" disabled={!eventId}>{lang['Approved participants']}</option>
            <option value="member">{lang['Any member']}</option>
            <option value="everyone">{lang['Anyone signed in']}</option>
        </select>
        {needsEvent && <div className="text-xs text-red-500 mt-1">{lang['Participant tier needs an event']}</div>}

        <label className={label}>{lang['Competition period']}</label>
        <div className="flex-row-item-center gap-3">
            <input type="datetime-local" className={input} value={startAt} onChange={e => setStartAt(e.target.value)}/>
            <input type="datetime-local" className={input} value={endAt} onChange={e => setEndAt(e.target.value)}/>
        </div>

        <label className={label}>{lang['Submission window']}</label>
        <div className="flex-row-item-center gap-3">
            <div className="flex-1">
                <div className="text-xs text-gray-400">{lang['Submissions open at']}</div>
                <input type="datetime-local" className={input} value={submitOpenAt} onChange={e => setSubmitOpenAt(e.target.value)}/>
            </div>
            <div className="flex-1">
                <div className="text-xs text-gray-400">{lang['Submissions close at']}</div>
                <input type="datetime-local" className={input} value={submitCloseAt} onChange={e => setSubmitCloseAt(e.target.value)}/>
            </div>
        </div>

        <label className={label}>{lang['When are projects public']}</label>
        <select className={input} value={visibility} onChange={e => setVisibility(e.target.value as HackathonProjectsVisibility)}>
            <option value="always">{lang['As soon as submitted']}</option>
            <option value="after_submit">{lang['After the submission deadline']}</option>
            <option value="after_review">{lang['After an organiser approves']}</option>
        </select>
        {needsClose && <div className="text-xs text-red-500 mt-1">{lang['Submissions close at']}: {lang['Required']}</div>}

        <label className={label}>{lang['Competition tracks']}</label>
        {tracks.map((t, i) =>
            <div key={t.id ?? `new-${i}`} className="flex-row-item-center gap-2">
                <input type="color" className="mt-1 h-9 w-9 shrink-0 rounded border border-gray-200 p-0.5" value={t.color || '#7c3aed'}
                    onChange={e => setTracks(tracks.map((x, j) => j === i ? {...x, color: e.target.value} : x))}/>
                <input className={input} maxLength={60} value={t.title} placeholder={lang['Track Name']}
                    onChange={e => setTracks(tracks.map((x, j) => j === i ? {...x, title: e.target.value} : x))}/>
                <button className="text-gray-400 mt-1" onClick={() => setTracks(tracks.filter((_, j) => j !== i))}>✕</button>
            </div>
        )}
        {tracks.length < 20 &&
            <button className="text-sm text-blue-500 underline mt-2" onClick={() => setTracks([...tracks, {title: ''}])}>
                {lang['Add Track']}
            </button>}

        <Button variant="special" className="mt-6" disabled={saving || !valid} onClick={submit}>
            {editing ? lang['Save'] : lang['Create Hackathon']}
        </Button>
    </div>
}
