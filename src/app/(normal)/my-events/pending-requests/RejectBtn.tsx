'use client'

import {Button, ButtonProps} from '@/components/shadcn/Button'
import {rejectEvent} from '@sola/sdk'
import {useRef} from 'react'
import {getAuth} from '@/utils'
import {CLIENT_MODE} from '@/app/config'
import useModal from '@/components/client/Modal/useModal'
import {useToast} from '@/components/shadcn/Toast/use-toast'
import useConfirmDialog from '@/hooks/useConfirmDialog'
import {Dictionary} from '@/lang'

export default function RejectBtn({children, eventId, langPkg, ...props}: ButtonProps & {
    eventId: string,
    langPkg: Dictionary
}) {
    const {showLoading, closeModal} = useModal()
    const {toast} = useToast()
    const {showConfirmDialog} = useConfirmDialog()
    const reason = useRef('')

    const handleClick = async () => {
        showConfirmDialog({
            lang: langPkg,
            type: 'danger',
            title: langPkg['Reject Event'],
            // Rejecting cancels the event; the reason is what the submitter is told.
            content: <div>
                <div className="mb-3">{langPkg['Reject event explainer']}</div>
                <textarea className="w-full rounded-lg bg-[#F8F8F8] p-3 text-sm outline-none min-h-[88px]"
                          maxLength={500} aria-label={langPkg['Reason (optional)']}
                          placeholder={langPkg['Reject reason placeholder']}
                          onChange={e => { reason.current = e.target.value }}/>
            </div>,
            onConfig: async () => {
                const loading = showLoading()
                try {
                    await rejectEvent({
                        params: {
                            eventId: eventId,
                            reason: reason.current.trim(),
                            authToken: getAuth()!
                        },
                        clientMode: CLIENT_MODE
                    })
                    toast({
                        description: langPkg['Event rejected and cancelled'],
                        variant: 'success'
                    })
                    setTimeout(() => {
                        window.location.reload()
                    }, 2000)
                } catch (e: unknown) {
                    console.error(e)
                    toast({
                        description: (e as Error).message || 'Reject operation failed',
                        variant: 'destructive'
                    })
                } finally {
                    closeModal(loading)
                }

            }
        })
    }

    return <Button {...props}  onClick={e => {
        e.preventDefault()
        handleClick()
    }}>
        {children}
    </Button>
}