import {AsyncProps} from '@/utils'
import BadgeClassPageData, {BadgeClassPageDataProps} from "@/app/(normal)/badge-class/[badgeclassid]/data"
import {getCurrProfile, selectLang} from "@/app/actions"
import IssueBadgeForm from "@/app/(normal)/badge-class/[badgeclassid]/send-badge/SendBadgeForm"
import {redirect} from 'next/navigation'

export default async function IssueBadgePage(props: AsyncProps<BadgeClassPageDataProps>) {
    const params = await props.params

    const {
        badgeclassid
    } = params

    const {to} = await props.searchParams

    const {badgeClass, toProfile, isPrivate} = await BadgeClassPageData(badgeclassid, to)
    const {lang} = await selectLang()
    const currProfile = await getCurrProfile()

    if (!currProfile) {
        redirect('/')
    }

    return <IssueBadgeForm
        isPrivate={isPrivate}
        toProfile={toProfile}
        lang={lang}
        badgeClass={badgeClass}/>
}