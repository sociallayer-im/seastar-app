import {updateGroup} from '@sola/sdk'
import {Dictionary} from '@/lang'
import useModal from '@/components/client/Modal/useModal'
import {useToast} from '@/components/shadcn/Toast/use-toast'
import {getAuth} from '@/utils'
import {CLIENT_MODE} from '@/app/config'

type GroupPatch = Parameters<typeof updateGroup>[0]['params']['group']

/** Save a group-settings form: spinner, success/failure toast, optional follow-up. */
export default function useSaveGroup(lang: Dictionary) {
    const {showLoading, closeModal} = useModal()
    const {toast} = useToast()

    return async (group: GroupPatch, onSaved?: () => void) => {
        const loading = showLoading()
        try {
            await updateGroup({
                params: {group, authToken: getAuth()!},
                clientMode: CLIENT_MODE
            })
            toast({title: lang['Save successful'], variant: 'success'})
            onSaved?.()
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
}
