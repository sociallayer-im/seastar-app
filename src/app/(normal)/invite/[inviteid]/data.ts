import {redirect} from "next/navigation"
import {getInviteDetailByInviteId, SolaApiError} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import {getServerSideAuth} from '@/app/actions'
import {getCurrProfile} from '@/app/actions'

export interface InvitePageParams {
    inviteid: string
}

export interface InvitePageDataProps {
    params: InvitePageParams
    searchParams: { code?: string }
}

export default async function InvitePageData({params, searchParams}: InvitePageDataProps) {
    const {inviteid} = params
    const authToken = await getServerSideAuth()
    const code = typeof searchParams.code === 'string' ? searchParams.code : null
    const path = `/invite/${encodeURIComponent(inviteid)}${code ? `?code=${encodeURIComponent(code)}` : ''}`
    const currProfile = authToken ? await getCurrProfile() : null
    if (!authToken || !currProfile) {
        redirect(`/signin?return=${encodeURIComponent(path)}`)
    }
    const inviteDetail = await getInviteDetailByInviteId({
        params: {inviteId: inviteid, authToken},
        clientMode: CLIENT_MODE
    }).catch(error => {
        if (error instanceof SolaApiError && error.status === 403) return null
        throw error
    })

    return {
        inviteDetail,
        currProfile,
        code
    }
}


