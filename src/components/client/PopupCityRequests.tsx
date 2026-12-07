'use client'

import {useEffect, useState} from 'react'
import {getPopupCityApplications, GroupDetail, reviewPopupCity} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import {cfImage, getAuth} from '@/utils'
import {Dictionary} from '@/lang'
import {Button} from '@/components/shadcn/Button'
import {useToast} from '@/components/shadcn/Toast/use-toast'
import Img from '@/components/Img'

/**
 * Platform admins: groups that asked to be shown among the homepage's pop-up
 * cities (soon PopupCityApplication), oldest first. Approving adds the group
 * to the homepage; either way its owners are notified in the app and by
 * email. Renders nothing when there is nothing to decide.
 */
export default function PopupCityRequests({lang}: {lang: Dictionary}) {
    const [requests, setRequests] = useState<GroupDetail[]>([])
    const [busy, setBusy] = useState<string | null>(null)
    const {toast} = useToast()

    useEffect(() => {
        const authToken = getAuth()
        if (!authToken) return
        getPopupCityApplications({params: {authToken}, clientMode: CLIENT_MODE})
            .then(setRequests)
            .catch(e => console.warn('[PopupCityRequests]', e))
    }, [])

    const decide = async (group: GroupDetail, decision: 'approve' | 'reject') => {
        setBusy(group.id)
        try {
            await reviewPopupCity({params: {groupId: group.id, decision, authToken: getAuth()!}, clientMode: CLIENT_MODE})
            setRequests(list => list.filter(g => g.id !== group.id))
            if (decision === 'approve') window.location.reload()
        } catch (e) {
            toast({title: e instanceof Error ? e.message : 'Failed', variant: 'destructive'})
        } finally {
            setBusy(null)
        }
    }

    if (!requests.length) return null

    return <section className="mb-8 rounded-xl border border-amber-200 bg-amber-50/60 p-4">
        <h3 className="font-semibold text-lg">{lang['Pop-up city requests']} · {requests.length}</h3>
        <p className="text-sm text-gray-600 mb-3">{lang['Pop-up city requests hint']}</p>
        <div className="flex flex-col gap-2">
            {requests.map(group => <div key={group.id} className="flex items-center gap-3 rounded-lg bg-white p-2 shadow-xs">
                <div className="w-24 h-16 shrink-0 rounded-md overflow-hidden bg-gray-100">
                    {(group.featured_image_url || group.image_url) &&
                        <Img className="w-full h-full object-cover" width={96} height={64} alt=""
                             src={cfImage(group.featured_image_url || group.image_url || '', {width: 192, height: 128, fit: 'cover'})}/>}
                </div>
                <a href={`/group/${group.name}`} target="_blank" rel="noreferrer" className="flex-1 min-w-0">
                    <div className="font-semibold truncate">{group.nickname || group.name}</div>
                    <div className="text-xs text-gray-500 truncate">
                        {group.location} · {group.start_date?.slice(0, 10)} – {group.end_date?.slice(0, 10)}
                    </div>
                    <div className="text-xs text-gray-400 truncate">/group/{group.name}</div>
                </a>
                <Button size="sm" variant="secondary" disabled={busy === group.id} onClick={() => decide(group, 'reject')}>
                    {lang['Reject']}
                </Button>
                <Button size="sm" variant="primary" disabled={busy === group.id} onClick={() => decide(group, 'approve')}>
                    {lang['Approve']}
                </Button>
            </div>)}
        </div>
    </section>
}
