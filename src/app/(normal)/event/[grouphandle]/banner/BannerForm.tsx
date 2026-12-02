'use client'

import {Input} from '@/components/shadcn/Input'
import {Button} from '@/components/shadcn/Button'
import {GroupDetail, updateGroup} from '@sola/sdk'
import {Dictionary} from '@/lang'
import {useState} from 'react'
import useUploadImage from '@/hooks/useUploadImage'
import useModal from '@/components/client/Modal/useModal'
import {useToast} from '@/components/shadcn/Toast/use-toast'
import {cfImage, getAuth} from '@/utils'
import {CLIENT_MODE} from '@/app/config'

export default function GroupBannerForm({groupDetail, lang}: { groupDetail: GroupDetail, lang: Dictionary }) {
    const [draft, setDraft] = useState(groupDetail)
    const {uploadImage} = useUploadImage()

    const {showLoading, closeModal} = useModal()
    const {toast} = useToast()

    const handleSave = async () => {
        const loading = showLoading()
        try {
            const authToken = getAuth()
            await updateGroup({
                params: {
                    group: {
                        id: draft.id,
                        home_banner: draft.home_banner,
                        home_banner_link: draft.home_banner_link,
                        banner_image_url: draft.banner_image_url,
                        banner_link_url: draft.banner_link_url
                    },
                    authToken: authToken!
                },
                clientMode: CLIENT_MODE
            })
            toast({title: lang['Save successful'], variant: 'success'})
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
            <div className="py-6 font-semibold text-center text-xl">{lang['Banner']}</div>
            <div className="mb-6">
                <div className="font-semibold mb-1">{lang['Group home banner']}</div>
                {draft.home_banner &&
                    <img className="block h-16 sm:h-24 w-full object-cover rounded-lg mb-2"
                         src={cfImage(draft.home_banner, {width: 720})} alt="" />
                }
                <div className="flex gap-2">
                    <Button variant="secondary" onClick={async () => {
                        try {
                            const url = await uploadImage()
                            setDraft(current => ({...current, home_banner: url}))
                        } catch {
                            // The upload hook reports failures.
                        }
                    }}>{lang['Upload Image']}</Button>
                    {draft.home_banner &&
                        <Button variant="secondary" onClick={() => {
                            setDraft(current => ({...current, home_banner: null}))
                        }}>{lang['Remove']}</Button>
                    }
                </div>
                <label className="block mt-3">
                    <span className="font-semibold">{lang['Group home banner link']}</span>
                    <Input className="mt-1 w-full" type="url" placeholder="https://"
                           value={draft.home_banner_link ?? ''}
                           onChange={e => {
                               const url = e.target.value
                               setDraft(current => ({...current, home_banner_link: url}))
                           }}
                    />
                </label>
            </div>
            <div className="font-semibold mb-1">{lang['Image']}</div>
            <div onClick={e => {
                uploadImage().then(url => {
                    setDraft({...draft, banner_image_url: url})
                })
            }}
                 className="cursor-pointer bg-secondary rounded-lg h-[170px] flex-col flex justify-center items-center mb-4">
                {
                    draft.banner_image_url
                        ? <img
                            className="max-w-full max-h-[100px]"
                            src={cfImage(draft.banner_image_url, { width: 656, format: 'auto', quality: 85 })} alt=""/>
                        : <img className="w-[100px] h-[100px] rounded-full"
                               src={'/images/upload_default.png'} alt=""/>
                }
            </div>

            <div className="font-semibold mb-1">{lang['Link']}</div>
            <Input className="w-full mb-4"
                   value={draft.banner_link_url || ''}
                   onChange={e => {
                       setDraft({...draft, banner_link_url: e.target.value})
                   }}
            />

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