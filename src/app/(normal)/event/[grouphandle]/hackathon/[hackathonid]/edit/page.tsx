import {redirect} from 'next/navigation'
import {selectLang} from '@/app/actions'
import HackathonDetailData from '../data'
import HackathonForm from '../../HackathonForm'

export default async function EditHackathonPage(props: {params: Promise<{grouphandle: string, hackathonid: string}>}) {
    const {lang} = await selectLang()
    const {grouphandle, hackathonid} = await props.params
    const {groupDetail, hackathon, currProfile} = await HackathonDetailData({grouphandle, hackathonId: hackathonid})
    if (!currProfile) redirect(`/signin?return=/event/${grouphandle}/hackathon/${hackathonid}/edit`)
    if (!hackathon.can_manage) redirect(`/event/${grouphandle}/hackathon/${hackathonid}`)

    return <div className="page-width min-h-[calc(100svh-48px)] py-6">
        <HackathonForm lang={lang} group={groupDetail} hackathon={hackathon}/>
    </div>
}
