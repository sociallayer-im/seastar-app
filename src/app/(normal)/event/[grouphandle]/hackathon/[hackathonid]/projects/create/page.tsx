import {redirect} from 'next/navigation'
import {selectLang} from '@/app/actions'
import HackathonDetailData from '../../data'
import ProjectForm from '../ProjectForm'

export default async function CreateProjectPage(props: {params: Promise<{grouphandle: string, hackathonid: string}>}) {
    const {lang} = await selectLang()
    const {grouphandle, hackathonid} = await props.params
    const {groupDetail, hackathon, currProfile} = await HackathonDetailData({grouphandle, hackathonId: hackathonid})
    const base = `/event/${grouphandle}/hackathon/${hackathonid}`
    if (!currProfile) redirect(`/signin?return=${base}/projects/create`)
    if (hackathon.my_project_id) redirect(`${base}/projects/${hackathon.my_project_id}`)
    if (!hackathon.can_submit) redirect(base)

    return <div className="page-width min-h-[calc(100svh-48px)] py-6">
        <ProjectForm lang={lang} group={groupDetail} hackathon={hackathon}/>
    </div>
}
