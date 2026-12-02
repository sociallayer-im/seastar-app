import {getGroupDetailById, getTrackDetailById} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import {redirect} from 'next/navigation'
import {getCurrProfile, getServerSideAuth} from '@/app/actions'

export interface TrackDetailDataProps {
    params: { trackid: string }
}

export default async function TrackDetailData({params: {trackid}}: TrackDetailDataProps) {
    const authToken = await getServerSideAuth()
    const trackDetail = await getTrackDetailById({
        params: {
            trackId: trackid, authToken
        }, clientMode: CLIENT_MODE
    })

    if (!trackDetail) {
        redirect('/404')
    }

    const currProfile = await getCurrProfile()

    if (!currProfile) {
        redirect('/')
    }

    const groupDetail = await getGroupDetailById({
        params: {groupId: trackDetail.group!.id, authToken},
        clientMode: CLIENT_MODE
    })

    return {trackDetail, currProfile, groupDetail}
}