import {cache} from 'react'
import {redirect} from 'next/navigation'
import {headers} from 'next/headers'
import {getGroupDetailByName} from '@sola/sdk'
import {getServerSideAuth, selectLang} from '@/app/actions'
import {CLIENT_MODE} from '@/app/config'
import {IframeSchedulePageParams, IframeSchedulePageSearchParams, ScheduleView, fetchScheduleEvents, scheduleGroup} from './utils'
import {pickSearchParam} from '@/utils'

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

/**
 * What every schedule page starts from. `groupDetail` is cut to what the
 * views read (scheduleGroup), since the pages hand it to the browser. With a
 * ?start_date the events request goes out now, alongside the group's: the
 * window needs no timezone then (soon reads it in the group's).
 */
export async function loadSchedulePage(props: SchedulePageProps, view: ScheduleView) {
    const params = await props.params
    const searchParams = await props.searchParams
    const authToken = await getServerSideAuth()
    const prefetched = pickSearchParam(searchParams.start_date)
        ? fetchScheduleEvents({groupName: params.grouphandle, searchParams, view, authToken})
        : null
    // Settled here so a 404 group doesn't leave it rejecting unobserved.
    prefetched?.catch(() => {})

    const groupDetail = await getScheduleGroup(params.grouphandle)
    if (!groupDetail) {redirect('/404')}

    const lang = (await selectLang()).lang
    const currPath = (await headers()).get('x-current-path')

    return {params, searchParams, groupDetail: scheduleGroup(groupDetail!), lang, currPath: currPath || '', authToken, prefetched}
}
