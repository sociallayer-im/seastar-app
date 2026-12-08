import {getEventDetailById} from '@sola/sdk'
import {redirect} from 'next/navigation'
import {CLIENT_MODE} from '@/app/config'
import {getServerSideAuth, selectLang} from '@/app/actions'
import EventHistory from '../EventHistory'

/**
 * Activity history, on its own page.
 *
 * It used to be a tab on the event detail page. Organizers rarely need it, yet
 * the tab took a slot in the bar everyone uses and its code shipped with every
 * detail page. Here it costs nothing until someone asks for it.
 *
 * The API decides who may see what: `activity_history_categories` is only
 * present (and non-empty) for a viewer allowed to read some of the history, so
 * presence is the permission check — same rule the detail page uses for the
 * button.
 */
export default async function EventHistoryPage(props: {params: Promise<{eventid: string}>}) {
    const {eventid} = await props.params
    const {lang} = await selectLang()
    const authToken = await getServerSideAuth()

    const eventDetail = authToken ? await getEventDetailById({
        params: {eventId: eventid, authToken, includeParticipants: false},
        clientMode: CLIENT_MODE
    }) : null

    if (!eventDetail?.activity_history_categories?.length) {
        redirect(`/event/detail/${eventid}`)
    }

    return <div className="page-width-md min-h-[calc(100svh-48px)] px-3 pb-12! pt-0">
        <div className="flex-row-item-center py-6 gap-2">
            <a href={`/event/detail/${eventDetail.id}`} aria-label={lang['Back']}
               className="flex-row-item-center h-8 w-8 justify-center rounded-lg bg-gray-200 hover:bg-gray-300 shrink-0">
                <i className="uil-arrow-left text-lg"/>
            </a>
            <div className="min-w-0">
                <div className="font-semibold text-xl">{lang['Activity history']}</div>
                <div className="text-sm text-gray-500 truncate">{eventDetail.title}</div>
            </div>
        </div>
        <EventHistory eventId={eventDetail.id} lang={lang} allowedCategories={eventDetail.activity_history_categories}/>
    </div>
}
