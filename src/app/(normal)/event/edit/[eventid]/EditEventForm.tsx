'use client'

import {Dictionary} from '@/lang'
import EventForm from '@/app/(normal)/event/[grouphandle]/create/EventForm'
import {CreateEventPageDataType} from '@/app/(normal)/event/[grouphandle]/create/data'
import useModal from '@/components/client/Modal/useModal'
import {useToast} from '@/components/shadcn/Toast/use-toast'
import {getAuth, processEventRoles} from '@/utils'
import {cancelEvent, cancelRecurringEvent, clearEventForm, EventDraftType, saveEventForm, updateEvent, updateRecurringEvent} from '@sola/sdk'
import {RepeatFormType} from '@/app/(normal)/event/[grouphandle]/create/RepeatForm'
import {ApplicationFormDraft} from '@/app/(normal)/event/[grouphandle]/create/EventForm'
import useConfirmDialog from '@/hooks/useConfirmDialog'
import {useState} from 'react'
import {Button} from '@/components/shadcn/Button'
import {CLIENT_MODE} from '@/app/config'
import {useRouter} from 'next/navigation'

export default function EditEventForm({redirect=true, ...props}: { lang: Dictionary, data: CreateEventPageDataType, redirect?: boolean }) {
    const router = useRouter()
    const {showLoading, closeModal, openModal} = useModal()
    const {showConfirmDialog} = useConfirmDialog()
    const {toast} = useToast()

    const saveSingleEvent = async (eventDraft: EventDraftType, applicationForm: ApplicationFormDraft | null) => {
        const authToken = getAuth()
        const loading = showLoading()

        try {
            const processedEventRoleDraft = await processEventRoles({
                ...eventDraft,
                status: eventDraft.status === props.data.eventDraft.status ? undefined : eventDraft.status,
            })
            const event = await updateEvent({
                params: {eventDraft: processedEventRoleDraft, originalTickets: props.data.eventDraft.tickets, authToken: authToken!}, clientMode: CLIENT_MODE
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
            } else if (applicationForm === null && props.data.eventDraft.form_id) {
                await clearEventForm({
                    params: {eventId: event.id, authToken: authToken!},
                    clientMode: CLIENT_MODE
                })
            }
            if (redirect) {
                redirect && (router.push(`/event/detail/${event.id}`), router.refresh())
            } else {
                toast({description: 'Event updated successfully', variant: 'success'})
            }
        } catch (e: unknown) {
            console.error(e)
            toast({
                title: 'Failed to update event',
                description: e instanceof Error ? e.message : 'Unknown error',
                variant: 'destructive'
            })
        } finally {
            closeModal(loading)
        }
    }

    const saveRepeatEvent = async (eventDraft: EventDraftType, repeatForm: RepeatFormType, selector: 'all' | 'after') => {
        const authToken = getAuth()
        const loading = showLoading()

        try {
            const startTimeSecondDiff = parseInt(((new Date(eventDraft.start_time).getTime() - new Date(props.data.eventDraft.start_time).getTime()) / 1000).toString())
            const endTimeSecondDiff = parseInt(((new Date(eventDraft.end_time).getTime() - new Date(props.data.eventDraft.end_time).getTime()) / 1000).toString())
            const processedEventRoleDraft = await processEventRoles({
                ...eventDraft,
                status: eventDraft.status === props.data.eventDraft.status ? undefined : eventDraft.status,
            })
            await updateRecurringEvent({
                params: {
                    eventDraft: processedEventRoleDraft,
                    authToken: authToken!,
                    recurringId: eventDraft.recurring_id!,
                    afterEventId: selector === 'after' ? eventDraft.id! : undefined,
                    startTimeDiff: startTimeSecondDiff,
                    endTimeDiff: endTimeSecondDiff,
                }, clientMode: CLIENT_MODE
            })
            if (redirect) {
                router.push(`/event/detail/${eventDraft.id}`)
                router.refresh()
            } else {
                toast({description: 'Event updated successfully', variant: 'success'})
            }
        } catch (e: unknown) {
            console.error(e)
            toast({
                title: 'Failed to update event',
                description: e instanceof Error ? e.message : 'Unknown error',
                variant: 'destructive'
            })
        } finally {
            closeModal(loading)
        }
    }

    const handleSave = async (eventDraft: EventDraftType, repeatForm: RepeatFormType, applicationForm: ApplicationFormDraft | null) => {
        const original = props.data.eventDraft
        const originalForm = original.form
            ? {fields: original.form.fields.map((f, i) => ({id: f.id, label: f.label, required: f.required, position: i, field_type: f.field_type, options: f.options || []})), publicSubmissions: !!original.form.public_submissions}
            : null
        const singleOnlyFields = ['tickets', 'event_roles', 'notes', 'pinned', 'is_group_ticket_event'] as const
        const hasSingleOnlyChanges = singleOnlyFields.some(field =>
            JSON.stringify(eventDraft[field] ?? null) !== JSON.stringify(original[field] ?? null)
        ) || JSON.stringify(applicationForm) !== JSON.stringify(originalForm)

        if (!repeatForm.interval) {
            await saveSingleEvent(eventDraft, applicationForm)
        } else {
            openModal({
                content: (close) => <DialogRecurringSelectorType
                    close={close!}
                    lang={props.lang}
                    onConfirm={(selector) => {
                        if (selector === 'single') {
                            saveSingleEvent(eventDraft, applicationForm)
                            !!close && close()
                        } else {
                            if (hasSingleOnlyChanges) {
                                toast({title: props.lang['Save these changes to this event only'], variant: 'destructive'})
                                return
                            }
                            saveRepeatEvent(eventDraft, repeatForm, selector)
                            !!close && close()
                        }
                    }}/>
            })
        }
    }


    const cancelSingleEvent = async (eventDraft: EventDraftType) => {
        showConfirmDialog({
            lang: props.lang,
            title: props.lang['Cancel Event'],
            type: 'danger',
            content: 'Are you sure you want to cancel this event?',
            onConfig: async () => {
                const authToken = getAuth()
                const loading = showLoading()
                try {
                    const result = await cancelEvent({
                        params: {eventId: eventDraft.id!, authToken: authToken!},
                        clientMode: CLIENT_MODE
                    })
                    toast({description: result?.status === 'cancelling' ? props.lang['Cancellation in progress'] : 'Event cancelled', variant: 'success'})
                    setTimeout(() => {
                        router.push(`/event/${props.data.groupDetail.name}`)
                        router.refresh()
                    }, 2000)
                } catch (e: unknown) {
                    console.error(e)
                    toast({
                        title: 'Failed to cancel event',
                        description: e instanceof Error ? e.message : 'Unknown error',
                        variant: 'destructive'
                    })
                } finally {
                    closeModal(loading)
                }
            }
        })
    }

    const cancelRepeatEvent = async (eventDraft: EventDraftType, selector: 'all' | 'after') => {
        showConfirmDialog({
            lang: props.lang,
            title: props.lang['Cancel Event'],
            type: 'danger',
            content: props.lang['Are you sure you want to cancel these events?'],
            onConfig: async () => {
                const authToken = getAuth()
                const loading = showLoading()
                try {
                    const result = await cancelRecurringEvent({
                        params: {
                            recurringId: eventDraft.recurring_id!,
                            afterEventId: selector === 'after' ? eventDraft.id! : undefined,
                            authToken: authToken!
                        }, clientMode: CLIENT_MODE
                    })

                    toast({description: result.cancelling ? props.lang['Cancellation in progress'] : 'Event cancelled', variant: 'success'})
                    setTimeout(() => {
                        router.push(`/event/${props.data.groupDetail.name}`)
                        router.refresh()
                    }, 2000)
                } catch (e: unknown) {
                    console.error(e)
                    toast({
                        title: 'Failed to cancel event',
                        description: e instanceof Error ? e.message : 'Unknown error',
                        variant: 'destructive'
                    })
                } finally {
                    closeModal(loading)
                }
            }
        })
    }

    const handleCancel = async (eventDraft: EventDraftType, repeatForm: RepeatFormType) => {
        if (!repeatForm.interval) {
            await cancelSingleEvent(eventDraft)
        } else {
            openModal({
                content: (close) => <DialogRecurringSelectorType
                    close={close!}
                    lang={props.lang}
                    onConfirm={(selector) => {
                        if (selector === 'single') {
                            cancelSingleEvent(eventDraft)
                            !!close && close()
                        } else {
                            cancelRepeatEvent(eventDraft, selector)
                            !!close && close()
                        }
                    }}/>
            })
        }
    }

    return <EventForm {...props}
                      onConfirm={handleSave}
                      onCancel={handleCancel}
    />
}

function DialogRecurringSelectorType({lang, onConfirm, close}: {
    lang: Dictionary
    onConfirm?: (selector: 'all' | 'after' | 'single') => void,
    close: () => void
}) {
    const [selector, setSelector] = useState<'all' | 'after' | 'single'>('single')

    return <div className="w-[350px] p-3 rounded-lg bg-background shadow-sm">
        <div className="flex-row-item-center justify-between mb-3">
            <div className="font-semibold text-lg">{lang['Select the scope of application']}</div>
            <i className="uil-times-circle text-xl text-gray-500 cursor-pointer" onClick={close}/>
        </div>
        <div>
            <div className="cursor-pointer flex-row-item-center w-full"
                 onClick={() => setSelector('single')}>
                {selector === 'single'
                    ? <i className="uil-check-circle text-green-400 text-2xl mr-1"/>
                    : <i className="uil-circle text-gray-500 text-2xl mr-1"/>
                }
                <div className='font-normal'>{lang['Only this event']}</div>
            </div>

            <div className="cursor-pointer flex-row-item-center w-full"
                 onClick={() => setSelector('after')}>
                {selector === 'after'
                    ? <i className="uil-check-circle text-green-400 text-2xl mr-1"/>
                    : <i className="uil-circle text-gray-500 text-2xl mr-1"/>
                }
                <div className='font-normal'>{lang['This event and following events']}</div>
            </div>

            <div className="cursor-pointer flex-row-item-center w-full"
                 onClick={() => setSelector('all')}>
                {selector === 'all'
                    ? <i className="uil-check-circle text-green-400 text-2xl mr-1"/>
                    : <i className="uil-circle text-gray-500 text-2xl mr-1"/>
                }
                <div className='font-normal'>{lang['All recurring events']}</div>
            </div>

            <div className="grid grid-cols-2 gap-3 mt-3">
                <Button variant={'secondary'} onClick={close}>{lang['Cancel']}</Button>
                <Button variant={'primary'}
                        onClick={() => !!onConfirm && onConfirm(selector)}
                >{lang['Confirm']}</Button>
            </div>
        </div>
    </div>
}