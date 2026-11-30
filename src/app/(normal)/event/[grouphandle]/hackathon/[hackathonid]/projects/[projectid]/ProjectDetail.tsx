'use client'

import {useState} from 'react'
import {ArrowLeft, ArrowUpRight, Star} from 'lucide-react'
import Link from 'next/link'
import {useRouter} from 'next/navigation'
import {Dictionary} from '@/lang'
import {
    GroupDetail, Profile, HackathonDetail, HackathonProjectDetail,
    hackathonProjectAction, reviewHackathonProject, awardHackathonProject, deleteHackathonProject,
    addHackathonProjectMember, removeHackathonProjectMember, transferHackathonProject, flagHackathonProject,
    getHackathonProject, getProfileDetailByName
} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import {getAuth} from '@/utils'
import {Badge} from '@/components/shadcn/Badge'
import {Button, buttonVariants} from '@/components/shadcn/Button'
import {useToast} from '@/components/shadcn/Toast/use-toast'
import useModal from '@/components/client/Modal/useModal'
import useConfirmDialog from '@/hooks/useConfirmDialog'
import DialogReason from '@/components/client/DialogReason'
import ProjectCover from '../../ProjectCover'
import Avatar from '@/components/Avatar'
import dynamic from 'next/dynamic'

const DynamicLocalTime = dynamic(() => import('@/components/client/LocalTime'), {ssr: false})

/**
 * One project and its team. Every action returns the refreshed detail and the
 * page replaces its state wholesale, as PollDetail does.
 */
export default function ProjectDetail({lang, groupDetail, hackathon, project: initial}: {
    lang: Dictionary,
    groupDetail: GroupDetail,
    hackathon: HackathonDetail,
    project: HackathonProjectDetail,
}) {
    const router = useRouter()
    const {toast} = useToast()
    const {openModal} = useModal()
    const {showConfirmDialog} = useConfirmDialog()
    const [project, setProject] = useState(initial)
    const [busy, setBusy] = useState(false)
    const [handleInput, setHandleInput] = useState('')
    const base = `/event/${groupDetail.name}/hackathon/${hackathon.id}`
    const here = `${base}/projects/${project.id}`

    const tokenOrSignIn = () => {
        const token = getAuth()
        if (!token) router.push(`/signin?return=${here}`)
        return token
    }

    const run = async (fn: (token: string) => Promise<unknown>) => {
        const token = tokenOrSignIn()
        if (!token) return
        setBusy(true)
        try { await fn(token) } catch (e: unknown) {
            toast({variant: 'destructive', title: e instanceof Error ? e.message : 'Failed'})
        } finally { setBusy(false) }
    }

    const act = (action: 'submit' | 'unsubmit' | 'star' | 'unstar' | 'leave') => run(async token => {
        setProject(await hackathonProjectAction({params: {projectId: project.id, action, authToken: token}, clientMode: CLIENT_MODE}))
    })

    const confirmThen = (title: string, content: string, fn: () => void) =>
        showConfirmDialog({lang, title, content, onConfig: fn})

    const review = (decision: 'approve' | 'reject') => openModal({
        content: close => <DialogReason lang={lang} title={decision === 'approve' ? lang['Approve'] : lang['Reject']}
            description={lang['Review note']} close={close!}
            onConfirm={note => run(async token => {
                setProject(await reviewHackathonProject({params: {projectId: project.id, decision, note, authToken: token}, clientMode: CLIENT_MODE}))
            })}/>
    })

    const award = () => openModal({
        content: close => <DialogReason lang={lang} title={lang['Set Award']} description={lang['Award name']} close={close!}
            onConfirm={name => run(async token => {
                setProject(await awardHackathonProject({params: {projectId: project.id, award: name ?? null, authToken: token}, clientMode: CLIENT_MODE}))
            })}/>
    })

    const flag = () => project.flagged
        ? run(async token => {
            await flagHackathonProject({params: {projectId: project.id, action: 'unflag', authToken: token}, clientMode: CLIENT_MODE})
            setProject(await getHackathonProject({params: {projectId: project.id, authToken: token}, clientMode: CLIENT_MODE}))
        })
        : openModal({
            content: close => <DialogReason lang={lang} title={lang['Hide']} close={close!}
                onConfirm={reason => run(async token => {
                    await flagHackathonProject({params: {projectId: project.id, action: 'flag', reason, authToken: token}, clientMode: CLIENT_MODE})
                    setProject(await getHackathonProject({params: {projectId: project.id, authToken: token}, clientMode: CLIENT_MODE}))
                })}/>
        })

    const remove = () => confirmThen(lang['Delete'], lang['Delete this project?'], () => run(async token => {
        await deleteHackathonProject({params: {projectId: project.id, authToken: token}, clientMode: CLIENT_MODE})
        router.push(base)
        router.refresh()
    }))

    const addMember = () => run(async token => {
        const handle = handleInput.trim().replace(/^@/, '')
        if (!handle) return
        const profile = await getProfileDetailByName({params: {name: handle}, clientMode: CLIENT_MODE})
        if (!profile) throw new Error('User not found')
        setProject(await addHackathonProjectMember({params: {projectId: project.id, userId: profile.id, authToken: token}, clientMode: CLIENT_MODE}))
        setHandleInput('')
    })

    const removeMember = (userId: string) => run(async token => {
        setProject(await removeHackathonProjectMember({params: {projectId: project.id, userId, authToken: token}, clientMode: CLIENT_MODE}))
    })

    const transfer = (userId: string) => confirmThen(lang['Transfer ownership'], lang['Transfer ownership'] + '?', () => run(async token => {
        setProject(await transferHackathonProject({params: {projectId: project.id, userId, authToken: token}, clientMode: CLIENT_MODE}))
    }))

    const statusBadge = {
        draft: {label: lang['Draft'], variant: 'private' as const},
        submitted: {label: lang['Under review'], variant: 'ongoing' as const},
        approved: {label: lang['Approved'], variant: 'upcoming' as const},
        rejected: {label: lang['Rejected'], variant: 'past' as const},
    }[project.status]
    const tracks = project.tracks ?? (project.track ? [project.track] : [])
    const materials = [
        {label: lang['Repository'], links: project.repo_links ?? (project.repo_url ? [project.repo_url] : [])},
        {label: lang['Demo'], links: project.demo_links ?? (project.demo_url ? [project.demo_url] : [])},
        {label: lang['Video'], links: project.video_links ?? (project.video_url ? [project.video_url] : [])},
    ].filter(material => material.links.length > 0)

    const participants = project.members.filter(member => member.id !== project.user.id)
    const canAddParticipants = project.is_owner && !project.submitted_at
    const hasDetails = !!(project.content || materials.length || project.tech.length || project.recruiting && project.seeking.length)

    return <article className="mx-auto max-w-[1000px] space-y-5">
        <Link href={base} className="inline-flex items-center gap-2 text-sm text-gray-600 hover:text-gray-950">
            <ArrowLeft size={16} aria-hidden="true"/> {hackathon.title}
        </Link>

        <header className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
            <div className="grid gap-4 p-5 sm:p-7 lg:grid-cols-[minmax(0,1fr)_auto]">
                <div className="min-w-0">
                    <h1 className="wrap-break-word text-2xl font-semibold tracking-tight sm:text-4xl">{project.title}</h1>
                    {project.tagline && <p className="mt-1 wrap-break-word text-sm leading-relaxed text-gray-600 sm:text-base">{project.tagline}</p>}
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                        <Badge variant={statusBadge.variant}>{statusBadge.label}</Badge>
                        {project.award && <Badge variant="upcoming">🏆 {project.award}</Badge>}
                        {tracks.map(track => <span key={track.id} className="rounded-full border border-gray-200 px-2.5 py-1 text-xs text-gray-700">
                            {track.title}
                        </span>)}
                        {project.recruiting && <Badge variant="ongoing">{lang['Recruiting']}</Badge>}
                        {project.flagged && <Badge variant="private">{lang['Hidden']}{project.flag_reason ? ` · ${project.flag_reason}` : ''}</Badge>}
                    </div>
                    {project.submitted_at && <div className="mt-3 text-sm text-gray-500">{lang['Submitted']} <DynamicLocalTime value={project.submitted_at}/></div>}
                </div>
                <div className="flex max-w-xs flex-wrap items-center gap-2 self-start lg:justify-end">
                    <Button variant={project.starred_by_me ? 'special' : 'secondary'} disabled={busy}
                        aria-pressed={project.starred_by_me} aria-label={project.starred_by_me ? lang['Unstar project'] : lang['Star project']}
                        onClick={() => act(project.starred_by_me ? 'unstar' : 'star')}>
                        <Star size={16} className={project.starred_by_me ? 'fill-current' : ''} aria-hidden="true"/> {project.stars_count}
                    </Button>
                    {project.can_edit && <Link href={`${here}/edit`} className={buttonVariants({variant: 'secondary'})}>{lang['Edit']}</Link>}
                    {project.is_owner && !project.submitted_at &&
                        <Button variant="special" disabled={busy || !project.can_submit}
                            onClick={() => confirmThen(lang.Publish, lang['Publish this project submission?'], () => act('submit'))}>
                            {lang.Publish}
                        </Button>}
                    {project.is_owner && project.submitted_at &&
                        <Button variant="secondary" disabled={busy || !project.can_unsubmit}
                            onClick={() => confirmThen(lang['Set as draft'], lang['Withdraw this submission?'], () => act('unsubmit'))}>
                            {lang['Set as draft']}
                        </Button>}
                    {project.is_member && !project.is_owner &&
                        <Button variant="secondary" disabled={busy}
                            onClick={() => confirmThen(lang['Leave Project'], lang['Leave this project?'], () => act('leave'))}>
                            {lang['Leave Project']}
                        </Button>}
                    {project.is_owner && !project.submitted_at &&
                        <Button variant="secondary" disabled={busy} onClick={remove}>{lang['Delete']}</Button>}
                    {project.is_owner && !hackathon.submission_open &&
                        <p className="basis-full text-xs leading-relaxed text-gray-500 lg:text-right">{lang['Publishing and returning to draft are available during submissions.']}</p>}
                    {project.is_owner && !project.submitted_at && project.can_submit && hackathon.projects_visibility === 'after_review' &&
                        <p className="basis-full text-xs leading-relaxed text-gray-500 lg:text-right">{lang['Published projects become public after approval.']}</p>}
                </div>
            </div>
            {project.cover_url && <ProjectCover key={project.cover_url}
                src={project.cover_url} alt={lang['Project cover']}/>}
        </header>

        {project.review_note && (project.is_owner || project.can_manage) &&
            <section className="rounded-2xl border border-gray-200 bg-white p-5">
                <h2 className="text-sm font-semibold">{lang['Review note']}</h2>
                <p className="mt-1 whitespace-pre-wrap wrap-break-word text-sm text-gray-700">{project.review_note}</p>
            </section>}

        <div className={hasDetails ? 'grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-start lg:gap-x-7' : undefined}>
            {hasDetails && <div className="min-w-0 space-y-5">
                {project.content && <section className="space-y-2 rounded-2xl border border-gray-200 bg-white p-5 sm:p-7">
                    <h2 className="text-xl font-semibold">{lang['About the project']}</h2>
                    <p className="whitespace-pre-wrap wrap-break-word leading-relaxed text-gray-700">{project.content}</p>
                </section>}
                {!!materials.length && <section className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5 sm:p-7">
                    <h2 className="text-xl font-semibold">{lang['Project links']}</h2>
                    {materials.map(({label, links}) => <div key={label} className="space-y-2">
                        <h3 className="text-sm font-medium text-gray-600">{label}</h3>
                        <ul className="space-y-2">
                            {links.map((url, index) => <li key={`${index}:${url}`} className="min-w-0 text-sm">
                                {/^https?:\/\//i.test(url)
                                    ? <a className="flex items-center gap-2 rounded-xl border border-gray-200 px-3 py-2.5 text-gray-800 hover:bg-gray-50"
                                        href={url} target="_blank" rel="noreferrer">
                                        <span className="min-w-0 wrap-break-word">{url}</span>
                                        <ArrowUpRight className="ml-auto shrink-0" size={16} aria-hidden="true"/>
                                    </a>
                                    : <span className="wrap-break-word text-gray-700">{url}</span>}
                            </li>)}
                        </ul>
                    </div>)}
                </section>}
                {!!project.tech.length && <section className="space-y-2 rounded-2xl border border-gray-200 bg-white p-5 sm:p-7">
                    <h2 className="text-base font-semibold">{lang['Tech stack']}</h2>
                    <ul className="flex flex-wrap gap-2">
                        {project.tech.map(tech => <li key={tech} className="rounded-full bg-gray-100 px-2.5 py-1 text-xs text-gray-700">{tech}</li>)}
                    </ul>
                </section>}
                {project.recruiting && !!project.seeking.length && <section className="rounded-2xl border border-gray-200 bg-white p-5 text-sm sm:p-7">
                    <h2 className="font-semibold">{lang['Looking for']}</h2>
                    <p className="mt-1 wrap-break-word">{project.seeking.join(', ')}</p>
                    <p className="mt-1 text-gray-500">{lang['Contact the owner to join']}</p>
                </section>}
            </div>}

            <div className="min-w-0 space-y-5">
                <aside className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5">
                    <section className="space-y-2">
                        <h2 className="font-semibold">{lang['Submitted by']}</h2>
                        <ProjectPersonLink profile={project.user}/>
                    </section>
                    {(participants.length > 0 || canAddParticipants) && <section className="space-y-3 border-t border-gray-200 pt-4">
                        <h2 className="font-semibold">{lang['Project participants']} · {participants.length}</h2>
                        {participants.length > 0 && <ul className="space-y-3">
                            {participants.map(member => <li key={member.id} className="space-y-1">
                                <ProjectPersonLink profile={member}/>
                                {project.is_owner && <div className="flex flex-wrap gap-x-3 gap-y-1 pl-8 text-xs text-gray-600">
                                    <button type="button" className="underline" disabled={busy} onClick={() => transfer(member.id)}>{lang['Transfer ownership']}</button>
                                    <button type="button" className="underline" disabled={busy} onClick={() => removeMember(member.id)}>{lang['Remove']}</button>
                                </div>}
                            </li>)}
                        </ul>}
                        {canAddParticipants && <form className="grid gap-2" onSubmit={event => {
                            event.preventDefault()
                            void addMember()
                        }}>
                            <input className="min-w-0 rounded-lg border border-gray-200 px-3 py-2 text-sm"
                                placeholder={lang['Add member by handle']} aria-label={lang['Add member by handle']}
                                value={handleInput} onChange={event => setHandleInput(event.target.value)}/>
                            <Button type="submit" variant="secondary" size="sm" disabled={busy || !handleInput.trim()}>{lang['Add participant']}</Button>
                        </form>}
                    </section>}
                </aside>
                {project.can_manage && <section className="rounded-2xl border border-gray-200 bg-white p-5">
                    <h2 className="mb-3 font-semibold">{lang.Management}</h2>
                    <div className="flex flex-wrap gap-2">
                        {project.status === 'submitted' && <>
                            <Button variant="secondary" disabled={busy} onClick={() => review('approve')}>{lang['Approve']}</Button>
                            <Button variant="secondary" disabled={busy} onClick={() => review('reject')}>{lang['Reject']}</Button>
                        </>}
                        {project.submitted_at && <Button variant="secondary" disabled={busy} onClick={award}>{lang['Set Award']}</Button>}
                        <Button variant="secondary" disabled={busy} onClick={flag}>{project.flagged ? lang['Unhide'] : lang['Hide']}</Button>
                    </div>
                </section>}
            </div>
        </div>
    </article>
}

function ProjectPersonLink({profile}: {profile: Profile}) {
    return <Link href={`/profile/${profile.name || profile.id}`} className="flex min-w-0 items-center gap-2 text-sm hover:underline">
        <span className="shrink-0"><Avatar profile={profile} size={24}/></span>
        <span className="min-w-0 wrap-break-word">{profile.nickname || profile.name}</span>
    </Link>
}
