import Link from 'next/link'
import {cookies} from 'next/headers'
import {notFound} from 'next/navigation'
import {request, SolaApiError} from '@sola/sdk'
import {selectLang} from '@/app/actions'
import {CLIENT_MODE} from '@/app/config'
import {AUTH_FIELD} from '@/utils'
import GroupPageData from '../../data'
import EventHistory from '@/app/(normal)/event/detail/[eventid]/EventHistory'

interface DeletedEvent {
    event_id: string
    title: string | null
    deleted_at: string
}

interface Props {
    params: Promise<{handle: string}>
    searchParams: Promise<{before?: string, event?: string}>
}

export default async function DeletedEventHistoryPage({params, searchParams}: Props) {
    const [{handle}, {before, event}, {lang}, cookieStore] = await Promise.all([
        params, searchParams, selectLang(), cookies()
    ])
    const authToken = cookieStore.get(AUTH_FIELD)?.value
    if (!authToken) notFound()
    const {group, currUserIsManager, currUserIsOwner} = await GroupPageData(handle)
    if (!currUserIsManager && !currUserIsOwner) notFound()

    const page = await request<{data: DeletedEvent[], next_cursor: string | null}>(
        `/groups/${group.id}/deleted_event_history`,
        {authToken, clientMode: CLIENT_MODE, noCache: true, params: event ? {event} : {before}}
    ).catch(error => {
        if (error instanceof SolaApiError && [401, 403, 404].includes(error.status)) notFound()
        throw error
    })
    const selected = page.data.find(row => row.event_id === event)
    if (event && !selected) notFound()

    const path = `/group/${group.name}/management/deleted-event-history`
    const pageLink = before ? `${path}?before=${encodeURIComponent(before)}` : path
    return <main className="mx-auto max-w-3xl px-4 py-6">
        <Link className="underline" href={selected ? pageLink : `/group/${group.name}?tab=members`}>
            {selected ? lang['Deleted event history'] : (group.nickname || group.name)}
        </Link>
        <h1 className="mt-4 text-2xl font-semibold">
            {selected ? selected.title || selected.event_id : lang['Deleted event history']}
        </h1>
        {selected ? (
            <EventHistory key={selected.event_id} eventId={selected.event_id} lang={lang}
                          allowedCategories={['event', 'registration', 'ticket', 'pricing', 'order', 'payment']}/>
        ) : (
            <>
                {!page.data.length && <p className="mt-4">{lang['No deleted events recorded']}</p>}
                <ul className="my-4 divide-y">
                    {page.data.map(row => (
                        <li key={row.event_id} className="py-3">
                            <Link className="underline" href={{pathname: path, query: {...(before ? {before} : {}), event: row.event_id}}}>
                                {row.title || row.event_id}
                            </Link>
                            <time className="ml-3 text-sm" dateTime={row.deleted_at}>{row.deleted_at.slice(0, 10)}</time>
                        </li>
                    ))}
                </ul>
                {page.next_cursor && <Link className="underline" href={{pathname: path, query: {before: page.next_cursor}}}>
                    {lang['Earlier deletions']}
                </Link>}
            </>
        )}
    </main>
}
