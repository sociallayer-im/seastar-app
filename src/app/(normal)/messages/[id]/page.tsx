import MessagesData from '../data'
import MessagesApp from '../MessagesApp'

export default async function ConversationPage(props: {params: Promise<{id: string}>}) {
    const {id} = await props.params
    const {currProfile, lang} = await MessagesData(`/messages/${id}`)
    return <MessagesApp lang={lang} currProfile={currProfile} conversationId={id} initialBox="inbox"/>
}
