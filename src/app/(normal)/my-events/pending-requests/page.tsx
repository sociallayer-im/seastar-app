import MyEventsPendingRequestPageData from '@/app/(normal)/my-events/pending-requests/data'
import {selectLang} from '@/app/actions'
import {buttonVariants} from '@/components/shadcn/Button'
import CardEvent from '@/components/CardEvent'
import ApprovalBtn from '@/app/(normal)/my-events/pending-requests/ApprovalBtn'
import RejectBtn from '@/app/(normal)/my-events/pending-requests/RejectBtn'
import NoData from '@/components/NoData'
import {getGroupDetailByName} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'

export default async function MyEventsPage({searchParams}: {searchParams: Promise<{group?: string | string[]}>}) {
    // ?group= comes from a community page's "Pending Requests" button: show
    // only that community's queue. Without it, every group the caller manages.
    const groupParam = (await searchParams).group
    const groupHandle = (Array.isArray(groupParam) ? groupParam[0] : groupParam) || undefined
    const [{pendingRequests: events}, {lang}, group] = await Promise.all([
        MyEventsPendingRequestPageData(groupHandle),
        selectLang(),
        groupHandle ? getGroupDetailByName({params: {groupName: groupHandle}, clientMode: CLIENT_MODE}) : null,
    ])

    return (
        <div className="page-width min-h-svh pt-3! !sm:pt-6">
            <div className="container py-6">
                <h1 className="text-2xl font-bold mb-6">{groupHandle ? lang['Event Review'] : lang['My Events']}</h1>

                <div className="flex gap-2 mb-6">
                    <a
                        className={`${buttonVariants({size: 'sm', variant: 'ghost'})}`}
                        href="/my-events/attended">
                        {lang['Attended']}
                    </a>
                    <a
                        className={`${buttonVariants({size: 'sm', variant: 'ghost'})}`}
                        href="/my-events/hosting">
                        {lang['Hosting']}
                    </a>
                    <a
                        className={`${buttonVariants({size: 'sm', variant: 'ghost'})}`}
                        href="/my-events/stared">
                        {lang['Starred']}
                    </a>
                    <a
                        className={`${buttonVariants({
                            size: 'sm',
                            variant: 'ghost'
                        })}`}
                        href="/my-events/co-hosting">
                        {lang['Co-hosting']}
                    </a>
                    <a
                        className={`${buttonVariants({size: 'sm', variant: 'normal'})}`}
                        href="/my-events/pending-requests">
                        {lang['Pending Requests']}
                    </a>
                </div>

                {groupHandle &&
                    <div className="flex-row-item-center justify-between mb-4 text-sm">
                        <span className="font-semibold">{group?.nickname || group?.name || groupHandle}</span>
                        <a href="/my-events/pending-requests" className="text-gray-500 hover:underline">
                            {lang['All Groups']}
                        </a>
                    </div>
                }

                <div className="grid gap-4">
                    {!events.length && <NoData />}
                    {events.map((event) => (
                        <CardEvent
                            lang={lang}
                            key={event.id}
                            event={event}
                            className="hover:shadow-md"
                            additionalElement={<div className="flex-row-item-center mt-4">
                                <RejectBtn variant={'secondary'} size={'xs'} eventId={event.id}
                                           langPkg={lang}
                                           className="text-sm w-20 mr-3">
                                    {lang["Reject"]}
                                </RejectBtn>
                                <ApprovalBtn variant={'primary'} size={'xs'}
                                             langPkg={lang}
                                             eventId={event.id}
                                             className="text-sm w-20">
                                    {lang["Publish"]}
                                </ApprovalBtn>
                            </div>}
                        />
                    ))}
                </div>
            </div>
        </div>
    )
}
