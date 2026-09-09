'use client'

import {useEffect, useState} from 'react'
import Link from 'next/link'
import {Dictionary} from '@/lang'
import {GroupDetail, Hackathon, getHackathons} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import {cfImage, getAuth} from '@/utils'
import {Button, buttonVariants} from '@/components/shadcn/Button'
import {Badge} from '@/components/shadcn/Badge'
import Img from '@/components/Img'
import dynamic from 'next/dynamic'

const DynamicLocalTime = dynamic(() => import('@/components/client/LocalTime'), {ssr: false})

const PAGE_SIZE = 20

/**
 * The Hackathons tab of the event home. Client-fetched for the same reason as
 * PollPanel: most visitors come for the events.
 */
export default function HackathonPanel({lang, group, canCreate}: {
    lang: Dictionary,
    group: GroupDetail,
    canCreate: boolean
}) {
    const [items, setItems] = useState<Hackathon[]>([])
    const [page, setPage] = useState(1)
    const [hasMore, setHasMore] = useState(false)
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        let cancelled = false
        setLoading(true)
        getHackathons({
            params: {groupId: group.id, page, limit: PAGE_SIZE, authToken: getAuth()},
            clientMode: CLIENT_MODE
        }).then(res => {
            if (cancelled) return
            setItems(prev => page === 1 ? res.data : [...prev, ...res.data])
            setHasMore(res.meta.page < res.meta.total_pages)
        }).catch(() => {
            if (!cancelled && page === 1) setItems([])
        }).finally(() => {
            if (!cancelled) setLoading(false)
        })
        return () => { cancelled = true }
    }, [group.id, page])

    return <div className="my-3">
        {canCreate &&
            <div className="flex-row-item-center justify-end mb-3">
                <Link href={`/event/${group.name}/hackathon/create`}
                    className={`${buttonVariants({variant: 'special'})} shrink-0`}>
                    {lang['New Hackathon']}
                </Link>
            </div>
        }

        {!items.length && !loading
            ? <div className="text-sm text-gray-400 py-16 text-center">{lang['No hackathons yet']}</div>
            : <div className="flex flex-col gap-3">
                {items.map(h => <CardHackathon key={h.id} hackathon={h} lang={lang}
                    href={`/event/${group.name}/hackathon/${h.id}`}/>)}
            </div>
        }

        {hasMore &&
            <Button variant="secondary" className="w-full mt-3" disabled={loading} onClick={() => setPage(page + 1)}>
                {lang['Load More']}
            </Button>
        }
    </div>
}

export function hackathonPhase(h: Hackathon, lang: Dictionary) {
    if (h.status === 'draft') return {label: lang['Draft'], variant: 'private' as const}
    if (h.submission_open) return {label: lang['Submissions open'], variant: 'upcoming' as const}
    if (h.submit_close_at && new Date(h.submit_close_at) <= new Date()) return {label: lang['Submissions closed'], variant: 'past' as const}
    return {label: lang['Submissions not yet open'], variant: 'ongoing' as const}
}

function CardHackathon({hackathon: h, href, lang}: {hackathon: Hackathon, href: string, lang: Dictionary}) {
    const phase = hackathonPhase(h, lang)
    return <Link href={href}
        className="overflow-hidden relative shadow-sm flex flex-row gap-3 rounded-lg p-3 bg-background duration-200 hover:scale-[1.02]">
        {h.cover_url &&
            <Img src={cfImage(h.cover_url, {width: 200, height: 200, fit: 'cover'})} width={96} height={96}
                className="w-24 h-24 rounded-lg object-cover shrink-0" alt=""/>
        }
        <div className="flex-1 min-w-0">
            <div className="flex-row-item-center flex-wrap gap-1">
                <Badge variant={phase.variant}>{phase.label}</Badge>
                {h.flagged && <Badge variant="private">{lang['Hidden']}</Badge>}
            </div>
            <div className="my-1 font-semibold text-sm sm:text-base webkit-box-clamp-2">{h.title}</div>
            {h.tagline && <div className="text-xs text-gray-500 webkit-box-clamp-2">{h.tagline}</div>}
            <div className="flex-row-item-center gap-2 text-xs text-gray-500 mt-1">
                {h.start_at && <span><DynamicLocalTime value={h.start_at}/></span>}
                <span className="ml-auto">{h.projects_count} {lang['Projects']}</span>
            </div>
        </div>
    </Link>
}
