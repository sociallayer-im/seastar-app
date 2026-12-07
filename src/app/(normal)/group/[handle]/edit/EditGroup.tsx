'use client'

import {Dictionary} from "@/lang"
import {Button, buttonVariants} from "@/components/shadcn/Button"
import {Input} from "@/components/shadcn/Input"
import {Textarea} from "@/components/shadcn/Textarea"
import {useEffect, useState} from "react"
import {Media_Meta, urlToUsername} from "@/utils/social_media_meta"
import useUploadAvatar from "@/hooks/useUploadAvatar"
import useModal from "@/components/client/Modal/useModal"
import DialogEditSocialMedia from "@/components/client/DialogEditSocialMedia"
import Cookies from "js-cookie"
import {useToast} from "@/components/shadcn/Toast/use-toast"
import {Switch} from "@/components/shadcn/Switch"
import {Group, GroupDetail, updateGroup, Membership, freezeGroup, getGroupDetailByName} from '@sola/sdk'
import useConfirmDialog from '@/hooks/useConfirmDialog'
import {getAuth} from '@/utils'
import {CLIENT_MODE, HACKATHON, POLL, SOCIAL_PROFILE} from '@/app/config'
import Avatar from '@/components/Avatar'
import PopupCitySettings from './PopupCitySettings'
import {useRouter} from 'next/navigation'

export interface EditProfileProps {
    group: GroupDetail
    lang: Dictionary
    isManager: boolean
    isOwner: boolean
    members: Membership[]
    /** Where to go after freezing the group: the viewer's own profile. */
    currProfileHref?: string
}

export default function EditProfile({group, lang, isManager, isOwner, members, currProfileHref}: EditProfileProps) {
    const router = useRouter()
    const [newGroup, setNewGroup] = useState<GroupDetail>(group)
    // Shown, not editable: a group's handle is fixed once created (soon refuses a change).
    const [groupAddress, setGroupAddress] = useState(`sola.day/group/${group.name}`)
    useEffect(() => setGroupAddress(`${window.location.host}/group/${group.name}`), [group.name])
    const [parentGroup, setParentGroup] = useState<Group | null>(group.parent || null)
    const [parentHandleInput, setParentHandleInput] = useState(group.parent?.name || '')
    const [parentSearching, setParentSearching] = useState(false)
    const {uploadAvatar} = useUploadAvatar()
    const {openModal, showLoading, closeModal} = useModal()
    const {showConfirmDialog} = useConfirmDialog()
    const {toast} = useToast()

    // Counts come with the group; the roster is only loaded where members are listed.
    const memberCount = members.length
        ? members.filter(m => m.role !== 'owner').length
        : Math.max((group.memberships_count ?? 1) - 1, 0)
    const managerCount = members.length
        ? members.filter(m => m.role === 'manager').length
        : group.managers_count ?? 0

    const enableGoogleMap = process.env.NEXT_PUBLIC_ENABLE_GOOGLE_MAP === 'true'

    const handleSearchParent = async () => {
        if (!parentHandleInput.trim()) {
            setParentGroup(null)
            setNewGroup({...newGroup, parent_id: null})
            return
        }
        setParentSearching(true)
        try {
            const found = await getGroupDetailByName({
                params: {groupName: parentHandleInput.trim()},
                clientMode: CLIENT_MODE
            })
            if (!found) {
                toast({title: 'Group not found', variant: 'destructive'})
                return
            }
            if (found.id === group.id) {
                toast({title: 'Cannot set self as parent', variant: 'destructive'})
                return
            }
            setParentGroup(found)
            setNewGroup({...newGroup, parent_id: found.id})
        } catch {
            toast({title: 'Group not found', variant: 'destructive'})
        } finally {
            setParentSearching(false)
        }
    }

    const handleClearParent = () => {
        setParentGroup(null)
        setParentHandleInput('')
        setNewGroup({...newGroup, parent_id: null})
    }

    const showEditSocialMedia = (type: keyof NonNullable<GroupDetail['social_links']>, value?: string) => {
        openModal({
            content: (close) => <DialogEditSocialMedia
                lang={lang}
                value={value}
                close={close}
                type={type}
                onConfirm={(value) => {
                    setNewGroup({
                        ...newGroup,
                        social_links: {
                            ...newGroup.social_links,
                            [type]: value
                        }
                    })
                }}
            />
        })
    }

    const handleSave = async () => {
        const loadingId = showLoading()
        try {
            const auth_token = Cookies.get(process.env.NEXT_PUBLIC_AUTH_FIELD!)
            if (!auth_token) {
                throw new Error('Please login first')
            }

            await updateGroup({
                params: {group: newGroup, authToken: auth_token},
                clientMode: CLIENT_MODE
            })
            toast({title: 'Group updated'})
            router.push('/group/' + newGroup.name)
            router.refresh()
        } catch (e: unknown) {
            console.error('[EditGroup]: ', e)
            toast({title: e instanceof Error ? e.message : 'Failed to update Group', variant: 'destructive'})
        } finally {
            closeModal(loadingId)
        }
    }

    const handleFreezeGroup = async () => {
        showConfirmDialog({
            lang: lang,
            title: lang['Freeze Group'],
            content: lang['Are you sure you want to freeze this group? This action cannot be undone.'],
            onConfig: async () => {
                const loading = showLoading()
                try {
                    const authToken = getAuth()
                    if (!authToken) {
                        closeModal(loading)
                        toast({title: 'Please login first', variant: 'destructive'})
                        return
                    }
                    await freezeGroup({
                        params: {groupId: group.id, authToken: authToken!},
                        clientMode: CLIENT_MODE
                    })
                    router.push(currProfileHref || '/')
                    router.refresh()
                } catch (e: unknown) {
                    console.error(e)
                    closeModal(loading)
                    toast({title: e instanceof Error ? e.message : 'Failed to freeze group', variant: 'destructive'})
                }
            }
        })
    }

    return <div className="min-h-svh w-full">
        <div className="page-width-md min-h-svh px-3 pb-12! pt-0">
            <div className="py-6 font-semibold text-center text-xl">{lang['Edit group']}</div>

            <div className="flex flex-col mx-auto">
                <div className="flex-1 mb-4">
                    <div className="font-semibold pb-2">{lang['Avatar']}</div>
                    <div className="bg-secondary rounded-lg h-[170px] flex-col flex justify-center items-center mb-4">
                        <img className="mb-3 w-[100px] h-[100px] rounded-full"
                             src={newGroup.image_url || '/images/upload_default.png'} alt=""/>
                        <Button size="sm"
                                onClick={() => uploadAvatar({
                                    onUploaded: (url) => {
                                        setNewGroup({...newGroup, image_url: url})
                                    }
                                })}
                                className="text-xs bg-white rounded-3xl! text-foreground!">{lang['Upload Avatar']}</Button>
                    </div>

                    <div className="font-semibold pb-2">{lang['Nickname']}</div>
                    <Input value={newGroup.nickname || ''}
                           placeholder={lang['Nickname']}
                           onChange={e => {
                               setNewGroup({...newGroup, nickname: e.target.value})
                           }}
                           maxLength={30}
                           endAdornment={<span>{newGroup.nickname?.length || 0}/30</span>}
                           className="w-full mb-4"/>

                    <div className="font-semibold pb-2">{lang['Group address']}</div>
                    <div className="w-full rounded-lg bg-[#F8F8F8] px-3 py-3 text-gray-600 break-all">{groupAddress}</div>
                    <div className="text-xs text-gray-500 mt-1.5 mb-4">{lang['Group address cannot be changed']}</div>

                    <PopupCitySettings group={newGroup} lang={lang}
                                       onChange={patch => setNewGroup({...newGroup, ...patch})}/>

                    <div className="font-semibold pb-2">{lang['Bio']}</div>
                    <Textarea value={newGroup.bio || ''}
                              placeholder={lang['Bio']}
                              onChange={e => {
                                  setNewGroup({...newGroup, bio: e.target.value})
                              }}
                              className="min-h-[120px]"
                    />

                    <div className="mt-6">
                        <div className="font-semibold pb-2">Parent Group</div>
                        {parentGroup
                            ? <div className="flex-row-item-center justify-between rounded-lg px-3 h-12 bg-secondary mb-3">
                                <div className="flex-row-item-center">
                                    <Avatar profile={parentGroup} size={28} className="mr-2"/>
                                    <a href={`/group/${parentGroup.name}`}
                                       className="font-medium hover:underline">
                                        {parentGroup.nickname || parentGroup.name}
                                    </a>
                                    <span className="text-xs text-gray-400 ml-2">@{parentGroup.name}</span>
                                </div>
                                <Button size="xs" variant="normal" onClick={handleClearParent}>Remove</Button>
                            </div>
                            : <div className="flex gap-2 mb-3">
                                <Input
                                    value={parentHandleInput}
                                    placeholder="Enter group handle"
                                    onChange={e => setParentHandleInput(e.target.value)}
                                    onKeyDown={e => e.key === 'Enter' && handleSearchParent()}
                                    className="flex-1"
                                />
                                <Button variant="secondary" onClick={handleSearchParent} disabled={parentSearching}>
                                    {parentSearching ? '...' : 'Search'}
                                </Button>
                            </div>
                        }
                    </div>

                    {/* "Members" and "Managers" used to link to two
                        management screens from here. Both are now the per-row
                        dialog on the roster, which edits the same things
                        without leaving the list you are looking at. */}
                    <div className="mt-6">
                        <div className="font-semibold pb-2">Group member Setting</div>
                        <a href={`/group/${group.name}?tab=members`}
                           className={`${buttonVariants({variant: 'secondary'})} w-full`}>
                            <div className="flex-row-item-center w-full justify-between">
                                <div>Members</div>
                                <div className="font-normal flex-row-item-center">
                                    <div>{memberCount + managerCount}</div>
                                    <i className="uil-arrow-right text-2xl"/>
                                </div>
                            </div>
                        </a>
                    </div>

                    {enableGoogleMap &&
                        <div className="mt-6 flex-row-item-center justify-between rounded-lg px-3 h-12 bg-secondary">
                            <div className="font-semibold">{lang['Show Google Map']}</div>
                            <Switch
                                checked={!!newGroup.map_enabled}
                                aria-label={lang['Show Google Map']}
                                onCheckedChange={checked => setNewGroup({...newGroup, map_enabled: checked})}/>
                        </div>
                    }

                    {POLL &&
                        <div className="mt-6 flex-row-item-center justify-between rounded-lg px-3 h-12 bg-secondary">
                            <div className="font-semibold">{lang['Enable Polls']}</div>
                            <Switch
                                checked={!!newGroup.poll_enabled}
                                aria-label={lang['Enable Polls']}
                                onCheckedChange={checked => setNewGroup({...newGroup, poll_enabled: checked})}/>
                        </div>
                    }

                    {HACKATHON &&
                        <div className="mt-6 flex-row-item-center justify-between rounded-lg px-3 h-12 bg-secondary">
                            <div className="font-semibold">{lang['Enable Hackathons']}</div>
                            <Switch
                                checked={!!newGroup.hackathon_enabled}
                                aria-label={lang['Enable Hackathons']}
                                onCheckedChange={checked => setNewGroup({...newGroup, hackathon_enabled: checked})}/>
                        </div>
                    }

                    {SOCIAL_PROFILE && <>
                        <div className="mt-6 flex-row-item-center justify-between rounded-lg px-3 h-12 bg-secondary">
                            <div className="font-semibold">{lang['Enable community profiles']}</div>
                            <Switch
                                checked={!!newGroup.social_profile_enabled}
                                aria-label={lang['Enable community profiles']}
                                onCheckedChange={checked => setNewGroup({...newGroup, social_profile_enabled: checked})}/>
                        </div>
                        {!!newGroup.social_profile_enabled && <>
                            <div className="mt-3">
                                <label className="font-semibold text-sm block mb-1" htmlFor="can-view-social-profile">
                                    {lang['Who can view community profiles']}
                                </label>
                                <select id="can-view-social-profile"
                                    className="w-full rounded-lg px-3 h-12 bg-secondary"
                                    value={newGroup.can_view_social_profile || 'member'}
                                    onChange={e => setNewGroup({...newGroup, can_view_social_profile: e.target.value})}>
                                    <option value="everyone">{lang['Everyone']}</option>
                                    <option value="member">{lang['Member, Manager, Owner']}</option>
                                    <option value="manager">{lang['Manager, Owner']}</option>
                                </select>
                            </div>
                            <div className="mt-3">
                                <label className="font-semibold text-sm block mb-1" htmlFor="social-profile-intro">
                                    {lang['Community profiles intro']}
                                </label>
                                <Textarea id="social-profile-intro"
                                    value={newGroup.social_profile_intro || ''}
                                    onChange={e => setNewGroup({...newGroup, social_profile_intro: e.target.value})}/>
                            </div>
                        </>}
                    </>}

                </div>

                <div className="flex-1 mt-6">
                    <div className="font-semibold pb-2">{lang['Social Links']}</div>
                    {
                        (Object.keys(Media_Meta) as Array<keyof typeof Media_Meta>).map((key, i) => {
                            return <div key={i}
                                        className="flex flex-row items-center justify-between rounded-lg mb-3 px-3 h-12 bg-secondary border border-secondary">
                                <div className="flex-row-item-center">
                                    <div className="w-9 flex flex-row justify-center">
                                        <i className={`${Media_Meta[key]!.icon} text-lg!`}/>
                                    </div>
                                    <span>{Media_Meta[key]!.label}</span>
                                </div>
                                <div>
                                    {
                                        !!newGroup.social_links?.[key] &&
                                        <span className="mr-2">
                                            {urlToUsername(newGroup.social_links[key], key)}
                                        </span>
                                    }
                                    <Button
                                        onClick={() => showEditSocialMedia(key, newGroup.social_links?.[key] || '')}
                                        size={'xs'}
                                        variant={'normal'}
                                        className="text-sm">Edit</Button>
                                </div>
                            </div>
                        })
                    }
                </div>
            </div>
            <div className="flex-row-item-center justify-between my-4">
                {isOwner &&
                    <Button variant={'secondary'}
                            className="text-gray-400! text-sm flex-1 sm:grow-0 sm:min-w-36 mr-4"
                            onClick={handleFreezeGroup}>
                        {lang['Freeze Group']}
                    </Button>
                }
                <div>
                    <Button variant={'secondary'} className="flex-1 sm:grow-0 sm:min-w-36 mr-4" onClick={() => {
                        history.go(-1)
                    }}>{lang['Cancel']}</Button>
                    <Button variant={'primary'}
                            disabled={!isManager}
                            className="flex-1 sm:grow-0 sm:min-w-36"
                            onClick={handleSave}>{lang['Save']}</Button>
                </div>
            </div>
        </div>
    </div>
}

