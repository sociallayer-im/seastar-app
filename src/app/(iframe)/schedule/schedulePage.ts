import {cache} from 'react'
import {redirect} from 'next/navigation'
import {headers} from 'next/headers'
import {getGroupDetailByName} from '@sola/sdk'
import {getServerSideAuth, selectLang} from '@/app/actions'
import {CLIENT_MODE} from '@/app/config'
import {IframeSchedulePageParams, IframeSchedulePageSearchParams} from './utils'

// Shared by every schedule view page (iframe and /event/[grouphandle]/schedule).
export const getScheduleGroup = cache(async (handle: string) => {
    return getGroupDetailByName({params: {groupName: handle, authToken: await getServerSideAuth()}, clientMode: CLIENT_MODE})
})

export interface SchedulePageProps {
    params: Promise<IframeSchedulePageParams>,
    searchParams: Promise<IframeSchedulePageSearchParams>
}

export async function generateScheduleMetadata(props: SchedulePageProps) {
    const params = await props.params
    const groupDetail = await getScheduleGroup(params.grouphandle)
    if (!groupDetail) {
        redirect('/404')
    } else {
        return {
            title: `${groupDetail.nickname || groupDetail.name} Event Schedule | ${process.env.NEXT_PUBLIC_APP_TITLE || "Social Layer"}`
        }
    }
}

export async function loadSchedulePage(props: SchedulePageProps) {
    const params = await props.params
    const searchParams = await props.searchParams
    const groupDetail = await getScheduleGroup(params.grouphandle)
    if (!groupDetail) {redirect('/404')}

    const lang = (await selectLang()).lang
    const currPath = (await headers()).get('x-current-path')
    const authToken = await getServerSideAuth()

    return {params, searchParams, groupDetail: groupDetail!, lang, currPath: currPath || '', authToken}
}
