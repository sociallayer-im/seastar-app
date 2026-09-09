import {redirect} from 'next/navigation'
import {getHackathonProject} from '@sola/sdk'
import {getServerSideAuth} from '@/app/actions'
import {CLIENT_MODE} from '@/app/config'
import HackathonDetailData from '../../data'

export default async function ProjectDetailData({grouphandle, hackathonId, projectId}: {
    grouphandle: string, hackathonId: string, projectId: string
}) {
    const parent = await HackathonDetailData({grouphandle, hackathonId})
    const authToken = await getServerSideAuth()
    // soon answers 404 for a project this viewer may not see (draft, hidden, not yet public).
    const project = await getHackathonProject({params: {projectId, authToken}, clientMode: CLIENT_MODE}).catch(() => null)
    if (!project || project.hackathon_id !== parent.hackathon.id) redirect('/404')
    return {...parent, project}
}
