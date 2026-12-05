'use client'

import {useState} from 'react'
import {Dictionary} from '@/lang'
import {Button} from '@/components/shadcn/Button'
import {Input} from '@/components/shadcn/Input'
import {getAuth} from '@/utils'
import {CLIENT_MODE} from '@/app/config'
import {StripeSetting, createStripeSetting} from '@sola/sdk'

/** What a pasted value is, judged by its prefix alone — before any request. */
export function classifyStripeKey(value: string): 'empty' | 'publishable' | 'webhook_secret' | 'test' | 'live' | 'unknown' {
    const key = value.trim()
    if (!key) return 'empty'
    if (key.startsWith('pk_')) return 'publishable'
    if (key.startsWith('whsec_')) return 'webhook_secret'
    if (/^(sk|rk)_test_/.test(key)) return 'test'
    if (/^(sk|rk)_live_/.test(key)) return 'live'
    return 'unknown'
}

/**
 * Connects a Stripe account by its API key. Used by the payment settings page
 * and, inline, by the ticket form — an organizer adding card payment to a
 * ticket should not have to leave a half-filled event to do it.
 *
 * The three steps say where the key comes from, which is the part people get
 * stuck on. Mistakes that can be told from the key's prefix (a publishable
 * key, a webhook secret) are caught as it is pasted; everything else is
 * Stripe's own answer, shown here rather than in a toast that disappears.
 */
export default function StripeKeyForm({lang, onAdded, onCancel}: {
    lang: Dictionary
    onAdded: (setting: StripeSetting) => void
    onCancel?: () => void
}) {
    const [secretKey, setSecretKey] = useState('')
    const [name, setName] = useState('')
    const [reveal, setReveal] = useState(false)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')

    const kind = classifyStripeKey(secretKey)
    const blocked = kind === 'publishable' || kind === 'webhook_secret'
    const prefixError = kind === 'publishable' ? lang['Publishable key error']
        : kind === 'webhook_secret' ? lang['Stripe webhook secret error']
            : ''

    const handleAdd = async () => {
        if (kind === 'empty' || blocked || busy) return
        const authToken = getAuth()
        if (!authToken) return
        setBusy(true)
        setError('')
        try {
            const setting = await createStripeSetting({
                params: {name: name.trim() || undefined, secretKey: secretKey.trim(), authToken},
                clientMode: CLIENT_MODE
            })
            setSecretKey('')
            setName('')
            onAdded(setting)
        } catch (e: unknown) {
            setError(e instanceof Error ? e.message : lang['Stripe key could not be saved'])
        } finally {
            setBusy(false)
        }
    }

    return <div className="border border-gray-200 rounded-lg p-3">
        <ol className="text-xs text-gray-600 list-decimal pl-4 mb-3 space-y-1">
            <li>
                {lang['Stripe step open']}{' '}
                <a href="https://dashboard.stripe.com/apikeys" target="_blank" rel="noopener noreferrer"
                   className="text-blue-600 underline whitespace-nowrap">dashboard.stripe.com/apikeys</a>
            </li>
            <li>{lang['Stripe step create']}</li>
            <li>{lang['Stripe step paste']}</li>
        </ol>

        <div className="text-sm mb-1">{lang['Secret Key']}</div>
        <Input inputSize={'md'} className="w-full" value={secretKey}
               type={reveal ? 'text' : 'password'}
               autoComplete="off" spellCheck={false}
               placeholder="rk_live_… / sk_live_…"
               onChange={e => {
                   setSecretKey(e.target.value)
                   setError('')
               }}
               onKeyDown={e => { if (e.key === 'Enter') void handleAdd() }}
               endAdornment={<i onClick={() => setReveal(!reveal)}
                                className={`${reveal ? 'uil-eye-slash' : 'uil-eye'} text-lg cursor-pointer text-gray-500`}/>}/>
        {!!prefixError && <div className="err-msg text-red-500 text-xs mt-1">{prefixError}</div>}
        {kind === 'test' && <div className="text-amber-700 text-xs mt-1">{lang['Stripe test key notice']}</div>}
        {kind === 'unknown' && <div className="text-gray-500 text-xs mt-1">{lang['Secret key hint']}</div>}
        {!!error && <div className="err-msg text-red-500 text-xs mt-1" role="alert">{error}</div>}

        <div className="text-sm mt-3 mb-1">{lang['Key Name']} <span className="text-gray-400">({lang['Optional']})</span></div>
        <Input inputSize={'md'} className="w-full" value={name} maxLength={60}
               placeholder={lang['Stripe key name placeholder']}
               onChange={e => setName(e.target.value)}/>

        <div className="flex-row-item-center mt-3">
            <Button variant={'primary'} size={'sm'} disabled={busy || kind === 'empty' || blocked} onClick={handleAdd}>
                {busy ? lang['Stripe verifying key'] : lang['Stripe verify and save']}
            </Button>
            {!!onCancel &&
                <Button variant={'secondary'} size={'sm'} className="ml-2" disabled={busy} onClick={onCancel}>
                    {lang['Cancel']}
                </Button>}
        </div>
        <div className="text-xs text-gray-400 mt-2">{lang['Stripe key privacy']}</div>
    </div>
}
