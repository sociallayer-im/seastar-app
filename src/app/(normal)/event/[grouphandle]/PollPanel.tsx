'use client'

import {useState} from 'react'
import Link from 'next/link'
import {Dictionary} from '@/lang'
import {GroupDetail, Poll, getPolls} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import {getAuth} from '@/utils'
import {Button, buttonVariants} from '@/components/shadcn/Button'
import {Badge} from '@/components/shadcn/Badge'
import Avatar from '@/components/Avatar'
import dynamic from 'next/dynamic'
import usePagedList from './usePagedList'
import FilterChip from './FilterChip'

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
    const [status, setStatus] = useState<'open' | 'closed' | undefined>(undefined)
    const {items: polls, page, setPage, hasMore, loading} = usePagedList<Poll>(page => getPolls({
        params: {groupId: group.id, status, page, limit: PAGE_SIZE, authToken: getAuth()},
        clientMode: CLIENT_MODE
    }), [group.id, status])

    const filter = (next: 'open' | 'closed' | undefined) => { setPage(1); setStatus(next) }

    return <div className="my-3">
        <div className="flex-row-item-center justify-between gap-2 mb-3 flex-wrap">
            <div className="flex-row-item-center gap-2">
                <FilterChip active={status === undefined} onClick={() => filter(undefined)}>{lang['All']}</FilterChip>
                <FilterChip active={status === 'open'} onClick={() => filter('open')}>{lang['Open']}</FilterChip>
                <FilterChip active={status === 'closed'} onClick={() => filter('closed')}>{lang['Closed']}</FilterChip>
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
