'use client'

import {ArrowLeft, ArrowUpRight} from 'lucide-react'
import {useEffect, useState, type FormEvent} from 'react'
import {request, uploadFile, type GroupDetail} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import {getAuth, profilePath} from '@/utils'
import {fill, langTypeOf, type Dictionary} from '@/lang'

interface Person { id: string; name: string | null; nickname: string | null; image_url: string | null }
interface Member { id: string; user: Person; role: string | null; accepted: boolean }
interface ProjectComment { id: string; content: string; created_at: string; user: Person; can_remove: boolean }
interface Image { url: string; caption: string }
interface ProjectFields {
    title: string; tagline: string; content: string; icon_url: string
    cover_url: string; website_url: string; gallery: Image[]
}
interface Project extends ProjectFields {
    id: string; status: string; user: Person; can_edit: boolean; can_hide: boolean; members?: Member[]
}
interface Page<T> { data: T[]; has_more: boolean }

const emptyProject: ProjectFields = {title: '', tagline: '', content: '', icon_url: '', cover_url: '', website_url: '', gallery: []}
const inputClass = 'w-full rounded-md border border-gray-300 px-3 py-2'
const buttonClass = 'rounded-md border border-gray-300 px-3 py-2 disabled:opacity-50'

function PersonLink({person, lang}: {person: Person; lang: Dictionary}) {
    const content = <>
        {person.image_url && <img className="size-7 rounded-full object-cover" src={person.image_url} alt="" />}
        <span>{person.nickname || person.name || lang['Unnamed']}</span>
    </>
    return <a href={profilePath(person)} className="inline-flex items-center gap-2 hover:underline">{content}</a>
}

export default function CommunityProjectsPanel({group, projectId = '', viewerId, canSubmit, canManage, lang}: {
    group: GroupDetail; projectId?: string; viewerId?: string; canSubmit: boolean; canManage: boolean; lang: Dictionary
}) {
    const [project, setProject] = useState<Project>()
    const [items, setItems] = useState<Page<Project>>({data: [], has_more: false})
    const [comments, setComments] = useState<Page<ProjectComment>>({data: [], has_more: false})
    const [listPage, setListPage] = useState(1)
    const [commentPage, setCommentPage] = useState(1)
    const [enabled, setEnabled] = useState(!!group.community_projects_enabled)
    const [intro, setIntro] = useState(group.community_projects_intro || '')
    const [settings, setSettings] = useState(!group.community_projects_enabled)
    const [form, setForm] = useState<ProjectFields>()
    const [message, setMessage] = useState('')
    const [busy, setBusy] = useState(false)
    const [loading, setLoading] = useState(false)
    const [revision, setRevision] = useState(0)
    const path = `/groups/${group.id}/community_projects`
    const detailPath = `${path}/${encodeURIComponent(projectId)}`
    const projectLink = (id: string) => `?tab=projects&project=${encodeURIComponent(id)}`
    const groupName = group.nickname || group.name

    const startSubmit = () => {
        if (canSubmit) {
            setMessage('')
            setForm(emptyProject)
        } else if (!viewerId) {
            window.location.href = `/signin?return=${encodeURIComponent(window.location.pathname + window.location.search)}`
        } else {
            setMessage(fill(lang["Only {group} members can submit a project"], {group: groupName}))
        }
    }

    useEffect(() => {
        if (!enabled) return
        let active = true
        const opts = {clientMode: CLIENT_MODE, authToken: getAuth(), noCache: true}
        setLoading(true)
        const read = async () => {
            if (projectId) {
                const detail = await request<Project>(detailPath, opts)
                const discussion = detail.status === 'published'
                    ? await request<Page<ProjectComment>>(`${detailPath}/comments`, {...opts, params: {page: commentPage}})
                    : {data: [], has_more: false}
                if (active) { setProject(detail); setComments(discussion) }
            } else {
                const list = await request<Page<Project>>(path, {...opts, params: {page: listPage}})
                if (active) setItems(list)
            }
        }
        void read().catch(error => { if (active) setMessage(error.message) })
            .finally(() => { if (active) setLoading(false) })
        return () => { active = false }
    }, [enabled, projectId, detailPath, path, listPage, commentPage, revision])

    const mutate = async (operation: () => Promise<void>) => {
        setBusy(true)
        setMessage('')
        try { await operation() }
        catch (error) { setMessage(error instanceof Error ? error.message : String(error)) }
        finally { setBusy(false) }
    }

    const write = <T,>(url: string, method: 'POST' | 'PATCH' | 'DELETE', body?: unknown) =>
        request<T>(url, {method, body, authToken: getAuth(), clientMode: CLIENT_MODE})

    const refresh = () => setRevision(value => value + 1)

    const save = (status: 'draft' | 'published') => mutate(async () => {
        if (!form) return
        const saved = await write<Project>(projectId ? detailPath : path, projectId ? 'PATCH' : 'POST', {project: {...form, status}})
        window.location.assign(projectLink(saved.id))
    })

    const upload = (file: File | undefined, target: 'icon_url' | 'cover_url' | 'gallery') => mutate(async () => {
        if (!file) return
        const authToken = getAuth()
        if (!authToken) throw new Error(lang['Sign in to upload images.'])
        const url = await uploadFile({params: {file, authToken}, clientMode: CLIENT_MODE})
        setForm(value => value ? target === 'gallery'
            ? {...value, gallery: [...value.gallery, {url, caption: ''}].slice(0, 8)}
            : {...value, [target]: url} : value)
    })

    const submitComment = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        const element = event.currentTarget
        const content = new FormData(element).get('content')
        void mutate(async () => { await write(`${detailPath}/comments`, 'POST', {content}); element.reset(); refresh() })
    }

    const invite = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        const element = event.currentTarget
        const {username, role} = Object.fromEntries(new FormData(element))
        void mutate(async () => { await write(`${detailPath}/invite`, 'POST', {username, role}); element.reset(); refresh() })
    }

    const mediaInput = (label: string, field: 'icon_url' | 'cover_url' | 'gallery') =>
        <label className="grid gap-1 text-sm">{label}
            <input type="file" accept="image/*" disabled={busy} onChange={event => void upload(event.target.files?.[0], field)} />
            {form && field !== 'gallery' && form[field] && <img className={field === 'icon_url' ? 'size-16 rounded object-cover' : 'max-h-48 rounded object-contain'} src={form[field]} alt={label} />}
        </label>

    return <section className="space-y-5 py-3">
        {canManage && !projectId && <div className="space-y-2">
            <button type="button" className={buttonClass} onClick={() => setSettings(!settings)}>{lang['Project settings']}</button>
            {settings && <form className="grid gap-3" onSubmit={event => {
                event.preventDefault()
                const data = new FormData(event.currentTarget)
                const nextEnabled = data.has('enabled')
                const nextIntro = String(data.get('intro') || '')
                void mutate(async () => {
                    await write(`/groups/${group.id}`, 'PATCH', {group: {community_projects_enabled: nextEnabled, community_projects_intro: nextIntro}})
                    setEnabled(nextEnabled); setIntro(nextIntro); setSettings(false)
                })
            }}>
                <label><input name="enabled" type="checkbox" defaultChecked={enabled} /> {lang['Enable community projects']}</label>
                <label>{lang['Project area introduction']}<textarea className={inputClass} name="intro" defaultValue={intro} maxLength={3000} /></label>
                <button className={buttonClass} disabled={busy}>{lang['Save settings']}</button>
            </form>}
        </div>}
        {message && <p role="alert" className="text-red-700">{message}</p>}
        {enabled && <>
            {loading && <p role="status">{lang['Search Loading']}</p>}
            {!projectId && !form && <>
                {intro && <p className="whitespace-pre-wrap">{intro}</p>}
                {/* Shown to everyone so the way in is visible; members get the
                    form, anyone else is told what it takes (the API allows
                    members only either way). */}
                <button className={buttonClass} onClick={startSubmit}>{lang['Submit a project']}</button>
                {!loading && !items.data.length && <p>{lang['No projects yet.']}</p>}
                <div className="grid gap-4 sm:grid-cols-2">
                    {items.data.map(item => <article key={item.id} className="overflow-hidden rounded-lg border border-gray-200">
                        {item.cover_url && <a href={projectLink(item.id)}><img className="aspect-video w-full object-cover" src={item.cover_url} alt={item.title} /></a>}
                        <div className="space-y-2 p-3">
                            <a href={projectLink(item.id)} className="flex items-center gap-2 font-semibold hover:underline">
                                {item.icon_url && <img className="size-9 rounded object-cover" src={item.icon_url} alt="" />}{item.title}
                            </a>
                            <p>{item.tagline}</p><PersonLink person={item.user} lang={lang} />
                            {item.status !== 'published' && <p>{item.status === 'draft' ? lang['Draft'] : lang['Hidden']}</p>}
                        </div>
                    </article>)}
                </div>
                <div className="flex gap-2">
                    {listPage > 1 && <button className={buttonClass} onClick={() => setListPage(listPage - 1)}>{lang['Prev']}</button>}
                    {items.has_more && <button className={buttonClass} onClick={() => setListPage(listPage + 1)}>{lang['Next page']}</button>}
                </div>
            </>}
            {projectId && <a href="?tab=projects" className="inline-flex min-h-10 items-center gap-2 text-sm font-medium text-gray-600 hover:text-gray-950">
                <ArrowLeft size={16} aria-hidden />{lang['Back to projects']}
            </a>}
            {form && <form className="grid max-w-[680px] gap-4" onSubmit={event => event.preventDefault()}>
                {([
                    ['title', lang['Project name'], 160],
                    ['tagline', lang['Tagline'], 240],
                    ['website_url', lang['Website or demo URL'], 2048],
                ] as const).map(([field, label, max]) => <label key={field}>{label}<input className={inputClass} maxLength={max} value={form[field] || ''} onChange={event => setForm({...form, [field]: event.target.value})} /></label>)}
                <label>{lang['About the project']}<textarea className={inputClass} rows={8} maxLength={20000} value={form.content || ''} onChange={event => setForm({...form, content: event.target.value})} /></label>
                {mediaInput(lang['Project icon'], 'icon_url')}
                {mediaInput(lang['Cover image'], 'cover_url')}
                {form.gallery.length < 8 && mediaInput(lang['Add a product image'], 'gallery')}
                {form.gallery.map((image, index) => <div key={index} className="flex flex-wrap items-center gap-2">
                    <img className="size-16 rounded object-cover" src={image.url} alt="" />
                    <input className="rounded border p-2" aria-label={lang['Image caption']} maxLength={240} value={image.caption || ''} onChange={event => setForm({...form, gallery: form.gallery.map((entry, i) => i === index ? {...entry, caption: event.target.value} : entry)})} />
                    <button type="button" className={buttonClass} disabled={index === 0 || busy} onClick={() => {
                        const gallery = [...form.gallery]
                        ;[gallery[index - 1], gallery[index]] = [gallery[index], gallery[index - 1]]
                        setForm({...form, gallery})
                    }}>{lang['Move up']}</button>
                    <button type="button" className={buttonClass} disabled={busy} onClick={() => setForm({...form, gallery: form.gallery.filter((_, i) => i !== index)})}>{lang['Remove']}</button>
                </div>)}
                <div className="flex flex-wrap gap-2">
                    <button type="button" className={buttonClass} disabled={busy} onClick={() => setForm(undefined)}>{lang['Cancel']}</button>
                    <button type="button" className={buttonClass} disabled={busy || !form.title.trim()} onClick={() => void save('draft')}>{project?.status === 'published' ? lang['Withdraw to draft'] : lang['Save draft']}</button>
                    <button type="button" className={buttonClass} disabled={busy || !form.title.trim()} onClick={() => void save('published')}>{lang['Publish']}</button>
                </div>
            </form>}
            {projectId && project && !form && <>
                <header className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
                    <div className="flex flex-wrap items-start justify-between gap-4 p-5 sm:p-7">
                        <div className="flex min-w-0 items-start gap-4">
                            {project.icon_url && <img className="size-14 shrink-0 rounded-xl border border-gray-100 bg-white object-contain sm:size-16" src={project.icon_url} alt="" />}
                            <div className="min-w-0">
                                <h1 className="wrap-break-word text-2xl font-semibold tracking-tight sm:text-4xl">{project.title}</h1>
                                {project.tagline && <p className="mt-1 text-sm text-gray-600 sm:text-base">{project.tagline}</p>}
                                {project.status !== 'published' && <p className="mt-2 text-sm text-gray-600">{project.status === 'draft' ? lang['Draft preview'] : lang['Hidden']}</p>}
                            </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {project.website_url && <a className="inline-flex items-center gap-2 rounded-lg bg-gray-950 px-4 py-2 text-sm font-medium text-white hover:bg-gray-700" href={project.website_url} target="_blank" rel="noreferrer">
                                {lang['Project website']}<ArrowUpRight size={16} aria-hidden />
                            </a>}
                            {project.can_edit && <button className={buttonClass} onClick={() => setForm(project)}>{lang['Edit community project']}</button>}
                            {project.can_hide && project.status === 'published' && <button className={buttonClass} disabled={busy} onClick={() => {
                                if (window.confirm(lang['Hide this project from the community?'])) void mutate(async () => { await write(`${detailPath}/hide`, 'POST'); refresh() })
                            }}>{lang['Hide project']}</button>}
                        </div>
                    </div>
                    {project.cover_url && <img className="aspect-[2/1] max-h-[320px] w-full border-t border-gray-100 bg-stone-100 object-cover" src={project.cover_url} alt={lang['Project cover']} />}
                </header>
                <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-start lg:gap-x-7">
                    <div className="min-w-0 space-y-7 rounded-2xl border border-gray-200 bg-white p-5 sm:p-7">
                        {project.content && <section className="space-y-2">
                            <h2 className="text-xl font-semibold">{lang['About the project']}</h2>
                            <p className="whitespace-pre-wrap wrap-break-word leading-relaxed text-gray-700">{project.content}</p>
                        </section>}
                        {!!project.gallery.length && <section className="space-y-3">
                            <h2 className="text-xl font-semibold">{lang['Gallery']}</h2>
                            <div className="grid gap-3 sm:grid-cols-2">
                                {project.gallery.map((image, index) => <figure key={index} className="overflow-hidden rounded-xl border border-gray-100">
                                    <a href={image.url} target="_blank" rel="noreferrer" className="block bg-gray-50">
                                        <img className="aspect-video w-full object-contain" src={image.url} alt={image.caption || `${lang['Product image']} ${index + 1}`} />
                                    </a>
                                    {image.caption && <figcaption className="px-3 py-2 text-sm text-gray-700">{image.caption}</figcaption>}
                                </figure>)}
                            </div>
                        </section>}
                    </div>
                    <aside className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5">
                        <div className="space-y-2">
                            <h2 className="text-base font-semibold">{lang['Submitted by']}</h2>
                            <PersonLink person={project.user} lang={lang} />
                        </div>
                        {project.status === 'published' && (project.can_edit || !!project.members?.length) && <div className="space-y-3 border-t border-gray-200 pt-4">
                            <h2 className="text-base font-semibold">{lang['Project participants']}</h2>
                            <ul className="space-y-3">
                                {project.members?.map(member => <li key={member.id} className="flex flex-wrap items-center gap-2">
                                    <PersonLink person={member.user} lang={lang} /><span>{member.role}</span>
                                    {!member.accepted && <span>{lang['Invitation pending']}</span>}
                                    {!member.accepted && member.user.id === viewerId && <button className={buttonClass} disabled={busy} onClick={() => void mutate(async () => { await write(`${detailPath}/members/${member.id}/accept`, 'POST'); refresh() })}>{lang['Accept invitation']}</button>}
                                    {(project.can_edit || member.user.id === viewerId) && <button className={buttonClass} disabled={busy} onClick={() => void mutate(async () => { await write(`${detailPath}/members/${member.id}`, 'DELETE'); refresh() })}>{member.user.id === viewerId ? lang['Leave Project'] : lang['Remove']}</button>}
                                </li>)}
                            </ul>
                            {project.can_edit && <form onSubmit={invite} className="grid gap-2 border-t border-gray-200 pt-4">
                                <input name="username" className={inputClass} aria-label={lang['Sola username']} placeholder={lang['Sola username']} required maxLength={80} />
                                <input name="role" className={inputClass} aria-label={lang['Project role']} placeholder={lang['Project role (optional)']} maxLength={80} />
                                <button className={buttonClass} disabled={busy}>{lang['Invite participant']}</button>
                                <p className="w-full text-sm">{lang['Share this project link with invitees so they can accept.']}</p>
                            </form>}
                        </div>}
                    </aside>
                    {project.status === 'published' && <section className="min-w-0 space-y-4 rounded-2xl border border-gray-200 bg-white p-5 sm:p-7">
                        <h2 className="text-xl font-semibold">{lang['Comments']}</h2>
                        {!comments.data.length && <p>{lang['No comments yet.']}</p>}
                        {comments.data.map(comment => <article key={comment.id} className="space-y-2 border-b border-gray-200 pb-4">
                            <div className="flex flex-wrap items-center gap-2"><PersonLink person={comment.user} lang={lang} />
                                <time dateTime={comment.created_at} className="text-sm text-gray-600">{new Date(comment.created_at).toLocaleString(langTypeOf(lang) === 'zh' ? 'zh-CN' : 'en')}</time>
                            </div>
                            <p className="whitespace-pre-wrap">{comment.content}</p>
                            {comment.can_remove && <button type="button" className="text-sm underline" disabled={busy} onClick={() => void mutate(async () => { await write(`${detailPath}/comments/${comment.id}`, 'DELETE'); refresh() })}>{lang['Delete comment']}</button>}
                        </article>)}
                        <div className="flex gap-2">
                            {commentPage > 1 && <button className={buttonClass} onClick={() => setCommentPage(commentPage - 1)}>{lang['Prev']}</button>}
                            {comments.has_more && <button className={buttonClass} onClick={() => setCommentPage(commentPage + 1)}>{lang['Next page']}</button>}
                        </div>
                        {canSubmit ? <form onSubmit={submitComment} className="space-y-2">
                            <label>{lang['Input comment']}<textarea name="content" required rows={3} maxLength={3000} className={inputClass} /></label>
                            <button className={buttonClass} disabled={busy}>{lang['Send a Comment']}</button>
                        </form> : <p>{lang['Sign in as a community member to comment.']}</p>}
                    </section>}
                </div>
            </>}
        </>}
    </section>
}
