'use client'

import {useState} from 'react'
import Link from 'next/link'
import {useRouter} from 'next/navigation'
import {Dictionary} from '@/lang'
import {
    GroupDetail, Profile, HackathonDetail, HackathonProjectDetail,
    hackathonProjectAction, reviewHackathonProject, awardHackathonProject, deleteHackathonProject,
    addHackathonProjectMember, removeHackathonProjectMember, transferHackathonProject, flagHackathonProject,
    getProfileDetailByName
} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import {cfImage, getAuth} from '@/utils'
import {Badge} from '@/components/shadcn/Badge'
import {Button, buttonVariants} from '@/components/shadcn/Button'
import {useToast} from '@/components/shadcn/Toast/use-toast'
import useModal from '@/components/client/Modal/useModal'
import useConfirmDialog from '@/hooks/useConfirmDialog'
import DialogReason from '@/components/client/DialogReason'
import Img from '@/components/Img'
import Avatar from '@/components/Avatar'
import dynamic from 'next/dynamic'

const DynamicLocalTime = dynamic(() => import('@/components/client/LocalTime'), {ssr: false})

/**
 * One project and its team. Every action returns the refreshed detail and the
 * page replaces its state wholesale, as PollDetail does.
 */
export default function ProjectDetail({lang, groupDetail, hackathon, project: initial, currProfile}: {
    lang: Dictionary,
    groupDetail: GroupDetail,
    hackathon: HackathonDetail,
    project: HackathonProjectDetail,
    currProfile: Profile | null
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

    const act = (action: 'submit' | 'unsubmit' | 'star' | 'unstar' | 'join' | 'leave') => run(async token => {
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
            router.refresh()
        })
        : openModal({
            content: close => <DialogReason lang={lang} title={lang['Hide']} close={close!}
                onConfirm={reason => run(async token => {
                    await flagHackathonProject({params: {projectId: project.id, action: 'flag', reason, authToken: token}, clientMode: CLIENT_MODE})
                    router.refresh()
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
    const track = project.track

    return <div className="max-w-[860px] mx-auto">
        <Link href={base} className="text-sm text-gray-500">← {hackathon.title}</Link>

        {project.cover_url &&
            <Img src={cfImage(project.cover_url, {width: 1200})} priority
                className="w-full max-h-[320px] object-cover rounded-lg mt-3" alt=""/>}

        <div className="flex-row-item-center flex-wrap gap-1 mt-4">
            <Badge variant={statusBadge.variant}>{statusBadge.label}</Badge>
            {project.award && <Badge variant="upcoming">🏆 {project.award}</Badge>}
            {track && <span className="text-xs px-2 py-0.5 rounded-full text-white" style={{background: track.color || '#999'}}>{track.title}</span>}
            {project.recruiting && <Badge variant="ongoing">{lang['Recruiting']}</Badge>}
            {project.flagged && <Badge variant="private">{lang['Hidden']}{project.flag_reason ? ` · ${project.flag_reason}` : ''}</Badge>}
        </div>
        <h1 className="text-2xl font-semibold mt-2">{project.title}</h1>
        {project.tagline && <div className="text-gray-600 mt-1">{project.tagline}</div>}
        {project.submitted_at && <div className="text-xs text-gray-500 mt-1">{lang['Submitted']}: <DynamicLocalTime value={project.submitted_at}/></div>}
        {project.review_note && (project.is_owner || project.can_manage) &&
            <div className="text-sm mt-2 rounded-lg bg-secondary p-3">{lang['Review note']}: {project.review_note}</div>}

        <div className="flex-row-item-center flex-wrap gap-2 mt-4">
            <Button variant={project.starred_by_me ? 'special' : 'secondary'} disabled={busy}
                onClick={() => act(project.starred_by_me ? 'unstar' : 'star')}>
                ★ {project.stars_count}
            </Button>
            {project.can_edit && <Link href={`${here}/edit`} className={buttonVariants({variant: 'secondary'})}>{lang['Edit']}</Link>}
            {project.can_submit &&
                <Button variant="special" disabled={busy}
                    onClick={() => confirmThen(lang['Submit Project'], lang['Submit this project?'], () => act('submit'))}>
                    {lang['Submit Project']}
                </Button>}
            {project.can_unsubmit &&
                <Button variant="secondary" disabled={busy}
                    onClick={() => confirmThen(lang['Withdraw Submission'], lang['Withdraw this submission?'], () => act('unsubmit'))}>
                    {lang['Withdraw Submission']}
                </Button>}
            {project.can_join && !project.is_member &&
                (hackathon.my_project_id
                    ? <span className="text-sm text-gray-400">{lang['Already in a team']}</span>
                    : <Button variant="special" disabled={busy} onClick={() => act('join')}>{lang['Join Team']}</Button>)}
            {project.is_member && !project.is_owner &&
                <Button variant="secondary" disabled={busy}
                    onClick={() => confirmThen(lang['Leave Team'], lang['Leave this team?'], () => act('leave'))}>
                    {lang['Leave Team']}
                </Button>}
            {project.is_owner && !project.submitted_at &&
                <Button variant="secondary" disabled={busy} onClick={remove}>{lang['Delete']}</Button>}
            {project.can_manage && <>
                {project.status === 'submitted' && <>
                    <Button variant="secondary" disabled={busy} onClick={() => review('approve')}>{lang['Approve']}</Button>
                    <Button variant="secondary" disabled={busy} onClick={() => review('reject')}>{lang['Reject']}</Button>
                </>}
                {project.submitted_at && <Button variant="secondary" disabled={busy} onClick={award}>{lang['Set Award']}</Button>}
                <Button variant="secondary" disabled={busy} onClick={flag}>{project.flagged ? lang['Unhide'] : lang['Hide']}</Button>
            </>}
        </div>

        {(project.repo_url || project.demo_url || project.video_url) &&
            <div className="flex-row-item-center flex-wrap gap-3 mt-4 text-sm">
                {project.repo_url && <a className="underline" href={project.repo_url} target="_blank" rel="noreferrer">{lang['Repository']}</a>}
                {project.demo_url && <a className="underline" href={project.demo_url} target="_blank" rel="noreferrer">{lang['Demo']}</a>}
                {project.video_url && <a className="underline" href={project.video_url} target="_blank" rel="noreferrer">{lang['Video']}</a>}
            </div>}

        {!!project.tech.length &&
            <div className="flex-row-item-center flex-wrap gap-1 mt-3">
                {project.tech.map(t => <span key={t} className="text-xs px-2 py-0.5 rounded-full bg-secondary">{t}</span>)}
            </div>}

        {!!project.content && <div className="text-sm mt-6 whitespace-pre-wrap leading-6">{project.content}</div>}

        {project.recruiting && !!project.seeking.length &&
            <div className="mt-6 rounded-lg border border-dashed border-gray-300 p-3 text-sm">
                <span className="font-semibold">{lang['Looking for']}:</span> {project.seeking.join(', ')}
            </div>}

        <div className="mt-6">
            <div className="font-semibold mb-2">{lang['Members']} · {project.members_count}</div>
            <div className="flex flex-col gap-2">
                {project.members.map(m =>
                    <div key={m.id} className="flex-row-item-center gap-2 text-sm">
                        <Link href={`/profile/${m.name}`} className="flex-row-item-center gap-2">
                            <Avatar profile={m} size={24}/>
                            <span>{m.nickname || m.name}</span>
                        </Link>
                        {m.role === 'owner' && <Badge variant="upcoming">{lang['Owner']}</Badge>}
                        {project.is_owner && m.role !== 'owner' && !busy && <>
                            <button className="text-xs text-gray-400 underline ml-auto" onClick={() => transfer(m.id)}>{lang['Transfer ownership']}</button>
                            <button className="text-xs text-gray-400 underline" onClick={() => removeMember(m.id)}>{lang['Remove']}</button>
                        </>}
                    </div>)}
            </div>
            {project.is_owner && !project.submitted_at &&
                <div className="flex-row-item-center gap-2 mt-3">
                    <input className="flex-1 border border-gray-200 rounded-lg px-3 py-1.5 text-sm"
                        placeholder={lang['Add member by handle']} value={handleInput}
                        onChange={e => setHandleInput(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') addMember() }}/>
                    <Button variant="secondary" size="sm" disabled={busy || !handleInput.trim()} onClick={addMember}>{lang['Add']}</Button>
                </div>}
        </div>
    </div>
}
