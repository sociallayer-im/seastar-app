import GroupEventHome from '@/app/(normal)/event/[grouphandle]/GroupEventHome'
import GroupEventHomeData, {
    GroupEventHomeParams,
    GroupEventHomeSearchParams
} from '@/app/(normal)/event/[grouphandle]/data'
import {getGroupDetailByName} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import {redirect} from 'next/navigation'
import {getServerSideAuth, selectLang} from '@/app/actions'
import {displayProfileName} from '@/utils'
import {cache} from 'react'
import {PUBLIC_DATA_REVALIDATE} from '@/app/publicCache'
import {loadFloorPlanMini} from '@/components/client/FloorPlan/load'

const cachedGetGroupDetailByHandle = cache(async (handle: string) => {
    const authToken = await getServerSideAuth()
    return await getGroupDetailByName({
        params: {groupName: handle!, authToken, revalidate: authToken ? undefined : PUBLIC_DATA_REVALIDATE},
        clientMode: CLIENT_MODE
    })
})


export async function generateMetadata(props: {params: Promise<GroupEventHomeParams>}) {
    const {grouphandle} = await props.params
    const {lang} = await selectLang()
    const groupDetail = await cachedGetGroupDetailByHandle(grouphandle!)

    if (!groupDetail) {
        redirect('/404')
    }

    return {
        title: lang['Events of [{1}]'].replace('{1}', displayProfileName(groupDetail)),
        openGraph: {
            title: lang['Events of [{1}]'].replace('{1}', displayProfileName(groupDetail)),
            images: groupDetail.banner_image_url || '/images/facaster_default_cover.png',
        }
    }
}

export default async function EventHome(props: {params: Promise<GroupEventHomeParams>, searchParams: Promise<GroupEventHomeSearchParams>}) {
    const {grouphandle} = await props.params
    const groupDetail = await cachedGetGroupDetailByHandle(grouphandle!)
    const searchParams = await props.searchParams
    const {tab, project, profile} = searchParams as {tab?: string, project?: string, profile?: string}
    if (!groupDetail) {
        redirect('/404')
    }
    const [data, floorPlan, {lang, type}] = await Promise.all([
        GroupEventHomeData({searchParams, groupDetail}),
        groupDetail.has_floor_plan ? loadFloorPlanMini({groupId: groupDetail.id, timezone: groupDetail.timezone}) : undefined,
        selectLang(),
    ])

    return (
        <GroupEventHome data={data} lang={lang} langType={type} floorPlan={floorPlan}
            initialTab={tab} initialProjectId={typeof project === 'string' ? project : undefined}
            initialProfileId={typeof profile === 'string' ? profile : undefined} />
    )
}
