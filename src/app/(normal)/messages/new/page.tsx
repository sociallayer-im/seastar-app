import {redirect} from 'next/navigation'
import {getDmPermission, getProfileDetailByName, getProfileDetailById} from '@sola/sdk'
import {getServerSideAuth} from '@/app/actions'
import {CLIENT_MODE} from '@/app/config'
import MessagesData from '../data'
import NewConversation from './NewConversation'

/**
 * /messages/new?to=<handle or id>. An existing conversation opens directly;
 * otherwise an empty composer, and the conversation is only created by the
 * first message.
 */
export default async function NewMessagePage(props: {searchParams: Promise<{to?: string}>}) {
    const to = ((await props.searchParams).to || '').trim()
    const {currProfile, lang} = await MessagesData(`/messages/new?to=${encodeURIComponent(to)}`)
    if (!to) redirect('/messages')

    const authToken = (await getServerSideAuth())!
    const permission = await getDmPermission({params: {user: to, authToken}, clientMode: CLIENT_MODE}).catch(() => null)
    if (permission?.conversation_id) redirect(`/messages/${permission.conversation_id}`)

    const recipient = await getProfileDetailByName({params: {name: to}, clientMode: CLIENT_MODE}).catch(() => null)
        || await getProfileDetailById({params: {id: to}, clientMode: CLIENT_MODE}).catch(() => null)

    return <NewConversation lang={lang} currProfile={currProfile} recipient={recipient}
                            canSend={!!permission?.can_send} reason={permission?.reason || null}/>
}
