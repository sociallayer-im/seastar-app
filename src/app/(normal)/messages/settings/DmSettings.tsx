'use client'

import {useEffect, useState} from 'react'
import Link from 'next/link'
import {BlockedUser, DmPolicy, getBlockedUsers, ProfileDetail, unblockUser, updateDmSettings} from '@sola/sdk'
import {Dictionary} from '@/lang'
import {CLIENT_MODE} from '@/app/config'
import {displayProfileName, getAuth} from '@/utils'
import Avatar from '@/components/Avatar'
import {Button} from '@/components/shadcn/Button'
import {useToast} from '@/components/shadcn/Toast/use-toast'
import {dmErrorText} from '@/components/client/dm'

const POLICIES: DmPolicy[] = ['community', 'everyone', 'following', 'nobody']

export default function DmSettings({lang, currProfile}: {lang: Dictionary, currProfile: ProfileDetail}) {
    const {toast} = useToast()
    const [policy, setPolicy] = useState<DmPolicy>(currProfile.dm_policy || 'community')
    const [email, setEmail] = useState(currProfile.dm_email ?? true)
    const [blocked, setBlocked] = useState<BlockedUser[] | null>(null)

    useEffect(() => {
        const authToken = getAuth()
        if (!authToken) return
        getBlockedUsers({params: {authToken}, clientMode: CLIENT_MODE})
            .then(res => setBlocked(res.data))
            .catch(() => setBlocked([]))
    }, [])

    const save = async (next: {dmPolicy?: DmPolicy, dmEmail?: boolean}) => {
        const authToken = getAuth()
        if (!authToken) return
        try {
            await updateDmSettings({params: {...next, authToken}, clientMode: CLIENT_MODE})
            if (next.dmPolicy) setPolicy(next.dmPolicy)
            if (next.dmEmail !== undefined) setEmail(next.dmEmail)
            toast({title: lang['DM Saved']})
        } catch (e) {
            toast({variant: 'destructive', title: dmErrorText(lang, e)})
        }
    }

    const unblock = async (block: BlockedUser) => {
        const authToken = getAuth()
        if (!authToken) return
        try {
            await unblockUser({params: {blockId: block.id, authToken}, clientMode: CLIENT_MODE})
            setBlocked(prev => (prev || []).filter(b => b.id !== block.id))
        } catch (e) {
            toast({variant: 'destructive', title: dmErrorText(lang, e)})
        }
    }

    return <div className="page-width-md min-h-[calc(100svh-48px)] py-6">
        <Link href="/messages" className="text-sm text-gray-500 hover:text-gray-900 inline-flex items-center mb-4">
            <i className="uil-angle-left text-xl"/>{lang['DM Messages']}
        </Link>
        <h1 className="text-xl font-semibold mb-6">{lang['DM Settings title']}</h1>

        <section className="mb-8">
            <h2 className="font-semibold mb-3">{lang['DM Who can message me']}</h2>
            <div className="flex flex-col gap-2">
                {POLICIES.map(p =>
                    <label key={p} className="flex-row-item-center gap-2 text-sm cursor-pointer">
                        <input type="radio" name="dm_policy" checked={policy === p} onChange={() => save({dmPolicy: p})}/>
                        {lang[`DM policy ${p}` as keyof Dictionary]}
                    </label>
                )}
            </div>
        </section>

        <section className="mb-8">
            <label className="flex-row-item-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" checked={email} onChange={e => save({dmEmail: e.target.checked})}/>
                {lang['DM Email me']}
            </label>
        </section>

        <section>
            <h2 className="font-semibold mb-3">{lang['DM Blocked users']}</h2>
            {blocked && !blocked.length && <div className="text-sm text-gray-400">{lang['DM No blocked users']}</div>}
            <div className="flex flex-col gap-2">
                {(blocked || []).map(b =>
                    <div key={b.id} className="flex-row-item-center justify-between rounded-lg border border-gray-100 px-3 py-2">
                        <div className="flex-row-item-center gap-2 min-w-0">
                            {b.target_user && <Avatar profile={b.target_user} size={28}/>}
                            <span className="text-sm truncate">
                                {b.target_user ? displayProfileName(b.target_user) : lang['DM Deleted user']}
                            </span>
                        </div>
                        <Button size="sm" variant="secondary" onClick={() => unblock(b)}>{lang['DM Unblock']}</Button>
                    </div>
                )}
            </div>
        </section>
    </div>
}
