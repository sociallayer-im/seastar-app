import {redirect} from 'next/navigation'
import {getGroupDetailByName} from '@sola/sdk'
import {getCurrProfile, getServerSideAuth, selectLang} from '@/app/actions'
import {CLIENT_MODE, POLL} from '@/app/config'
import PollForm from '../PollForm'

export default async function CreatePollPage(props: {params: Promise<{grouphandle: string}>}) {
    const {lang} = await selectLang()
    const {grouphandle} = await props.params
    const groupDetail = await getGroupDetailByName({params: {groupName: grouphandle}, clientMode: CLIENT_MODE})
    if (!groupDetail || !POLL || !groupDetail.poll_enabled) redirect('/404')

    const authToken = await getServerSideAuth()
    const currProfile = await getCurrProfile()
    if (!authToken || !currProfile) redirect(`/signin?return=/event/${grouphandle}/poll/create`)

    return <div className="page-width min-h-[calc(100svh-48px)] py-6">
        <PollForm lang={lang} group={groupDetail}/>
    </div>
}
