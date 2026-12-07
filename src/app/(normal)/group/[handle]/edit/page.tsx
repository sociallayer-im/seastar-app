import {AsyncProps, profilePath} from '@/utils'
import EditGroup from './EditGroup'
import {getCurrProfile, selectLang} from "@/app/actions"
import GroupPageData, {GroupDataProps} from '@/app/(normal)/group/[handle]/data'

export const fetchCache = 'force-no-store'

export async function generateMetadata(props: AsyncProps<GroupDataProps>) {
    const params = await props.params

    const {
        handle
    } = params

    const {group} = await GroupPageData(handle)
    return {
        title: `${group.nickname || group.name} | Edit Group | ${process.env.NEXT_PUBLIC_APP_TITLE || "Social Layer"}`
    }
}

export default async function EditGroupPage(props: AsyncProps<GroupDataProps>) {
    const params = await props.params

    const {
        handle
    } = params

    const {group, currUserIsManager, members, currUserIsOwner} = await GroupPageData(handle)
    const lang = (await selectLang()).lang
    const currProfile = await getCurrProfile()

    return <EditGroup
        members={members}
        lang={lang}
        isOwner={currUserIsOwner}
        isManager={currUserIsManager}
        group={group}
        currProfileHref={currProfile ? profilePath(currProfile) : undefined}/>
}
