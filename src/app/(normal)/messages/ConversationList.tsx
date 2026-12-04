'use client'

import Link from 'next/link'
import Dynamic from 'next/dynamic'
import {ConversationSummary} from '@sola/sdk'
import {Dictionary} from '@/lang'
import Avatar from '@/components/Avatar'
import {displayProfileName} from '@/utils'

const DisplayDateTime = Dynamic(() => import('@/components/client/DisplayDateTime'), {ssr: false})

export default function ConversationList({lang, items, selectedId, box, hasMore, onLoadMore}: {
    lang: Dictionary,
    items: ConversationSummary[] | null,
    selectedId: string | null,
    box: 'inbox' | 'requests',
    hasMore: boolean,
    onLoadMore: () => void,
}) {
    if (items === null) return <div className="flex-1"/>
    if (!items.length) {
        return <div className="flex-1 text-sm text-gray-400 text-center py-16">
            {box === 'inbox' ? lang['DM No conversations'] : lang['DM No requests']}
        </div>
    }

    return <div className="flex-1 overflow-y-auto">
        {items.map(c => {
            const name = c.other_user ? displayProfileName(c.other_user) : lang['DM Deleted user']
            return <Link key={c.id} href={`/messages/${c.id}`}
                         className={`flex flex-row gap-3 px-4 py-3 border-b border-gray-100 hover:bg-gray-50 ${selectedId === c.id ? 'bg-gray-100' : ''}`}>
                <Avatar profile={c.other_user || {id: '', name: '', nickname: null, image_url: null}} size={40} className="shrink-0"/>
                <div className="min-w-0 flex-1">
                    <div className="flex-row-item-center justify-between gap-2">
                        <span className={`truncate text-sm ${c.unread_count ? 'font-semibold' : ''}`}>{name}</span>
                        <span className="text-xs text-gray-400 shrink-0">
                            <DisplayDateTime dataTimeStr={c.last_message_at} format="MM-DD HH:mm"/>
                        </span>
                    </div>
                    <div className="flex-row-item-center justify-between gap-2">
                        <span className={`truncate text-xs ${c.unread_count ? 'text-gray-900' : 'text-gray-500'}`}>
                            {c.last_message ? `${c.last_message.mine ? '↩ ' : ''}${c.last_message.body}` : ''}
                        </span>
                        <span className="flex-row-item-center gap-1 shrink-0">
                            {c.muted && <i className="uil-bell-slash text-xs text-gray-400" title={lang['DM Muted']}/>}
                            {c.unread_count > 0 &&
                                <span className={`min-w-5 h-5 px-1.5 rounded-full text-[11px] text-white flex-row-item-center justify-center ${c.muted ? 'bg-gray-400' : 'bg-red-500'}`}>
                                    {c.unread_count > 99 ? '99+' : c.unread_count}
                                </span>
                            }
                        </span>
                    </div>
                </div>
            </Link>
        })}
        {hasMore &&
            <button onClick={onLoadMore} className="w-full text-xs text-gray-500 py-3 hover:bg-gray-50">
                {lang['DM Load earlier']}
            </button>
        }
    </div>
}
