import chooseFile from "@/utils/choseFile"
import useModal from "@/components/client/Modal/useModal"
import dynamic from "next/dynamic"

// cropperjs (+ its CSS) only loads once the user actually picks a file
const DialogCropper = dynamic(() => import("@/hooks/useUploadAvatar/DialogCropper"))
import {uploadFile} from "@sola/sdk"
import {CLIENT_MODE} from '@/app/config'
import {useToast} from "@/components/shadcn/Toast/use-toast"
import {getAuth} from "@/utils"
import DialogPresetAvatar from '@/components/client/DialogPresetAvatar'
import {Dictionary} from '@/lang'

export default function useUploadAvatar() {
    const {openModal, closeModal, showLoading} = useModal()
    const {toast} = useToast()

    const uploadAvatar = async ({onUploaded}: {onUploaded?: (url: string) => void}) => {
        const files = await chooseFile({accepts: ['image/png', 'image/jpeg', 'image/webp']})
        const reader = new FileReader()
        reader.readAsDataURL(files[0])
        reader.onload = async () => {
            openModal({
                content: (close) => {
                    return <DialogCropper
                        close={close}
                        imgURL={reader.result as string}
                        onConfirm={async (blob) => {
                            const loadingId = showLoading()
                            try {
                                const auth_token = getAuth()
                                if (!auth_token) {
                                    throw new Error('Please login first')
                                }

                                const url = await uploadFile({params: {file: blob, authToken: auth_token}, clientMode: CLIENT_MODE})
                                // Wait until the uploaded image actually loads, so a failure
                                // reaches the catch below instead of being thrown into an event handler.
                                await new Promise<void>((resolve, reject) => {
                                    const image = new Image()
                                    image.onload = () => resolve()
                                    image.onerror = () => reject(new Error('Upload failed'))
                                    image.src = url
                                })
                                onUploaded?.(url)
                                close?.()
                            } catch (e:unknown) {
                                toast({
                                    title: e instanceof Error ? e.message : 'Upload failed',
                                    variant: 'destructive'
                                })
                            } finally {
                                closeModal(loadingId)
                            }
                        }}
                    />
                }
            })
        }
    }

    const showPresetAvatar = ({lang, onSelect}: {lang: Dictionary, onSelect?:(img: string)=> void}) => {
        openModal({
            content: (close) => <DialogPresetAvatar
                onSelect={onSelect}
                lang={lang}
                close={close!}/>
        })
    }

    return {uploadAvatar, showPresetAvatar}
}
