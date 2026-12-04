import MessagesData from '../data'
import DmSettings from './DmSettings'

export default async function MessageSettingsPage() {
    const {currProfile, lang} = await MessagesData('/messages/settings')
    return <DmSettings lang={lang} currProfile={currProfile}/>
}
