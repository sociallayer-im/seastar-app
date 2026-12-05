'use client'

import {EventDetail, EventForm, ProfileDetail, Ticket, TicketItem, SolaApiError, createStripeCheckoutSession, createWechatPrepay, leaveTicketWaitlist} from '@sola/sdk'
import {Dictionary} from '@/lang'
import {groupPassDates} from "@/utils/groupPasses"
import CancelRegistrationBtn from '@/components/client/CancelRegistrationBtn'
import {Button} from '@/components/shadcn/Button'
import {CLIENT_MODE, WECHAT_CASHIER} from '@/app/config'
import WechatCashierQr, {startWechatCashier} from '@/components/client/WechatCashierQr'
import {invokeWechatPay, isMobileWechatBrowser} from '@/utils/wechat_pay'
import {useState} from 'react'
import {useRouter} from 'next/navigation'
import NoData from '@/components/NoData'
import {getAuth, displayTicketPrice, getPaymentMethodChainIcons} from '@/utils'
import {byRailPriority} from '@/utils/payment_setting'
import useModal from '@/components/client/Modal/useModal'
import dynamic from 'next/dynamic'

// DialogTicket (viem payment path) only loads when the dialog is opened
const DialogTicket = dynamic(() => import('@/components/client/DialogTicket'))

export default function TicketList({eventDetail, lang, currProfile, attended, paymentPending, pendingOrders = [], groupPassDenied, isGroupTicketEvent, form}: {
    eventDetail: EventDetail,
    lang: Dictionary,
    currProfile?: null | ProfileDetail,
    attended?: boolean,
    /** An order of theirs is awaiting payment/confirmation — buying again would
     *  create a second order for the same seat. */
    paymentPending?: boolean
    pendingOrders?: TicketItem[]
    groupPassDenied?: boolean
    isGroupTicketEvent?: boolean
    form?: EventForm | null
}) {

    const {openModal} = useModal()
    const router = useRouter()
    const [leaving, setLeaving] = useState(false)
    const waitlistEntry = eventDetail.ticket_waitlist?.current_entry
    const [resuming, setResuming] = useState<string | null>(null)
    const [error, setError] = useState<{id: string, message: string} | null>(null)
    const [cashierQr, setCashierQr] = useState<{url: string, expiresIn: number, ticketItemId: string} | null>(null)
    const cancellationStarted = ['cancelling', 'cancelled'].includes(eventDetail.status || '')
    const locked = cancellationStarted || attended || paymentPending || pendingOrders.length > 0 || groupPassDenied

    const leaveWaitlist = async (ticketId: string) => {
        const authToken = getAuth()
        if (!authToken || leaving) return
        setLeaving(true)
        setError(null)
        try {
            await leaveTicketWaitlist({
                params: {authToken, eventId: eventDetail.id, ticketId},
                clientMode: CLIENT_MODE
            })
            router.refresh()
        } catch (error) {
            if (error instanceof Error) setError({id: ticketId, message: error.message})
        } finally {
            setLeaving(false)
        }
    }

    const resumeOrder = async (order: TicketItem) => {
        const authToken = getAuth()
        if (!authToken || resuming) return
        setResuming(order.id)
        setError(null)
        const request = {params: {ticketItemId: order.id, authToken}, clientMode: CLIENT_MODE}
        try {
            if (order.chain === 'stripe') {
                const {checkout_url} = await createStripeCheckoutSession(request)
                window.location.assign(checkout_url)
                return
            }
            if (WECHAT_CASHIER) {
                const started = await startWechatCashier(order.id)
                if ('url' in started) setCashierQr({...started, ticketItemId: order.id})
                return
            }
            if (!isMobileWechatBrowser()) throw new Error(lang['Open in WeChat to pay'])
            const {pay_params} = await createWechatPrepay(request)
            const outcome = await invokeWechatPay(pay_params)
            if (outcome === 'ok') {
                window.location.assign(`/event/detail/${eventDetail.id}?payment=success`)
                return
            }
            const message = outcome === 'cancel' ? lang['Payment cancelled'] : lang['Payment failed, please try again']
            setError({id: order.id, message})
        } catch (e) {
            if (order.chain === 'wechat' && e instanceof SolaApiError && e.code === 'OPENID_REQUIRED') {
                const back = encodeURIComponent(window.location.pathname + window.location.search)
                window.location.assign(`/api/wechat/bind-openid?return=${back}`)
                return
            }
            setError({id: order.id, message: e instanceof Error ? e.message : lang['Payment failed, please try again']})
        } finally {
            setResuming(null)
        }
    }

    const showTicket = (ticket: Ticket, order?: TicketItem) => {
        if (locked && !order) return
        openModal({
            content: (close) => <DialogTicket
                eventDetail={eventDetail}
                ticket={ticket}
                existingOrder={order}
                form={form}
                lang={lang}
                currProfile={currProfile}
                close={close!}
            />,
            clickOutsideToClose: true
        })
    }

    const tickets = eventDetail?.tickets
    const waitlistTicket = tickets?.find(ticket => ticket.id === waitlistEntry?.ticket_id)
    const waitlistAvailable = !!waitlistTicket && waitlistTicket.status === 'normal' &&
        (!waitlistTicket.end_time || new Date(waitlistTicket.end_time).getTime() > Date.now()) &&
        (waitlistTicket.quantity == null || waitlistTicket.quantity > 0) &&
        !eventDetail.registration_full && !cancellationStarted &&
        !['closed', 'archived', 'draft', 'pending'].includes(eventDetail.status || '') &&
        new Date(eventDetail.end_time).getTime() > Date.now()
    const listedTickets = tickets?.filter(ticket =>
        ticket.ticket_type !== 'group' || !['hidden', 'nosale'].includes(ticket.status))

    return <div>
        <div className="border-gray-200 p-4">
            {attended && <div className="text-sm text-green-600 bg-green-50 border border-green-200 rounded-lg px-4 py-2 mb-3">You have already registered for this event.</div>}
            {((!attended && paymentPending) || pendingOrders.length > 0) &&
                <div className="text-sm text-blue-700 bg-blue-50 border border-blue-200 rounded-lg px-4 py-2 mb-3">
                    {lang[cancellationStarted ? 'Cancellation payment notice' : 'Order awaiting payment']}
                    {pendingOrders.map(order => {
                        const ticket = tickets?.find(item => item.id === order.ticket_id)
                        const participant = eventDetail.current_participant
                        const awaitingApproval = participant?.id === order.participant_id && participant?.status === 'pending'
                        const fiat = order.chain === 'stripe' || order.chain === 'wechat'
                        const currency = order.currency || (order.chain === 'stripe' ? 'usd' : 'cny')
                        const amount = fiat && order.amount !== null
                            ? new Intl.NumberFormat(undefined, {style: 'currency', currency}).format(order.amount / 100)
                            : null
                        return <div key={order.id} className="mt-3 border-t border-blue-200 pt-3">
                            <div className="font-semibold">{ticket?.title || lang['Unpaid order']}</div>
                            {amount && <p className="mt-1">{amount}</p>}
                            {awaitingApproval && <p className="mt-1">{lang['Under review']}</p>}
                            <div className="mt-2 flex flex-wrap gap-2">
                                {!cancellationStarted && !awaitingApproval && (fiat || ticket) &&
                                    <Button disabled={!!resuming} onClick={() => fiat ? void resumeOrder(order) : ticket && showTicket(ticket, order)}>
                                        {lang['Continue payment']}
                                    </Button>}
                                {!cancellationStarted &&
                                    <CancelRegistrationBtn lang={lang} kind="order" eventId={eventDetail.id}
                                                           ticketItemId={order.id}/>}
                            </div>
                            {error?.id === order.id && <p role="alert" className="mt-2 text-red-600">{error.message}</p>}
                            {cashierQr?.ticketItemId === order.id && !!currProfile &&
                                <WechatCashierQr lang={lang} url={cashierQr.url} expiresIn={cashierQr.expiresIn}
                                                 eventId={eventDetail.id} profileName={currProfile.id} ticketItemId={order.id}
                                                 onPaid={() => window.location.assign(`/event/detail/${eventDetail.id}?payment=success&ticket_item=${order.id}`)}
                                                 onExpired={() => {
                                                     setCashierQr(null)
                                                     setError({id: order.id, message: lang['WeChat Pay QR expired']})
                                                 }}/>}
                        </div>
                    })}
                </div>}
            {groupPassDenied && <div className="text-sm mb-3">{lang['This event requires a group pass valid for its dates.']}</div>}
            {waitlistEntry && <div className="mb-3 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
                <div className="font-semibold">{waitlistTicket?.title || lang['Tickets']}</div>
                <p className="mt-1">{lang[waitlistAvailable
                    ? 'Tickets are available now. Register while spots last.'
                    : 'You are on the waitlist. We will notify you if a spot opens.']}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                    {waitlistAvailable && !locked && waitlistTicket &&
                        <Button onClick={() => showTicket(waitlistTicket)}>{lang['Start ticket checkout']}</Button>}
                    <Button variant="secondary" disabled={leaving} onClick={() => void leaveWaitlist(waitlistEntry.ticket_id)}>
                        {lang['Leave waitlist']}
                    </Button>
                </div>
                {error?.id === waitlistEntry.ticket_id && <p role="alert" className="mt-2 text-red-600">{error.message}</p>}
            </div>}
            {!listedTickets?.length && (isGroupTicketEvent && !!tickets?.length
                ? <p className="text-sm text-gray-600">{lang['Group passes are assigned by the community administrators.']}</p>
                : <NoData/>)}
            {listedTickets?.map(ticket => {
                const held = isGroupTicketEvent && eventDetail.current_group_passes?.some(pass => pass.id === ticket.id)
                const unavailable = locked || held
                return <div key={ticket.id}
                            onClick={() => !unavailable && showTicket(ticket)}
                            className={`bg-gray-100 p-4 rounded-lg mb-3 border-2 ${unavailable ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:border-[#baffad] hover:bg-[#effff9]'}`}>
                    <div className="font-semibold">{ticket.title}</div>
                    {ticket.ticket_type === 'group' &&
                        <div className="text-xs text-gray-500">{groupPassDates(ticket, lang)}</div>}
                    {held && <div className="text-sm text-green-700">{lang['Already held']}</div>}
                    <div className="text-xs my-2 wrap-break-word text-gray-500">
                        {ticket.content}
                    </div>

                    {ticket.payment_methods?.length === 0 ?
                        <div className="flex flex-row items-center justify-between mt-1">
                            <div className="font-semibold text-pink-500 text-xl">Free</div>
                        </div>
                        : <div className="flex flex-row items-center justify-between mt-1">
                            <div className="font-semibold text-pink-500 text-xl">
                                {displayTicketPrice(ticket)}
                            </div>
                            <div className="flex flex-row items-center">
                                {
                                    byRailPriority(ticket.payment_methods || []).flatMap((method, mi) =>
                                        getPaymentMethodChainIcons(method).map((icon, ci) =>
                                            <img key={`${mi}-${ci}`}
                                                 className="shadow-sm min-w-5 h-5 rounded-full mr-[-6px] bg-white"
                                                 src={icon}
                                                 alt="" width={20} height={20}/>
                                        )
                                    )
                                }
                            </div>
                        </div>
                    }
                </div>
            })
            }
        </div>
    </div>
}