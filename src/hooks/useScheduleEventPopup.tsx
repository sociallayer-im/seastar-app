import useModal from '@/components/client/Modal/useModal'
import {EventDetail, getEventDetailById, getGroupDetailById, getProfileDetailByAuth, GroupDetail, Participant, Profile} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import {getAuth, withLocale} from '@/utils'
import dayjs from '@/libs/dayjs'
import {getLabelColor} from '@/utils/label_color'
import dynamic from 'next/dynamic'
import {Dictionary} from '@/lang'
import {useEffect, useState} from 'react'
import {useToast} from '@/components/shadcn/Toast/use-toast'

const DynamicScheduleEventPopup = dynamic(
    () => import('@/components/client/ScheduleEventPopup'),
    {ssr: false}
)

/** What a schedule card already knows, shown the moment the popup opens. */
export interface SchedulePopupPreview {
    title: string
    start_time: string
    end_time: string
    timezone?: string | null
    location?: string | null
    tags?: string[] | null
}

let cachedGroupToken: string | undefined
let cachedGroupDetail: GroupDetail | undefined = undefined
let cachedProfile: {token: string, profile: Profile} | undefined = undefined

// Fetched with the viewer's token: the group carries the viewer's own
// membership (current_membership), which the permission checks read.
const getCachedGroupDetail = async (groupId: string) => {
    const authToken = getAuth() || undefined
    if (cachedGroupDetail && cachedGroupDetail.id === groupId && cachedGroupToken === authToken) {
        return cachedGroupDetail
    }
    const detail = await getGroupDetailById({params: {groupId, authToken}, clientMode: CLIENT_MODE})
    cachedGroupDetail = detail || undefined
    cachedGroupToken = authToken
    return detail
}

const getCachedProfile = async (token: string) => {
    if (cachedProfile && cachedProfile.token === token) {
        return cachedProfile.profile
    }
    const profile = await getProfileDetailByAuth({params: {authToken: token}, clientMode: CLIENT_MODE})
    cachedProfile = profile ? {token, profile: profile!} : undefined
    return profile
}

/**
 * The popup's body: the card's own facts at once, the full event (cover,
 * description, tickets, the viewer's RSVP) once it arrives. The event is asked
 * for signed in — so the viewer's own RSVP comes back as current_participant
 * and members-only events open — and without the attendee list, which the
 * popup never shows (12.5 KB → 4.7 KB for a typical muShenzhen event).
 */
function SchedulePopupLoader({eventId, groupId, starred, lang, preview, onHighlighted, onAttended, close}: {
    eventId: string, groupId: string, starred: boolean, lang: Dictionary, preview?: SchedulePopupPreview,
    onHighlighted?: (highlighted: boolean) => void,
    onAttended?: (eventId: string, participant: Participant) => void,
    close: () => void
}) {
    const {toast} = useToast()
    const [loaded, setLoaded] = useState<{event: EventDetail, group: GroupDetail, profile: Profile | null} | null>(null)

    useEffect(() => {
        let cancelled = false
        const authToken = getAuth() || undefined
        Promise.all([
            getEventDetailById({params: {eventId, authToken, includeParticipants: false}, clientMode: CLIENT_MODE}),
            getCachedGroupDetail(groupId),
            authToken ? getCachedProfile(authToken) : Promise.resolve(null)
        ]).then(([event, group, profile]) => {
            if (cancelled) return
            if (!event || !group) throw new Error('not found')
            setLoaded({event, group, profile: profile || null})
        }).catch(() => {
            if (cancelled) return
            toast({title: 'Error', description: 'Failed to load event detail', variant: 'destructive'})
            close()
        })
        return () => { cancelled = true }
    }, [eventId, groupId])

    if (loaded) {
        return <DynamicScheduleEventPopup
            onHighlighted={onHighlighted}
            onAttended={onAttended}
            profile={loaded.profile || undefined}
            groupDetail={loaded.group}
            starred={starred}
            lang={lang}
            event={loaded.event}
            timezone={loaded.group.timezone || loaded.event.timezone || 'UTC'}
            close={close}
        />
    }

    const zone = preview?.timezone || 'UTC'
    const start = preview && withLocale(dayjs.tz(new Date(preview.start_time).getTime(), zone), lang)
    const end = preview && withLocale(dayjs.tz(new Date(preview.end_time).getTime(), zone), lang)
    const tags = (preview?.tags || []).filter(tag => !tag.startsWith(':'))
    return <div className="flex flex-col max-h-[90svh] sm:max-w-[725px] max-w-[365px] w-[95vw] shadow-sm bg-(--background) sm:p-9 rounded-lg p-3">
        {preview && start && end
            ? <>
                <div className="text-sm font-semibold">
                    {start.format('YYYY-MM-DD') === end.format('YYYY-MM-DD')
                        ? `${start.format('MMM D, ddd HH:mm')} – ${end.format('HH:mm')}`
                        : `${start.format('MMM D, HH:mm')} – ${end.format('MMM D, HH:mm')}`}
                </div>
                <div className="text-lg font-semibold mt-2 break-words">{preview.title}</div>
                {!!tags.length &&
                    <div className="flex flex-wrap gap-x-3 mt-1 text-sm">
                        {tags.map(tag => <span key={tag} className="flex items-center">
                            <i className="w-2 h-2 rounded-full mr-1" style={{background: getLabelColor(tag)}}/>{tag}
                        </span>)}
                    </div>}
                {!!preview.location && <div className="text-sm text-gray-500 mt-1">{preview.location}</div>}
            </>
            : <div className="h-16 rounded bg-gray-100 animate-pulse"/>}
        <div className="h-24 mt-4 rounded bg-gray-100 animate-pulse"/>
        <div className="h-11 mt-4 rounded-lg bg-gray-100 animate-pulse"/>
    </div>
}

export default function useScheduleEventPopup() {
    const {openModal} = useModal()

    // Opens at once: no full-screen loader in front of the click.
    const showPopup = (eventId: string, groupId: string, starred: boolean, lang: Dictionary,
                       onHighlighted?: (highlighted: boolean) => void, preview?: SchedulePopupPreview,
                       onAttended?: (eventId: string, participant: Participant) => void) => {
        const url = new URL(window.location.href)
        url.searchParams.set('popup', eventId)
        window.history.pushState({}, '', url.toString())
        openModal({
            content: (close) => <SchedulePopupLoader
                eventId={eventId} groupId={groupId} starred={starred} lang={lang}
                preview={preview} onHighlighted={onHighlighted} onAttended={onAttended} close={close!}/>,
            onClose: () => {
                const url = new URL(window.location.href)
                url.searchParams.delete('popup')
                window.history.pushState({}, '', url.toString())
            }
        })
    }

    useEffect(() => {
        return () => {
            cachedGroupDetail = undefined
            cachedProfile = undefined
        }
    }, [])

    return {
        showPopup
    }
}
