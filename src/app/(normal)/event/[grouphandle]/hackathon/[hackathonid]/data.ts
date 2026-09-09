import {redirect} from 'next/navigation'
import {getGroupDetailByName, getHackathon} from '@sola/sdk'
import {getCurrProfile, getServerSideAuth} from '@/app/actions'
import {CLIENT_MODE, HACKATHON} from '@/app/config'

export default async function HackathonDetailData({grouphandle, hackathonId}: {grouphandle: string, hackathonId: string}) {
    const groupDetail = await getGroupDetailByName({params: {groupName: grouphandle}, clientMode: CLIENT_MODE})
    // Either switch off means the surface is absent, not forbidden.
    if (!groupDetail || !HACKATHON || !groupDetail.hackathon_enabled) redirect('/404')

    const authToken = await getServerSideAuth()
    const currProfile = await getCurrProfile()

    // soon answers 404 for a hackathon this viewer may not see (draft, hidden).
    const hackathon = await getHackathon({params: {hackathonId, authToken}, clientMode: CLIENT_MODE}).catch(() => null)
    if (!hackathon || hackathon.group_id !== groupDetail.id) redirect('/404')

    return {groupDetail, hackathon, currProfile}
}
