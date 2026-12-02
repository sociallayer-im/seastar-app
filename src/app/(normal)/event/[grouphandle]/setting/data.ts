import {redirect} from "next/navigation"
import {getGroupDetailByName} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import {analyzeGroupMembershipAndCheckProfilePermissions} from '@/utils'
import {getCurrProfile, getServerSideAuth} from '@/app/actions'

export interface GroupEventSettingDataParams {
    grouphandle: string
}

export interface GroupEventSettingDataProps {
    params: GroupEventSettingDataParams
}

export default async function GroupEventSettingData(props: GroupEventSettingDataProps) {
    const groupDetail = await getGroupDetailByName({
        params: {groupName: props.params.grouphandle, authToken: await getServerSideAuth()},
        clientMode: CLIENT_MODE
    })

    if (!groupDetail) {
        redirect('/404')
    }

    const currProfile = await getCurrProfile()

    const {isManager} = analyzeGroupMembershipAndCheckProfilePermissions(
        groupDetail,
        currProfile
    )

    return {
        groupDetail: groupDetail,
        currProfile,
        venues: groupDetail.venues,
        tracks: groupDetail.tracks,
        isManager
    }
}