import {redirect} from 'next/navigation'
import {getGroupDetailByName} from '@sola/sdk'
import {getCurrProfile, getServerSideAuth, selectLang} from '@/app/actions'
import {CLIENT_MODE, HACKATHON} from '@/app/config'
import HackathonForm from '../HackathonForm'

export default async function CreateHackathonPage(props: {params: Promise<{grouphandle: string}>}) {
    const {lang} = await selectLang()
    const {grouphandle} = await props.params
    const groupDetail = await getGroupDetailByName({params: {groupName: grouphandle}, clientMode: CLIENT_MODE})
    if (!groupDetail || !HACKATHON || !groupDetail.hackathon_enabled) redirect('/404')

    const authToken = await getServerSideAuth()
    const currProfile = await getCurrProfile()
    if (!authToken || !currProfile) redirect(`/signin?return=/event/${grouphandle}/hackathon/create`)

    return <div className="page-width min-h-[calc(100svh-48px)] py-6">
        <HackathonForm lang={lang} group={groupDetail}/>
    </div>
}
