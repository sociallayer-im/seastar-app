import DiscoverPage, {generateMetadata as discoverGenerateMetadata} from "@/app/(normal)/discover/page"
import GroupEventHome from '@/app/(normal)/event/[grouphandle]/GroupEventHome'
import { headers } from "next/headers"
import GroupEventHomeData, { GroupEventHomeSearchParams} from '@/app/(normal)/event/[grouphandle]/data'
import {cache} from 'react'
import {anonymousRevalidate} from '@/app/publicCache'
import {getGroupDetailByName} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import {redirect} from 'next/navigation'
import {displayProfileName} from '@/utils'
import {selectLang} from '@/app/actions'

const cachedGetGroupDetailByHandle = cache(async (handle: string) => {
    return await getGroupDetailByName({
        params: {groupName: handle!, revalidate: await anonymousRevalidate()},
        clientMode: CLIENT_MODE
    })
})


export async function generateMetadata() {
    const headersList = await headers()
    const eventHomeGroupHandle = headersList.get('x-event-home')
    if (!!eventHomeGroupHandle) {
        const groupDetail = await cachedGetGroupDetailByHandle(eventHomeGroupHandle)
        if (!groupDetail) {
            redirect('/404')
        }

        const {lang} = await selectLang()
        return {
            title: lang['Events of [{1}]'].replace('{1}', displayProfileName(groupDetail)),
            openGraph: {
                title: lang['Events of [{1}]'].replace('{1}', displayProfileName(groupDetail)),
                images: groupDetail.banner_image_url || '/images/facaster_default_cover.png',
            }
        }
    } else {
        return await discoverGenerateMetadata()
    }
}

export default async function Home(props: {searchParams: Promise<GroupEventHomeSearchParams>}) {
    const headersList = await headers()
    const eventHomeGroupHandle = headersList.get('x-event-home')

    if (!!eventHomeGroupHandle) {
        const groupDetail = await cachedGetGroupDetailByHandle(eventHomeGroupHandle)
        if (!groupDetail) {
            redirect('/404')
        }

        const data = await GroupEventHomeData({searchParams: (await props.searchParams), groupDetail})
        const {lang, type} = await selectLang()
        return (
            <GroupEventHome data={data} lang={lang} langType={type}
                initialTab={((await props.searchParams) as {tab?: string}).tab} />
        )
    } else {
        return <DiscoverPage />
    }
}
