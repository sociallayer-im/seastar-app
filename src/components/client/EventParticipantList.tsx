'use client'

import CancelRegistrationBtn from '@/components/client/CancelRegistrationBtn'

import React from 'react'
import {getAuth, shortWalletAddress} from '@/utils'
import {Dictionary} from '@/lang'
import {cancelAttendEvent, EventDetail, EventForm, ProfileDetail, Participant, checkInEventForParticipant, approveParticipant, rejectParticipant, getEventForm, getFormSubmission, listFormSubmissions, updateMyFormSubmission, FormSubmission, getEventParticipants} from '@sola/sdk'
import Avatar from '@/components/Avatar'
import useModal from '@/components/client/Modal/useModal'
import {useToast} from '@/components/shadcn/Toast/use-toast'
import useConfirmDialog from '@/hooks/useConfirmDialog'
import {CLIENT_MODE} from '@/app/config'
import dynamic from 'next/dynamic'
import FormFieldsInput, {FormAnswerValue, validateFormValues} from '@/components/client/FormFieldsInput'

const DisplayDateTime = dynamic(() => import('@/components/client/DisplayDateTime'))

export interface EventParticipantListProps {
    lang: Dictionary
    eventDetail: EventDetail
    /** The attendee list. Pass it when the caller fetched it separately (the
     *  event detail page does — see EventParticipantTab); otherwise it falls
     *  back to the array embedded in the event, which is how the check-in
     *  pages still get it. */
    participants?: Participant[] | null
    rosterStatus?: 'waitlisted'
    /** How to reload the list after a check-in/approval/rejection. Callers
     *  that own the data pass this and the list refreshes in place; without
     *  it the component falls back to reloading the document, which is what
     *  every one of these actions used to do. */
    onChanged?: () => void | Promise<void>
    currProfile?: ProfileDetail | null
    isEventOperator?: boolean
    canViewAllSubmissions?: boolean
}

export default function EventParticipantList({
                                                 lang,
                                                 eventDetail,
                                                 participants: participantsProp,
                                                 rosterStatus,
                                                 onChanged,
                                                 currProfile,
                                                 isEventOperator,
                                                 canViewAllSubmissions
                                             }: EventParticipantListProps) {
    const {showLoading, closeModal, openModal} = useModal()
    const {showConfirmDialog} = useConfirmDialog()
    const {toast} = useToast()

    const participants = participantsProp ?? eventDetail.participants ?? []

    // The delay was there so the toast could be read before the page went
    // white. Refreshing in place needs no such apology.
    const refresh = () => {
        if (onChanged) {
            void onChanged()
        } else {
            setTimeout(() => window.location.reload(), 1500)
        }
    }

    const handleCancelParticipation = async () => {
        showConfirmDialog({
            lang,
            title: lang['Cancel Participation'],
            type: 'danger',
            content: lang['Are you sure you want to cancel your participation?'],
            onConfig: async () => {
                const loading = showLoading()
                try {
                    const authToken = getAuth()
                    await cancelAttendEvent({
                        params: {eventId: eventDetail.id, authToken: authToken!},
                        clientMode: CLIENT_MODE
                    })
                    toast({
                        description: lang['Participation cancelled'],
                        variant: 'success'
                    })
                    refresh()
                } catch (e: unknown) {
                    toast({
                        description: e instanceof Error ? e.message : 'Failed to cancel participation',
                        variant: 'destructive'
                    })
                } finally {
                    closeModal(loading)
                }
            }
        })
    }

    const handleApproveParticipant = async (participant: Participant) => {
        const loading = showLoading()
        try {
            const authToken = getAuth()
            const approved = await approveParticipant({
                params: {eventId: eventDetail.id, participantId: participant.id, authToken: authToken!},
                clientMode: CLIENT_MODE
            })
            toast({description: approved.status === 'waitlisted' ? lang['Waitlisted'] : 'Participant approved', variant: 'success'})
            refresh()
        } catch (e: unknown) {
            toast({
                description: e instanceof Error ? e.message : 'Failed to approve',
                variant: 'destructive'
            })
        } finally {
            closeModal(loading)
        }
    }

    const handleRejectParticipant = async (participant: Participant) => {
        const waitlisted = participant.status === 'waitlisted'
        showConfirmDialog({
            lang,
            title: waitlisted ? lang['Remove from waitlist'] : lang['Reject'],
            type: 'danger',
            content: lang['Are you sure you want to reject this participant?'] || 'Are you sure you want to reject this participant?',
            onConfig: async () => {
                const loading = showLoading()
                try {
                    const authToken = getAuth()
                    await rejectParticipant({
                        params: {eventId: eventDetail.id, participantId: participant.id, authToken: authToken!},
                        clientMode: CLIENT_MODE
                    })
                    toast({description: 'Participant rejected', variant: 'success'})
                    refresh()
                } catch (e: unknown) {
                    toast({
                        description: e instanceof Error ? e.message : 'Failed to reject',
                        variant: 'destructive'
                    })
                } finally {
                    closeModal(loading)
                }
            }
        })
    }

    const handleCheckInForParticipant = async (participant: Participant) => {
        showConfirmDialog({
            lang,
            title: lang['Check In'],
            type: 'info',
            content: lang['Are you sure you want to check in for this participant?'],
            onConfig: async () => {
                const loading = showLoading()
                try {
                    const authToken = getAuth()
                    await checkInEventForParticipant({
                        params: {
                            authToken: authToken!,
                            eventId: eventDetail.id,
                            userId: participant.user.id
                        },
                        clientMode: CLIENT_MODE
                    })
                    toast({
                        description: lang['Check in successful'],
                        variant: 'success'
                    })
                    refresh()
                } catch (e: unknown) {
                    toast({
                        description: e instanceof Error ? e.message : 'Failed to check in',
                        variant: 'destructive'
                    })
                } finally {
                    closeModal(loading)
                }
            }
        })
    }

    const handleViewApplication = async (participant: Participant) => {
        if (!eventDetail.form_id) return
        const authToken = getAuth()
        const loading = showLoading()
        try {
            const userId = participant.user.id
            const [submission, form] = await Promise.all([
                getFormSubmission({
                    params: {eventId: eventDetail.id, userId, authToken: authToken!},
                    clientMode: CLIENT_MODE
                }),
                getEventForm({params: {eventId: eventDetail.id, authToken: authToken!}, clientMode: CLIENT_MODE})
            ])
            closeModal(loading)
            openModal({
                content: (close) => (
                    <ApplicationAnswersDialog
                        lang={lang}
                        close={close!}
                        submission={submission || null}
                        form={form}
                        participant={participant}
                        onApprove={async () => { close?.(); await handleApproveParticipant(participant) }}
                        onReject={async () => { close?.(); await handleRejectParticipant(participant) }}
                    />
                )
            })
        } catch (e) {
            closeModal(loading)
            console.error(e)
        }
    }

    const handleViewMyApplication = async (participant: Participant) => {
        if (!eventDetail.form_id) return
        const authToken = getAuth()
        const loading = showLoading()
        try {
            const userId = participant.user.id
            const [submission, form] = await Promise.all([
                getFormSubmission({
                    params: {eventId: eventDetail.id, userId, authToken: authToken!},
                    clientMode: CLIENT_MODE
                }),
                getEventForm({params: {eventId: eventDetail.id, authToken: authToken!}, clientMode: CLIENT_MODE})
            ])
            closeModal(loading)
            openModal({
                content: (close) => (
                    <MyApplicationDialog
                        lang={lang}
                        close={close!}
                        submission={submission}
                        form={form}
                        participant={participant}
                        isPending={participant.status === 'pending'}
                        onUpdate={async (answers) => {
                            close?.()
                            const updLoading = showLoading()
                            try {
                                // Was attendEventWithoutTicket — participants#create,
                                // which refuses anyone already participating, so this
                                // dialog's Save has always come back "User can only
                                // participate once per event" and changed nothing.
                                await updateMyFormSubmission({
                                    params: {eventId: eventDetail.id, authToken: authToken!, formAnswers: answers},
                                    clientMode: CLIENT_MODE
                                })
                                toast({description: lang['Response recorded'], variant: 'success'})
                                refresh()
                            } catch (e: unknown) {
                                toast({description: e instanceof Error ? e.message : 'Failed to update', variant: 'destructive'})
                            } finally {
                                closeModal(updLoading)
                            }
                        }}
                    />
                )
            })
        } catch (e) {
            closeModal(loading)
            console.error(e)
        }
    }

    const downloadCSV = async () => {
        const loading = showLoading()
        try {
            const roster = await getEventParticipants({
                params: {eventId: eventDetail.id, authToken: getAuth() || undefined, status: rosterStatus, includeEmail: true},
                clientMode: CLIENT_MODE
            })
            const rows = [
                ['Username', 'Nickname', 'Email', 'Status', 'Register time'],
                ...roster.map(({user, status, registered_at, created_at}) => [
                    user.name, user.nickname, user.email, status, registered_at || created_at
                ])
            ]
            const csv = rows.map(row => row.map(value => {
                const field = String(value ?? '')
                const safeField = /^[\s]*[=+@-]|^[\t\r\n]/.test(field) ? "'" + field : field
                return '"' + safeField.replaceAll('"', '""') + '"'
            }).join(',')).join('\r\n')
            const url = URL.createObjectURL(new Blob(['\uFEFF', csv], {type: 'text/csv;charset=utf-8'}))
            const link = document.createElement('a')
            link.href = url
            link.download = 'participants.csv'
            document.body.appendChild(link)
            link.click()
            link.remove()
            setTimeout(() => URL.revokeObjectURL(url), 1000)
        } catch (error) {
            toast({description: error instanceof Error ? error.message : String(error), variant: 'destructive'})
        } finally {
            closeModal(loading)
        }
    }

    const downloadSubmissionsCSV = async () => {
        if (!eventDetail.form_id) return
        const loading = showLoading()
        try {
            const authToken = getAuth()
            const [submissions, form] = await Promise.all([
                listFormSubmissions({
                    params: {eventId: eventDetail.id, authToken: authToken!},
                    clientMode: CLIENT_MODE
                }),
                getEventForm({params: {eventId: eventDetail.id, authToken: authToken!}, clientMode: CLIENT_MODE})
            ])
            if (!form) return
            const fields = [...form.fields].sort((a, b) => a.position - b.position)
            const emailByUserId = new Map<string, string>()
            participants.forEach(p => {
                emailByUserId.set(p.user.id, p.user.email || '')
            })

            const header = ['Username', 'Nickname', 'Email', 'Status', 'Submitted at', ...fields.map(f => f.label)]
            const rows = submissions.map(sub => {
                const answerByField = new Map(sub.answers.map(a => [a.form_field_id, a.value || '']))
                return [
                    sub.user?.name || '',
                    sub.user?.nickname || '',
                    emailByUserId.get(sub.user_id) || '',
                    sub.status,
                    sub.submitted_at || '',
                    ...fields.map(f => answerByField.get(f.id) || '')
                ]
            })

            const escapeCell = (v: string) => `"${String(v).replace(/"/g, '""')}"`
            const csv = [header, ...rows].map(r => r.map(escapeCell).join(',')).join('\n')
            const blob = new Blob(['﻿' + csv], {type: 'text/csv;charset=utf-8;'})
            const url = URL.createObjectURL(blob)
            const link = document.createElement('a')
            link.href = url
            link.download = 'form-submissions.csv'
            document.body.appendChild(link)
            link.click()
            link.remove()
            URL.revokeObjectURL(url)
        } catch (e: unknown) {
            toast({
                description: e instanceof Error ? e.message : 'Failed to download submissions',
                variant: 'destructive'
            })
        } finally {
            closeModal(loading)
        }
    }

    return <div>
        {participants.length > 0 && isEventOperator &&
            <div onClick={downloadCSV}
                 className="flex-row-item-center py-2 text-sm text-blue-400 cursor-pointer">
                <i className="uil-download-alt text-lg mr-1"/>
                <span>{lang['Download the list of all participants']}</span>
            </div>}

        {!!eventDetail.form_id && canViewAllSubmissions &&
            <div onClick={downloadSubmissionsCSV}
                 className="flex-row-item-center py-2 text-sm text-blue-400 cursor-pointer">
                <i className="uil-download-alt text-lg mr-1"/>
                <span>{lang['Download all form submissions']}</span>
            </div>}

        <div>
            {
                participants.map(participant => {
                    return <div key={participant.id}
                                className="border-b border-gray-200 flex flex-row justify-between items-center py-4">
                        <a className="flex-row-item-center" href={`/profile/${participant.user.name}`}>
                            <Avatar profile={participant.user} className="mr-2" size={32}/>
                            <div className="text-xs">
                                <div>{participant.user.nickname || participant.user.name}</div>
                                {/* When they signed up — distinct from checked_in_at, shown
                                    on the Checked badge. Only operators need it. */}
                                {isEventOperator && !!participant.registered_at &&
                                    <div className="text-gray-400">
                                        {lang['Registered at']}{' '}
                                        <DisplayDateTime dataTimeStr={participant.registered_at}/>
                                    </div>
                                }
                            </div>
                        </a>

                        <div className="flex-row-item-center">
                            <div className="flex-col sm:flex-row items-end flex">
                                {isEventOperator && canViewAllSubmissions && eventDetail.form_id && participant.user.id !== currProfile?.id && (
                                    <div onClick={() => handleViewApplication(participant)}
                                         className="sm:mb-0 mb-1 cursor-pointer h-7 rounded-lg px-2 ml-2 border border-blue-200 flex flex-row-item-center text-xs text-blue-500 bg-blue-50">
                                        {lang['View Application']}
                                    </div>
                                )}
                                {participant.status === 'pending' && isEventOperator && <>
                                    <div onClick={() => handleApproveParticipant(participant)}
                                         className="sm:mb-0 mb-1 cursor-pointer h-7 rounded-lg px-2 ml-2 border border-green-300 flex flex-row-item-center text-xs text-green-600 bg-green-50 font-semibold">
                                        {lang['Accept to join']}
                                    </div>
                                    <div onClick={() => handleRejectParticipant(participant)}
                                         className="sm:mb-0 mb-1 cursor-pointer h-7 rounded-lg px-2 ml-2 border border-gray-300 flex flex-row-item-center text-xs text-gray-600">
                                        {lang['Reject']}
                                    </div>
                                </>}
                                {participant.status === 'waitlisted' && isEventOperator &&
                                    <button type="button" onClick={() => handleRejectParticipant(participant)}
                                            className="ml-2 rounded-lg border border-gray-300 px-2 py-1 text-xs text-gray-600">
                                        {lang['Remove from waitlist']}
                                    </button>}
                                {participant.status === 'pending' && !isEventOperator &&
                                    <div className="h-7 rounded-lg px-2 ml-2 border border-yellow-300 flex flex-row-item-center text-xs text-yellow-600 bg-yellow-50">
                                        {lang['Pending']}
                                    </div>
                                }
                                {participant.user.id === currProfile?.id && eventDetail.form_id && participant.status !== 'declined' &&
                                    <div onClick={() => handleViewMyApplication(participant)}
                                         className="sm:mb-0 mb-1 cursor-pointer h-7 rounded-lg px-2 ml-2 border border-blue-200 flex flex-row-item-center text-xs text-blue-500 bg-blue-50">
                                        {participant.status === 'pending' ? lang['Edit Application'] : lang['View Application']}
                                    </div>
                                }
                                {participant.user.id === currProfile?.id && participant.status !== 'pending' && participant.status !== 'declined' &&
                                    <div onClick={handleCancelParticipation}
                                         className="sm:mb-0 mb-1 cursor-pointer h-7 rounded-lg px-2 ml-2 border border-gray-300 flex flex-row-item-center text-xs text-red-400">
                                        {lang['Cancel Participation']}
                                    </div>
                                }
                                {isEventOperator && participant.user.id !== currProfile?.id && participant.status === 'attending' &&
                                    <CancelRegistrationBtn lang={lang} kind="remove" eventId={eventDetail.id}
                                        participantId={participant.id} className="ml-2 h-7 px-2 text-xs" />}
                                {isEventOperator && !participant.checked_in_at && participant.status !== 'pending' && participant.status !== 'declined' && participant.status !== 'waitlisted' &&
                                    <div onClick={() => handleCheckInForParticipant(participant)}
                                         className="cursor-pointer h-7 rounded-lg px-2 ml-2 border border-gray-300 flex flex-row-item-center text-xs text-white bg-black font-semibold">
                                        {lang['Check In']}
                                    </div>
                                }
                                {!!participant.checked_in_at &&
                                    <div
                                        className="h-7 rounded-lg px-2 ml-2 border border-gray-300 flex flex-row-item-center text-xs  bg-gray-50 font-semibold"
                                        title={`${lang['Checked in at']} ${participant.checked_in_at}`}>
                                        {lang['Checked']}
                                        <span className="ml-1 font-normal text-gray-500">
                                            <DisplayDateTime dataTimeStr={participant.checked_in_at}/>
                                        </span>
                                    </div>
                                }
                                {participant.status === 'declined' &&
                                    <div className="h-7 rounded-lg px-2 ml-2 border border-red-200 flex flex-row-item-center text-xs text-red-500 bg-red-50">
                                        {lang['Rejected']}
                                    </div>
                                }
                            </div>
                        </div>
                    </div>
                })
            }
        </div>
    </div>
}

function MyApplicationDialog({lang, close, submission, form, participant, isPending, onUpdate}: {
    lang: Dictionary
    close: () => void
    submission: FormSubmission | null
    form: EventForm | null
    participant: Participant
    isPending: boolean
    onUpdate: (answers: Array<{field_id: string, value: string}>) => Promise<void>
}) {
    const [values, setValues] = React.useState<Record<string, string>>(() => {
        const init: Record<string, string> = {}
        submission?.answers.forEach(a => { init[a.form_field_id] = a.value || '' })
        return init
    })
    const [errors, setErrors] = React.useState<Record<string, string>>({})
    const [submitting, setSubmitting] = React.useState(false)

    const handleSubmit = async () => {
        if (!form) return
        const newErrors = validateFormValues(form.fields, values, lang)
        if (Object.keys(newErrors).length > 0) { setErrors(newErrors); return }
        setSubmitting(true)
        await onUpdate(form.fields.map(f => ({field_id: f.id, value: values[f.id] || ''})))
        setSubmitting(false)
    }

    return (
        <div className="w-[90vw] max-w-[480px] bg-background rounded-lg shadow-sm p-5 max-h-[80vh] flex flex-col">
            <div className="flex-row-item-center justify-between mb-4">
                <div className="font-semibold text-lg">{lang['Application Form']}</div>
                <i className="uil-times-circle text-xl text-gray-400 cursor-pointer" onClick={close}/>
            </div>
            <div className="overflow-y-auto flex-1 space-y-4 pr-1">
                {!submission && !form?.fields.length && (
                    <div className="text-sm text-gray-400">{lang['No answers submitted'] || 'No answers submitted'}</div>
                )}
                {/* While the application is still under review it stays
                    editable, uploads included — the same controls the
                    applicant filled in with, not a text box that would turn an
                    uploaded file back into a raw URL. */}
                {isPending ? (
                    <FormFieldsInput
                        fields={form?.fields || []}
                        values={values}
                        errors={errors}
                        onChange={(id, value) => {
                            setValues({...values, [id]: value})
                            if (errors[id]) setErrors({...errors, [id]: ''})
                        }}
                        lang={lang}/>
                ) : form?.fields.map(field => (
                    <div key={field.id}>
                        <div className="text-sm font-medium mb-1">
                            {field.label}{field.required && <span className="text-red-500 ml-1">*</span>}
                        </div>
                        <div className="text-sm bg-gray-50 rounded-lg px-3 py-2 min-h-[36px]">
                            <FormAnswerValue field={field} value={values[field.id] || ''}/>
                        </div>
                    </div>
                ))}
            </div>
            {isPending && (
                <div className="mt-4">
                    <button
                        className="w-full h-9 rounded-lg bg-green-500 text-white text-sm font-semibold hover:bg-green-600 disabled:opacity-50"
                        onClick={handleSubmit}
                        disabled={submitting}
                    >
                        {lang['Update Application'] || 'Update Application'}
                    </button>
                </div>
            )}
        </div>
    )
}

function ApplicationAnswersDialog({lang, close, submission, form, participant, onApprove, onReject}: {
    lang: Dictionary
    close: () => void
    submission: FormSubmission | null
    form: EventForm | null
    participant: Participant
    onApprove: () => Promise<void>
    onReject: () => Promise<void>
}) {
    return (
        <div className="w-[90vw] max-w-[480px] bg-background rounded-lg shadow-sm p-5 max-h-[80vh] flex flex-col">
            <div className="flex-row-item-center justify-between mb-4">
                <div className="flex-row-item-center gap-2">
                    <img src={participant.user.image_url || '/images/default_avatar.png'}
                         className="w-8 h-8 rounded-full object-cover" alt=""/>
                    <div>
                        <div className="font-semibold text-sm">{participant.user.nickname || participant.user.name}</div>
                        <div className="text-xs text-gray-400">@{participant.user.name}</div>
                    </div>
                </div>
                <i className="uil-times-circle text-xl text-gray-400 cursor-pointer" onClick={close}/>
            </div>

            <div className="font-semibold text-sm mb-3">{lang['Application Answers']}</div>

            <div className="overflow-y-auto flex-1 space-y-4 pr-1">
                {!submission && (
                    <div className="text-sm text-gray-400">{lang['No answers submitted'] || 'No answers submitted'}</div>
                )}
                {submission && form?.fields.map(field => {
                    const answer = submission.answers.find(a => a.form_field_id === field.id)
                    return (
                        <div key={field.id}>
                            <div className="text-xs text-gray-400 mb-1">{field.label}{field.required && ' *'}</div>
                            <div className="text-sm bg-gray-50 rounded-lg px-3 py-2 min-h-[36px]">
                                <FormAnswerValue field={field} value={answer?.value || ''}/>
                            </div>
                        </div>
                    )
                })}
            </div>

            {participant.status === 'pending' ? (
                <div className="grid grid-cols-2 gap-3 mt-4">
                    <button
                        className="h-9 rounded-lg border border-gray-300 text-sm text-gray-600 hover:bg-gray-50"
                        onClick={onReject}
                    >
                        {lang['Reject']}
                    </button>
                    <button
                        className="h-9 rounded-lg border border-green-300 bg-green-50 text-sm text-green-600 font-semibold hover:bg-green-100"
                        onClick={onApprove}
                    >
                        {lang['Accept to join']}
                    </button>
                </div>
            ) : (
                <div className="mt-4">
                    <button
                        className="w-full h-9 rounded-lg border border-gray-300 text-sm text-gray-600 hover:bg-gray-50"
                        onClick={close}
                    >
                        {lang['Close'] || 'Close'}
                    </button>
                </div>
            )}
        </div>
    )
}
