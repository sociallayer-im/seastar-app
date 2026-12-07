'use client'

import DropdownMenu from "@/components/client/DropdownMenu"
import Avatar from '@/components/Avatar'
import {useEffect, useState} from 'react'
import {useRouter} from 'next/navigation'
import {Dictionary} from '@/lang'
import {ProfileDetail} from '@sola/sdk'
import {bindEmailUrl, signOut, profilePath} from '@/utils'
import {MESSAGES} from '@/app/config'
import {DM_UNREAD} from '@/components/client/dm'

export default function ProfileMenu({lang, currentPath, ...props}: { profile: ProfileDetail, lang: Dictionary, currentPath: string }) {
    const router = useRouter()
    const handleSignOut = () => {
        // signOut() owns the cookie's domain, which has to match what setAuth
        // wrote or the removal silently does nothing.
        signOut()
        window.location.reload()
    }

    type Menu = {
        label: string
        href?: string
        id: string
        action?: () => void
    }

    const menus: Menu[] = props.profile.name
        ? [
            {id: 'Profile', label: lang['Profile'], href: profilePath(props.profile)},
            {id: 'Settings', label: lang['Settings'], href: `${profilePath(props.profile)}/edit`},
        ]
        : [
            {id: 'Set Username', label: lang['Set Username'], href: '/register'},
        ]
    menus.push(
        {id: 'Create Group', label: lang['Create Group'], href: '/group/create'},
        ...(MESSAGES ? [{id: 'Messages', label: lang['DM Messages'], href: '/messages'}] : []),
        {id: 'Notification', label: lang['Notification'], href: '/notifications'},
        {id: 'Sign Out', label: lang['Sign Out'], action: handleSignOut},
    )

    if(!props.profile.email) {
        menus.push({
            id: 'Bind Email',
            label: lang['Bind Email'],
            href: bindEmailUrl(currentPath)
        })
    }

    const handleSelect = (opt: Menu) => {
        !!opt.action && opt.action()
        // bindEmailUrl may point at an external auth origin (NEXT_PUBLIC_SIGN_IN_URL)
        if (opt.href) opt.href.startsWith('/') ? router.push(opt.href) : (window.location.href = opt.href)
    }

    const [unreadMessages, setUnreadMessages] = useState(0)
    useEffect(() => {
        const onUnread = (e: Event) => setUnreadMessages((e as CustomEvent<number>).detail || 0)
        window.addEventListener(DM_UNREAD, onUnread)
        return () => window.removeEventListener(DM_UNREAD, onUnread)
    }, [])

    const [hasUnreadActivities, setHasUnreadActivities] = useState(0)
    useEffect(() => {
        const onMessage = (msg: MessageEvent) => {
            if (msg.data?.type === 'has-unread-activities') {
                setHasUnreadActivities(Math.min(msg.data.data.length, 99))
            }
        }
        window.addEventListener('message', onMessage)
        return () => window.removeEventListener('message', onMessage)
    }, [])


    return <DropdownMenu
        align="right"
        options={menus}
        value={[]}
        renderOption={(opt) => {
            return <div className="text-nowrap flex-row-item-center">
                {opt.label}
                {!!unreadMessages
                    && opt.id === 'Messages'
                    && <span className="scale-75 text-white flex-row-item-center justify-center font-semibold text-xs  px-2 h-5 bg-red-500 rounded-full ">{Math.min(unreadMessages, 99)}</span>
                }
                {!!hasUnreadActivities
                    && opt.id === 'Notification'
                    && <span className="scale-75 text-white flex-row-item-center justify-center font-semibold text-xs  px-2 h-5 bg-red-500 rounded-full ">{hasUnreadActivities}</span>
                }
            </div>
        }}
        valueKey="href"
        onSelect={(opts) => handleSelect(opts[0])}>
        <div className="flex-row-item-center cursor-pointer relative">
            <Avatar profile={props.profile} size={16} className="mr-1"/>
            <div className="max-w-[50px] overflow-hidden whitespace-nowrap text-ellipsis">
                {props.profile.nickname || props.profile.name}
            </div>
            {!!hasUnreadActivities && <i className="absolute w-2 h-2 top-0 left-3 -mt-0.5 -mr-2 bg-red-500 rounded-full" />}
        </div>
    </DropdownMenu>
}
