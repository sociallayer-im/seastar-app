'use client'

import {useEffect, useState} from 'react'
import Link from 'next/link'
import {Dictionary} from '@/lang'
import {GroupDetail, Poll, getPolls} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import {getAuth} from '@/utils'
import {Button, buttonVariants} from '@/components/shadcn/Button'
import {Badge} from '@/components/shadcn/Badge'
import Avatar from '@/components/Avatar'
import dynamic from 'next/dynamic'

const DynamicLocalTime = dynamic(() => import('@/components/client/LocalTime'), {ssr: false})

const PAGE_SIZE = 20

/**
 * The Polls tab of the event home. Client-fetched for the same reason as
 * DiscussionPanel: most visitors come for the events, and this tab should not
 * cost them a request.
 */
export default function PollPanel({lang, group, canCreate}: {
    lang: Dictionary,
    group: GroupDetail,
    canCreate: boolean
}) {
    const [polls, setPolls] = useState<Poll[]>([])
    const [status, setStatus] = useState<'open' | 'closed' | undefined>(undefined)
    const [page, setPage] = useState(1)
    const [hasMore, setHasMore] = useState(false)
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        let cancelled = false
        setLoading(true)
        getPolls({
            params: {groupId: group.id, status, page, limit: PAGE_SIZE, authToken: getAuth()},
            clientMode: CLIENT_MODE
        }).then(res => {
            if (cancelled) return
            setPolls(prev => page === 1 ? res.data : [...prev, ...res.data])
            setHasMore(res.meta.page < res.meta.total_pages)
        }).catch(() => {
            if (!cancelled && page === 1) setPolls([])
        }).finally(() => {
            if (!cancelled) setLoading(false)
        })
        return () => { cancelled = true }
    }, [group.id, status, page])

    const filter = (next: 'open' | 'closed' | undefined) => { setPage(1); setStatus(next) }

    return <div className="my-3">
        <div className="flex-row-item-center justify-between gap-2 mb-3 flex-wrap">
            <div className="flex-row-item-center gap-2">
                <Chip active={status === undefined} onClick={() => filter(undefined)}>{lang['All']}</Chip>
                <Chip active={status === 'open'} onClick={() => filter('open')}>{lang['Open']}</Chip>
                <Chip active={status === 'closed'} onClick={() => filter('closed')}>{lang['Closed']}</Chip>
            </div>
            {canCreate &&
                <Link href={`/event/${group.name}/poll/create`}
                    className={`${buttonVariants({variant: 'special'})} shrink-0`}>
                    {lang['New Poll']}
                </Link>
            }
        </div>

        {!polls.length && !loading
            ? <div className="text-sm text-gray-400 py-16 text-center">
                <div>{lang['No polls yet']}</div>
            </div>
            : <div className="flex flex-col gap-3">
                {polls.map(poll => <CardPoll key={poll.id} poll={poll} lang={lang}
                    href={`/event/${group.name}/poll/${poll.id}`}/>)}
            </div>
        }

        {hasMore &&
            <Button variant="secondary" className="w-full mt-3" disabled={loading}
                onClick={() => setPage(page + 1)}>
                {lang['Load More']}
            </Button>
        }
    </div>
}

function CardPoll({poll, href, lang}: {poll: Poll, href: string, lang: Dictionary}) {
    const author = poll.user?.nickname || poll.user?.name
    return <Link href={href}
        className="overflow-hidden relative shadow-sm flex flex-col rounded-lg p-3 bg-background duration-200 hover:scale-[1.02]">
        <div className="flex-row-item-center flex-wrap gap-1">
            <Badge variant={poll.closed ? 'past' : 'upcoming'}>
                {poll.closed ? lang['Poll closed'] : lang['Open']}
            </Badge>
            {poll.visibility !== 'public' && <i className="uil-lock text-xs text-gray-400"/>}
            {poll.flagged && <Badge variant="private">{lang['Hidden']}</Badge>}
        </div>
        <div className="my-1 font-semibold text-sm sm:text-base webkit-box-clamp-2">{poll.title}</div>
        <div className="flex-row-item-center gap-2 text-xs text-gray-500 mt-1">
            <Avatar profile={poll.user} size={16}/>
            <span>{author}</span>
            <span>·</span>
            <span><DynamicLocalTime value={poll.created_at}/></span>
            <span className="ml-auto">{poll.votes_count} {lang['Voters']}</span>
        </div>
    </Link>
}

function Chip({active, onClick, children}: {active: boolean, onClick: () => void, children: React.ReactNode}) {
    return <button onClick={onClick}
        className={`shrink-0 text-sm rounded-full px-3 py-1 border duration-200 ${
            active ? 'bg-gray-900 text-white border-gray-900' : 'border-gray-200 hover:border-gray-400'}`}>
        {children}
    </button>
}
