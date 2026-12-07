'use client'

import {useRef} from 'react'
import {approveEvent, rejectEvent} from '@sola/sdk'
import {Dictionary} from '@/lang'
import {Button} from '@/components/shadcn/Button'
import {useToast} from '@/components/shadcn/Toast/use-toast'
import useModal from '@/components/client/Modal/useModal'
import useConfirmDialog from '@/hooks/useConfirmDialog'
import {CLIENT_MODE} from '@/app/config'
import {getAuth} from '@/utils'
import {reviewReasonLines} from './reviewText'

/**
 * Shown at the top of a pending event, to the two people it concerns.
 *
 * The submitter reads what is happening: who reviews it, why it is held, who
 * can see it meanwhile, that they will be told the outcome and may keep
 * editing. A reviewer reads the same reasons and decides right here, rather
 * than having to find the review list.
 */
export default function EventReviewBanner({lang, eventId, title, groupName, venueName, submitter, reasons, canReview}: {
    lang: Dictionary
    eventId: string
    title: string
    groupName: string
    venueName?: string | null
    submitter?: string | null
    reasons?: string[] | null
    /** A group owner or manager: sees the decision buttons. */
    canReview: boolean
}) {
    const {toast} = useToast()
    const {showLoading, closeModal} = useModal()
    const {showConfirmDialog} = useConfirmDialog()
    const reason = useRef('')
    const lines = reviewReasonLines(reasons, lang, {group: groupName, venue: venueName})

    const run = async (work: (authToken: string) => Promise<void>, done: string) => {
        const authToken = getAuth()
        if (!authToken) return
        const loading = showLoading()
        try {
            await work(authToken)
            toast({description: done, variant: 'success'})
            setTimeout(() => window.location.reload(), 1200)
        } catch (e: unknown) {
            toast({description: e instanceof Error ? e.message : lang['Operation failed'], variant: 'destructive'})
        } finally {
            closeModal(loading)
        }
    }

    const approve = () => showConfirmDialog({
        lang, type: 'info', title: lang['Approve Event'],
        content: lang['Approve event explainer'].replace('{title}', title),
        onConfig: () => run(authToken => approveEvent({params: {eventId, authToken}, clientMode: CLIENT_MODE}),
            lang['Event approved and published'])
    })

    const reject = () => {
        reason.current = ''
        showConfirmDialog({
            lang, type: 'danger', title: lang['Reject Event'],
            content: <div>
                <div className="mb-3">{lang['Reject event explainer']}</div>
                <textarea className="w-full rounded-lg bg-[#F8F8F8] p-3 text-sm outline-none min-h-[88px]"
                          maxLength={500} aria-label={lang['Reason (optional)']}
                          placeholder={lang['Reject reason placeholder']}
                          onChange={e => { reason.current = e.target.value }}/>
            </div>,
            onConfig: () => run(authToken => rejectEvent({
                params: {eventId, reason: reason.current.trim(), authToken}, clientMode: CLIENT_MODE
            }), lang['Event rejected and cancelled'])
        })
    }

    return <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 mb-4" data-testid="event-review-banner">
        <div className="font-semibold flex-row-item-center">
            <i className="uil-info-circle mr-1.5 text-lg"/>
            {canReview ? lang['This event is waiting for your review'] : lang['Waiting for review']}
        </div>
        <div className="text-sm text-gray-700 mt-1.5 flex flex-col gap-1">
            {canReview && !!submitter && <div>{lang['Submitted by {name}'].replace('{name}', submitter)}</div>}
            {lines.map(line => <div key={line}>{line}</div>)}
            {canReview
                ? <div>{lang['Review visibility for reviewer']}</div>
                : <>
                    <div>{lang['Review who decides'].replace('{group}', groupName)}</div>
                    <div>{lang['Review visibility for submitter']}</div>
                </>}
        </div>
        {canReview &&
            <div className="flex-row-item-center gap-2 mt-3">
                <Button variant="secondary" size="sm" onClick={reject}>{lang['Reject']}</Button>
                <Button variant="primary" size="sm" onClick={approve}>{lang['Approve and publish']}</Button>
            </div>}
    </div>
}
