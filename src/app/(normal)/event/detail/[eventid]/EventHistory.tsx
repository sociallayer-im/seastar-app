'use client'

import {useEffect, useState} from 'react'
import {request} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import {Dictionary} from '@/lang'
import {getAuth} from '@/utils'

interface Entry {
    id: number
    action: string
    source: string
    actor_name?: string
    actor_id?: string
    subject_id: string
    ticket_id?: string
    order_id?: string
    operation_id: string
    created_at: string
    before_values: Record<string, unknown>
    after_values: Record<string, unknown>
}

function describe(entry: Entry, lang: Dictionary) {
    if (entry.after_values.pricing_mode === 'free' && entry.action === 'pricing.became_free') return lang['Switched to free admission']
    const labels: Record<string,string> = {
        'events.insert': lang['Event created'], 'events.update': lang['Event updated'], 'events.delete': lang['Event deleted'],
        'participants.insert': lang['Registration created'], 'participants.update': lang['Registration updated'],
        'tickets.insert': lang['Ticket created'], 'tickets.update': lang['Ticket updated'], 'tickets.delete': lang['Ticket deleted'],
        'payment_methods.insert': lang['Payment method added'], 'payment_methods.update': lang['Payment method updated'],
        'payment_methods.delete': lang['Payment method removed'], 'stripe_settings.update': lang['Stripe configuration changed'],
        'wechat_pay_settings.update': lang['WeChat Pay configuration changed'], 'history.started': lang['History tracking started'],
        'pricing.baseline': lang['Pricing at start of tracking'], 'callback_processed': lang['Payment notification processed'],
        'callback_redelivered': lang['Repeated payment notification'], 'order_placed': lang['Order placed'],
        'checkout_session_created': lang['Payment started'], 'prepay_created': lang['Payment started'],
        'payment_retried': lang['Payment retried']
    }
    return labels[entry.action] || entry.action.replace(/[._]/g, ' ')
}

export default function EventHistory({eventId, lang, allowedCategories}: {eventId: string, lang: Dictionary, allowedCategories: string[]}) {
    const [category, setCategory] = useState('')
    const [filters, setFilters] = useState<Record<string,string>>({})
    const categories = {
        event: lang['Event settings'], registration: lang['Registration history'],
        ticket: lang['Ticket settings'], pricing: lang['Pricing changes'],
        order: lang['Order history'], payment: lang['Payment history']
    }
    const filterLabels = {actor_id: lang['Actor ID'],
        ...(allowedCategories.includes('order') ? {ticket_id: lang['Ticket ID'], order_id: lang['Order ID']} : {}),
        from: lang['History from'], until: lang['History until']}
    return <section className="py-4">
        <select aria-label={lang['Activity history']} value={category} onChange={e => setCategory(e.target.value)}>
            <option value="">{lang['All operations']}</option>
            {Object.entries(categories).filter(([key]) => allowedCategories.includes(key)).map(([key,label]) =>
                <option key={key} value={key}>{label}</option>)}
        </select>
        <details className="my-3"><summary>{lang['History filters']}</summary>
            <form className="flex flex-wrap items-end gap-2 py-2" onSubmit={e => {
                e.preventDefault()
                const data = new FormData(e.currentTarget)
                const result: Record<string,string> = {}
                data.forEach((value,key) => {
                    const text = String(value).trim()
                    if (text) result[key] = ['from','until'].includes(key) ? new Date(text).toISOString() : text
                })
                setFilters(result)
            }}>
                {Object.entries(filterLabels).map(([key,label]) =>
                    <label key={key} className="grid text-sm">{label}
                        <input className="border rounded p-1" name={key} type={['from','until'].includes(key) ? 'datetime-local' : 'text'}/>
                    </label>)}
                <button type="submit">{lang['Apply filters']}</button>
            </form>
        </details>
        <HistoryPage key={eventId + category + JSON.stringify(filters)} {...{eventId, category, lang, filters}}/>
    </section>
}

function HistoryPage({eventId, category, lang, filters}: {eventId: string, category: string, lang: Dictionary, filters: Record<string,string>}) {
    const [rows, setRows] = useState<Entry[]>([])
    const [cursor, setCursor] = useState('')
    const [next, setNext] = useState<string | null>(null)
    const [busy, setBusy] = useState(true)
    const [error, setError] = useState('')
    const [retry, setRetry] = useState(0)
    useEffect(() => {
        let active = true
        setBusy(true)
        setError('')
        request<{data: Entry[], next_cursor: string | null}>(`/events/${eventId}/activities`, {
            authToken: getAuth() || undefined, clientMode: CLIENT_MODE, noCache: true,
            params: {...filters, category, before: cursor}
        }).then(page => {
            if (!active) return
            setRows(prev => cursor ? [...prev, ...page.data] : page.data)
            setNext(page.next_cursor)
        }).catch(err => { if (active) setError(String(err.message || err)) })
            .finally(() => { if (active) setBusy(false) })
        return () => { active = false }
    }, [eventId, category, cursor, retry, filters])
    return <div aria-busy={busy}>
        {rows.map(row => <details key={row.id} className="border-b py-3 text-sm">
            <summary className="cursor-pointer">
                {describe(row, lang)} · {row.actor_name || row.actor_id || row.source} · {new Date(row.created_at).toLocaleString()}
            </summary>
            <div className="mt-2 break-all">{row.subject_id} · {row.source}
                {row.actor_id && <> · {lang['Actor ID']} {row.actor_id}</>}
                {row.ticket_id && <> · {lang['Ticket ID']} {row.ticket_id}</>}
                {row.order_id && <> · {lang['Order ID']} {row.order_id}</>}
            </div>
            <dl aria-label={lang['Recorded changes']}>
                {Array.from(new Set([...Object.keys(row.before_values), ...Object.keys(row.after_values)])).map(k =>
                    <div key={k} className="flex flex-wrap gap-2"><dt>{k}</dt>
                        <dd className="break-all">{JSON.stringify(row.before_values[k]) ?? '—'} → {JSON.stringify(row.after_values[k]) ?? '—'}</dd>
                    </div>)}
            </dl>
        </details>)}
        {busy && <p role="status">…</p>}
        {error && <button onClick={() => setRetry(n => n + 1)}>{error} ↻</button>}
        {!busy && !error && !rows.length && <p>{lang['No recorded operations']}</p>}
        {!busy && !error && next && <button onClick={() => setCursor(next)}>{lang['Earlier operations']}</button>}
    </div>
}
