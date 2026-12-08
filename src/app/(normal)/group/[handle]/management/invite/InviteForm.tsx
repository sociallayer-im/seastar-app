'use client'

import {Dictionary, fill} from "@/lang"
import {Button} from "@/components/shadcn/Button"
import {useEffect, useRef, useState} from "react"
import ProfileInput from "@/components/client/ProfileInput"
import {Textarea} from "@/components/shadcn/Textarea"
import {Group, Profile, sendInvite, sendCodeInvite, type InviteRecipientResult, SolaApiError} from '@sola/sdk'
import Avatar from '@/components/Avatar'
import {displayProfileName, getAuth} from '@/utils'
import DropdownMenu from '@/components/client/DropdownMenu'
import {Input} from '@/components/shadcn/Input'
import resolveLocalCsvFile, {isInviteEmail, parseInviteCsv, type CsvInviteIssue} from '@/utils/resolveLocalCsvFile'
import useModal from '@/components/client/Modal/useModal'
import {CLIENT_MODE} from '@/app/config'
import Radio from '@/components/client/Radio'
import {useRouter} from 'next/navigation'


export interface InviteFormProps {
    group: Group
    lang: Dictionary
}

type RoleOpt = { label: string, value: string }


export default function InviteForm({lang, group}: InviteFormProps) {
    const router = useRouter()
    const [receivers, setReceivers] = useState<Profile[]>([])
    const [reason, setReason] = useState('')
    const [role, setRole] = useState('member')
    const [error, setError] = useState('')
    const [importReport, setImportReport] = useState<{count: number; issues: CsvInviteIssue[]}>()
    const [results, setResults] = useState<InviteRecipientResult[]>([])
    const [sending, setSending] = useState(false)
    const csvInput = useRef<HTMLInputElement>(null)
    const [isCodeInvite, setIsCodeInvite] = useState(false)
    const {showLoading, closeModal} = useModal()

    // soon roles: owner | manager | member — "issuer" was retired in the
    // admin→manager migration and the backend rejects it (422).
    const roleOptions: RoleOpt[] = [
        {label: lang['Member'], value: 'member'},
        {label: lang['Manager'], value: 'manager'},
    ]

    useEffect(() => {
        const roleLabel = roleOptions.find(r => r.value === role)!.label
        setReason(lang['Invite you to become [1] [2]']
            .replace('[1]', displayProfileName(group))
            .replace('[2]', roleLabel))
    }, [role])

    useEffect(() => {
        setError('')
    }, [isCodeInvite])

    const handleImportCsv = async (file: File) => {
        setError('')
        setImportReport(undefined)
        try {
            const text = await resolveLocalCsvFile(file)
            const {receivers: addresses, issues} = parseInviteCsv(text, receivers.map(receiver => receiver.name || receiver.nickname || ''))
            setImportReport({count: addresses.length, issues})
            setReceivers([...receivers, ...addresses.map(address => ({
                nickname: address, id: '', name: '', image_url: ''
            } as Profile))])
        } catch (e: unknown) {
            setError(e instanceof Error && e.message === 'encoding'
                ? lang['Save the file as CSV UTF-8 and import again.']
                : lang['Choose a .csv file.'])
        }
    }

    const handleDownloadCsv = () => {
        const a = document.createElement('a')
        a.href = '/files/invite_temp.csv'
        a.download = 'invite_temp.csv'
        a.click()
        // window.open('/files/invite_temp.csv', '_blank')
    }

    const handleSendCodeInvite = async () => {
        const authToken = getAuth()
        if (!authToken) {
            setError(lang['Sign in before sending invitations.'])
            return
        }
        const newInvite = await sendCodeInvite({
            params: {
                groupId: group.id,
                role,
                message: reason,
                authToken
            },
            clientMode: CLIENT_MODE
        })
        router.push(`/group/${group.name}/management/invite/success?role=${role}&id=${newInvite.id}`)
    }

    const handleSendAccountInvite = async () => {
        if (!receivers.length) {
            setError(lang['Add at least one recipient.'])
            return
        }

        const authToken = getAuth()
        if (!authToken) {
            setError(lang['Sign in before sending invitations.'])
            return
        }
        const handles = [...new Set(receivers.map(receiver => {
            const address = (receiver.name || receiver.nickname || '').trim()
            return address.includes('@') ? address.toLowerCase() : address
        }).filter(Boolean))]
        const invalidEmails = handles.filter(address => address.includes('@') && !isInviteEmail(address))
        if (invalidEmails.length) {
            setError(lang['Correct the invalid email addresses before sending: '] + invalidEmails.join(', '))
            return
        }
        const outcomes = await sendInvite({
            params: {groupId: group.id, receivers: handles, role, message: reason, authToken},
            clientMode: CLIENT_MODE
        })
        // Older servers report already-existing memberships as per-recipient errors.
        const normalized = outcomes.map(result => result.result === 'error' && result.message === 'membership exists'
            ? {...result, result: 'already_member' as const}
            : result)
        setResults(normalized)
        const failed = new Set(normalized.filter(result => result.result === 'error').map(result => result.address))
        setReceivers(receivers.filter(receiver => {
            const address = (receiver.name || receiver.nickname || '').trim()
            return failed.has(address) || (address.includes('@') && failed.has(address.toLowerCase()))
        }))
    }

    const handleSend = async () => {
        setSending(true)
        setError('')
        const loading = showLoading()
        try {
            if (isCodeInvite) {
                await handleSendCodeInvite()
            } else {
                await handleSendAccountInvite()
            }
        } catch (e: unknown) {
            if (e instanceof SolaApiError && e.status === 401) {
                setError(lang['Your login expired. Sign in and try again.'])
            } else if (e instanceof SolaApiError && e.status === 403) {
                setError(lang['This account cannot invite members to this group.'])
            } else {
                setError(lang['Could not confirm the result. Check the member and invitation lists before retrying.'])
            }
        } finally {
            closeModal(loading)
            setSending(false)
        }
    }

    const importMessages = {
        format: lang['CSV columns or quotation marks are inconsistent. Use one email per row or an email column header.'],
        email: lang['Invalid email'],
        duplicate: lang['Duplicate address skipped.'],
        empty: lang['Email cell is empty.'],
    }
    const labels: Record<InviteRecipientResult['result'], string> = {
        added: lang['Joined'],
        invited: lang['Email queued'],
        already_member: lang['Already a member'],
        already_invited: lang['Invitation already pending'],
        role_updated: lang['Role updated'],
        error: lang['Needs attention'],
    }
    const resultMessage = (message?: string) => {
        if (message === 'invalid email address') return importMessages.email
        if (message === 'invalid receiver') return lang['Account or email could not be recognized.']
        return message || lang['Try again after checking this recipient.']
    }

    return <div className="min-h-[calc(100svh-48px)] w-full">
        <div className="page-width-sm min-h-[calc(100svh-48px)] px-3 pb-12! pt-0">
            <div className="py-6 font-semibold text-center text-xl">{lang['Invite Member']}</div>

            <div className="flex flex-col mx-auto">
                <div className="mb-8 rounded-lg h-[200px] bg-secondary flex flex-col justify-center items-center">
                    <Avatar profile={group} size={96} className="mb-2 border-2 border-white shadow-sm"/>
                    <div className="font-semibold">{displayProfileName(group)} <i className="capitalize">{role}</i>
                    </div>
                </div>
            </div>

            <div className="mb-8">
                <div className="font-semibold mb-1">{lang['Role']}</div>
                <DropdownMenu
                    options={roleOptions}
                    value={[roleOptions.find(r => r.value === role)!] as RoleOpt[]}
                    renderOption={opt => opt.label}
                    onSelect={opt => {
                        setRole(opt[0].value)
                    }}
                    valueKey="value">
                    <Input
                        className="w-full"
                        readOnly
                        value={roleOptions.find(r => r.value === role)!.label}
                        endAdornment={<i className="uil-angle-down text-xl"/>}
                    />
                </DropdownMenu>
            </div>

            <div className="mb-8">
                <div className="font-semibold mb-1">{lang['Invite Message (Optional)']}</div>
                <Textarea value={reason}
                          placeholder={lang['Reason (optional)']}
                          onChange={e => setReason(e.target.value)}/>
            </div>

            <div className="flex flex-col mx-auto mb-8 rounded-lg">
                <div className={`${!isCodeInvite ? 'border' : ''} p-3 rounded-lg`}>
                    <div className="flex-row-item-center justify-between">
                        <div className="font-semibold">{lang['Receivers']}</div>
                        <Radio checked={!isCodeInvite} className="mr-1"
                               onChange={() => setIsCodeInvite(false)} />
                    </div>
                    <div className="max-h-0 overflow-auto mt-3"
                         style={!isCodeInvite ? {maxHeight: 'initial'} : undefined}>
                        <div
                            className="text-sm mb-1">{lang['Input the username or email of the people can receive the invite.']}</div>
                        <Button
                            onClick={handleDownloadCsv}
                            size="xs" variant="secondary" className="text-xs mr-2 mb-2">
                            <i className="uil-import"/>
                            {lang['Download CSV Template']}
                        </Button>
                        <Button size="xs" variant="secondary"
                                disabled={sending}
                                onClick={() => csvInput.current?.click()}
                                className="text-xs mb-2">
                            <i className="uil-upload"/>
                            {lang['Import From CSV File']}
                        </Button>

                        <input ref={csvInput} type="file" accept=".csv,text/csv" hidden onChange={event => {
                            const file = event.currentTarget.files?.[0]
                            event.currentTarget.value = ''
                            if (file) void handleImportCsv(file)
                        }}/>
                        {importReport && <div className="my-3 space-y-2 text-sm" aria-live="polite">
                            <p>{fill(lang["Added {count} email addresses. Skipped {skipped} rows."], {count: importReport.count, skipped: importReport.issues.length})}</p>
                            {!!importReport.issues.length && <ul className="max-h-44 space-y-1 overflow-auto rounded-md bg-secondary p-3">
                                {importReport.issues.map(({row, reason}) => <li key={row}>{fill(lang["Row {row}"], {row})} · {importMessages[reason]}</li>)}
                            </ul>}
                        </div>}
                        <ProfileInput
                            lang={lang}
                            value={receivers}
                            onChange={setReceivers}
                        />
                    </div>
                </div>

                <div className={`${isCodeInvite ? 'border' : ''} p-3 rounded-lg`}>
                    <div className="flex-row-item-center justify-between">
                        <div className="font-semibold">{lang['Create Invite Link']}</div>
                        <Radio checked={isCodeInvite} className="mr-1"
                               onChange={() => {setIsCodeInvite(true)}} />
                    </div>
                    <div className="max-h-0 overflow-auto mt-3"
                         style={isCodeInvite ? {maxHeight: 'initial'} : undefined}>
                        <div className="text-sm text-gray-500">
                            {lang['Users join the group via a link']}
                        </div>
                    </div>
                </div>

                {error && <p role="alert" className="my-3 text-sm text-red-700">{error}</p>}
                {!isCodeInvite && !!results.length && <section className="my-3 space-y-2 text-sm" aria-live="polite">
                    <h2 className="font-semibold">{lang['Invitation results']}</h2>
                    <p>{Object.entries(labels).flatMap(([kind, label]) => {
                        const count = results.filter(result => result.result === kind).length
                        return count ? [`${label} ${count}`] : []
                    }).join(' · ')}</p>
                    {results.some(result => result.result === 'invited') && <p className="text-gray-600">
                        {lang['Email delivery runs in the background. Recipients without an account need to accept after signing in.']}
                    </p>}
                    <ul className="max-h-56 space-y-1 overflow-auto rounded-md bg-secondary p-3">
                        {results.map((result, index) => <li key={index} className="wrap-break-word">
                            {result.address} · {labels[result.result]}{result.result === 'error' && ` · ${resultMessage(result.message)}`}
                        </li>)}
                    </ul>
                </section>}
            </div>

            <div className="grid grid-cols-2 gap-2 mt-4 mx-auto rounded-lg">
                <Button variant="secondary"
                        onClick={() => {
                            history.go(-1)
                        }}>
                    {lang['Cancel']}
                </Button>
                <Button variant="special"
                        disabled={sending || (!isCodeInvite && !receivers.length)}
                        onClick={handleSend}>
                    {lang['Send Invite']}
                </Button>
            </div>
        </div>
    </div>
}