'use client'

import {useEffect, useState} from 'react'
import {useRouter} from 'next/navigation'
import {Dictionary} from '@/lang'
import {
    GroupDetail, SocialProfile, SocialProfileDraft,
    SOCIAL_PROFILE_FIELD_TAGS, SOCIAL_PROFILE_LIMITS, SOCIAL_PROFILE_ROLE_TAGS, SolaApiError,
    deleteMySocialProfile, getMySocialProfile, upsertMySocialProfile,
} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import {getAuth} from '@/utils'
import {Button} from '@/components/shadcn/Button'
import {useToast} from '@/components/shadcn/Toast/use-toast'
import {tagLabel} from '../tags'

type TextField = 'headline' | 'intro' | 'offering' | 'seeking' | 'want_to_meet'
type LinkRow = {name: string, url: string}

const input = 'w-full border border-gray-200 rounded-lg px-3 py-2 text-sm mt-1 disabled:bg-gray-50 disabled:text-gray-400'

/**
 * Create, edit, publish and delete the viewer's own card in one group. There
 * is one card per member per group, so this page has no id: it always edits
 * "mine" (PUT /groups/:id/social_profiles/mine is an upsert).
 *
 * soon only lets active members write (403 otherwise); other errors (422
 * validation messages) are shown as soon words them.
 */
export default function SocialProfileForm({lang, group}: {lang: Dictionary, group: GroupDetail}) {
    const router = useRouter()
    const {toast} = useToast()

    const [loaded, setLoaded] = useState(false)
    const [mine, setMine] = useState<SocialProfile | null>(null)
    const [text, setText] = useState<Record<TextField, string>>({
        headline: '', intro: '', offering: '', seeking: '', want_to_meet: ''
    })
    const [roleTags, setRoleTags] = useState<string[]>([])
    const [fieldTags, setFieldTags] = useState<string[]>([])
    const [links, setLinks] = useState<LinkRow[]>([])
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')

    const fill = (p: SocialProfile | null) => {
        setMine(p)
        if (!p) return
        setText({
            headline: p.headline || '',
            intro: p.intro || '',
            offering: p.offering || '',
            seeking: p.seeking || '',
            want_to_meet: p.want_to_meet || '',
        })
        setRoleTags(p.role_tags || [])
        setFieldTags(p.field_tags || [])
        setLinks(Object.entries(p.links || {}).map(([name, url]) => ({name, url})))
    }

    useEffect(() => {
        const authToken = getAuth()
        if (!authToken) {
            setLoaded(true)
            return
        }
        getMySocialProfile({params: {groupId: group.id, authToken}, clientMode: CLIENT_MODE})
            .then(fill)
            .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
            .finally(() => setLoaded(true))
    }, [group.id])

    const listHref = `/event/${group.name}?tab=people`

    const toggle = (list: string[], set: (v: string[]) => void, tag: string, max: number) => {
        if (list.includes(tag)) set(list.filter(t => t !== tag))
        else if (list.length < max) set([...list, tag])
    }

    const buildLinks = (): Record<string, string> | null => {
        const rows = links.map(l => ({name: l.name.trim(), url: l.url.trim()})).filter(l => l.name || l.url)
        const names = new Set<string>()
        for (const row of rows) {
            if (!row.name || !/^https?:\/\/[^\s/]+/i.test(row.url) || names.has(row.name)) return null
            names.add(row.name)
        }
        return Object.fromEntries(rows.map(r => [r.name, r.url]))
    }

    const run = async (op: () => Promise<void>) => {
        const authToken = getAuth()
        if (!authToken) {
            router.push(`/signin?return=/event/${group.name}/people/edit`)
            return
        }
        setBusy(true)
        setError('')
        try {
            await op()
        } catch (e: unknown) {
            // soon's 403 body is a bare "Forbidden"; the only reason a signed-in
            // user is refused here is not being an active member.
            const message = e instanceof SolaApiError && e.status === 403
                ? lang['Only active members can create a card']
                : e instanceof Error ? e.message : String(e)
            setError(message)
            toast({variant: 'destructive', title: message})
        } finally {
            setBusy(false)
        }
    }

    /** publish: true publishes, false unpublishes, undefined keeps the current state. */
    const save = (publish?: boolean) => run(async () => {
        const linkMap = buildLinks()
        if (!linkMap) {
            setError(lang['Links must be http(s) URLs'])
            return
        }
        if (publish && !text.headline.trim() && !text.intro.trim()) {
            setError(lang['Add a headline or an introduction before publishing'])
            return
        }
        const draft: SocialProfileDraft = {
            headline: text.headline.trim(),
            intro: text.intro.trim(),
            offering: text.offering.trim(),
            seeking: text.seeking.trim(),
            want_to_meet: text.want_to_meet.trim(),
            role_tags: roleTags,
            field_tags: fieldTags,
            links: linkMap,
        }
        const saved = await upsertMySocialProfile({
            params: {groupId: group.id, draft, publish, authToken: getAuth()!},
            clientMode: CLIENT_MODE
        })
        fill(saved)
        if (publish === true) {
            toast({variant: 'success', title: lang['Card published']})
            router.push(`/event/${group.name}?tab=people&profile=${encodeURIComponent(saved.id)}`)
        } else {
            toast({variant: 'success', title: publish === false ? lang['Card unpublished'] : lang['Card saved']})
        }
    })

    const remove = () => {
        if (!window.confirm(lang['Delete your card? This cannot be undone.'])) return
        void run(async () => {
            await deleteMySocialProfile({params: {groupId: group.id, authToken: getAuth()!}, clientMode: CLIENT_MODE})
            toast({variant: 'success', title: lang['Card deleted']})
            router.push(listHref)
        })
    }

    if (!loaded) return <div className="max-w-[560px] mx-auto text-sm text-gray-400">…</div>

    const published = !!mine?.published

    const textArea = (field: TextField, label: string, rows: number) => {
        const max = SOCIAL_PROFILE_LIMITS[field]
        return <div className="mt-4">
            <div className="flex-row-item-center justify-between">
                <label className="text-sm text-gray-500" htmlFor={`sp-${field}`}>{label}</label>
                <Counter value={text[field]} max={max}/>
            </div>
            {rows === 1
                ? <input id={`sp-${field}`} className={input} maxLength={max} value={text[field]}
                    onChange={e => setText({...text, [field]: e.target.value})}/>
                : <textarea id={`sp-${field}`} className={input} rows={rows} maxLength={max} value={text[field]}
                    onChange={e => setText({...text, [field]: e.target.value})}/>
            }
        </div>
    }

    return <div className="max-w-[560px] mx-auto">
        <a href={listHref} className="text-sm text-gray-500 hover:text-gray-900">← {lang['Back to people']}</a>
        <div className="text-xl font-semibold mt-2 mb-1">{lang['Edit community profile']}</div>
        <div className="text-sm text-gray-500 mb-2">{group.nickname || group.name}</div>

        {mine &&
            <div className="rounded-lg bg-secondary p-3 text-sm">
                <span className="text-gray-500">{lang['Community card status']}: </span>
                <span className={mine.hidden ? 'text-red-600' : published ? 'text-green-700' : 'text-amber-700'}>
                    {mine.hidden ? lang['Your card was hidden by a manager']
                        : published ? lang['Your card is published'] : lang['Draft — not published']}
                </span>
                {mine.source === 'agent' && !published &&
                    <div className="text-xs text-gray-600 mt-1">{lang['Drafted by Sola Agent, review & publish']}</div>
                }
            </div>
        }

        {textArea('headline', lang['Profile headline'], 1)}
        {textArea('intro', lang['Profile intro'], 6)}

        <TagPicker label={lang['Role tags (up to 3)']} lang={lang} tags={SOCIAL_PROFILE_ROLE_TAGS}
            selected={roleTags} max={SOCIAL_PROFILE_LIMITS.role_tags}
            onToggle={tag => toggle(roleTags, setRoleTags, tag, SOCIAL_PROFILE_LIMITS.role_tags)}/>
        <TagPicker label={lang['Field tags (up to 5)']} lang={lang} tags={SOCIAL_PROFILE_FIELD_TAGS}
            selected={fieldTags} max={SOCIAL_PROFILE_LIMITS.field_tags}
            onToggle={tag => toggle(fieldTags, setFieldTags, tag, SOCIAL_PROFILE_LIMITS.field_tags)}/>

        {textArea('offering', lang['Profile offering'], 4)}
        {textArea('seeking', lang['Profile seeking'], 4)}
        {textArea('want_to_meet', lang['Profile want to meet'], 3)}

        <div className="mt-4">
            <div className="flex-row-item-center justify-between">
                <label className="text-sm text-gray-500">{lang['Links (up to 8)']}</label>
                <span className="text-xs text-gray-400">{links.length}/{SOCIAL_PROFILE_LIMITS.links}</span>
            </div>
            {links.map((link, i) =>
                <div key={i} className="flex-row-item-center gap-2">
                    <input className={`${input} max-w-[160px]`} maxLength={SOCIAL_PROFILE_LIMITS.link_name}
                        placeholder={lang['Link name']} value={link.name}
                        onChange={e => setLinks(links.map((l, j) => j === i ? {...l, name: e.target.value} : l))}/>
                    <input className={input} maxLength={SOCIAL_PROFILE_LIMITS.link_url} type="url"
                        placeholder={lang['Link URL']} value={link.url}
                        onChange={e => setLinks(links.map((l, j) => j === i ? {...l, url: e.target.value} : l))}/>
                    <button className="text-gray-400 mt-1 shrink-0" aria-label={lang['Remove link']}
                        onClick={() => setLinks(links.filter((_, j) => j !== i))}>✕</button>
                </div>
            )}
            {links.length < SOCIAL_PROFILE_LIMITS.links &&
                <button className="text-sm text-blue-500 underline mt-2" onClick={() => setLinks([...links, {name: '', url: ''}])}>
                    {lang['Add link']}
                </button>
            }
        </div>

        {error && <p role="alert" className="text-sm text-red-600 mt-4">{error}</p>}

        <div className="flex flex-row flex-wrap gap-2 mt-6">
            {published
                ? <>
                    <Button variant="special" disabled={busy} onClick={() => save()}>{lang['Save']}</Button>
                    <Button variant="secondary" disabled={busy} onClick={() => save(false)}>{lang['Unpublish card']}</Button>
                </>
                : <>
                    <Button variant="special" disabled={busy} onClick={() => save(true)}>{lang['Publish card']}</Button>
                    <Button variant="secondary" disabled={busy} onClick={() => save(mine ? undefined : false)}>{lang['Save draft']}</Button>
                </>
            }
            {mine &&
                <Button variant="secondary" className="ml-auto text-red-600!" disabled={busy} onClick={remove}>
                    {lang['Delete card']}
                </Button>
            }
        </div>
    </div>
}

function Counter({value, max}: {value: string, max: number}) {
    return <span className={`text-xs ${value.length >= max ? 'text-red-500' : 'text-gray-400'}`}>
        {value.length}/{max}
    </span>
}

function TagPicker({label, lang, tags, selected, max, onToggle}: {
    label: string,
    lang: Dictionary,
    tags: readonly string[],
    selected: string[],
    max: number,
    onToggle: (tag: string) => void,
}) {
    const full = selected.length >= max
    return <div className="mt-4">
        <div className="flex-row-item-center justify-between">
            <label className="text-sm text-gray-500">{label}</label>
            <span className="text-xs text-gray-400">{selected.length}/{max}</span>
        </div>
        <div className="flex flex-row flex-wrap gap-1.5 mt-1">
            {tags.map(tag => {
                const active = selected.includes(tag)
                return <button key={tag} type="button" onClick={() => onToggle(tag)} disabled={!active && full}
                    aria-pressed={active}
                    className={`shrink-0 text-sm rounded-full px-3 py-1 border duration-200 disabled:opacity-40 ${
                        active ? 'bg-gray-900 text-white border-gray-900' : 'border-gray-200 hover:border-gray-400'}`}>
                    {tagLabel(lang, tag)}
                </button>
            })}
        </div>
    </div>
}
