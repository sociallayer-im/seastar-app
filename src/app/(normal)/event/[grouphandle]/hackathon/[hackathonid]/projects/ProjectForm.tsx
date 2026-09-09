'use client'

import {useState} from 'react'
import {useRouter} from 'next/navigation'
import {Dictionary} from '@/lang'
import {
    GroupDetail, HackathonDetail, HackathonProjectDetail,
    createHackathonProject, updateHackathonProject
} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import {getAuth} from '@/utils'
import {Button} from '@/components/shadcn/Button'
import {useToast} from '@/components/shadcn/Toast/use-toast'
import useUploadImage from '@/hooks/useUploadImage'

const splitTags = (s: string) => s.split(/[,，]/).map(x => x.trim()).filter(Boolean)

/** Create and edit share one form. A project is also its team. */
export default function ProjectForm({lang, group, hackathon, project}: {
    lang: Dictionary,
    group: GroupDetail,
    hackathon: HackathonDetail,
    project?: HackathonProjectDetail
}) {
    const router = useRouter()
    const {toast} = useToast()
    const {uploadImage} = useUploadImage()
    const editing = !!project
    const base = `/event/${group.name}/hackathon/${hackathon.id}`

    const [title, setTitle] = useState(project?.title ?? '')
    const [tagline, setTagline] = useState(project?.tagline ?? '')
    const [content, setContent] = useState(project?.content ?? '')
    const [coverUrl, setCoverUrl] = useState(project?.cover_url ?? '')
    const [trackId, setTrackId] = useState(project?.track_id ?? '')
    const [repoUrl, setRepoUrl] = useState(project?.repo_url ?? '')
    const [demoUrl, setDemoUrl] = useState(project?.demo_url ?? '')
    const [videoUrl, setVideoUrl] = useState(project?.video_url ?? '')
    const [tech, setTech] = useState(project?.tech.join(', ') ?? '')
    const [recruiting, setRecruiting] = useState(project?.recruiting ?? false)
    const [seeking, setSeeking] = useState(project?.seeking.join(', ') ?? '')
    const [saving, setSaving] = useState(false)

    const valid = !!title.trim()

    const submit = async () => {
        const authToken = getAuth()
        if (!authToken) { router.push(`/signin?return=${base}/projects/create`); return }
        if (!valid) return
        const draft = {
            title, tagline, content, cover_url: coverUrl, track_id: trackId || null,
            repo_url: repoUrl, demo_url: demoUrl, video_url: videoUrl,
            tech: splitTags(tech), recruiting, seeking: recruiting ? splitTags(seeking) : [],
        }
        setSaving(true)
        try {
            const saved = editing
                ? await updateHackathonProject({params: {projectId: project.id, draft, authToken}, clientMode: CLIENT_MODE})
                : await createHackathonProject({params: {draft: {...draft, hackathon_id: hackathon.id}, authToken}, clientMode: CLIENT_MODE})
            router.push(`${base}/projects/${saved.id}`)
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
        <div className="text-xl font-semibold mb-1">{editing ? lang['Edit Project'] : lang['New Project']}</div>
        <div className="text-sm text-gray-500 mb-4">{hackathon.title}</div>

        <label className="text-sm text-gray-500">{lang['Project Title']}</label>
        <input className={input} maxLength={200} value={title} onChange={e => setTitle(e.target.value)}/>

        <label className={label}>{lang['Tagline']}</label>
        <input className={input} maxLength={300} value={tagline} onChange={e => setTagline(e.target.value)}/>

        {!!hackathon.tracks.length && <>
            <label className={label}>{lang['Track']}</label>
            <select className={input} value={trackId} onChange={e => setTrackId(e.target.value)}>
                <option value="">{lang['No track']}</option>
                {hackathon.tracks.map(t => <option key={t.id} value={t.id}>{t.title}</option>)}
            </select>
        </>}

        <label className={label}>{lang['Cover Image']}</label>
        <div className="flex-row-item-center gap-3 mt-1">
            {coverUrl && <img src={coverUrl} className="w-24 h-24 rounded-lg object-cover" alt=""/>}
            <Button variant="secondary" size="sm" onClick={() => uploadImage().then(setCoverUrl).catch(() => {})}>{lang['Upload']}</Button>
            {coverUrl && <button className="text-sm text-gray-400" onClick={() => setCoverUrl('')}>✕</button>}
        </div>

        <label className={label}>{lang['Description']}</label>
        <textarea className={`${input} min-h-[160px]`} value={content} onChange={e => setContent(e.target.value)}/>

        <label className={label}>{lang['Repository']}</label>
        <input className={input} placeholder="https://github.com/…" value={repoUrl} onChange={e => setRepoUrl(e.target.value)}/>
        <label className={label}>{lang['Demo']}</label>
        <input className={input} placeholder="https://" value={demoUrl} onChange={e => setDemoUrl(e.target.value)}/>
        <label className={label}>{lang['Video']}</label>
        <input className={input} placeholder="https://" value={videoUrl} onChange={e => setVideoUrl(e.target.value)}/>

        <label className={label}>{lang['Tech stack']}</label>
        <input className={input} placeholder="React, Rails, Solidity" value={tech} onChange={e => setTech(e.target.value)}/>

        {!project?.submitted_at && <>
            <label className={`${label} flex-row-item-center gap-2 cursor-pointer`}>
                <input type="checkbox" checked={recruiting} onChange={e => setRecruiting(e.target.checked)}/>
                {lang['Looking for teammates']}
            </label>
            {recruiting && <>
                <label className={label}>{lang['Looking for']}</label>
                <input className={input} placeholder={lang['Roles wanted']} value={seeking} onChange={e => setSeeking(e.target.value)}/>
            </>}
        </>}

        <Button variant="special" className="mt-6" disabled={saving || !valid} onClick={submit}>
            {editing ? lang['Save'] : lang['Create Project']}
        </Button>
    </div>
}
