'use client'

import {useState} from 'react'
import {setEventWechatPayee} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import {Dictionary} from '@/lang'
import {getAuth} from '@/utils'
import {useToast} from '@/components/shadcn/Toast/use-toast'

/**
 * Where this event's WeChat Pay revenue goes — the group's shared pool or the
 * organizer's own. Shown to the group's owners/managers on an event someone
 * else runs. Pointing it at the organizer is also what lets a manager add a
 * WeChat-paid ticket to a member's event; the organizer then withdraws that
 * revenue themselves, and the group's managers cannot. Only orders placed
 * after the change follow it.
 */
export default function WechatPayeeSetting({eventId, initial, ownerName, lang}: {
    eventId: string
    initial: 'owner' | 'group'
    ownerName: string
    lang: Dictionary
}) {
    const {toast} = useToast()
    const [payee, setPayee] = useState(initial)
    const [busy, setBusy] = useState(false)

    const choose = async (next: 'owner' | 'group') => {
        if (next === payee || busy) return
        setBusy(true)
        try {
            const res = await setEventWechatPayee({params: {eventId, payee: next, authToken: getAuth()!}, clientMode: CLIENT_MODE})
            setPayee(res.wechat_payee)
            toast({description: lang['WeChat payee saved'], variant: 'success'})
        } catch (e: unknown) {
            toast({description: e instanceof Error ? e.message : String(e), variant: 'destructive'})
        } finally {
            setBusy(false)
        }
    }

    const option = (value: 'owner' | 'group', label: string) =>
        <button type="button" disabled={busy} onClick={() => choose(value)} aria-pressed={payee === value}
            className={`flex-1 h-8 rounded-md text-xs px-2 truncate ${payee === value ? 'bg-white shadow-sm font-semibold' : 'text-gray-500'}`}>
            {label}
        </button>

    return <div className="mt-3 text-xs">
        <div className="font-semibold mb-1">{lang['WeChat revenue goes to']}</div>
        <div className="flex bg-gray-100 rounded-lg p-0.5 gap-0.5">
            {option('group', lang['WeChat payee group'])}
            {option('owner', lang['WeChat payee organizer'].replace('{name}', ownerName))}
        </div>
        <div className="text-gray-500 mt-1">{lang['WeChat payee note']}</div>
    </div>
}
