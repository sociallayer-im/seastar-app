import Tabs from './Tabs'
import {ProfileEventListData, pickProfileEventList} from "@/app/(normal)/profile/[handle]/TabEvents/data"
import {selectLang} from '@/app/actions'

export default async function TabEvents({name, list}: { name: string, list?: string }) {
    const current = pickProfileEventList(list)
    const [{events, hasStarred}, {lang}] = await Promise.all([
        ProfileEventListData(name, current),
        selectLang()
    ])

    return <Tabs name={name} current={current} events={events} hasStarred={hasStarred} lang={lang}/>
}
