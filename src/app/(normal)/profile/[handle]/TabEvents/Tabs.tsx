'use client'

import {useRouter} from 'next/navigation'
import {useState, useTransition} from 'react'
import {Button} from "@/components/shadcn/Button"
import CardEvent from "@/components/CardEvent"
import NoData from "@/components/NoData"
import {EventWithJoinStatus, ProfileEventList} from '@sola/sdk'
import {Dictionary} from '@/lang'

export interface EventTabProps {
    lang: Dictionary,
    name: string,
    current: ProfileEventList,
    /** Only the list being shown — each list is its own URL (?list=). */
    events: EventWithJoinStatus[],
    hasStarred: boolean,
}

export default function Tabs({lang, name, current, events, hasStarred}: EventTabProps) {
    const router = useRouter()
    const [pending, startTransition] = useTransition()
    const [optimistic, setOptimistic] = useState<ProfileEventList | null>(null)
    const active = pending && optimistic ? optimistic : current

    const lists: {key: ProfileEventList, label: string}[] = [
        {key: 'attended', label: lang['Attended']},
        {key: 'created', label: lang['Hosting']},
        {key: 'cohosting', label: lang['Co-hosting']},
        ...(hasStarred ? [{key: 'star' as const, label: lang['Starred']}] : [])
    ]

    // A soft navigation: the server renders just the chosen list. The panel
    // dims while it is on its way, and the scroll position is kept.
    const select = (key: ProfileEventList) => {
        if (key === current) return
        setOptimistic(key)
        startTransition(() => {
            router.push(`/profile/${encodeURIComponent(name)}?tab=events&list=${key}`, {scroll: false})
        })
    }

    return <div className="py-4">
        <div className="flex flex-row-item-center" role="tablist">
            {lists.map(l =>
                <Button key={l.key}
                    role="tab"
                    aria-selected={active === l.key}
                    variant={active === l.key ? 'outline' : 'ghost'}
                    className={'font-normal'}
                    size={'sm'}
                    onClick={() => select(l.key)}>
                    <span className="font-normal text-sm">{l.label}</span>
                </Button>
            )}
        </div>

        <div className={pending ? 'opacity-50 transition-opacity duration-200' : ''} aria-busy={pending}>
            <div className="grid grid-cols-1 gap-3 py-4">
                {events.map(event => <CardEvent key={event.id} event={event} lang={lang}/>)}
            </div>
            {!events.length && <NoData/>}
        </div>
    </div>
}
