'use client'

import {useState, type FormEvent} from 'react'
import {
    configureGroupPassTracks, lookupGroupPassTrackItems, updateGroupPassTracks,
    type GroupPassTrackItem, type Ticket, type Track
} from '@sola/sdk'
import {Button} from '@/components/shadcn/Button'
import {CLIENT_MODE} from '@/app/config'
import {getAuth} from '@/utils'
import type {Dictionary} from '@/lang'
import {fill} from '@/lang'

type Recipient = {email: string, passes: GroupPassTrackItem[]}

export default function ManagePrivateTrackPasses({groupId, tracks, tickets, lang}: {
    groupId: string
    tracks: Track[]
    tickets: Ticket[]
    lang: Dictionary
}) {
    const [ticketId, setTicketId] = useState('')
    const [defaults, setDefaults] = useState<string[]>([])
    const [savedDefaults, setSavedDefaults] = useState<Record<string, {private_track_ids: string[], status: string}>>({})
    const [importOnly, setImportOnly] = useState(false)
    const [trackId, setTrackId] = useState(tracks[0]?.id ?? '')
    const [emails, setEmails] = useState('')
    const [recipients, setRecipients] = useState<Recipient[]>([])
    const [selected, setSelected] = useState<string[]>([])
    const [busy, setBusy] = useState(false)
    const [feedback, setFeedback] = useState<{text: string, error?: boolean}>()

    function toggle(ids: string[], id: string) {
        return ids.includes(id) ? ids.filter(value => value !== id) : [...ids, id]
    }

    async function perform(action: (authToken: string) => Promise<void>) {
        const authToken = getAuth()
        if (!authToken || busy) return
        setBusy(true)
        setFeedback(undefined)
        try {
            await action(authToken)
        } catch (error) {
            setFeedback({text: error instanceof Error ? error.message : lang['Could not update private track access'], error: true})
        } finally {
            setBusy(false)
        }
    }

    async function lookup(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        const addresses = [...new Set(emails.toLowerCase().split(/[\s,;]+/).filter(Boolean))]
        setRecipients([])
        setSelected([])
        await perform(async authToken => {
            const result = await lookupGroupPassTrackItems({params: {groupId, authToken, emails: addresses}, clientMode: CLIENT_MODE})
            setRecipients(result.recipients)
        })
    }

    async function update(operation: 'grant' | 'revoke') {
        await perform(async authToken => {
            const result = await updateGroupPassTracks({
                params: {groupId, authToken, trackId, ticketItemIds: selected, operation}, clientMode: CLIENT_MODE
            })
            const updated = new Map(result.passes.map(pass => [pass.ticket_item_id, pass]))
            setRecipients(rows => rows.map(row => ({
                ...row, passes: row.passes.map(pass => updated.get(pass.ticket_item_id) ?? pass)
            })))
            setSelected([])
            setFeedback({text: fill(lang['Updated {count} passes'], {count: String(result.passes.filter(pass => pass.changed).length)})})
        })
    }

    async function saveDefaults(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        await perform(async authToken => {
            const result = await configureGroupPassTracks({
                params: {groupId, authToken, ticketId, privateTrackIds: defaults, importOnly: importOnly ? true : undefined}, clientMode: CLIENT_MODE
            })
            setDefaults(result.private_track_ids)
            setSavedDefaults(previous => ({...previous, [ticketId]: result}))
            setFeedback({text: lang['Pass type updated']})
        })
    }

    const foundIds = recipients.flatMap(row => row.passes.map(pass => pass.ticket_item_id))
    const selectClass = 'mt-1 w-full rounded-md border border-gray-300 bg-white p-2'
    const currentTicket = savedDefaults[ticketId] ?? tickets.find(ticket => ticket.id === ticketId)
    const alreadyImportOnly = currentTicket?.status === 'hidden' || currentTicket?.status === 'nosale'

    return <details className="mt-4 rounded-lg border border-gray-200 p-4 text-sm">
        <summary className="cursor-pointer font-semibold">{lang['Manage private track access']}</summary>
        <div className="mt-4 space-y-5">
            <form onSubmit={saveDefaults} className="space-y-2">
                <fieldset disabled={busy} className="space-y-2">
                    <legend className="font-semibold">{lang['Configure a group pass type']}</legend>
                    <p className="text-xs text-gray-600">{lang['New passes of this type grant access only to the selected private tracks. Existing pass grants are managed below.']}</p>
                    <label className="block">{lang['Pass type']}
                        <select className={selectClass} value={ticketId} onChange={event => {
                            const id = event.target.value
                            setTicketId(id)
                            setDefaults((savedDefaults[id] ?? tickets.find(ticket => ticket.id === id))?.private_track_ids ?? [])
                            setImportOnly(false)
                        }}>
                            <option value="">{lang['Select a pass type']}</option>
                            {tickets.map(ticket => <option key={ticket.id} value={ticket.id}>{ticket.title || ticket.id}</option>)}
                        </select>
                    </label>
                    {ticketId && tracks.map(track => <label key={track.id} className="flex items-center gap-2">
                        <input type="checkbox" checked={defaults.includes(track.id)}
                            onChange={() => setDefaults(toggle(defaults, track.id))} />
                        {track.title}
                    </label>)}
                    {ticketId && <label className="flex items-center gap-2">
                        <input type="checkbox" checked={alreadyImportOnly || importOnly}
                            disabled={alreadyImportOnly || currentTicket?.status === 'inactive'}
                            onChange={event => setImportOnly(event.target.checked)} />
                        {lang['Administrator import only']}
                    </label>}
                    <Button type="submit" disabled={!ticketId || busy}>{lang['Save pass type']}</Button>
                </fieldset>
            </form>

            {tracks.length > 0 && <form onSubmit={lookup} className="space-y-2 border-t border-gray-200 pt-4">
                <fieldset disabled={busy} className="space-y-2">
                    <legend className="font-semibold">{lang['Update existing passes']}</legend>
                    <label className="block">{lang['Event Track']}
                        <select className={selectClass} value={trackId} onChange={event => {
                            setTrackId(event.target.value)
                            setSelected([])
                        }}>
                            {tracks.map(track => <option key={track.id} value={track.id}>{track.title}</option>)}
                        </select>
                    </label>
                    <label className="block">{lang['Recipient emails for passes']}
                        <textarea className={selectClass} rows={3} placeholder="buyer@example.com" value={emails}
                            onChange={event => {
                                setEmails(event.target.value)
                                setRecipients([])
                                setSelected([])
                            }} />
                    </label>
                    <Button type="submit" disabled={!emails.trim() || busy}>{lang['Find passes']}</Button>
                </fieldset>
            </form>}
            {recipients.length > 0 && <fieldset disabled={busy} className="space-y-3">
                <legend className="font-semibold">{lang['Select specific passes']}</legend>
                {foundIds.length > 0 && foundIds.length <= 100 && <label className="flex items-center gap-2">
                    <input type="checkbox" checked={selected.length === foundIds.length}
                        onChange={event => setSelected(event.target.checked ? foundIds : [])} />
                    {lang['Select all passes']}
                </label>}
                {recipients.map(({email, passes}) => <div key={email} className="break-all">
                    <div className="font-medium">{email}</div>
                    {passes.length === 0 && <div className="text-xs text-gray-600">{lang['No active group passes']}</div>}
                    {passes.map(pass => <label key={pass.ticket_item_id} className="flex items-start gap-2 py-1">
                        <input type="checkbox" className="mt-1" checked={selected.includes(pass.ticket_item_id)}
                            onChange={() => setSelected(toggle(selected, pass.ticket_item_id))} />
                        <span>{pass.title || pass.ticket_id}
                            <span className="block text-xs text-gray-600">
                                {pass.ticket_item_id} · {pass.private_track_ids.includes(trackId) ? lang['Access granted'] : lang['No access grant']}
                            </span>
                        </span>
                    </label>)}
                </div>)}
                <div className="flex flex-wrap gap-2">
                    <Button type="button" disabled={!selected.length || selected.length > 100 || busy} onClick={() => update('grant')}>{lang['Grant access']}</Button>
                    <Button type="button" variant="outline" disabled={!selected.length || selected.length > 100 || busy} onClick={() => update('revoke')}>{lang['Revoke access']}</Button>
                </div>
                {selected.length > 100 && <p className="text-red-600">{lang['Select up to 100 passes at a time']}</p>}
            </fieldset>}
            <p aria-live="polite" className={feedback?.error ? 'text-red-600' : 'text-gray-700'}>{feedback?.text}</p>
        </div>
    </details>
}
