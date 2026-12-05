'use client'

import {GroupDetail, updateGroup} from '@sola/sdk'
import {Dictionary} from '@/lang'
import {Button} from '@/components/shadcn/Button'
import {Switch} from '@/components/shadcn/Switch'
import {useState} from 'react'
import {getAuth, normalizeGroupPermission} from '@/utils'
import {CLIENT_MODE, HACKATHON, POLL, SOCIAL_PROFILE} from '@/app/config'
import useModal from '@/components/client/Modal/useModal'
import {useToast} from '@/components/shadcn/Toast/use-toast'
import {useRouter} from 'next/navigation'

export default function PermissonForm({lang, groupDetail}: {groupDetail: GroupDetail, lang: Dictionary}) {
    const router = useRouter()
    const [draft, setDraft] = useState(groupDetail)

    const {showLoading, closeModal} = useModal()
    const {toast} = useToast()

    const tiers = [
        ['everyone', lang['Everyone']],
        ['member', lang['Member, Manager, Owner']],
        ['manager', lang['Manager, Owner']]
    ] as const
    const memberTiers = tiers.slice(1)

    const handleSave = async () => {
        const loading = showLoading()
        try {
            const authToken = getAuth()
            await updateGroup({
                params: {
                    group: draft,
                    authToken: authToken!
                },
                clientMode: CLIENT_MODE
            })
            toast({title: lang['Save successful'], variant: 'success'})
            setTimeout(() => {
                router.push(`/event/${groupDetail.name}/setting`)
                router.refresh()
            }, 1500)
        } catch (e: unknown) {
            console.error(e)
            toast({
                description: e instanceof Error ? e.message : lang['Save failed'],
                variant: 'destructive'
            })
        } finally {
            closeModal(loading)
        }
    }

    return <div className="min-h-[calc(100svh-48px)] w-full">
        <div className="page-width-md min-h-[calc(100svh-48px) px-3 pb-12! pt-0">
            <div className="py-6 font-semibold text-center text-xl">{lang['Event Permission']}</div>


            <div className="font-semibold mb-1">{lang['Who can create events']}</div>
            <TierOption label={lang['Everyone']}
                checked={draft.can_publish_event !== 'ticket' && normalizeGroupPermission(draft.can_publish_event) === 'everyone'}
                onClick={() => setDraft({...draft, can_publish_event: 'everyone'})}/>
            <TierOption label={lang['Group pass valid for the event dates']}
                checked={draft.can_publish_event === 'ticket'}
                onClick={() => setDraft({...draft, can_publish_event: 'ticket'})}/>
            {memberTiers.map(([tier, label]) =>
                <TierOption key={tier} label={label}
                    checked={normalizeGroupPermission(draft.can_publish_event) === tier}
                    onClick={() => setDraft({...draft, can_publish_event: tier})}/>
            )}

            <div className="mt-4 flex-row-item-center justify-between">
                <div>
                    <div className="font-semibold text-sm">{lang['Require approval for events']}</div>
                    <div className="text-gray-500 text-xs">{lang['Events created by non-managers stay pending until a manager approves them']}</div>
                </div>
                <Switch
                    checked={!!draft.require_event_approval}
                    onClick={() => setDraft({...draft, require_event_approval: !draft.require_event_approval})}
                />
            </div>

            <div className="font-semibold mb-1 mt-4">{lang['Who can join events']}</div>
            {tiers.map(([tier, label]) =>
                <TierOption key={tier} label={label}
                    checked={(tier !== 'everyone' || draft.can_join_event !== 'ticket') && normalizeGroupPermission(draft.can_join_event) === tier}
                    onClick={() => setDraft({...draft, can_join_event: tier})}/>
            )}
            {(!!groupDetail.group_ticket_event_id || draft.can_join_event === 'ticket') &&
                <TierOption label={lang['Holders of a valid group pass']}
                    checked={draft.can_join_event === 'ticket'}
                    onClick={() => setDraft({...draft, can_join_event: 'ticket'})}/>}

            <div className="font-semibold mb-1 mt-4">{lang['Who can view events']}</div>
            {tiers.slice(0, 2).map(([tier, label]) =>
                <TierOption key={tier} label={label}
                    checked={normalizeGroupPermission(draft.can_view_event) === tier}
                    onClick={() => setDraft({...draft, can_view_event: tier})}/>
            )}
            {/* The handler sits on the inner row, not the button, so only a
                click on the row itself selects this one. */}
            <Button variant={'secondary'} className='w-full mb-3'>
                <div className="flex-row-item-center justify-between w-full"
                        onClick={() => setDraft({...draft, can_view_event: 'manager'})}>
                    <div className='font-normal'>{lang['Manager, Owner']}</div>
                    <TierCheck checked={normalizeGroupPermission(draft.can_view_event) === 'manager'}/>
                </div>
            </Button>

            {POLL && groupDetail.poll_enabled && <>
                <div className="font-semibold mb-1 mt-4">{lang['Who can create polls']}</div>
                {tiers.map(([tier, label]) =>
                    <TierOption key={tier} label={label}
                        checked={normalizeGroupPermission(draft.can_create_poll) === tier}
                        onClick={() => setDraft({...draft, can_create_poll: tier})}/>
                )}
            </>}

            {HACKATHON && groupDetail.hackathon_enabled && <>
                <div className="font-semibold mb-1 mt-4">{lang['Who can create hackathons']}</div>
                {tiers.map(([tier, label]) =>
                    <TierOption key={tier} label={label}
                        checked={normalizeGroupPermission(draft.can_create_hackathon) === tier}
                        onClick={() => setDraft({...draft, can_create_hackathon: tier})}/>
                )}
            </>}

            {SOCIAL_PROFILE && groupDetail.social_profile_enabled && <>
                <div className="font-semibold mb-1 mt-4">{lang['Who can view community profiles']}</div>
                {tiers.map(([tier, label]) =>
                    <TierOption key={tier} label={label}
                        // Unset means member here, not everyone: profiles default to members only.
                        checked={(draft.can_view_social_profile || 'member') === tier}
                        onClick={() => setDraft({...draft, can_view_social_profile: tier})}/>
                )}
            </>}

            <div className="mt-4">
                <label className="flex items-center justify-between gap-4 font-semibold" htmlFor="self-service-refunds">
                    {lang['Allow self-service ticket cancellation']}
                    <Switch id="self-service-refunds" checked={!!draft.self_service_ticket_refunds}
                        onCheckedChange={checked => setDraft({...draft, self_service_ticket_refunds: checked})}/>
                </label>
                <p className="mt-1 text-sm text-gray-600">{lang['Self-service ticket cancellation setting help']}</p>
            </div>

            <div className="grid-cols-2 grid gap-3 mt-6 flex-row-item-center justify-center w-full mx-auto">
                <Button variant={'secondary'} className="w-full"
                        onClick={() => {
                            history.go(-1)
                        }}
                >{lang['Back']}</Button>
                <Button variant={'primary'} className="w-full"
                        onClick={handleSave}
                >{lang['Save']}</Button>
            </div>
        </div>
    </div>
}

function TierCheck({checked}: {checked: boolean}) {
    return checked
        ? <i className="uil-check-circle text-green-400 text-2xl"/>
        : <i className="uil-circle text-gray-500 text-2xl"/>
}

function TierOption({label, checked, onClick}: {label: string, checked: boolean, onClick: () => void}) {
    return <Button variant={'secondary'} className='w-full mb-3' onClick={onClick}>
        <div className="flex-row-item-center justify-between w-full">
            <div className='font-normal'>{label}</div>
            <TierCheck checked={checked}/>
        </div>
    </Button>
}
