'use client'
import {profilePath} from '@/utils'

import {Dictionary} from "@/lang"
import {Button} from "@/components/shadcn/Button"
import {Input} from "@/components/shadcn/Input"
import {Textarea} from "@/components/shadcn/Textarea"
import {useState} from "react"
import {Media_Meta, urlToUsername} from "@/utils/social_media_meta"
import useUploadAvatar from "@/hooks/useUploadAvatar"
import useModal from "@/components/client/Modal/useModal"
import DialogEditSocialMedia from "@/components/client/DialogEditSocialMedia"
import Cookies from "js-cookie"
import {useToast} from "@/components/shadcn/Toast/use-toast"
import {ProfileDetail, updateProfile} from '@sola/sdk'
import {CLIENT_MODE, MESSAGES, STRIPE_ENABLED, WECHAT_PAY_ENABLED} from '@/app/config'
import {useRouter} from 'next/navigation'
import Link from 'next/link'

export default function EditProfile({profile, lang}: { profile: ProfileDetail, lang: Dictionary }) {
    const router = useRouter()
    const [newProfile, setNewProfile] = useState<ProfileDetail>(profile)
    const {uploadAvatar} = useUploadAvatar()
    const {openModal, showLoading, closeModal} = useModal()
    const {toast} = useToast()

    const showEditSocialMedia = (type: keyof NonNullable<ProfileDetail['social_links']>, value?: string) => {
        openModal({
            content: (close) => <DialogEditSocialMedia
                lang={lang}
                value={value}
                close={close}
                type={type}
                onConfirm={(value) => {
                    setNewProfile({
                        ...newProfile,
                        social_links: {
                            ...newProfile.social_links,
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
            const authToken = Cookies.get(process.env.NEXT_PUBLIC_AUTH_FIELD!)
            if (!authToken) {
                throw new Error('Please login first')
            }

            await updateProfile({
                params: {profile: newProfile, authToken},
                clientMode: CLIENT_MODE
            })
            toast({title: 'Profile updated'})
            router.push(profilePath(newProfile))
            router.refresh()
        } catch (e: unknown) {
            console.error('[EditProfile]: ', e)
            toast({title: e instanceof Error ? e.message : 'Failed to update profile', variant: 'destructive'})
        } finally {
            closeModal(loadingId)
        }
    }

    return <div className="min-h-svh w-full">
        <div className="page-width min-h-svh px-3 pb-12 pt-0">
            <div className="py-6 font-semibold text-center text-xl">{lang['Edit Profile']}</div>

            <div className="flex flex-col max-w-[800px] mx-auto">
                <div className="flex-1 sm:mr-4 mr-0 sm:mb-0 mb-4">
                    <div className="font-semibold pb-2">{lang['Avatar']}</div>
                    <div className="bg-secondary rounded-lg h-[170px] flex-col flex justify-center items-center mb-4">
                        <img className="mb-3 w-[100px] h-[100px] rounded-full"
                             src={newProfile.image_url || '/images/upload_default.png'} alt=""/>
                        <Button size="sm"
                                onClick={() => uploadAvatar({
                                    onUploaded: (url) => {
                                        setNewProfile({...newProfile, image_url: url})
                                    }
                                })}
                                className="text-xs bg-white rounded-3xl! text-foreground!">{lang['Upload Avatar']}</Button>
                    </div>

                    <div className="font-semibold pb-2">{lang['Nickname']}</div>
                    <Input value={newProfile.nickname || ''}
                           placeholder={lang['Nickname']}
                           onChange={e => {
                               setNewProfile({...newProfile, nickname: e.target.value})
                           }}
                           maxLength={30}
                           endAdornment={<span>{newProfile.nickname?.length || 0}/30</span>}
                           className="w-full mb-4"/>

                    <div className="font-semibold pb-2">{lang['Bio']}</div>
                    <Textarea value={newProfile.bio || ''}
                              placeholder={lang['Bio']}
                              onChange={e => {
                                  setNewProfile({...newProfile, bio: e.target.value})
                              }}
                              className="min-h-[120px]"
                    />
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
                                        !!newProfile.social_links?.[key] &&
                                        <span className="mr-2">
                                            {urlToUsername(newProfile.social_links[key]!, key)}
                                        </span>
                                    }
                                    <Button
                                        onClick={() => showEditSocialMedia(key as keyof typeof Media_Meta, newProfile.social_links?.[key as keyof typeof Media_Meta] || '')}
                                        size={'xs'}
                                        variant={'normal'}
                                        className="text-sm">Edit</Button>
                                </div>
                            </div>
                        })
                    }
                </div>
            </div>
            {/* One door to everything about getting paid — Stripe keys and
                WeChat withdrawals used to be two unrelated blocks here. */}
            {(STRIPE_ENABLED || WECHAT_PAY_ENABLED) &&
                <Link href={`${profilePath(profile)}/edit/payments`}
                    className="flex-row-item-center justify-between border border-gray-200 rounded-lg p-3 mt-6">
                    <div>
                        <div className="font-semibold text-sm">{lang['Payment settings']}</div>
                        <div className="text-xs text-gray-500 mt-0.5">{lang['Payment settings link detail']}</div>
                    </div>
                    <i className="uil-angle-right-b text-2xl text-gray-400"/>
                </Link>
            }

            {MESSAGES &&
                <Link href="/messages/settings"
                    className="flex-row-item-center justify-between border border-gray-200 rounded-lg p-3 mt-6">
                    <div>
                        <div className="font-semibold text-sm">{lang['DM Settings title']}</div>
                        <div className="text-xs text-gray-500 mt-0.5">{lang['DM Who can message me']} · {lang['DM Blocked users']}</div>
                    </div>
                    <i className="uil-angle-right-b text-2xl text-gray-400"/>
                </Link>
            }

            <div className="flex-row-item-center sm:justify-center my-4">
                <Button variant={'secondary'} className="flex-1 sm:grow-0 sm:min-w-36 mr-4" onClick={() => {
                    history.go(-1)
                }}>{lang['Cancel']}</Button>
                <Button variant={'primary'} className="flex-1 sm:grow-0 sm:min-w-36"
                        onClick={handleSave}>{lang['Save']}</Button>
            </div>
        </div>
    </div>
}
