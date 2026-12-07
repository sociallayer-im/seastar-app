'use client'

import EventForm from '@/app/(normal)/event/[grouphandle]/create/EventForm'
import {Dictionary} from '@/lang'
import {CreateEventPageDataType} from '@/app/(normal)/event/[grouphandle]/create/data'
import {
    createEvent,
    createRecurringEvent,
    EventDraftType,
    getEventByRecurringId,
    saveEventForm,
} from '@sola/sdk'
import useModal from '@/components/client/Modal/useModal'
import {useToast} from '@/components/shadcn/Toast/use-toast'
import {getAuth, processEventRoles} from '@/utils'
import {RepeatFormType} from '@/app/(normal)/event/[grouphandle]/create/RepeatForm'
import {CLIENT_MODE} from '@/app/config'
import {ApplicationFormDraft} from '@/app/(normal)/event/[grouphandle]/create/EventForm'
import {useRouter} from 'next/navigation'

export default function CreateEventForm(props: { lang: Dictionary, data: CreateEventPageDataType }) {
    const router = useRouter()
    const {showLoading, closeModal} = useModal()
    const {toast} = useToast()

    const handleSingleEvent = async (eventDraft: EventDraftType, applicationForm: ApplicationFormDraft | null) => {
        const authToken = getAuth()
        const loading = showLoading()
        try {
            const processedEventRoleDraft = await processEventRoles(eventDraft)
            const event = await createEvent({
                params: {eventDraft: processedEventRoleDraft, authToken: authToken!},
                clientMode: CLIENT_MODE
            })
            if (applicationForm && applicationForm.fields.length > 0) {
                await saveEventForm({
                    params: {
                        eventId: event.id,
                        fields: applicationForm.fields.map((f, i) => ({...f, position: i})),
                        publicSubmissions: applicationForm.publicSubmissions,
                        authToken: authToken!
                    },
                    clientMode: CLIENT_MODE
                })
            }
            // A held event is not public yet: its own page says what it is
            // waiting for; the share screen would invite sharing a dead link.
            router.push(event.status === 'pending' ? `/event/detail/${event.id}` : `/event/share/${event.id}`)
        } catch (e: unknown) {
            console.error(e)
            toast({
                title: 'Failed to create event',
                description: e instanceof Error ? e.message : 'Unknown error',
                variant: 'destructive'
            })
        } finally {
            closeModal(loading)
        }
    }

    const handleRepeatingEvent = async (eventDraft: EventDraftType, repeatForm: RepeatFormType) => {
        const authToken = getAuth()
        const loading = showLoading()
        try {
            const processedEventRoleDraft = await processEventRoles(eventDraft)
            const recurring = await createRecurringEvent({
                params: {
                    eventDraft: processedEventRoleDraft,
                    authToken: authToken!,
                    eventCount: repeatForm.event_count!,
                    interval: repeatForm.interval!
                }, clientMode: CLIENT_MODE
            })

            const events = await getEventByRecurringId({
                params: {recurringId: recurring.id, authToken},
                clientMode: CLIENT_MODE
            })

            router.push(events[0]?.status === 'pending' ? `/event/detail/${events[0].id}` : `/event/share/${events[0]?.id}`)
        } catch (e: unknown) {
            console.error(e)
            toast({
                title: 'Failed to create event',
                description: e instanceof Error ? e.message : 'Unknown error',
                variant: 'destructive'
            })
        } finally {
            closeModal(loading)
        }
    }

    const onConfirm = async (eventDraft: EventDraftType, repeatForm: RepeatFormType, applicationForm: ApplicationFormDraft | null) => {
        if (!repeatForm.interval) {
            await handleSingleEvent(eventDraft, applicationForm)
        } else {
            await handleRepeatingEvent(eventDraft, repeatForm)
        }
    }


    return <EventForm {...props} onConfirm={onConfirm}/>
}
