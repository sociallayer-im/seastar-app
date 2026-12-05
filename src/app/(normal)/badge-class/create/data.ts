import {pickSearchParam} from '@/utils'
import {getCurrProfile} from '@/app/actions'
import {redirect} from 'next/navigation'
import {getAvailableGroupsForBadgeClassCreator} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'

export type CreateBadgePageSearchParams = {
    badge_type?: string | string[]
    return?: string | string[]
    group?: string | string[]
    to?: string | string[]
}

export type CreateBadgePageDataProps = {
    searchParams: CreateBadgePageSearchParams
}

export default async function CreateBadgePageData({searchParams} : CreateBadgePageDataProps) {
    const badgeType = pickSearchParam(searchParams.badge_type) || 'badge'
    const returnPage = pickSearchParam(searchParams.return)

    const currProfile = await getCurrProfile()
    if (!currProfile) {
        redirect('/')
    }

    const availableGroupCreator = await getAvailableGroupsForBadgeClassCreator({
        params: {profileName: currProfile.id},
        clientMode: CLIENT_MODE
    })

    return {
        badgeType,
        returnPage,
        currProfile,
        availableGroupCreator
    }
}