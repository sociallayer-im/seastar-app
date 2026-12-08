'use client'

import {useState} from 'react'
import {Dictionary, fill} from '@/lang'
import {RefundFeeGroup, updateRefundFeeMode} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import {Button} from '@/components/shadcn/Button'
import {Input} from '@/components/shadcn/Input'
import {useToast} from '@/components/shadcn/Toast/use-toast'
import {getAuth} from '@/utils'
import {RefundFeeMode, refundFeeRuleText} from '@/utils/refund_fee'

const MODES: { mode: RefundFeeMode, label: keyof Dictionary }[] = [
    {mode: 'organizer', label: 'Refund fee mode organizer'},
    {mode: 'buyer', label: 'Refund fee mode buyer'},
    {mode: 'none', label: 'Refund fee mode none'}
]

export default function AdminRefundFees({lang, groups, q, page, totalPages}: {
    lang: Dictionary
    groups: RefundFeeGroup[]
    q: string
    page: number
    totalPages: number
}) {
    const {toast} = useToast()
    const [rows, setRows] = useState(groups)
    const [query, setQuery] = useState(q)
    const [busyId, setBusyId] = useState<string | null>(null)
    const percent = rows[0]?.wechat_refund_fee_percent ?? 4

    const href = (p: number, search = q) => {
        const params = new URLSearchParams()
        if (search) params.set('q', search)
        if (p > 1) params.set('page', String(p))
        const qs = params.toString()
        return qs ? `/admin/refund-fees?${qs}` : '/admin/refund-fees'
    }

    const setMode = async (group: RefundFeeGroup, mode: RefundFeeMode) => {
        if (mode === group.wechat_refund_fee_mode) return
        const authToken = getAuth()
        if (!authToken) return
        setBusyId(group.id)
        try {
            const saved = await updateRefundFeeMode({params: {groupId: group.id, mode, authToken}, clientMode: CLIENT_MODE})
            // Shown from the server's answer, not from what was clicked.
            setRows(prev => prev.map(g => g.id === group.id ? {...g, wechat_refund_fee_mode: saved.wechat_refund_fee_mode} : g))
            toast({description: lang['Refund fee rule saved'], variant: 'success'})
        } catch (e: unknown) {
            toast({description: e instanceof Error ? e.message : 'Failed', variant: 'destructive'})
        } finally {
            setBusyId(null)
        }
    }

    return <div className="max-w-[860px] mx-auto">
        <div className="flex-row-item-center justify-between mb-1">
            <div className="text-xl font-semibold">{lang['Admin: Refund fee rules']}</div>
            <a href="/admin/withdrawals" className="text-sm text-blue-600">{lang['WeChat Pay Withdrawals']}</a>
        </div>
        <div className="text-xs text-gray-500 mb-4">{fill(lang['Refund fee admin intro'], {pct: String(percent)})}</div>

        <form className="flex-row-item-center mb-4" onSubmit={e => {
            e.preventDefault()
            window.location.href = href(1, query.trim())
        }}>
            <Input inputSize={'md'} className="flex-1" value={query} placeholder={lang['Search groups']}
                   onChange={e => setQuery(e.target.value)}/>
            <Button variant={'secondary'} size={'sm'} className="ml-2" type="submit">
                <i className="uil-search"/>
            </Button>
        </form>

        <div className="flex flex-col gap-3">
            {!rows.length && <div className="text-sm text-gray-400 py-8 text-center">—</div>}
            {rows.map(g =>
                <div key={g.id} className="rounded-lg bg-(--background) shadow-sm p-4">
                    <div className="font-semibold">
                        {g.nickname || g.name}
                        {!!g.nickname && <span className="ml-2 text-xs text-gray-400 font-normal">{g.name}</span>}
                    </div>
                    <div role="radiogroup" className="flex flex-row flex-wrap gap-2 mt-2">
                        {MODES.map(({mode, label}) => {
                            const active = g.wechat_refund_fee_mode === mode
                            return <button key={mode} type="button" role="radio" aria-checked={active}
                                           disabled={busyId === g.id}
                                           onClick={() => setMode(g, mode)}
                                           className={`text-xs px-3 py-1.5 rounded-full border ${active
                                               ? 'bg-gray-900 text-white border-gray-900'
                                               : 'bg-white text-gray-600 border-gray-300'}`}>
                                {lang[label]}
                            </button>
                        })}
                    </div>
                    {/* The sentence the group's organizers are shown. */}
                    <div className="text-xs text-gray-500 mt-2">
                        {refundFeeRuleText(lang, g.wechat_refund_fee_mode, g.wechat_refund_fee_percent)}
                    </div>
                </div>
            )}
        </div>

        {totalPages > 1 &&
            <div className="flex-row-item-center justify-center gap-4 mt-6 text-sm">
                {page > 1
                    ? <a href={href(page - 1)} className="text-blue-500">{lang['Prev']}</a>
                    : <span className="text-gray-300">{lang['Prev']}</span>}
                <span className="text-gray-500">{page} / {totalPages}</span>
                {page < totalPages
                    ? <a href={href(page + 1)} className="text-blue-500">{lang['Next']}</a>
                    : <span className="text-gray-300">{lang['Next']}</span>}
            </div>
        }
    </div>
}
