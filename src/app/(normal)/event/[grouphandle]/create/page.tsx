import CreateEventPageData, { CreateEventPageDataProps } from "@/app/(normal)/event/[grouphandle]/create/data"
import { selectLang } from "@/app/actions"

import CreateEventForm from '@/app/(normal)/event/[grouphandle]/create/CreateEventFormClientOnly'

export default async function CreateEvent(props: {
    params: Promise<CreateEventPageDataProps>,
    searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
    const params = await props.params
    const searchParams = await props.searchParams
    const pick = (key: string) => typeof searchParams[key] === 'string' ? searchParams[key] as string : undefined
    const pageData = await CreateEventPageData({
        params,
        prefill: {venue_id: pick('venue_id'), start_time: pick('start_time'), end_time: pick('end_time')}
    })
    const { lang } = await selectLang()

    return <CreateEventForm
        data={pageData}
        lang={lang}
    />
}
