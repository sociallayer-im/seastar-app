import chooseFile from "@/utils/choseFile"
import useModal from "@/components/client/Modal/useModal"
import {useToast} from "@/components/shadcn/Toast/use-toast"
import {getAuth} from "@/utils"
import {uploadFile} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import {prepareImageUpload, uploadMessage} from '@/utils/prepareImageUpload'

export default function useUploadImage() {
    const {closeModal, showLoading} = useModal()
    const {toast} = useToast()

    const uploadImage = async () => {
        let files: File[]
        try {
            files = await chooseFile({
                accepts: ['image/png', 'image/jpeg', 'image/gif', 'image/webp']
            })
        } catch (e: unknown) {
            toast({title: e instanceof Error && e.message ? e.message : uploadMessage('type'), variant: 'destructive'})
            throw new Error('Upload failed')
        }
        return uploadBlob(files[0])
    }

    /** Uploads an image already in hand (a pasted or dropped file, a decoded data: URL). */
    const uploadBlob = async (file: Blob) => {
        const loadingId = showLoading()
        let url: string
        try {
            const authToken = getAuth()
            if (!authToken) {
                throw new Error(uploadMessage('login'))
            }

            // Keeps the file's own type (sniffed when the picker gave none)
            // and shrinks big photos, which on a slow phone network otherwise
            // sit on the spinner for minutes.
            const blob = await prepareImageUpload(file)

            url = await uploadFile({
                params: {file: blob, authToken},
                clientMode: CLIENT_MODE
            })
        } catch (e: unknown) {
            toast({
                title: e instanceof Error ? e.message : 'Upload failed',
                variant: 'destructive'
            })
            throw new Error('Upload failed')
        } finally {
            closeModal(loadingId)
        }

        // Wait for the object to be fetchable before handing the URL back, so
        // a form does not save a link that 404s for a moment. It is a
        // readiness check, not a validity one: the upload has already
        // succeeded server-side by this point, so a browser that declines to
        // decode the image should not throw the stored URL away.
        return new Promise<string>(resolve => {
            const image = new Image()
            image.src = url
            image.onload = () => resolve(url)
            image.onerror = () => resolve(url)
            setTimeout(() => resolve(url), 10000)
        })
    }

    return {uploadImage, uploadBlob}
}
