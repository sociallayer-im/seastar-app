'use client'

import { acceptInvite, InviteDetail, rejectInvite, acceptCodeInvite, GroupTicket } from '@sola/sdk'
import { Dictionary } from '@/lang'
import Avatar from '@/components/Avatar'
import { displayProfileName, getAuth } from '@/utils'
import DisplayDateTime from '@/components/client/DisplayDateTime'
import { Button } from '@/components/shadcn/Button'
import useModal from '@/components/client/Modal/useModal'
import { useState } from 'react'
import { CLIENT_MODE } from '@/app/config'
import { useToast } from '@/components/shadcn/Toast/use-toast'
import {useRouter} from 'next/navigation'

export interface DialogInviteDetailProps {
    inviteDetail: InviteDetail
    isManager?: boolean
    lang: Dictionary
    close?: () => void
    code?: string | null
}

function TicketInfo({ ticket }: { ticket: GroupTicket }) {
    const formatDate = (d: string) => new Date(d).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })

    let validity: string | null = null
    if (ticket.start_date && ticket.end_date) {
        validity = `${formatDate(ticket.start_date)} – ${formatDate(ticket.end_date)}`
    } else if (ticket.days_allowed && ticket.days_allowed.length > 0) {
        validity = ticket.days_allowed.map(formatDate).join(', ')
    }

    return <div className="mt-3 pt-3 border-t border-gray-200">
        <div className="font-semibold mb-1">Group Pass</div>
        <div className="text-sm mb-1">{ticket.title}</div>
        {validity && <div className="text-xs text-gray-500">Valid: {validity}</div>}
    </div>
}

export default function DialogInviteDetail({ inviteDetail, isManager, lang, close, code }: DialogInviteDetailProps) {
    const router = useRouter()
    const { showLoading, closeModal } = useModal()
    const [error, setError] = useState('')
    const [accepting, setAccepting] = useState(false)
    const accepted = inviteDetail.status === 'accepted'
    const expired = !!inviteDetail.expires_at && new Date(inviteDetail.expires_at).getTime() <= Date.now()
    const canAccept = inviteDetail.status === 'sending' && !expired
    const zh = lang['Accept'] === '接受'

    const { toast } = useToast()

    const handleAccept = async () => {
        if (accepting) return
        setAccepting(true)
        setError('')
        const loading = showLoading()
        try {
            const authToken = getAuth()
            if (!authToken) {
                setError('Please login first')
                return
            }

            if (inviteDetail.receiver_address_type === 'code') {
                if (!code) {
                    setError('Invalid invite link: missing code')
                    return
                }
                await acceptCodeInvite({
                    params: {
                        groupId: inviteDetail.group.id,
                        code,
                        authToken
                    },
                    clientMode: CLIENT_MODE
                })
            } else {
                await acceptInvite({
                    params: {
                        groupId: inviteDetail.group.id,
                        inviteId: inviteDetail.id,
                        authToken
                    },
                    clientMode: CLIENT_MODE
                })
            }

            toast({
                title: lang['You have accepted the invite'],
                variant: 'success'
            })

            close?.()
            router.replace(`/group/${inviteDetail.group.name}`)
            router.refresh()
        } catch (e: unknown) {
            setError(e instanceof Error ? e.message : 'Accept invite failed')
        } finally {
            closeModal(loading)
            setAccepting(false)
        }
    }

    const handleCopyLink = async () => {
        const url = `${window.location.origin}/invite/${inviteDetail.id}`
        navigator.clipboard.writeText(url.toString())
        toast({
            title: 'Link Copied'
        })
    }

    const handleReject = async () => {
        const loading = showLoading()
        try {
            const authToken = getAuth()
            if (!authToken) {
                closeModal(loading)
                setError('Please login first')
                return
            }

            await rejectInvite({
                params: {
                    groupId: inviteDetail.group.id, inviteId: inviteDetail.id, authToken
                },
                clientMode: CLIENT_MODE
            })
            closeModal(loading)
            close?.()
        } catch (e) {
            closeModal(loading)
            console.error(e)
            setError(e instanceof Error ? e.message : 'Reject invite failed')
        }
    }


    return <div className="max-w-[90vw] w-[440px] bg-background rounded-lg shadow-sm p-3">
        <div className="max-h-[80svh] overflow-auto">
            <div className="font-semibold flex-row-item-center justify-between">
                <div> {lang['Invite Detail']}</div>
                <button type="button" aria-label={lang['Close']} onClick={() => {
                    if (close) close()
                    else router.replace(`/group/${inviteDetail.group.name}`)
                }}>
                    <i className="uil-times-circle text-xl text-gray-400" aria-hidden="true" />
                </button>
            </div>

            <div className="flex-row-item-center justify-center my-3">
                <Avatar profile={inviteDetail.group} size={94} />
            </div>

            <div className="font-semibold text-center my-3">
                {displayProfileName(inviteDetail.group)}
            </div>

            <div className="my-3 p-3 rounded-lg border border-white text-sm"
                style={{ background: 'rgba(245,245,245,0.6)' }}>

                <div className="font-semibold mb-1">
                    {lang['Invite Message']}
                </div>
                <div className="mb-3">{inviteDetail.message}</div>

                <div className="font-semibold mb-1">
                    {lang['Role']}
                </div>
                <div className="mb-3 capitalize">{inviteDetail.role}</div>

                <div className="font-semibold mb-1">
                    {lang['Time']}
                </div>
                <div className="mb-3 capitalize">
                    <DisplayDateTime dataTimeStr={inviteDetail.created_at} />
                </div>

                <div className="font-semibold mb-1">
                    {lang['Valid Date']}
                </div>
                <div className="capitalize">
                    <DisplayDateTime dataTimeStr={inviteDetail.expires_at} />
                </div>

                {(inviteDetail as InviteDetail & {ticket?: GroupTicket | null}).ticket && (
                    <TicketInfo ticket={(inviteDetail as InviteDetail & {ticket?: GroupTicket | null}).ticket!} />
                )}
            </div>

            <div className="text-red-500 text-sm my-2">{error}</div>

            {isManager ? <Button variant="primary" onClick={handleCopyLink} className="w-full">
                {lang['Copy Link']}
            </Button> : canAccept ? <Button variant="primary" onClick={handleAccept} disabled={accepting} className="w-full">
                {lang['Accept']}
            </Button> : <div className="space-y-2 text-sm">
                <p>{accepted ? lang['You have accepted the invite'] : expired
                    ? (zh ? '这封邀请已过期，请联系群组管理员。' : 'This invitation has expired. Contact the group administrator.')
                    : (zh ? '这封邀请已无法使用。' : 'This invitation is no longer available.')}</p>
                {accepted && <a className="underline" href={`/group/${inviteDetail.group.name}`}>{displayProfileName(inviteDetail.group)}</a>}
            </div>}
        </div>
    </div>
}