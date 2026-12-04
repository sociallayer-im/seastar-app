import {notFound, redirect} from 'next/navigation'
import {getCurrProfile, getServerSideAuth, selectLang} from '@/app/actions'
import {MESSAGES} from '@/app/config'

/** Shared guard for every /messages page: module on, signed in. */
export default async function MessagesData(returnPath: string) {
    if (!MESSAGES) notFound()
    const authToken = await getServerSideAuth()
    const currProfile = await getCurrProfile()
    if (!authToken || !currProfile) redirect(`/signin?return=${encodeURIComponent(returnPath)}`)
    const {lang} = await selectLang()
    return {currProfile, lang}
}
