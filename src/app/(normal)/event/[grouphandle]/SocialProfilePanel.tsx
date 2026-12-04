'use client'

import {useEffect, useState} from 'react'
import MessageButton from '@/components/client/MessageButton'
import Link from 'next/link'
import {ArrowLeft, ArrowUpRight} from 'lucide-react'
import {Dictionary} from '@/lang'
import {
    GroupDetail, SocialProfile, SocialProfileUser,
    SOCIAL_PROFILE_FIELD_TAGS, SOCIAL_PROFILE_ROLE_TAGS,
    getMySocialProfile, getSocialProfile, getSocialProfiles, hideSocialProfile, unhideSocialProfile,
} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import {cfImage, getAuth, getAvatar} from '@/utils'
import Img from '@/components/Img'
import {Button, buttonVariants} from '@/components/shadcn/Button'
import {Badge} from '@/components/shadcn/Badge'
import {useToast} from '@/components/shadcn/Toast/use-toast'
import {profileUserName, tagLabel} from './people/tags'

const PAGE_SIZE = 24

/**
 * The People tab ("社区名片") of the event home. Client-fetched like the
 * discussion and poll panels: most visitors come for the events, and this tab
 * should not cost them a request.
 *
 * The list holds published cards of current members (soon's
 * SocialProfile.listed); for managers it also holds the cards they hid,
 * flagged `hidden`, so they can find them again. The viewer's own card — draft, hidden or
 * not — comes from /mine and drives the status bar at the top.
 */
export default function SocialProfilePanel({lang, group, profileId, onOpenProfile, signedIn, canWrite}: {
    lang: Dictionary,
    group: GroupDetail,
    /** Open this card's detail instead of the list. */
    profileId?: string,
    onOpenProfile: (id?: string) => void,
    signedIn: boolean,
    /** Active member: may create/edit a card (the server checks again). */
    canWrite: boolean,
}) {
    const [mine, setMine] = useState<SocialProfile | null>(null)

    useEffect(() => {
        const authToken = getAuth()
        if (!authToken) return
        let cancelled = false
        getMySocialProfile({params: {groupId: group.id, authToken}, clientMode: CLIENT_MODE})
            .then(res => { if (!cancelled) setMine(res) })
            .catch(() => { if (!cancelled) setMine(null) })
        return () => { cancelled = true }
    }, [group.id])

    return <div className="my-3">
        {profileId
            ? <ProfileDetail lang={lang} profileId={profileId} onBack={() => onOpenProfile(undefined)}
                editHref={`/event/${group.name}/people/edit`}/>
            : <>
                {!!group.social_profile_intro?.trim() &&
                    <div className="text-sm text-gray-700 whitespace-pre-wrap mb-3">{group.social_profile_intro}</div>
                }
                <MyCardBar lang={lang} group={group} mine={mine} signedIn={signedIn} canWrite={canWrite}
                    onOpen={onOpenProfile}/>
                <ProfileList lang={lang} group={group} onOpen={onOpenProfile}/>
            </>
        }
    </div>
}

function MyCardBar({lang, group, mine, signedIn, canWrite, onOpen}: {
    lang: Dictionary,
    group: GroupDetail,
    mine: SocialProfile | null,
    signedIn: boolean,
    canWrite: boolean,
    onOpen: (id: string) => void,
}) {
    const editHref = `/event/${group.name}/people/edit`

    if (!signedIn) {
        const back = `/event/${group.name}?tab=people`
        return <div className="rounded-lg bg-secondary p-3 mb-3 flex-row-item-center justify-between gap-2 flex-wrap">
            <div className="text-sm text-gray-600">{lang['Sign in to create your card']}</div>
            <a href={`/signin?return=${encodeURIComponent(back)}`}
                className={`${buttonVariants({variant: 'secondary', size: 'sm'})}`}>
                {lang['Sign In']}
            </a>
        </div>
    }

    if (!mine) {
        return <div className="rounded-lg bg-secondary p-3 mb-3 flex-row-item-center justify-between gap-2 flex-wrap">
            {canWrite
                ? <Link href={editHref} className={`${buttonVariants({variant: 'special', size: 'sm'})} ml-auto`}>
                    {lang['Create my card']}
                </Link>
                : <div className="text-sm text-gray-600">{lang['Only active members can create a card']}</div>
            }
        </div>
    }

    const status = mine.hidden
        ? lang['Your card was hidden by a manager']
        : mine.published ? lang['Your card is published'] : lang['Draft — not published']

    return <div className="rounded-lg bg-secondary p-3 mb-3">
        <div className="flex-row-item-center justify-between gap-2 flex-wrap">
            <button className="flex-row-item-center gap-2 min-w-0 text-left" onClick={() => onOpen(mine.id)}>
                <UserAvatar user={mine.user} size={32}/>
                <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{mine.headline || profileUserName(mine.user)}</div>
                    <div className={`text-xs ${mine.hidden ? 'text-red-600' : mine.published ? 'text-green-700' : 'text-amber-700'}`}>
                        {status}
                    </div>
                </div>
            </button>
            {mine.can_edit &&
                <Link href={editHref} className={`${buttonVariants({variant: 'secondary', size: 'sm'})} shrink-0`}>
                    {lang['Edit my card']}
                </Link>
            }
        </div>
        {mine.source === 'agent' && !mine.published &&
            <div className="text-xs text-gray-600 mt-2">{lang['Drafted by Sola Agent, review & publish']}</div>
        }
    </div>
}

function ProfileList({lang, group, onOpen}: {
    lang: Dictionary,
    group: GroupDetail,
    onOpen: (id: string) => void,
}) {
    const [profiles, setProfiles] = useState<SocialProfile[]>([])
    const [roleTag, setRoleTag] = useState<string>()
    const [fieldTag, setFieldTag] = useState<string>()
    const [query, setQuery] = useState('')
    const [q, setQ] = useState('')
    const [page, setPage] = useState(1)
    const [hasMore, setHasMore] = useState(false)
    const [loading, setLoading] = useState(true)

    // Debounce typing into the search box.
    useEffect(() => {
        const timer = setTimeout(() => { setPage(1); setQ(query.trim()) }, 350)
        return () => clearTimeout(timer)
    }, [query])

    useEffect(() => {
        let cancelled = false
        setLoading(true)
        getSocialProfiles({
            params: {groupId: group.id, roleTag, fieldTag, q, page, limit: PAGE_SIZE, authToken: getAuth()},
            clientMode: CLIENT_MODE
        }).then(res => {
            if (cancelled) return
            setProfiles(prev => page === 1 ? res.data : [...prev, ...res.data])
            setHasMore(!!res.meta.next_page)
        }).catch(() => {
            if (!cancelled && page === 1) setProfiles([])
        }).finally(() => {
            if (!cancelled) setLoading(false)
        })
        return () => { cancelled = true }
    }, [group.id, roleTag, fieldTag, q, page])

    const pickRole = (tag?: string) => { setPage(1); setRoleTag(tag === roleTag ? undefined : tag) }
    const pickField = (tag?: string) => { setPage(1); setFieldTag(tag === fieldTag ? undefined : tag) }
    const filtered = !!roleTag || !!fieldTag || !!q

    return <>
        <input className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm mb-3"
            type="search" placeholder={lang['Search people']} value={query}
            onChange={e => setQuery(e.target.value)}/>

        <div className="mb-2">
            <div className="text-xs text-gray-500 mb-1">{lang['Roles']}</div>
            <div className="flex flex-row gap-1.5 flex-wrap">
                <Chip active={!roleTag} onClick={() => pickRole(undefined)}>{lang['All']}</Chip>
                {SOCIAL_PROFILE_ROLE_TAGS.map(tag =>
                    <Chip key={tag} active={roleTag === tag} onClick={() => pickRole(tag)}>{tagLabel(lang, tag)}</Chip>
                )}
            </div>
        </div>
        <div className="mb-3">
            <div className="text-xs text-gray-500 mb-1">{lang['Fields']}</div>
            <div className="flex flex-row gap-1.5 flex-wrap">
                <Chip active={!fieldTag} onClick={() => pickField(undefined)}>{lang['All']}</Chip>
                {SOCIAL_PROFILE_FIELD_TAGS.map(tag =>
                    <Chip key={tag} active={fieldTag === tag} onClick={() => pickField(tag)}>{tagLabel(lang, tag)}</Chip>
                )}
            </div>
        </div>

        {!profiles.length && !loading
            ? <div className="text-sm text-gray-400 py-16 text-center">
                {filtered ? lang['No matching profiles'] : lang['No community profiles yet']}
            </div>
            : <div className="grid gap-3 sm:grid-cols-2">
                {profiles.map(p => <ProfileCard key={p.id} profile={p} lang={lang} onOpen={() => onOpen(p.id)}/>)}
            </div>
        }

        {hasMore &&
            <Button variant="secondary" className="w-full mt-3" disabled={loading}
                onClick={() => setPage(page + 1)}>
                {lang['Load More']}
            </Button>
        }
    </>
}

function ProfileCard({profile, lang, onOpen}: {profile: SocialProfile, lang: Dictionary, onOpen: () => void}) {
    const tags = [...profile.role_tags, ...profile.field_tags]
    return <button onClick={onOpen}
        className="text-left overflow-hidden shadow-sm flex flex-col rounded-lg p-3 bg-background duration-200 hover:scale-[1.02]">
        <div className="flex-row-item-center gap-2 min-w-0">
            <UserAvatar user={profile.user} size={40}/>
            <div className="min-w-0">
                <div className="font-semibold text-sm truncate">{profileUserName(profile.user)}</div>
                {profile.headline && <div className="text-xs text-gray-600 webkit-box-clamp-2">{profile.headline}</div>}
            </div>
        </div>
        {profile.hidden &&
            <div className="mt-2"><Badge variant="private">{lang['Hidden by a manager']}</Badge></div>
        }
        {!!tags.length &&
            <div className="flex flex-row flex-wrap gap-1 mt-2">
                {tags.map(tag => <Badge key={tag} variant="secondary" className="font-normal">{tagLabel(lang, tag)}</Badge>)}
            </div>
        }
        {profile.seeking &&
            <div className="text-xs text-gray-500 mt-2 webkit-box-clamp-2 whitespace-pre-line">
                <span className="text-gray-700">{lang['Profile seeking']}: </span>{profile.seeking}
            </div>
        }
    </button>
}

function ProfileDetail({lang, profileId, onBack, editHref}: {
    lang: Dictionary,
    profileId: string,
    onBack: () => void,
    editHref: string,
}) {
    const {toast} = useToast()
    const [profile, setProfile] = useState<SocialProfile | null>()
    const [busy, setBusy] = useState(false)

    useEffect(() => {
        let cancelled = false
        getSocialProfile({params: {profileId, authToken: getAuth()}, clientMode: CLIENT_MODE})
            .then(res => { if (!cancelled) setProfile(res) })
            .catch(() => { if (!cancelled) setProfile(null) })
        return () => { cancelled = true }
    }, [profileId])

    const toggleHidden = async () => {
        if (!profile) return
        const authToken = getAuth()
        if (!authToken) return
        if (!profile.hidden && !window.confirm(lang['Hide this card from the community?'])) return
        setBusy(true)
        try {
            const params = {profileId: profile.id, authToken}
            const next = profile.hidden
                ? await unhideSocialProfile({params, clientMode: CLIENT_MODE})
                : await hideSocialProfile({params, clientMode: CLIENT_MODE})
            setProfile(next)
        } catch (e: unknown) {
            toast({variant: 'destructive', title: e instanceof Error ? e.message : 'Failed'})
        } finally {
            setBusy(false)
        }
    }

    const back = <button onClick={onBack}
        className="inline-flex min-h-10 items-center gap-2 text-sm font-medium text-gray-600 hover:text-gray-950 mb-2">
        <ArrowLeft size={16} aria-hidden/>{lang['Back to people']}
    </button>

    if (profile === undefined) return back
    if (profile === null) {
        return <>{back}<div className="text-sm text-gray-400 py-16 text-center">{lang['No matching profiles']}</div></>
    }

    const links = Object.entries(profile.links || {})
    const sections: [string, string | null][] = [
        [lang['Profile intro'], profile.intro],
        [lang['Profile offering'], profile.offering],
        [lang['Profile seeking'], profile.seeking],
        [lang['Profile want to meet'], profile.want_to_meet],
    ]

    return <>
        {back}
        <article className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-7">
            <header className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex min-w-0 items-center gap-3">
                    <UserAvatar user={profile.user} size={56}/>
                    <div className="min-w-0">
                        {profile.user.name
                            ? <a href={`/profile/${encodeURIComponent(profile.user.name)}`}
                                className="text-lg font-semibold hover:underline">{profileUserName(profile.user)}</a>
                            : <div className="text-lg font-semibold">{profileUserName(profile.user)}</div>
                        }
                        {profile.headline && <div className="text-sm text-gray-600">{profile.headline}</div>}
                    </div>
                </div>
                <div className="flex flex-wrap gap-2">
                    {!profile.can_edit &&
                        <MessageButton user={profile.user.name || profile.user.id} label={lang['DM Message them']}
                                       className={buttonVariants({variant: 'primary', size: 'sm'})}/>
                    }
                    {profile.can_edit &&
                        <Link href={editHref} className={buttonVariants({variant: 'secondary', size: 'sm'})}>
                            {lang['Edit my card']}
                        </Link>
                    }
                    {profile.can_manage &&
                        <Button variant="secondary" size="sm" disabled={busy} onClick={toggleHidden}>
                            {profile.hidden ? lang['Unhide card'] : lang['Hide card']}
                        </Button>
                    }
                </div>
            </header>

            {(profile.hidden || !profile.published) &&
                <div className="flex flex-wrap gap-1 mt-3">
                    {profile.hidden && <Badge variant="private">{lang['Hidden by a manager']}</Badge>}
                    {!profile.published && <Badge variant="pending">{lang['Draft — not published']}</Badge>}
                </div>
            }
            {profile.source === 'agent' && !profile.published && profile.can_edit &&
                <div className="text-xs text-gray-600 mt-2">{lang['Drafted by Sola Agent, review & publish']}</div>
            }

            {(!!profile.role_tags.length || !!profile.field_tags.length) &&
                <div className="mt-4 space-y-1">
                    {!!profile.role_tags.length &&
                        <div className="flex flex-row flex-wrap items-center gap-1">
                            <span className="text-xs text-gray-500 mr-1">{lang['Roles']}</span>
                            {profile.role_tags.map(tag => <Badge key={tag} variant="secondary" className="font-normal">{tagLabel(lang, tag)}</Badge>)}
                        </div>
                    }
                    {!!profile.field_tags.length &&
                        <div className="flex flex-row flex-wrap items-center gap-1">
                            <span className="text-xs text-gray-500 mr-1">{lang['Fields']}</span>
                            {profile.field_tags.map(tag => <Badge key={tag} variant="secondary" className="font-normal">{tagLabel(lang, tag)}</Badge>)}
                        </div>
                    }
                </div>
            }

            {sections.filter(([, text]) => !!text?.trim()).map(([title, text]) =>
                <section key={title} className="mt-5">
                    <h2 className="text-base font-semibold mb-1">{title}</h2>
                    <p className="whitespace-pre-wrap wrap-break-word text-sm leading-relaxed text-gray-700">{text}</p>
                </section>
            )}

            {!!links.length &&
                <section className="mt-5">
                    <h2 className="text-base font-semibold mb-1">{lang['Profile links']}</h2>
                    <ul className="space-y-1">
                        {links.filter(([, url]) => /^https?:\/\//i.test(url)).map(([name, url]) =>
                            <li key={name}>
                                <a href={url} target="_blank" rel="noopener noreferrer nofollow"
                                    className="inline-flex items-center gap-1 text-sm text-blue-600 hover:underline break-all">
                                    {name}<ArrowUpRight size={14} aria-hidden/>
                                </a>
                            </li>
                        )}
                    </ul>
                </section>
            }
        </article>
    </>
}

function UserAvatar({user, size}: {user: SocialProfileUser, size: number}) {
    return <Img
        src={cfImage(getAvatar(user.id, user.image_url), {width: size * 2, height: size * 2, fit: 'cover'})}
        width={size}
        height={size}
        style={{width: `${size}px`, height: `${size}px`}}
        className="rounded-full shrink-0 object-cover"
        alt=""/>
}

function Chip({active, onClick, children}: {active: boolean, onClick: () => void, children: React.ReactNode}) {
    return <button onClick={onClick}
        className={`shrink-0 text-xs rounded-full px-2.5 py-1 border duration-200 ${
            active ? 'bg-gray-900 text-white border-gray-900' : 'border-gray-200 hover:border-gray-400'}`}>
        {children}
    </button>
}
