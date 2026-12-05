'use client'

import {
    emptyPaymentMethod,
    emptyTicket,
} from "@/app/(normal)/event/[grouphandle]/create/data"
import {Input} from "@/components/shadcn/Input"
import {getLabelColor} from "@/utils/label_color"
import {Button} from "@/components/shadcn/Button"
import {Dictionary} from "@/lang"
import {useEffect, useState} from "react"
import DatePicker from "@/components/client/DatePicker"
import TimePicker from "@/components/client/TimePicker"
import dayjs from "@/libs/dayjs"
import useSelectBadgeClass from "@/hooks/useSelectBadgeClass"
import useModal from "@/components/client/Modal/useModal"
import {useToast} from "@/components/shadcn/Toast/use-toast"
import {isFiatChain, methodRail, Payments, PaymentSettingToken, PaymentsType, railRank, RETIRED_CRYPTO_CHAINS} from "@/utils/payment_setting"
import StripeKeyForm from "@/components/client/StripeKeyForm"
import DropdownMenu from "@/components/client/DropdownMenu"
import {
    Track,
    BadgeClass,
    EventDraftType,
    TicketDraft,
    PaymentMethod,
    EventRole,
    getBadgeClassByGroupId, ProfileDetail, getBadgeAndBadgeClassByOwnerName, getBadgeClassDetailByBadgeClassId,
    Group, getProfileGroup
} from '@sola/sdk'
import {cfImage, getAuth} from '@/utils'
import {CLIENT_MODE, CRYPTO_PAYMENT_ENABLED, PAYMENTS_ENABLED, STRIPE_ENABLED, WECHAT_PAY_ENABLED} from '@/app/config'
import {StripeSetting, WithdrawalGroup, getStripeSettings, getEventStripeSettings, getWithdrawalGroups} from '@sola/sdk'
import {refundFeeRuleText} from '@/utils/refund_fee'

// Hidden from the ticket form for now. A ticket that already has a track or
// a members-only rule keeps it (the draft is saved untouched) and the API
// still enforces it — only the controls to set them are gone.
const SHOW_TICKET_TRACKS = false
const SHOW_TICKET_MEMBERS_ONLY = false

export interface TicketFormProps {
    state: { event: EventDraftType, setEvent: (event: EventDraftType) => void }
    tracks: Track[]
    lang: Dictionary
    timezone: string,
    currProfile: ProfileDetail
    checker?: Checker,
    // WeChat Pay and card (Stripe) prices are for group managers/owners only;
    // the API refuses anyone else, so the form does not offer them.
    canSetFiatPayment?: boolean
}

export interface TicketErrMsg {
    title?: string
    quantity?: string
    passDates?: string
    payment?: string
    payment_methods?: {
        price?: string
        receiver_address?: string
    }[]
}

export interface Checker {
    check: undefined | null | (() => boolean)
}

export default function TicketForm({
                                       state: {event, setEvent},
                                       tracks,
                                       checker,
                                       lang,
                                       currProfile,
                                       timezone,
                                       canSetFiatPayment = false
                                   }: TicketFormProps) {
    const [tickets, setTickets] = useState<TicketDraft[]>(event.tickets || [])
    const [ticketErrors, setTicketErrors] = useState<TicketErrMsg[]>([])

    useEffect(() => {
        if (!tickets.length) {
            handleAddTicket()
        }

        setEvent({...event, tickets: tickets})
    }, [tickets])

    const handleAddTicket = () => {
        setTickets([...tickets, {...emptyTicket}])
    }

    const handleCheckTickets = () => {
        let allTicketValid = true
        setTicketErrors(tickets.map((t) => {
            const errors: TicketErrMsg = {}
            if (!t.title) {
                allTicketValid = false
                errors.title = 'Ticket name is required'
            }

            if (t.quantity != null && (!Number.isInteger(t.quantity) || t.quantity < 0)) {
                allTicketValid = false
                errors.quantity = 'Enter a whole number of tickets, 0 or more'
            }

            if (event.is_group_ticket_event && t.ticket_type !== 'membership_card' &&
                (((t.start_date != null || t.end_date != null) &&
                    (!t.start_date || !t.end_date || t.end_date < t.start_date)) ||
                    t.days_allowed?.includes(''))) {
                allTicketValid = false
                errors.passDates = lang['Choose valid dates for this pass']
            }

            // "Payment" chosen but no way to pay set up: saving would quietly
            // turn it into a free ticket. Stop and say so instead.
            if (t.payment_enabled && !(t.payment_methods || []).some(p => !p._destroy)) {
                allTicketValid = false
                errors.payment = lang['Paid ticket needs a payment method']
            }

            if (t.payment_methods && t.payment_methods.length) {
                errors.payment_methods = t.payment_methods.map((p) => {
                    const errMsg: { price?: string, receiver_address?: string } = {}
                    // A method being removed is not validated — its errors are
                    // never rendered, so it could block submission invisibly.
                    if (p._destroy) return errMsg
                    if (p.chain === 'stripe') {
                        // Card methods: no wallet/chains — a key and the $4
                        // floor instead (mirrors soon's creation validation).
                        if (p.price < 400) {
                            allTicketValid = false
                            errMsg.price = lang['Card price minimum']
                        }
                        if (!p.stripe_setting_id) {
                            allTicketValid = false
                            errMsg.receiver_address = lang['Stripe key required']
                        }
                        return errMsg
                    }
                    if (p.chain === 'wechat') {
                        // No wallet, no chains, and no merchant to pick — the
                        // backend attaches the one CN merchant. Only the 1分
                        // floor is left to mirror.
                        if (!p.price || p.price < 1) {
                            allTicketValid = false
                            errMsg.price = lang['WeChat price minimum']
                        }
                        return errMsg
                    }
                    // 0 is not a price: a crypto method at 0 sells the ticket
                    // for nothing while the form says it is paid.
                    if (!p.price || p.price <= 0) {
                        allTicketValid = false
                        errMsg.price = lang['Price must be greater than 0']
                    }
                    if (!p.chains?.length) {
                        allTicketValid = false
                        errMsg.price = errMsg.price || 'At least one chain must be selected'
                    }
                    if (!p.receiver_address) {
                        allTicketValid = false
                        errMsg.receiver_address = 'Receiving wallet is required'
                    }
                    // Was `!startsWith('0x') && length !== 42`, which only
                    // caught an address wrong in BOTH ways — "0x123" passed,
                    // and a ticket priced to a wallet nobody can pay into was
                    // saved.
                    if (!!p.receiver_address && !/^0x[0-9a-fA-F]{40}$/.test(p.receiver_address.trim())) {
                        allTicketValid = false
                        errMsg.receiver_address = 'Invalid receiving wallet address'
                    }
                    return errMsg
                })
            }

            return errors
        }))


        return allTicketValid
    }

    if (checker) {
        checker.check = handleCheckTickets
    }

    return <div>
        {tickets
            .filter(t => !t._destroy)
            .map((t, index) => {
                return <TicketItem
                    lang={lang}
                    timezone={timezone}
                    currProfile={currProfile}
                    key={index}
                    index={index + 1}
                    eventId={event.id}
                    groupId={event.group_id}
                    isGroupTicketEvent={!!event.is_group_ticket_event}
                    canSetFiatPayment={canSetFiatPayment}
                    ticket={t}
                    tracks={tracks}
                    eventRoles={event.event_roles || []}
                    errors={ticketErrors[index]}
                    onChange={ticket => {
                        setTickets(current => current.map((t, i) => i === index ? ticket : t))
                    }}
                    onRemove={() => {
                        setTickets(tickets.filter((t, i) => i !== index))
                    }}
                />
            })}
        <Button variant={'secondary'}
                onClick={handleAddTicket}>
            <i className="uil-plus-circle text-lg"/>
            {lang['Add a Ticket Type']}
        </Button>
    </div>
}

export interface TicketItemProps {
    index: number
    lang: Dictionary
    timezone: string
    eventId?: string
    groupId?: string | null
    ticket: TicketDraft
    onChange: (ticket: TicketDraft) => void,
    onRemove: () => void,
    tracks: Track[],
    currProfile: ProfileDetail,
    eventRoles: EventRole[],
    itemChecker?: { check: () => boolean }
    errors?: TicketErrMsg
    isGroupTicketEvent?: boolean
    canSetFiatPayment?: boolean
}

function TicketItem({
                        index,
                        ticket,
                        onChange,
                        tracks,
                        onRemove,
                        errors,
                        currProfile,
                        lang,
                        eventRoles,
                        timezone,
                        eventId,
                        groupId,
                        isGroupTicketEvent,
                        canSetFiatPayment = false
                    }: TicketItemProps) {
    const {selectBadgeClass} = useSelectBadgeClass()
    const {showLoading, closeModal} = useModal()
    const {toast} = useToast()

    const [ticketDraft, setTicketDraft] = useState<TicketDraft>(ticket)
    const passDateMode = ticketDraft.start_date != null || ticketDraft.end_date != null
        ? 'range' : ticketDraft.days_allowed?.length ? 'days' : 'all'
    const [enablePayment, setEnablePayment] = useState(!!ticket.payment_methods?.length)

    // With no payment rail at all (CN: crypto and card both off) a ticket can
    // only be free, so the Free/Payment choice has nothing to offer. A ticket
    // that already carries payment methods keeps the UI regardless — hiding a
    // control must not silently strip data a previous deployment created.
    const showPrice = PAYMENTS_ENABLED || !!ticket.payment_methods?.length
    const [enableQuantity, setEnableQuantity] = useState(ticket.quantity != null)
    const [enableEndTime, setEnableEndTime] = useState(!!ticket.end_time)
    const [badgeClass, setBadgeClass] = useState<BadgeClass | null>(null)
    // Groups the creator belongs to — the candidates for the member gate. A
    // gate id set by someone else stays in check_group_ids untouched; the
    // chips only ever toggle the caller's own groups in and out.
    const [myGroups, setMyGroups] = useState<Group[]>([])

    useEffect(() => {
        getProfileGroup({params: {profileName: currProfile.id}, clientMode: CLIENT_MODE})
            .then(gs => setMyGroups(gs || []))
            .catch(console.error)
    }, [currProfile.id])

    useEffect(() => {
        ;(async () => {
            if (!!ticketDraft.check_badge_class_id) {
                setBadgeClass(await getBadgeClassDetailByBadgeClassId({
                    params: {badgeClassId: ticketDraft.check_badge_class_id},
                    clientMode: CLIENT_MODE
                }))
            }
        })()
    }, [ticketDraft.check_badge_class_id])

    useEffect(() => {
        onChange({
            ...ticketDraft,
            payment_enabled: showPrice && enablePayment,
            // Switched to Free: saved methods must be deleted, not just left
            // out — omitted ones stay on the ticket and it keeps charging.
            payment_methods: enablePayment
                ? ticketDraft.payment_methods
                : (ticketDraft.payment_methods || []).filter(p => !!p.id).map(p => ({...p, _destroy: '1'})),
            quantity: enableQuantity ? ticketDraft.quantity : null,
            end_time: enableEndTime ? ticketDraft.end_time : null
        })
    }, [enablePayment, enableQuantity, enableEndTime, ticketDraft])

    const handleRemoveTicket = () => {
        if (ticketDraft.id) {
            toast({
                title: 'Cannot remove existing ticket',
                variant: 'destructive'
            })
            // onChange({...ticketDraft, _destroy: '1'})
        } else {
            onRemove()
        }
    }

    const handleSelectBadge = async () => {
        const loading = showLoading()
        try {
            const profileBadgeClasses = (await getBadgeAndBadgeClassByOwnerName({
                params: {name: currProfile.id},
                clientMode: CLIENT_MODE
            })).badgeClasses
            let groupHostBadgeClasses: BadgeClass[] = []
            const groupHost = eventRoles.find(r => r.role === 'group_host')
            if (groupHost) {
                if (groupHost) {
                    groupHostBadgeClasses = await getBadgeClassByGroupId({
                        params: {
                            groupId: groupHost.item_id!
                        },
                        clientMode: CLIENT_MODE
                    })
                }
            }
            closeModal(loading)
            selectBadgeClass({
                lang,
                profileBadgeClasses,
                groupBadgeClasses: groupHostBadgeClasses,
                onSelect: (b) => {
                    setTicketDraft({...ticketDraft, check_badge_class_id: b.id})
                    closeModal()
                }
            })
        } catch (e: unknown) {
            closeModal(loading)
            console.error(e)
            toast({title: e instanceof Error ? e.message : 'Failed to select badge', variant: 'destructive'})
        }
    }

    return <div className="border border-gray-200 p-3 rounded-lg mb-3">
        <div className="font-semibold flex-row-item-center justify-between">
            <div className="flex-row-item-center">
                <i className="uil-ticket text-2xl mr-2"/>
                <div>{lang['Ticket']} {index}</div>
            </div>
            <i className="uil-times-circle text-2xl cursor-pointer"
               onClick={handleRemoveTicket}
            />
        </div>
        <div className="my-3">
            <div className="text-sm mb-1">{lang['Name of Tickets']} <span
                className="text-red-500">*</span></div>
            <Input type="text"
                   className="w-full"
                   value={ticketDraft.title || ''}
                   onChange={e => setTicketDraft({...ticketDraft, title: e.target.value})}
            />
            {!!errors?.title && <div className="err-msg text-red-400 mt-2 text-xs">{errors?.title}</div>}

        </div>
        <div className="my-3">
            <div className="text-sm mb-1">{lang['Ticket description']}</div>
            <Input type="text"
                   className="w-full"
                   value={ticketDraft.content || ''}
                   onChange={e => setTicketDraft({...ticketDraft, content: e.target.value})}
            />
        </div>
        {SHOW_TICKET_TRACKS && !!tracks.length &&
            <div className="my-3">
                <div className="text-sm mb-1">{lang['Event Track']}</div>
                <div className="flex-row flex flex-wrap items-center mb-4">
                    {tracks.map(t => {
                        const color = getLabelColor(t.title)
                        const themeStyle = ticket.tracks_allowed?.includes(t.id) ? {
                            color: color,
                            borderColor: color
                        } : {borderColor: '#ededed'}
                        return <Button
                            onClick={() => {
                                const tracks = ticket.tracks_allowed || []
                                if (tracks.includes(t.id)) {
                                    setTicketDraft({...ticketDraft, tracks_allowed: tracks.filter(id => id !== t.id)})
                                } else {
                                    setTicketDraft({...ticketDraft, tracks_allowed: [...tracks, t.id]})
                                }
                            }}
                            variant="outline"
                            className="mr-2"
                            style={themeStyle}
                            key={t.id}>
                            <div className="text-xs font-normal">
                                <div className="font-semibold">{t.title}</div>
                                <div>{t.is_private ? 'private' : 'public'}</div>
                            </div>
                        </Button>
                    })}
                </div>
            </div>
        }
        {showPrice && <div className="my-3">
            <div className="flex-row-item-center">
                <div className="text-sm mr-6">{lang['Price']}</div>
                <div className="flex-row-item-center text-sm font-semibold">
                    <div className="flex-row-item-center cursor-pointer"
                         onClick={() => {
                             setEnablePayment(false)
                         }}>
                        <div>{lang['Free']}</div>
                        {
                            !enablePayment
                                ? <i className="uil-check-circle ml-2 text-2xl text-green-500"/>
                                : <i className="uil-circle ml-2 text-2xl text-gray-500"/>
                        }
                    </div>
                    <div className="flex-row-item-center ml-3 cursor-pointer"
                         onClick={() => {
                             setEnablePayment(true)
                         }}>
                        <div>{lang['Payment']}</div>
                        {
                            enablePayment
                                ? <i className="uil-check-circle ml-2 text-2xl text-green-500"/>
                                : <i className="uil-circle ml-2 text-2xl text-gray-500"/>
                        }
                    </div>
                </div>
            </div>

            {enablePayment && !!errors?.payment &&
                <div className="err-msg text-red-400 mt-2 text-xs">{errors.payment}</div>}

            {enablePayment &&
                <PaymentMethodForm
                    errors={errors?.payment_methods}
                    lang={lang}
                    eventId={eventId}
                    groupId={groupId}
                    canSetFiat={canSetFiatPayment}
                    paymentMethods={ticket.payment_methods || []}
                    onChange={(paymentMethods) => setTicketDraft({...ticketDraft, payment_methods: paymentMethods})}
                />
            }

        </div>}

        <div className="my-3">
            <div className="flex-row-item-center">
                <div className="text-sm mr-6">{lang['Ticket amount']}</div>
                <div className="flex-row-item-center text-sm font-semibold">
                    <div className="flex-row-item-center cursor-pointer"
                         onClick={() => {
                             setEnableQuantity(false)
                             setTicketDraft({...ticketDraft, quantity: null})
                         }}>
                        <div>{lang['No limit']}</div>
                        {
                            !enableQuantity
                                ? <i className="uil-check-circle ml-2 text-2xl text-green-500"/>
                                : <i className="uil-circle ml-2 text-2xl text-gray-500"/>
                        }
                    </div>
                    <div className="flex-row-item-center ml-3 cursor-pointer"
                         onClick={() => {
                             setEnableQuantity(true)
                             setTicketDraft({...ticketDraft, quantity: ticketDraft.quantity ?? NaN})
                         }}>
                        <div>{lang['Limit']}</div>
                        {
                            enableQuantity
                                ? <i className="uil-check-circle ml-2 text-2xl text-green-500"/>
                                : <i className="uil-circle ml-2 text-2xl text-gray-500"/>
                        }
                    </div>
                </div>
            </div>
            {
                enableQuantity &&
                <Input type="number"
                       onWheel={e => {
                           e.currentTarget.blur()
                       }}
                       onChange={e => setTicketDraft({...ticketDraft, quantity: e.currentTarget.valueAsNumber})}
                       className="w-full"
                       min={0}
                       value={Number.isFinite(ticketDraft.quantity) ? ticketDraft.quantity ?? '' : ''}/>
            }

            {!!errors?.quantity && <div className="err-msg text-red-400 mt-2 text-xs">{errors?.quantity}</div>}
        </div>

        <div className="my-3">
            <div className="flex-row-item-center">
                <div className="text-sm mr-6">{lang['Ticket sales end time']}</div>
                <div className="flex-row-item-center text-sm font-semibold">
                    <div className="flex-row-item-center cursor-pointer"
                         onClick={() => {
                             setEnableEndTime(false)
                             setTicketDraft({...ticketDraft, end_time: null})
                         }}>
                        <div>{lang['No limit']}</div>
                        {
                            !enableEndTime
                                ? <i className="uil-check-circle ml-2 text-2xl text-green-500"/>
                                : <i className="uil-circle ml-2 text-2xl text-gray-500"/>
                        }
                    </div>
                    <div className="flex-row-item-center ml-3 cursor-pointer"
                         onClick={() => {
                             setEnableEndTime(true)
                             const initDataTime = dayjs().hour(23).minute(59).toDate().toISOString()
                             setTicketDraft({...ticketDraft, end_time: initDataTime})
                         }}>
                        <div>{lang['Limit']}</div>
                        {
                            enableEndTime
                                ? <i className="uil-check-circle ml-2 text-2xl text-green-500"/>
                                : <i className="uil-circle ml-2 text-2xl text-gray-500"/>
                        }
                    </div>
                </div>
            </div>
            {
                enableEndTime &&
                <div className="grid grid-cols-2 gap-3">
                    <DatePicker
                        initDate={ticket.end_time
                            ? dayjs(new Date(ticket.end_time).getTime()).format('YYYY/MM/DD')
                            : dayjs().format('YYYY/MM/DD')}
                        onChange={(dateStr) => {
                            const value = dayjs.tz(`${dateStr} 23:59`, timezone).toDate().toISOString()
                            setTicketDraft({...ticketDraft, end_time: value})
                        }}>
                        <Input type="text"
                               placeholder={'Set Date'}
                               className="w-full"
                               readOnly
                               value={ticketDraft.end_time ? dayjs.tz(new Date(ticketDraft.end_time).getTime(), timezone).format('YYYY/MM/DD') : ''}
                               startAdornment={<i className="uil-calender text-lg"/>}/>
                    </DatePicker>

                    <TimePicker
                        initTime={ticketDraft.end_time
                            ? dayjs.tz(new Date(ticketDraft.end_time).getTime(), timezone).format('HH:mm')
                            : dayjs().format('HH:mm')}
                        onChange={(timeStr) => {
                            const dateStr = dayjs.tz(ticket.end_time ? new Date(ticketDraft.end_time!).getTime() : new Date().getTime(), timezone).format('YYYY/MM/DD')
                            const value = dayjs.tz(`${dateStr} ${timeStr}`, timezone).toDate().toISOString()
                            setTicketDraft({...ticketDraft, end_time: value})
                        }}/>
                </div>
            }
        </div>
        {
            isGroupTicketEvent &&
            <div className="my-3">
                <div className="flex-row-item-center cursor-pointer"
                     onClick={() => setTicketDraft({
                         ...ticketDraft,
                         ticket_type: ticketDraft.ticket_type === 'membership_card' ? 'event' : 'membership_card',
                         membership_duration_days: ticketDraft.membership_duration_days || 30
                     })}>
                    <div className="text-sm mr-6">{lang['Membership card']}</div>
                    {ticketDraft.ticket_type === 'membership_card'
                        ? <i className="uil-check-circle text-2xl text-green-500"/>
                        : <i className="uil-circle text-2xl text-gray-500"/>}
                </div>
                <div className="text-xs text-gray-500">{lang['Membership card hint']}</div>
                {
                    ticketDraft.ticket_type === 'membership_card' &&
                    <div className="mt-3">
                        <div className="text-sm mb-1">{lang['Membership duration']}</div>
                        <div className="flex-row-item-center gap-2">
                            {[7, 30, 365].map(days =>
                                <div key={days}
                                     className={`px-3 py-1 rounded-full text-sm cursor-pointer border ${
                                         ticketDraft.membership_duration_days === days
                                             ? 'border-green-500 text-green-500'
                                             : 'border-gray-300 text-gray-500'
                                     }`}
                                     onClick={() => setTicketDraft({...ticketDraft, membership_duration_days: days})}>
                                    {days === 7 && lang['7 days']}
                                    {days === 30 && lang['30 days']}
                                    {days === 365 && lang['365 days']}
                                </div>
                            )}
                            <Input type="number"
                                   min={1}
                                   placeholder={lang['Custom days']}
                                   className="w-28"
                                   value={[7, 30, 365].includes(ticketDraft.membership_duration_days || 0)
                                       ? ''
                                       : (ticketDraft.membership_duration_days || '')}
                                   onChange={e => setTicketDraft({
                                       ...ticketDraft,
                                       membership_duration_days: parseInt(e.target.value) || 0
                                   })}/>
                        </div>
                    </div>
                }
            </div>
        }
        {isGroupTicketEvent && ticketDraft.ticket_type !== 'membership_card' &&
            <div className="my-3">
                <label className="block text-sm mb-1">
                    {lang['Pass validity']}
                    <select className="block w-full rounded-md border border-gray-300 bg-white p-2"
                        value={passDateMode}
                        onChange={e => {
                            const value = e.target.value
                            setTicketDraft({
                                ...ticketDraft,
                                start_date: value === 'range' ? '' : null,
                                end_date: value === 'range' ? '' : null,
                                days_allowed: value === 'days' ? [''] : []
                            })
                        }}>
                        <option value="all">{lang['All event dates']}</option>
                        <option value="range">{lang['Date range']}</option>
                        <option value="days">{lang['Specific dates']}</option>
                    </select>
                </label>
                {passDateMode === 'range' &&
                    <div className="grid grid-cols-2 gap-2">
                        <label className="text-xs">{lang['Pass start date']}
                            <Input type="date" value={ticketDraft.start_date ?? ''}
                                onChange={e => setTicketDraft({ ...ticketDraft, start_date: e.target.value })} />
                        </label>
                        <label className="text-xs">{lang['Pass end date']}
                            <Input type="date" value={ticketDraft.end_date ?? ''}
                                min={ticketDraft.start_date ?? undefined}
                                onChange={e => setTicketDraft({ ...ticketDraft, end_date: e.target.value })} />
                        </label>
                    </div>}
                {passDateMode === 'days' &&
                    <>
                        <Input type="date" aria-label={lang['Add a valid date']} value=""
                            onChange={e => {
                                if (!e.target.value) return
                                const dates = new Set([...(ticketDraft.days_allowed ?? []).filter(Boolean), e.target.value])
                                setTicketDraft({ ...ticketDraft, days_allowed: [...dates].sort() })
                            }} />
                        <div className="flex flex-wrap gap-2 mt-2">
                            {ticketDraft.days_allowed?.filter(Boolean).map(date =>
                                <Button type="button" key={date} variant="outline" size="sm"
                                    aria-label={`${lang['Remove valid date']} ${date}`}
                                    onClick={() => {
                                        const remaining = ticketDraft.days_allowed?.filter(day => day !== date) ?? []
                                        setTicketDraft({ ...ticketDraft, days_allowed: remaining.length ? remaining : [''] })
                                    }}>
                                    {date} ×
                                </Button>
                            )}
                        </div>
                    </>}
                {errors?.passDates && <div className="text-red-500 text-xs mt-2">{errors.passDates}</div>}
            </div>}
        <div className="my-3">
            <div className="flex-row-item-center cursor-pointer"
                 onClick={() => setTicketDraft({...ticketDraft, need_approval: !ticketDraft.need_approval})}>
                <div className="text-sm mr-6">{lang['Require Approval (Optional)']}</div>
                {ticketDraft.need_approval
                    ? <i className="uil-check-circle text-2xl text-green-500"/>
                    : <i className="uil-circle text-2xl text-gray-500"/>}
            </div>
            <div className="text-xs text-gray-500">{lang['Ticket approval hint']}</div>
        </div>
        {SHOW_TICKET_MEMBERS_ONLY && <div className="my-3">
            <div className="text-sm mb-1">{lang['Members Only (Optional)']}</div>
            <div className="text-xs text-gray-500 mb-3">{lang['Members only ticket hint']}</div>
            <div className="flex-row flex flex-wrap items-center">
                {myGroups.map(g => {
                    const selected = ticketDraft.check_group_ids?.includes(g.id)
                    const color = getLabelColor(g.name)
                    return <Button
                        onClick={() => {
                            const ids = ticketDraft.check_group_ids || []
                            setTicketDraft({
                                ...ticketDraft,
                                check_group_ids: selected ? ids.filter(id => id !== g.id) : [...ids, g.id]
                            })
                        }}
                        variant="outline"
                        className="mr-2 mb-2"
                        style={selected ? {color, borderColor: color} : {borderColor: '#ededed'}}
                        key={g.id}>
                        <div className="text-xs font-semibold">{g.nickname || g.name}</div>
                    </Button>
                })}
            </div>
        </div>}
        <div className="my-3">
            <div className="text-sm mr-6">{lang['Qualification']}</div>
            <div className="text-xs text-gray-500 mb-3">
                {lang['People possessing the badge you select have the privilege to make payments at this price.']}
            </div>
            {!!badgeClass &&
                <div
                    className="mb-3 relative w-[114px] h-[114px] rounded-lg bg-[#ecf2ee] flex flex-col justify-center items-center">
                    <img className="w-[60px] h-[60px] rounded-full mb-2" src={cfImage(badgeClass.image_url, { width: 120, height: 120, fit: 'cover' })} alt=""/>
                    <div className="text-xs w-[80%] mx-auto webkit-box-clamp-1 text-center">{badgeClass.title}</div>
                    <i onClick={() => {
                        setBadgeClass(null)
                        setTicketDraft({...ticketDraft, check_badge_class_id: null})
                    }}
                       className="uil-times cursor-pointer opacity-50 hover:opacity-100 text-lg right-2 top-1 absolute"/>
                </div>

            }
            <Button
                onClick={handleSelectBadge}
                variant={'secondary'}
                className="text-sm">{lang['Select a Badge']}</Button>
        </div>
    </div>
}

export interface PaymentMethodForm {
    paymentMethods: PaymentMethod[]
    lang: Dictionary
    eventId?: string
    groupId?: string | null
    // False: no NEW WeChat Pay / card method can be added. One already saved on
    // a ticket is left as it is, editable like before.
    canSetFiat?: boolean
    onChange: (paymentMethods: PaymentMethod[]) => void
    checker?: { check: undefined | null | (() => boolean) }
    errors?: { price?: string, receiver_address?: string }[]
}


function PaymentMethodForm({lang, ...props}: PaymentMethodForm) {
    // chain_token_addresses exists in the DB but is not emitted/permitted by soon yet.
    type PaymentMethodDraft = PaymentMethod & {chain_token_addresses?: Record<string, string>}
    const [paymentMethods, setPaymentMethods] = useState<PaymentMethodDraft[]>(props.paymentMethods)

    // Keys for card payment methods (SG only). Money always lands in the
    // EVENT OWNER's account: when editing an existing event, list the owner's
    // keys (co-hosts/managers select among them, never modify them); on the
    // create flow the creator IS the future owner, so their own keys apply.
    const [stripeSettings, setStripeSettings] = useState<StripeSetting[]>([])
    const [stripeLoaded, setStripeLoaded] = useState(false)
    const [addingStripeKey, setAddingStripeKey] = useState(false)
    // Set when a key the editor just added is not one this event can use —
    // they are not its owner, and card revenue only goes to the owner.
    const [stripeKeyNotOwners, setStripeKeyNotOwners] = useState(false)
    const loadStripeSettings = async () => {
        const authToken = getAuth()
        if (!authToken) return [] as StripeSetting[]
        const list = await (props.eventId
            ? getEventStripeSettings({params: {eventId: props.eventId, authToken}, clientMode: CLIENT_MODE})
            : getStripeSettings({params: {authToken}, clientMode: CLIENT_MODE}))
        // An invalid key cannot charge; the event list is already active-only.
        const usable = list.filter(s => s.status === 'active')
        setStripeSettings(usable)
        return usable
    }
    useEffect(() => {
        if (!STRIPE_ENABLED) return
        loadStripeSettings().catch(console.error).finally(() => setStripeLoaded(true))
    }, [props.eventId])

    // The group's WeChat refund-fee rule, to show beside the WeChat price. It
    // comes with the balances a manager may read — and only a manager can add
    // WeChat Pay to a ticket, so that is exactly who needs it here. Anyone
    // else (or an older backend) gets the general wording.
    const [wechatGroup, setWechatGroup] = useState<WithdrawalGroup | null>(null)
    useEffect(() => {
        if (!WECHAT_PAY_ENABLED || !props.groupId) return
        const authToken = getAuth()
        if (!authToken) return
        getWithdrawalGroups({params: {authToken}, clientMode: CLIENT_MODE})
            .then(groups => setWechatGroup(groups.find(g => String(g.id) === String(props.groupId)) || null))
            .catch(console.error)
    }, [props.groupId])

    // Backfill the single-key preselection once the keys actually arrive:
    // picking it only at click time left the method keyless whenever the
    // fetch hadn't landed yet, producing a ticket nobody can buy.
    useEffect(() => {
        if (stripeSettings.length !== 1) return
        setPaymentMethods(prev => prev.some(p => p.chain === 'stripe' && !p._destroy && !p.stripe_setting_id)
            ? prev.map(p => (p.chain === 'stripe' && !p._destroy && !p.stripe_setting_id)
                ? {...p, stripe_setting_id: stripeSettings[0].id} : p)
            : prev)
    }, [stripeSettings])

    // Everything that is NOT a fiat rail. Written as a subtraction rather than
    // `!== 'stripe'` so a newly added fiat rail cannot leak into the token and
    // wallet pickers, whose price unit is a token's decimals rather than
    // minor units.
    const ALL_EVM_CHAINS = [...new Map(
        Payments.filter(c => !isFiatChain(c.chain)).map(c => [c.chain, c])
    ).values()]
    // What a NEW crypto price can be set up on. A retired chain still shows on
    // a method that already uses it — so it can be unticked — and buyers can
    // still pay on it; it just cannot be picked anew.
    const EVM_CHAINS = ALL_EVM_CHAINS.filter(c => !RETIRED_CRYPTO_CHAINS.includes(c.chain))
    const chainOptionsFor = (p: PaymentMethodDraft) => [
        ...EVM_CHAINS,
        ...ALL_EVM_CHAINS.filter(c => RETIRED_CRYPTO_CHAINS.includes(c.chain) && (p.chains || []).includes(c.chain))
    ]

    const ALL_TOKENS = [...new Map(
        ALL_EVM_CHAINS.flatMap(c => c.tokenList).map(t => [t.name, t])
    ).values()]

    const blankCryptoMethod = (): PaymentMethodDraft => ({
        ...emptyPaymentMethod,
        token_name: ALL_TOKENS[0].name,
        price: 10 ** ALL_TOKENS[0].decimals
    })

    // A card method is its own entry (chain 'stripe', price in cents) — never
    // mixed into a crypto method's chains, whose price unit differs.
    const blankStripeMethod = (): PaymentMethodDraft => ({
        ...emptyPaymentMethod,
        chain: 'stripe',
        kind: 'fiat',
        token_name: 'USD',
        currency: 'usd',
        price: 400,
        stripe_setting_id: stripeSettings.length === 1 ? stripeSettings[0].id : null
    })

    // Its own entry too, for the same reason the card one is: the price is 分,
    // which cannot share a row with a token amount. No merchant picker — the
    // deployment has exactly one and the backend attaches it.
    const blankWechatMethod = (): PaymentMethodDraft => ({
        ...emptyPaymentMethod,
        chain: 'wechat',
        kind: 'fiat',
        token_name: 'CNY',
        currency: 'cny',
        // ¥1. WeChat has no fixed per-charge fee, so unlike the card rail
        // there is no floor to respect beyond 1分.
        price: 100
    })

    // With a single rail there is nothing to choose, so the form opens on it
    // (as it always did for crypto). With several, seeding one would be
    // choosing for the organizer — and the old default, a blank crypto
    // method, had to be deleted by everyone who only wanted card or WeChat.
    // They pick from the list below instead, in rail priority.
    const canSetFiat = !!props.canSetFiat
    const wechatOffered = WECHAT_PAY_ENABLED && canSetFiat
    const stripeOffered = STRIPE_ENABLED && canSetFiat
    const RAILS_ENABLED = [wechatOffered, stripeOffered, CRYPTO_PAYMENT_ENABLED].filter(Boolean).length
    useEffect(() => {
        if (paymentMethods.length || RAILS_ENABLED !== 1) return
        if (wechatOffered) setPaymentMethods([blankWechatMethod()])
        else if (stripeOffered) setPaymentMethods([blankStripeMethod()])
        else setPaymentMethods([blankCryptoMethod()])
    }, [paymentMethods])

    useEffect(() => {
        props.onChange(paymentMethods)
    }, [paymentMethods])

    // Every handler below takes the method's index in `paymentMethods` itself
    // — NOT its position on screen. The two differ as soon as a saved method
    // is removed (it stays in the array, flagged _destroy) or the rows are
    // shown in rail order, and editing by screen position then changed the
    // wrong method's price. The parent's validation errors use this index too.
    const updateMethod = (index: number, patch: Partial<PaymentMethodDraft>) => {
        setPaymentMethods(prev => prev.map((pm, i) => i === index ? {...pm, ...patch} : pm))
    }

    const handleRemovePaymentMethod = (index: number) => {
        setPaymentMethods(prev => prev[index]?.id
            ? prev.map((pm, i) => i === index ? {...pm, _destroy: '1'} : pm)
            : prev.filter((_, i) => i !== index))
    }

    const toggleChain = (pmIndex: number, chainOpt: PaymentsType, p: PaymentMethodDraft) => {
        const currentChains = [...(p.chains || [])]
        const addresses: Record<string, string> = {...(p.chain_token_addresses || {})}
        const idx = currentChains.indexOf(chainOpt.chain)
        if (idx !== -1) {
            currentChains.splice(idx, 1)
            delete addresses[chainOpt.chain]
        } else {
            currentChains.push(chainOpt.chain)
            if (!addresses[chainOpt.chain]) {
                const defaultToken = chainOpt.tokenList.find(t => t.name === p.token_name) || chainOpt.tokenList[0]
                addresses[chainOpt.chain] = defaultToken?.contract || ''
            }
        }
        updateMethod(pmIndex, {chains: currentChains, chain_token_addresses: addresses})
    }

    const changeToken = (pmIndex: number, token: PaymentSettingToken, p: PaymentMethodDraft) => {
        const newAddresses = {...(p.chain_token_addresses || {})}
        ;(p.chains || []).forEach(chain => {
            const chainConfig = ALL_EVM_CHAINS.find(c => c.chain === chain)
            const tokenConfig = chainConfig?.tokenList.find(t => t.name === token.name)
            if (tokenConfig) newAddresses[chain] = tokenConfig.contract
        })
        updateMethod(pmIndex, {token_name: token.name, chain_token_addresses: newAddresses})
    }

    const setChainTokenAddress = (pmIndex: number, chain: string, value: string) => {
        setPaymentMethods(prev => prev.map((pm, i) => i === pmIndex ? {
            ...pm,
            chain_token_addresses: {...(pm.chain_token_addresses || {}), [chain]: value}
        } : pm))
    }

    const addMethod = (method: PaymentMethodDraft) => setPaymentMethods(prev => [...prev, method])

    // On screen: WeChat Pay, then card, then crypto — the same order buyers
    // are offered them in. Each entry keeps its index in the array.
    const entries = paymentMethods
        .map((method, index) => ({method, index, rank: railRank(methodRail(method))}))
        .filter(entry => !entry.method._destroy)
        .sort((a, b) => a.rank - b.rank || a.index - b.index)
    const cryptoIndexes = entries.filter(e => methodRail(e.method) === 'crypto').map(e => e.index)

    const hasStripeMethod = entries.some(e => e.method.chain === 'stripe')
    const hasWechatMethod = entries.some(e => e.method.chain === 'wechat')

    const rowClass = 'border border-gray-200 p-3 rounded-lg mb-3'

    return <div>
        {
            entries.map(({method: p, index}) => {
                    const currToken = ALL_TOKENS.find(t => t.name === p.token_name) || ALL_TOKENS[0]

                    if (p.chain === 'stripe') {
                        const currSetting = stripeSettings.find(s => s.id === p.stripe_setting_id)
                        return <div key={index} className={rowClass}>
                            <div className="mb-2 text-sm font-semibold flex-row-item-center">
                                <img src="/images/payment_icon/stripe.png" className="w-5 h-5 rounded-full mr-2" alt=""/>
                                {lang['Card Payment (Stripe)']}
                                {currSetting?.mode === 'test' &&
                                    <span className="ml-2 text-xs px-1.5 py-0.5 rounded-sm bg-amber-100 text-amber-700">{lang['TEST MODE']}</span>}
                                <i onClick={() => handleRemovePaymentMethod(index)}
                                   className="uil-minus-circle text-2xl text-gray-500 cursor-pointer ml-auto"/>
                            </div>
                            <div className="flex-row-item-center text-sm mb-3 whitespace-nowrap">
                                {/* From the method, not hardcoded: a fiat rail
                                    settles in its own currency and the amount
                                    below is minor units of THAT one. */}
                                <div>{lang['Price']} ({(p.currency || 'usd').toUpperCase()})</div>
                                <Input type="number"
                                       value={!!p.price || Number(p.price) === 0 ? p.price / 100 : ''}
                                       onWheel={e => e.currentTarget.blur()}
                                       inputSize={'md'}
                                       onChange={e => updateMethod(index, {
                                           price: Math.round(parseFloat(e.target.value) * 100) || 0
                                       })}
                                       className="ml-2"/>
                            </div>
                            {!!props.errors?.[index]?.price &&
                                <div className="err-msg text-red-400 mb-2 text-xs">{props.errors?.[index]?.price}</div>
                            }

                            {/* No key yet: connect one right here. Sending the
                                organizer to their profile settings meant
                                abandoning the event they were halfway through
                                creating. */}
                            {canSetFiat && stripeLoaded && !stripeSettings.length && !stripeKeyNotOwners && <>
                                <div className="text-xs text-gray-500 mb-2">{lang['Stripe connect to sell by card']}</div>
                                <StripeKeyForm lang={lang} onAdded={async added => {
                                    const usable = await loadStripeSettings().catch(() => [] as StripeSetting[])
                                    if (usable.some(s => s.id === added.id)) updateMethod(index, {stripe_setting_id: added.id})
                                    else setStripeKeyNotOwners(true)
                                }}/>
                            </>}

                            {!!stripeSettings.length && <>
                                <div className="flex-row-item-center text-sm">
                                    <div className="whitespace-nowrap">{lang['Stripe account']}</div>
                                    <div className="ml-2 flex-1">
                                        <DropdownMenu
                                            options={stripeSettings}
                                            value={currSetting ? [currSetting] : []}
                                            onSelect={(option: StripeSetting[]) => updateMethod(index, {stripe_setting_id: option[0].id})}
                                            renderOption={(option) => (
                                                <div className="flex-row-item-center">
                                                    <div>{option.name}</div>
                                                    <div className="ml-2 text-gray-400">{option.masked_key}</div>
                                                    {option.mode === 'test' && <div className="ml-2 text-xs text-amber-600">{lang['TEST MODE']}</div>}
                                                </div>
                                            )}
                                            valueKey={'id'}>
                                            <Input
                                                type="text"
                                                readOnly
                                                value={currSetting ? `${currSetting.name} ${currSetting.masked_key}` : ''}
                                                placeholder={lang['Select a Stripe key']}
                                                inputSize={'md'}
                                                className="cursor-pointer w-full"
                                                endAdornment={<i className="uil-angle-down text-lg"/>}
                                            />
                                        </DropdownMenu>
                                    </div>
                                </div>
                                {currSetting?.mode === 'test' &&
                                    <div className="text-xs text-amber-700 mt-2">{lang['Stripe test key notice']}</div>}
                                {/* Adding a key is the owner's business: on the
                                    create flow that is the person typing. */}
                                {!props.eventId && (addingStripeKey
                                    ? <div className="mt-2">
                                        <StripeKeyForm lang={lang}
                                                       onCancel={() => setAddingStripeKey(false)}
                                                       onAdded={async added => {
                                                           setAddingStripeKey(false)
                                                           await loadStripeSettings().catch(console.error)
                                                           updateMethod(index, {stripe_setting_id: added.id})
                                                       }}/>
                                    </div>
                                    : <div className="text-xs text-blue-600 underline cursor-pointer mt-2 inline-block"
                                           onClick={() => setAddingStripeKey(true)}>{lang['Stripe add another key']}</div>
                                )}
                            </>}

                            {stripeKeyNotOwners &&
                                <div className="text-xs text-amber-700 mt-2">{lang['Stripe key owner only']}</div>}
                            {!!props.errors?.[index]?.receiver_address &&
                                <div className="err-msg text-red-400 mt-2 text-xs">{props.errors?.[index]?.receiver_address}</div>
                            }
                            <div className="text-xs text-gray-500 mt-2">{lang['Card payment intro']}</div>
                        </div>
                    }

                    if (p.chain === 'wechat') {
                        // Simpler than the card block by one control: there is
                        // no merchant to choose. The deployment collects to a
                        // single platform merchant, which the backend attaches.
                        return <div key={index} className={rowClass}>
                            <div className="mb-2 text-sm font-semibold flex-row-item-center">
                                <img src="/images/payment_icon/wechat_pay.svg" className="w-5 h-5 rounded-sm mr-2" alt=""/>
                                {lang['WeChat Pay']}
                                <i onClick={() => handleRemovePaymentMethod(index)}
                                   className="uil-minus-circle text-2xl text-gray-500 cursor-pointer ml-auto"/>
                            </div>
                            <div className="flex-row-item-center text-sm">
                                <div>{lang['Price']} (CNY)</div>
                                <Input type="number"
                                       value={!!p.price || Number(p.price) === 0 ? p.price / 100 : ''}
                                       onWheel={e => e.currentTarget.blur()}
                                       inputSize={'md'}
                                       onChange={e => updateMethod(index, {
                                           // Stored in 分, shown in 元 — the same
                                           // minor-unit convention as the card rail.
                                           price: Math.round(parseFloat(e.target.value) * 100) || 0
                                       })}
                                       className="ml-2"/>
                            </div>
                            {!!props.errors?.[index]?.price &&
                                <div className="err-msg text-red-400 mt-2 text-xs">{props.errors?.[index]?.price}</div>
                            }
                            <div className="text-xs text-gray-500 mt-2">{lang['WeChat Pay intro']}</div>
                            <div className="text-xs text-gray-500 mt-1">{lang['WeChat Pay organizer note']}</div>
                            {/* What this price will cost the organizer later:
                                when the money can be taken out, and what a
                                refund of it keeps. Said here, where the price
                                is being set, not first on the withdrawals page. */}
                            <div className="text-xs text-amber-800 bg-amber-50 rounded-sm p-2 mt-2">
                                <div>{lang['WeChat Pay hold note']}</div>
                                <div className="mt-1">
                                    {refundFeeRuleText(lang, wechatGroup?.refund_fee_mode, wechatGroup?.fee_percent)}
                                </div>
                            </div>
                        </div>
                    }

                    return <div key={index} className={rowClass}>
                        <div className="mb-2 text-sm font-semibold flex-row-item-center">
                            {lang['Crypto payment']}{cryptoIndexes.length > 1 ? ` ${cryptoIndexes.indexOf(index) + 1}` : ''}
                            <i onClick={() => handleRemovePaymentMethod(index)}
                               className="uil-minus-circle text-2xl text-gray-500 cursor-pointer ml-auto"/>
                        </div>
                        <div className="flex-row-item-center">
                            <div className="mr-1 flex-1">
                                <div className="flex-row-item-center flex-1 text-sm mb-3 whitespace-nowrap">
                                    <div>{lang['Price']}</div>
                                    <div className="ml-2">
                                        <DropdownMenu
                                            options={ALL_TOKENS}
                                            value={[currToken]}
                                            onSelect={(option: PaymentSettingToken[]) => changeToken(index, option[0], p)}
                                            renderOption={(option) => (
                                                <div className="flex-row-item-center">
                                                    <img src={option.icon} className="w-5 h-5 rounded-full mr-2" alt=""/>
                                                    <div>{option.name}</div>
                                                </div>
                                            )}
                                            valueKey={'name'}>
                                            <Input
                                                type="text"
                                                readOnly
                                                value={p.token_name || ''}
                                                inputSize={'md'}
                                                className="cursor-pointer"
                                                endAdornment={<i className="uil-angle-down text-lg"/>}
                                                startAdornment={<img src={currToken.icon} className="w-5 h-5 rounded-full" alt=""/>}
                                            />
                                        </DropdownMenu>
                                    </div>
                                    <Input type="number"
                                           value={!!p.price || Number(p.price) === 0 ? p.price / 10 ** currToken.decimals : ''}
                                           onWheel={e => e.currentTarget.blur()}
                                           inputSize={'md'}
                                           onChange={e => updateMethod(index, {
                                               price: Math.round(parseFloat(e.target.value) * 10 ** currToken.decimals) || 0
                                           })}
                                           className="ml-2"/>
                                </div>
                                {!!props.errors?.[index]?.price &&
                                    <div className="err-msg text-red-400 mb-2 text-xs">{props.errors?.[index]?.price}</div>
                                }

                                <div className="flex-row-item-center flex-1 text-sm">
                                    <div className="whitespace-nowrap">{lang['Receiving wallet']}</div>
                                    <Input
                                        value={p.receiver_address || ''}
                                        onChange={e => updateMethod(index, {receiver_address: e.target.value.trim()})}
                                        type="text"
                                        placeholder="0x…"
                                        inputSize={'md'}
                                        className="ml-2 flex-1"/>
                                </div>
                                {!!props.errors?.[index]?.receiver_address &&
                                    <div className="err-msg text-red-400 mt-2 text-xs">{props.errors?.[index]?.receiver_address}</div>
                                }

                                <div className="mt-3">
                                    <div className="text-xs text-gray-500 mb-2">Chains</div>
                                    {chainOptionsFor(p).map(chainOpt => {
                                        const isChecked = (p.chains || []).includes(chainOpt.chain)
                                        return <div key={chainOpt.chain} className="mb-2">
                                            <label className="flex items-center gap-2 cursor-pointer text-sm">
                                                <input type="checkbox" checked={isChecked}
                                                    onChange={() => toggleChain(index, chainOpt, p)}/>
                                                <img src={chainOpt.chainIcon} className="w-4 h-4 rounded-full" alt=""/>
                                                <span>{chainOpt.label}</span>
                                            </label>
                                            {isChecked && <Input
                                                placeholder="Token contract address"
                                                value={(p.chain_token_addresses || {})[chainOpt.chain] || ''}
                                                onChange={e => setChainTokenAddress(index, chainOpt.chain, e.target.value)}
                                                inputSize={'md'}
                                                className="mt-1 ml-6 flex-1"/>}
                                        </div>
                                    })}
                                </div>
                            </div>
                        </div>
                    </div>
                })
        }

        {/* Nothing chosen yet: say what happens, rather than quietly saving a
            ticket the organizer meant to charge for as a free one. */}
        {!entries.length &&
            <div className="text-xs text-amber-700 mb-2">{lang['Choose how buyers pay']}</div>
        }

        {(WECHAT_PAY_ENABLED || STRIPE_ENABLED) && !canSetFiat &&
            <div className="text-xs text-gray-500 mb-2">{lang['Fiat payment managers only']}</div>
        }

        {/* Offered in rail priority. WeChat Pay and card are one price each;
            crypto can carry several (one per token). */}
        <div className="flex flex-col gap-2">
            {wechatOffered && !hasWechatMethod &&
                <AddRailButton icon="/images/payment_icon/wechat_pay.svg" iconClass="rounded-sm"
                               title={lang['Add WeChat payment']} detail={lang['WeChat Pay rail summary']}
                               onClick={() => addMethod(blankWechatMethod())}/>
            }
            {stripeOffered && !hasStripeMethod &&
                <AddRailButton icon="/images/payment_icon/stripe.png" iconClass="rounded-full"
                               title={lang['Add card payment']} detail={lang['Card rail summary']}
                               onClick={() => addMethod(blankStripeMethod())}/>
            }
            {CRYPTO_PAYMENT_ENABLED &&
                <AddRailButton icon="/images/payment_icon/usdc_32.webp" iconClass="rounded-full"
                               title={cryptoIndexes.length ? lang['Add another crypto price'] : lang['Add crypto payment']}
                               detail={lang['Crypto rail summary']}
                               onClick={() => addMethod(blankCryptoMethod())}/>
            }
        </div>
    </div>
}

function AddRailButton({icon, iconClass, title, detail, onClick}: {
    icon: string, iconClass: string, title: string, detail: string, onClick: () => void
}) {
    return <button type="button" onClick={onClick}
                   className="flex-row-item-center text-left border border-dashed border-gray-300 rounded-lg p-2 hover:bg-gray-50">
        <img src={icon} className={`w-5 h-5 mr-2 shrink-0 ${iconClass}`} alt=""/>
        <span className="flex-1 min-w-0">
            <span className="block text-sm font-semibold">{title}</span>
            <span className="block text-xs text-gray-500">{detail}</span>
        </span>
        <i className="uil-plus-circle text-xl text-green-500 ml-2"/>
    </button>
}
