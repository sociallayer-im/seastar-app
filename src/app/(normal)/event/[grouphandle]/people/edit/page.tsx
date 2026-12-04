import {redirect} from 'next/navigation'
import {getGroupDetailByName} from '@sola/sdk'
import {getCurrProfile, getServerSideAuth, selectLang} from '@/app/actions'
import {CLIENT_MODE, SOCIAL_PROFILE} from '@/app/config'
import SocialProfileForm from './SocialProfileForm'

export default async function EditSocialProfilePage(props: {params: Promise<{grouphandle: string}>}) {
    const {lang} = await selectLang()
    const {grouphandle} = await props.params
    const authToken = await getServerSideAuth()
    const groupDetail = await getGroupDetailByName({params: {groupName: grouphandle, authToken}, clientMode: CLIENT_MODE})
    if (!groupDetail || !SOCIAL_PROFILE || !groupDetail.social_profile_enabled) redirect('/404')

    const currProfile = await getCurrProfile()
    if (!authToken || !currProfile) redirect(`/signin?return=/event/${grouphandle}/people/edit`)

    return <div className="page-width min-h-[calc(100svh-48px)] py-6">
        <SocialProfileForm lang={lang} group={groupDetail}/>
    </div>
}
