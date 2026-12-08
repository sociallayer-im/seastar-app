'use client'

import {useState} from 'react'
import {cancelOwnEventTicket, SolaApiError, TicketItem} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import {Button} from '@/components/shadcn/Button'
import {useToast} from '@/components/shadcn/Toast/use-toast'
import useConfirmDialog from '@/hooks/useConfirmDialog'
import {Dictionary, fill} from '@/lang'
import {formatOrderAmount, getAuth} from '@/utils'

export default function SelfServiceTicketCancellation({order, title, lang}: {
    order: Pick<TicketItem, "id" | "self_service_cancellation">
    title: string
    lang: Dictionary
}) {
    const [submitting, setSubmitting] = useState(false)
    const {showConfirmDialog} = useConfirmDialog()
    const {toast} = useToast()
    const cancellation = order.self_service_cancellation
    if (!cancellation) return null

    const paid = cancellation.amount > 0
    const label = lang[paid ? 'Cancel ticket and refund' : 'Cancel event ticket']
    const deadline = new Intl.DateTimeFormat(lang.__lang, {
        dateStyle: 'medium', timeStyle: 'short', timeZone: cancellation.timezone
    }).format(new Date(cancellation.deadline))
    const refund = paid && (cancellation.payment_provider === 'stripe' || cancellation.payment_provider === 'wechat')
        ? `${formatOrderAmount(cancellation.amount, cancellation.currency)} · ${cancellation.payment_provider === 'wechat' ? 'WeChat Pay' : 'Stripe'}`
        : null
    // Under the group's rule the buyer may get back less than they paid: say
    // how much is withheld before they confirm, not on their bank statement.
    const feeNote = refund && cancellation.fee_amount
        ? fill(lang['Refund fee deducted'], {fee: formatOrderAmount(cancellation.fee_amount, cancellation.currency)})
        : null

    const submit = async () => {
        if (submitting) return
        setSubmitting(true)
        try {
            const authToken = getAuth()
            if (!authToken) throw new Error(lang['Please login first'])
            const result = await cancelOwnEventTicket({params: {ticketItemId: order.id, authToken}, clientMode: CLIENT_MODE})
            toast({title: lang[result.status === 'cancelled' ? 'Order cancelled' : 'Refund submitted'], variant: 'success'})
            window.location.reload()
        } catch (error) {
            const code = error instanceof SolaApiError ? error.code : undefined
            toast({title: lang[
                code === 'deadline_passed' ? 'Self-service cancellation closed' :
                    code === 'pending' ? 'Refund pending confirmation' :
                        code === 'refund_failed' ? 'Refund submission failed' : 'Self-service cancellation unavailable'
            ], variant: 'destructive'})
        } finally {
            setSubmitting(false)
        }
    }

    return <div className="mb-3 rounded-lg border p-3 text-sm">
        <div className="font-semibold">{title}</div>
        {refund && <div>{refund}{feeNote && <span className="text-amber-700"> ({feeNote})</span>}</div>}
        <div>{lang['Self-service cancellation deadline']} {deadline} ({cancellation.timezone})</div>
        {cancellation.status === 'available' ?
            <Button className="mt-2" type="button" variant="secondary" disabled={submitting}
                onClick={() => showConfirmDialog({
                    lang, type: 'danger', title: label,
                    content: [refund, feeNote, lang['Cancel ticket confirmation']].filter(Boolean).join(' · '),
                    onConfig: submit
                })}>
                {label}
            </Button> :
            <p className="mt-1" role="status">{lang[
                cancellation.status === 'pending' ? 'Refund pending confirmation' :
                    cancellation.status === 'deadline_passed' ? 'Self-service cancellation closed' : 'Self-service cancellation unavailable'
            ]}</p>}
    </div>
}
