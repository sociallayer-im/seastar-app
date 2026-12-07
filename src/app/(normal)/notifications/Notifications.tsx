'use client'

import {ActivityDetail, setActivitiesRead} from '@sola/sdk'
import {Dictionary} from '@/lang'
import NoData from '@/components/NoData'
import {Button} from '@/components/shadcn/Button'
import {useEffect, useState} from 'react'
import Avatar from '@/components/Avatar'
import {displayProfileName, getAuth} from '@/utils'
import useShowVoucher from '@/hooks/useShowVoucher'
import {CLIENT_MODE} from '@/app/config'
import Dynamic from 'next/dynamic'
import {useRouter} from 'next/navigation'

const DynamicDisplayDateTime = Dynamic(() => import('@/components/client/DisplayDateTime'), {ssr: false})

type Tab = 'all' | 'event' | 'invite' | 'badge'

const INVITE_ACTIONS = ['group_invite/send', 'group_invite/update_role']
const BADGE_ACTIONS = ['voucher/send_badge', 'badge/transfer']
const EVENT_ACTIONS = ['registration/requested', 'registration/confirmed', 'comment/created',
    'recommendation/created', 'event/cancelled', 'campaign/published', 'event/late_payment_requires_refund',
    'event/review_requested', 'event/approved', 'event/rejected']
// A platform admin's answer to a group's homepage pop-up city request
// (soon PopupCityApplication); listed under All only.
const GROUP_ACTIONS = ['group/popup_city_approved', 'group/popup_city_rejected']
// Notices that read as a sentence of their own rather than "<who> did <what>".
const IMPERSONAL_ACTIONS = ['event/late_payment_requires_refund', ...GROUP_ACTIONS]

const payloadString = (a: ActivityDetail, key: string) =>
    typeof a.payload?.[key] === 'string' || typeof a.payload?.[key] === 'number' ? String(a.payload[key]) : ''

// Every notice soon addresses to a user is listed here; an action this page
// does not know yet still shows up (as a generic line) so the unread badge in
// the menu never points at an empty page.
function describe(a: ActivityDetail, lang: Dictionary) {
    const known = (INVITE_ACTIONS.includes(a.action) || BADGE_ACTIONS.includes(a.action) || EVENT_ACTIONS.includes(a.action)
        || GROUP_ACTIONS.includes(a.action))
    const template = (known ? lang[`Notice ${a.action}` as keyof Dictionary] : null) || lang['Notice other']
    const group = payloadString(a, 'group_display_name') || payloadString(a, 'group_name')
    return String(template)
        .replace('{group}', group)
        .replace('{title}', payloadString(a, 'title') ? `“${payloadString(a, 'title')}”` : '')
        .trim()
}

function inTab(a: ActivityDetail, tab: Tab) {
    if (tab === 'invite') return INVITE_ACTIONS.includes(a.action)
    if (tab === 'badge') return BADGE_ACTIONS.includes(a.action)
    if (tab === 'event') return EVENT_ACTIONS.includes(a.action)
    return true
}

export default function Notifications({activities, lang}: { activities: ActivityDetail[], lang: Dictionary }) {
    const router = useRouter()
    const {showVoucher} = useShowVoucher()
    const [currTab, setCurrTab] = useState<Tab>('all')
    // Unread dots stay as they were loaded, so the user can see what is new;
    // the server copy is marked read as soon as the page is opened.
    const [list] = useState<ActivityDetail[]>(activities)

    useEffect(() => {
        const authToken = getAuth()
        const unreadIds = activities.filter(a => !a.has_read).map(a => a.id)
        if (!authToken || !unreadIds.length) return
        setActivitiesRead({params: {activityIds: unreadIds, authToken}, clientMode: CLIENT_MODE})
            .then(() => window.postMessage({type: 'has-unread-activities', data: []}, window.location.origin))
            .catch(e => console.warn('mark notifications read failed', e))
    }, [activities])

    const open = (a: ActivityDetail) => {
        if (a.action === 'voucher/send_badge') {
            // The activity's item is the badge class; the voucher sits in the payload.
            const voucherId = payloadString(a, 'voucher_id') || (a.item_type === 'Voucher' ? a.item_id : '')
            if (voucherId) showVoucher(voucherId, lang)
            return
        }
        if (a.action === 'badge/transfer' && a.item_id) {
            router.push(`/badge/${a.item_id}`)
            return
        }
        const groupName = payloadString(a, 'group_name')
        if ((INVITE_ACTIONS.includes(a.action) || GROUP_ACTIONS.includes(a.action)) && groupName) {
            router.push(`/group/${groupName}`)
            return
        }
        // A review request leads to the queue it belongs to, where the decision is made.
        if (a.action === 'event/review_requested' && groupName) {
            router.push(`/my-events/pending-requests?group=${encodeURIComponent(groupName)}`)
            return
        }
        const eventId = payloadString(a, 'event_id')
        if (eventId) router.push(`/event/detail/${eventId}`)
    }

    const tabs: { id: Tab, label: string }[] = [
        {id: 'all', label: lang['Notifications: All']},
        {id: 'event', label: lang['Notifications: Events']},
        {id: 'invite', label: lang['Invites']},
        {id: 'badge', label: lang['Badge']},
    ]
    const shown = list.filter(a => inTab(a, currTab))

    return <div className="w-full pb-12">
        <div
            className="py-6 font-semibold text-center text-xl w-full sticky top-8 bg-white">{lang['Notifications']}</div>
        <div className="page-width-md grid grid-cols-1 gap-2">
            <div className="flex-row-item-center mb-3">
                {tabs.map(t => <Button key={t.id}
                                       variant={currTab === t.id ? 'normal' : 'ghost'}
                                       size={'sm'}
                                       onClick={() => setCurrTab(t.id)}
                                       className="mr-2">
                    {t.label}
                </Button>)}
            </div>
            {shown.map(a => {
                const impersonal = IMPERSONAL_ACTIONS.includes(a.action)
                const message = INVITE_ACTIONS.includes(a.action) ? payloadString(a, 'message')
                    : a.action === 'event/rejected' && payloadString(a, 'reason')
                        ? `${lang['Review reason label']}: ${payloadString(a, 'reason')}` : ''
                return <div className="flex flex-col cursor-pointer border-b pb-4" key={a.id}
                            onClick={() => open(a)}>
                    <div className="flex-row-item-center mb-2 justify-between">
                        <div className="flex-row-item-center">
                            <Avatar profile={a.initiator} size={24} className="mr-2"/>
                            <div className="text-sm">
                                <span>{displayProfileName(a.initiator)}</span>
                                <span className="text-gray-500 ml-2">
                                    <DynamicDisplayDateTime dataTimeStr={a.created_at}/></span>
                            </div>
                        </div>
                        {!a.has_read && <i className="bg-red-400 w-3 h-3 rounded-full"/>}
                    </div>
                    <div>{impersonal ? describe(a, lang) : `${displayProfileName(a.initiator)} ${describe(a, lang)}`}</div>
                    {!!message && <div className="text-sm text-gray-500 mt-1">{message}</div>}
                </div>
            })}
            {shown.length === 0 && <NoData/>}
        </div>
    </div>
}
