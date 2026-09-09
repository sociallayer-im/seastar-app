import {redirect} from 'next/navigation'
import {getGroupDetailByName, getPoll} from '@sola/sdk'
import {getCurrProfile, getServerSideAuth} from '@/app/actions'
import {CLIENT_MODE, POLL} from '@/app/config'

export default async function PollDetailData({grouphandle, pollId}: {grouphandle: string, pollId: string}) {
    const groupDetail = await getGroupDetailByName({
        params: {groupName: grouphandle}, clientMode: CLIENT_MODE
    })
    // Either switch off means the surface is absent, not forbidden.
    if (!groupDetail || !POLL || !groupDetail.poll_enabled) redirect('/404')

    const authToken = await getServerSideAuth()
    const currProfile = await getCurrProfile()

    // soon answers 404 for a poll this viewer may not see (hidden, deleted).
    const poll = await getPoll({params: {pollId, authToken}, clientMode: CLIENT_MODE}).catch(() => null)
    if (!poll) redirect('/404')

    return {groupDetail, poll, currProfile}
}
