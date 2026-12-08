import MyEventsPendingRequestPageData from '@/app/(normal)/my-events/pending-requests/data'
import {selectLang} from '@/app/actions'
import {buttonVariants} from '@/components/shadcn/Button'
import CardEvent from '@/components/CardEvent'
import ApprovalBtn from '@/app/(normal)/my-events/pending-requests/ApprovalBtn'
import RejectBtn from '@/app/(normal)/my-events/pending-requests/RejectBtn'
import NoData from '@/components/NoData'
import {reviewReasonLines} from '@/components/client/EventReview/reviewText'
import {getGroupDetailByName} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import {fill} from '@/lang'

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
                    {!events.length && <div><NoData /><div className="text-center text-sm text-gray-500 -mt-2">{lang['No events are waiting for review']}</div></div>}
                    {events.map((event) => (
                        <CardEvent
                            lang={lang}
                            key={event.id}
                            event={event}
                            className="hover:shadow-md"
                            additionalElement={<div className="mt-3" data-testid="review-item">
                                <div className="text-xs text-gray-600 flex flex-col gap-0.5 mb-3">
                                    <div>{fill(lang['Submitted by {name}'], {name: event.owner?.nickname || event.owner?.name || ''})}</div>
                                    {reviewReasonLines(event.review_reasons, lang, {
                                        group: event.group?.nickname || event.group?.name || '',
                                        venue: event.venue?.name
                                    }).map(line => <div key={line}>{line}</div>)}
                                </div>
                                <div className="flex-row-item-center">
                                <RejectBtn variant={'secondary'} size={'xs'} eventId={event.id}
                                           langPkg={lang}
                                           className="text-sm w-20 mr-3">
                                    {lang["Reject"]}
                                </RejectBtn>
                                <ApprovalBtn variant={'primary'} size={'xs'}
                                             langPkg={lang}
                                             eventId={event.id}
                                             eventTitle={event.title}
                                             className="text-sm w-20">
                                    {lang["Publish"]}
                                </ApprovalBtn>
                                </div>
                            </div>}
                        />
                    ))}
                </div>
            </div>
        </div>
    )
}
