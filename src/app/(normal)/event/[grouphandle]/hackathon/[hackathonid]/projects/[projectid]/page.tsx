import {selectLang} from '@/app/actions'
import ProjectDetailData from './data'
import ProjectDetail from './ProjectDetail'

type Params = Promise<{grouphandle: string, hackathonid: string, projectid: string}>

export async function generateMetadata(props: {params: Params}) {
    const {grouphandle, hackathonid, projectid} = await props.params
    const {project} = await ProjectDetailData({grouphandle, hackathonId: hackathonid, projectId: projectid})
    return {title: project.title}
}

export default async function ProjectPage(props: {params: Params}) {
    const {lang} = await selectLang()
    const {grouphandle, hackathonid, projectid} = await props.params
    const data = await ProjectDetailData({grouphandle, hackathonId: hackathonid, projectId: projectid})

    return <div className="page-width min-h-[calc(100svh-48px)] py-6">
        <ProjectDetail lang={lang} {...data}/>
    </div>
}
