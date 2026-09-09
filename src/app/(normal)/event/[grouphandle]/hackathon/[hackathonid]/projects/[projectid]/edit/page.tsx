import {redirect} from 'next/navigation'
import {selectLang} from '@/app/actions'
import ProjectDetailData from '../data'
import ProjectForm from '../../ProjectForm'

type Params = Promise<{grouphandle: string, hackathonid: string, projectid: string}>

export default async function EditProjectPage(props: {params: Params}) {
    const {lang} = await selectLang()
    const {grouphandle, hackathonid, projectid} = await props.params
    const {groupDetail, hackathon, project, currProfile} = await ProjectDetailData({grouphandle, hackathonId: hackathonid, projectId: projectid})
    const base = `/event/${grouphandle}/hackathon/${hackathonid}/projects/${projectid}`
    if (!currProfile) redirect(`/signin?return=${base}/edit`)
    if (!project.can_edit) redirect(base)

    return <div className="page-width min-h-[calc(100svh-48px)] py-6">
        <ProjectForm lang={lang} group={groupDetail} hackathon={hackathon} project={project}/>
    </div>
}
