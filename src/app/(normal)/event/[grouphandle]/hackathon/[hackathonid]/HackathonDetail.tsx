'use client'

import {useEffect, useState} from 'react'
import Link from 'next/link'
import {useRouter} from 'next/navigation'
import {Dictionary} from '@/lang'
import {
    GroupDetail, Profile, HackathonDetail as HackathonDetailType, HackathonProject,
    getHackathonProjects, hackathonAction, deleteHackathon, exportHackathonCsv, syncJudgesTeam
} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import {cfImage, getAuth} from '@/utils'
import {Badge} from '@/components/shadcn/Badge'
import {Button, buttonVariants} from '@/components/shadcn/Button'
import {useToast} from '@/components/shadcn/Toast/use-toast'
import useConfirmDialog from '@/hooks/useConfirmDialog'
import Img from '@/components/Img'
import ProjectCover from './ProjectCover'
import Avatar from '@/components/Avatar'
import dynamic from 'next/dynamic'
import {hackathonPhase} from '../../HackathonPanel'

const DynamicLocalTime = dynamic(() => import('@/components/client/LocalTime'), {ssr: false})

const PAGE_SIZE = 24

/**
 * The hackathon landing page: what it is, how to register (a link to the
 * registration event), and the project wall below.
 */
export default function HackathonDetail({lang, groupDetail, hackathon: initial, currProfile}: {
    lang: Dictionary,
    groupDetail: GroupDetail,
    hackathon: HackathonDetailType,
    currProfile: Profile | null
}) {
    const router = useRouter()
    const {toast} = useToast()
    const {showConfirmDialog} = useConfirmDialog()
    const [hackathon, setHackathon] = useState(initial)
    const [busy, setBusy] = useState(false)
    const base = `/event/${groupDetail.name}/hackathon/${hackathon.id}`
    const phase = hackathonPhase(hackathon, lang)

    const run = async (fn: () => Promise<unknown>) => {
        setBusy(true)
        try { await fn() } catch (e: unknown) {
            toast({variant: 'destructive', title: e instanceof Error ? e.message : 'Failed'})
        } finally { setBusy(false) }
    }

    const publish = (action: 'publish' | 'unpublish') => run(async () => {
        setHackathon(await hackathonAction({params: {hackathonId: hackathon.id, action, authToken: getAuth()!}, clientMode: CLIENT_MODE}))
    })

    const remove = () => showConfirmDialog({
        lang, title: lang['Delete'], content: lang['Delete this hackathon?'],
        onConfig: () => run(async () => {
            await deleteHackathon({params: {hackathonId: hackathon.id, authToken: getAuth()!}, clientMode: CLIENT_MODE})
            router.push(`/event/${groupDetail.name}?tab=hackathon`)
            router.refresh()
        })
    })

    const exportCsv = () => run(async () => {
        const csv = await exportHackathonCsv({params: {hackathonId: hackathon.id, authToken: getAuth()!}, clientMode: CLIENT_MODE})
        const url = URL.createObjectURL(new Blob([csv], {type: 'text/csv'}))
        const a = document.createElement('a')
        a.href = url; a.download = `hackathon-${hackathon.id}-projects.csv`; a.click()
        URL.revokeObjectURL(url)
    })

    const judges = () => run(async () => {
        const res = await syncJudgesTeam({params: {hackathonId: hackathon.id, authToken: getAuth()!}, clientMode: CLIENT_MODE})
        toast({title: lang['Judges team synced'], description: `${res.team.name}: +${res.added} −${res.removed}${res.skipped.length ? ` · skipped ${res.skipped.join(', ')}` : ''}`})
    })

    // What the main call to action is for this viewer.
    const cta = (() => {
        if (hackathon.my_project_id) return {href: `${base}/projects/${hackathon.my_project_id}`, label: lang['My Project']}
        if (hackathon.can_submit) return {href: `${base}/projects/create`, label: lang['New Project']}
        if (hackathon.event && !hackathon.can_manage) return {href: `/event/detail/${hackathon.event.id}`, label: lang['Register']}
        return null
    })()

    return <div className="max-w-[860px] mx-auto">
        <Link href={`/event/${groupDetail.name}?tab=hackathon`} className="text-sm text-gray-500">
            ← {lang['Hackathons']}
        </Link>

        {hackathon.cover_url &&
            <Img src={cfImage(hackathon.cover_url, {width: 1200})} priority
                className="w-full max-h-[320px] object-cover rounded-lg mt-3" alt=""/>}

        <div className="flex-row-item-center flex-wrap gap-1 mt-4">
            <Badge variant={phase.variant}>{phase.label}</Badge>
            {hackathon.flagged && <Badge variant="private">{lang['Hidden']}</Badge>}
        </div>
        <h1 className="text-2xl font-semibold mt-2">{hackathon.title}</h1>
        {hackathon.tagline && <div className="text-gray-600 mt-1">{hackathon.tagline}</div>}

        <div className="text-sm text-gray-500 mt-3 flex flex-col gap-1">
            {hackathon.start_at &&
                <div>{lang['Competition period']}: <DynamicLocalTime value={hackathon.start_at}/>
                    {hackathon.end_at && <> — <DynamicLocalTime value={hackathon.end_at}/></>}</div>}
            <div>{lang['Submission window']}: {hackathon.submit_open_at ? <DynamicLocalTime value={hackathon.submit_open_at}/> : '—'}
                {' — '}{hackathon.submit_close_at ? <DynamicLocalTime value={hackathon.submit_close_at}/> : '∞'}</div>
            {hackathon.event &&
                <div>{lang['Registration Event']}: <Link className="underline" href={`/event/detail/${hackathon.event.id}`}>{hackathon.event.title}</Link></div>}
            {hackathon.event_missing && hackathon.can_manage &&
                <div className="text-red-500">{lang['Registration event deleted']}</div>}
            <div className="flex-row-item-center gap-2"><Avatar profile={hackathon.user} size={16}/>{hackathon.user.nickname || hackathon.user.name}</div>
        </div>

        <div className="flex-row-item-center flex-wrap gap-2 mt-4">
            {cta && <Link href={cta.href} className={buttonVariants({variant: 'special'})}>{cta.label}</Link>}
            {!cta && currProfile && !hackathon.can_manage &&
                <span className="text-sm text-gray-400">{lang['You cannot submit here']}</span>}
            {hackathon.can_manage && <>
                <Link href={`${base}/edit`} className={buttonVariants({variant: 'secondary'})}>{lang['Edit']}</Link>
                <Button variant="secondary" disabled={busy} onClick={() => publish(hackathon.status === 'draft' ? 'publish' : 'unpublish')}>
                    {hackathon.status === 'draft' ? lang['Publish'] : lang['Unpublish']}
                </Button>
                <Button variant="secondary" disabled={busy} onClick={exportCsv}>{lang['Export projects']}</Button>
                {hackathon.event && <Button variant="secondary" disabled={busy} onClick={judges}>{lang['Sync judges team']}</Button>}
                <Button variant="secondary" disabled={busy} onClick={remove}>{lang['Delete']}</Button>
            </>}
        </div>

        {!!hackathon.content &&
            <div className="text-sm mt-6 whitespace-pre-wrap leading-6">{hackathon.content}</div>}

        {!!hackathon.tracks.length &&
            <div className="mt-6">
                <div className="font-semibold mb-2">{lang['Tracks']}</div>
                <div className="flex flex-col gap-2">
                    {hackathon.tracks.map(t =>
                        <div key={t.id} className="rounded-lg border border-gray-200 p-3 text-sm">
                            <span className="inline-block w-2.5 h-2.5 rounded-full mr-2" style={{background: t.color || '#999'}}/>
                            <span className="font-semibold">{t.title}</span>
                            {t.description && <div className="text-gray-500 mt-1">{t.description}</div>}
                        </div>)}
                </div>
            </div>}

        <ProjectWall lang={lang} hackathon={hackathon} base={base}/>
    </div>
}

function ProjectWall({lang, hackathon, base}: {lang: Dictionary, hackathon: HackathonDetailType, base: string}) {
    const [items, setItems] = useState<HackathonProject[]>([])
    const [trackId, setTrackId] = useState<string | undefined>(undefined)
    const [recruiting, setRecruiting] = useState(false)
    const [sort, setSort] = useState<'stars' | 'newest'>('newest')
    const [page, setPage] = useState(1)
    const [hasMore, setHasMore] = useState(false)
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        let cancelled = false
        setLoading(true)
        getHackathonProjects({
            params: {hackathonId: hackathon.id, trackId, recruiting, sort, page, limit: PAGE_SIZE, authToken: getAuth()},
            clientMode: CLIENT_MODE
        }).then(res => {
            if (cancelled) return
            setItems(prev => page === 1 ? res.data : [...prev, ...res.data])
            setHasMore(res.meta.page < res.meta.total_pages)
        }).catch(() => { if (!cancelled && page === 1) setItems([]) })
            .finally(() => { if (!cancelled) setLoading(false) })
        return () => { cancelled = true }
    }, [hackathon.id, trackId, recruiting, sort, page])

    const reset = () => setPage(1)
    const trackOf = (id: string | null) => hackathon.tracks.find(t => t.id === id)

    return <div className="mt-8">
        <div className="flex-row-item-center justify-between flex-wrap gap-2 mb-3">
            <div className="font-semibold">{lang['Projects']} · {hackathon.projects_count}</div>
            <div className="flex-row-item-center gap-2 flex-wrap">
                <Chip active={sort === 'newest'} onClick={() => { setSort('newest'); reset() }}>{lang['Newest']}</Chip>
                <Chip active={sort === 'stars'} onClick={() => { setSort('stars'); reset() }}>{lang['Most starred']}</Chip>
                <Chip active={recruiting} onClick={() => { setRecruiting(!recruiting); reset() }}>{lang['Recruiting']}</Chip>
            </div>
        </div>
        {!!hackathon.tracks.length &&
            <div className="flex-row-item-center gap-2 flex-wrap mb-3">
                <Chip active={!trackId} onClick={() => { setTrackId(undefined); reset() }}>{lang['All Tracks']}</Chip>
                {hackathon.tracks.map(t =>
                    <Chip key={t.id} active={trackId === t.id} onClick={() => { setTrackId(t.id); reset() }}>{t.title}</Chip>)}
            </div>}

        {!items.length && !loading
            ? <div className="text-sm text-gray-400 py-12 text-center">{lang['No projects yet']}</div>
            : <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {items.map(p => {
                    const tracks = (p.track_ids ?? (p.track_id ? [p.track_id] : [])).map(trackOf)
                    return <Link key={p.id} href={`${base}/projects/${p.id}`}
                        className="overflow-hidden shadow-sm flex flex-col rounded-lg bg-background duration-200 hover:scale-[1.02]">
                        {p.cover_url && <ProjectCover key={p.cover_url} src={p.cover_url} alt="" variant="card"/>}
                        <div className="p-3">
                            <div className="flex-row-item-center flex-wrap gap-1">
                                {p.award && <Badge variant="upcoming">🏆 {p.award}</Badge>}
                                {tracks.map(track => track && <span key={track.id} className="text-xs px-2 rounded-full text-white" style={{background: track.color || '#666'}}>{track.title}</span>)}
                                {p.recruiting && <Badge variant="ongoing">{lang['Recruiting']}</Badge>}
                                {p.status === 'draft' && <Badge variant="private">{lang['Draft']}</Badge>}
                            </div>
                            <div className="font-semibold mt-1 webkit-box-clamp-2">{p.title}</div>
                            {p.tagline && <div className="text-xs text-gray-500 webkit-box-clamp-2">{p.tagline}</div>}
                            <div className="flex-row-item-center gap-2 text-xs text-gray-500 mt-2">
                                <Avatar profile={p.user} size={16}/>
                                <span>{p.user.nickname || p.user.name}</span>
                                <span className="ml-auto">★ {p.stars_count} · {p.members_count} {lang['Members']}</span>
                            </div>
                        </div>
                    </Link>
                })}
            </div>}

        {hasMore &&
            <Button variant="secondary" className="w-full mt-3" disabled={loading} onClick={() => setPage(page + 1)}>
                {lang['Load More']}
            </Button>}
    </div>
}

function Chip({active, onClick, children}: {active: boolean, onClick: () => void, children: React.ReactNode}) {
    return <button onClick={onClick}
        className={`shrink-0 text-sm rounded-full px-3 py-1 border duration-200 ${
            active ? 'bg-gray-900 text-white border-gray-900' : 'border-gray-200 hover:border-gray-400'}`}>
        {children}
    </button>
}
