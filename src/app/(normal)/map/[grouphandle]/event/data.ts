import {getEvents, getGroupDetailByName} from '@sola/sdk'
import {redirect} from 'next/navigation'
import {getCurrProfile, getServerSideAuth} from '@/app/actions'
import {analyzeGroupMembershipAndCheckProfilePermissions, pickSearchParam} from '@/utils'
import {CLIENT_MODE} from '@/app/config'

export type GroupEventMapParams = {
    grouphandle: string
}

export type GroupEventMapSearchParams = {
    event?: string | string[]
}


export type GroupEventMapDataProps = {
    params: GroupEventMapParams
    searchParams: GroupEventMapSearchParams
}

export default async function GroupEventMapData({params, searchParams}: GroupEventMapDataProps) {
    if (process.env.NEXT_PUBLIC_ENABLE_GOOGLE_MAP !== 'true') redirect('/')

    const groupHandle = params.grouphandle
    const groupDetail = await getGroupDetailByName({
        params: {groupName: groupHandle, authToken: (await getServerSideAuth()) || undefined},
        clientMode: CLIENT_MODE
    })
    if (!groupDetail) {
        redirect('/404')
    }

    if (!groupDetail.map_enabled) redirect('/')

    const currProfile = await getCurrProfile()
    const {
        isManager,
        isOwner,
        isMember,
        isIssuer
    } = analyzeGroupMembershipAndCheckProfilePermissions(groupDetail, currProfile)

    // Signed in, each event carries is_attending / is_starred / is_owner.
    const events = await getEvents({
        params: {
            filters: {
                group_id: groupDetail.id.toString(),
                collection: 'upcoming',
                timezone: groupDetail.timezone!,
            }, authToken: (await getServerSideAuth()) || undefined
        }, clientMode: CLIENT_MODE
    })

    const targetEventId = pickSearchParam(searchParams.event) || undefined

    return {
        groupDetail,
        currProfile,
        events,
        isManager,
        isOwner,
        isMember,
        isIssuer,
        targetEventId,
    }
}