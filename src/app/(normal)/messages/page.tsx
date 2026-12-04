import MessagesData from './data'
import MessagesApp from './MessagesApp'

export default async function MessagesPage(props: {searchParams: Promise<{box?: string}>}) {
    const {currProfile, lang} = await MessagesData('/messages')
    const box = (await props.searchParams).box === 'requests' ? 'requests' : 'inbox'
    return <MessagesApp lang={lang} currProfile={currProfile} conversationId={null} initialBox={box}/>
}
