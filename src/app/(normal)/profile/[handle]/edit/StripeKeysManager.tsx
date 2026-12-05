'use client'

import {Dictionary} from '@/lang'
import {Button} from '@/components/shadcn/Button'
import {Input} from '@/components/shadcn/Input'
import {useToast} from '@/components/shadcn/Toast/use-toast'
import useConfirmDialog from '@/hooks/useConfirmDialog'
import {useEffect, useState} from 'react'
import {getAuth} from '@/utils'
import {CLIENT_MODE} from '@/app/config'
import {
    StripeSetting,
    getStripeSettings,
    removeStripeSetting,
    retryStripeWebhook,
    updateStripeSetting
} from '@sola/sdk'
import StripeKeyForm from '@/components/client/StripeKeyForm'

/**
 * The user's Stripe API keys (multiple keys per user; PAYMENTS_PLAN decision
 * #14). The backend only ever returns the masked tail — the full key exists
 * client-side solely in the add form.
 *
 * Each key says what state it is in and what, if anything, the organizer
 * should do about it: a test key takes no real money, a key without its
 * webhook confirms tickets late (and can be retried), and a key that ticket
 * prices still charge to says so before it is removed.
 */
export default function StripeKeysManager({lang}: { lang: Dictionary }) {
    const {toast} = useToast()
    const {showConfirmDialog} = useConfirmDialog()
    const [settings, setSettings] = useState<StripeSetting[]>([])
    const [loaded, setLoaded] = useState(false)
    const [loadFailed, setLoadFailed] = useState(false)
    const [showForm, setShowForm] = useState(false)
    const [renaming, setRenaming] = useState<{id: string, name: string} | null>(null)
    const [busyId, setBusyId] = useState<string | null>(null)

    const load = async () => {
        const authToken = getAuth()
        if (!authToken) return
        try {
            setSettings(await getStripeSettings({params: {authToken}, clientMode: CLIENT_MODE}))
            setLoadFailed(false)
        } catch (e) {
            // Backend without STRIPE_ENABLED 404s — say the list could not be
            // read rather than showing "no keys", which invites adding one.
            console.error(e)
            setLoadFailed(true)
        } finally {
            setLoaded(true)
        }
    }

    useEffect(() => {
        load()
    }, [])

    const fail = (e: unknown, fallback: string) => toast({
        description: e instanceof Error ? e.message : fallback,
        variant: 'destructive'
    })

    const remove = async (setting: StripeSetting) => {
        const authToken = getAuth()
        if (!authToken) return
        setBusyId(setting.id)
        try {
            await removeStripeSetting({params: {settingId: setting.id, authToken}, clientMode: CLIENT_MODE})
            await load()
        } catch (e: unknown) {
            fail(e, lang['Stripe key could not be removed'])
        } finally {
            setBusyId(null)
        }
    }

    const handleRemove = (setting: StripeSetting) => showConfirmDialog({
        lang,
        type: 'danger',
        title: `${lang['Remove Key']}: ${setting.name} ${setting.masked_key}`,
        content: setting.tickets_count
            ? lang['Stripe remove key in use'].replace('{count}', String(setting.tickets_count))
            : lang['Stripe remove key unused'],
        onConfig: () => remove(setting)
    })

    const handleRename = async () => {
        if (!renaming || !renaming.name.trim()) return
        const authToken = getAuth()
        if (!authToken) return
        setBusyId(renaming.id)
        try {
            await updateStripeSetting({
                params: {settingId: renaming.id, name: renaming.name.trim(), authToken},
                clientMode: CLIENT_MODE
            })
            setRenaming(null)
            await load()
        } catch (e: unknown) {
            fail(e, lang['Stripe key could not be saved'])
        } finally {
            setBusyId(null)
        }
    }

    const handleRetryWebhook = async (setting: StripeSetting) => {
        const authToken = getAuth()
        if (!authToken) return
        setBusyId(setting.id)
        try {
            await retryStripeWebhook({params: {settingId: setting.id, authToken}, clientMode: CLIENT_MODE})
            toast({description: lang['Stripe instant confirmation on'], variant: 'success'})
            await load()
        } catch (e: unknown) {
            fail(e, lang['Stripe key could not be saved'])
        } finally {
            setBusyId(null)
        }
    }

    if (!loaded) return null

    return <div>
        <div className="text-xs text-gray-500 mb-3">{lang['Stripe keys intro']}</div>

        {loadFailed && <div className="text-xs text-red-500 mb-3">{lang['Failed to load']}</div>}

        {settings.map(s => (
            <div key={s.id} className="border border-gray-200 rounded-lg p-3 mb-2">
                <div className="flex-row-item-center justify-between">
                    <div className="min-w-0">
                        {renaming?.id === s.id
                            ? <div className="flex-row-item-center">
                                <Input inputSize={'md'} value={renaming.name} maxLength={60} autoFocus
                                       onChange={e => setRenaming({id: s.id, name: e.target.value})}
                                       onKeyDown={e => { if (e.key === 'Enter') void handleRename() }}/>
                                <Button variant={'primary'} size={'xs'} className="ml-2" disabled={busyId === s.id}
                                        onClick={handleRename}>{lang['Save']}</Button>
                                <Button variant={'secondary'} size={'xs'} className="ml-1"
                                        onClick={() => setRenaming(null)}>{lang['Cancel']}</Button>
                            </div>
                            : <div className="flex flex-row flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold">
                                <span className="truncate">{s.name}</span>
                                <span className="text-gray-400 font-normal">{s.masked_key}</span>
                                {s.mode === 'test' &&
                                    <span className="text-xs px-1.5 py-0.5 rounded-sm bg-amber-100 text-amber-700">{lang['TEST MODE']}</span>}
                                {s.status === 'invalid' &&
                                    <span className="text-xs px-1.5 py-0.5 rounded-sm bg-red-100 text-red-700">{lang['Stripe key invalid']}</span>}
                            </div>
                        }
                        <div className="text-xs text-gray-400 mt-1">
                            {!!s.account_id && <span className="mr-2">{s.account_id}</span>}
                            {s.tickets_count !== undefined &&
                                <span>{lang['Stripe key tickets count'].replace('{count}', String(s.tickets_count))}</span>}
                        </div>
                    </div>
                    {renaming?.id !== s.id &&
                        <div className="flex-row-item-center shrink-0">
                            <Button variant={'ghost'} size={'sm'} aria-label={lang['Rename']}
                                    onClick={() => setRenaming({id: s.id, name: s.name})}>
                                <i className="uil-pen text-lg"/>
                            </Button>
                            <Button variant={'ghost'} size={'sm'} aria-label={lang['Remove Key']} disabled={busyId === s.id}
                                    onClick={() => handleRemove(s)}>
                                <i className="uil-trash-alt text-lg"/>
                            </Button>
                        </div>
                    }
                </div>

                {s.mode === 'test' &&
                    <div className="text-xs text-amber-700 mt-2">{lang['Stripe test key notice']}</div>}

                {s.delayed_confirmation &&
                    <div className="text-xs text-gray-600 bg-gray-50 rounded-sm p-2 mt-2">
                        <div className="font-semibold">{lang['Delayed confirmation']}</div>
                        <div className="mt-0.5">{lang['Stripe delayed confirmation help']}</div>
                        <Button variant={'secondary'} size={'xs'} className="mt-2" disabled={busyId === s.id}
                                onClick={() => handleRetryWebhook(s)}>
                            {lang['Stripe retry webhook']}
                        </Button>
                    </div>
                }
            </div>
        ))}

        {showForm || (!settings.length && !loadFailed)
            ? <StripeKeyForm lang={lang}
                             onCancel={settings.length ? () => setShowForm(false) : undefined}
                             onAdded={setting => {
                                 setShowForm(false)
                                 toast({
                                     description: setting.mode === 'test' ? lang['Stripe test key added'] : lang['Stripe key added'],
                                     variant: 'success'
                                 })
                                 void load()
                             }}/>
            : !loadFailed && <Button variant={'secondary'} size={'sm'} onClick={() => setShowForm(true)}>
                <i className="uil-plus mr-1"/>{lang['Stripe add another key']}
            </Button>
        }
    </div>
}
