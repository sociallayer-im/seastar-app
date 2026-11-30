import {AsyncProps} from '@/utils'
import {selectLang} from "@/app/actions"
import IssueBadgeForm from "./InviteForm"
import GroupPageData, {GroupDataProps} from '@/app/(normal)/group/[handle]/data'

export default async function IssueBadgePage(props: AsyncProps<GroupDataProps>) {
    const params = await props.params

    const {
        handle
    } = params

    const {group} = await GroupPageData(handle)
    const {lang, type} = await selectLang()

    return <IssueBadgeForm
        lang={lang}
        zh={type.startsWith('zh')}
        group={group}
    />
}