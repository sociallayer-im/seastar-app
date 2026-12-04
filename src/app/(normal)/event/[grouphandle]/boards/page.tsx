import {analyzeGroupMembershipAndCheckProfilePermissions} from '@/utils'
import {redirect} from 'next/navigation'
import {getGroupDetailByName, getCategories, getTeams} from '@sola/sdk'
import {getCurrProfile, getServerSideAuth, selectLang} from '@/app/actions'
import {CLIENT_MODE, DISCUSSION} from '@/app/config'
import BoardManagement from './BoardManagement'

export default async function BoardsPage(props: {params: Promise<{grouphandle: string}>}) {
    const {lang} = await selectLang()
    const {grouphandle} = await props.params
    const authToken = await getServerSideAuth()
    const currProfile = await getCurrProfile()
    if (!authToken || !currProfile) redirect(`/signin?return=/event/${grouphandle}/boards`)

    const groupDetail = await getGroupDetailByName({
        params: {groupName: grouphandle, authToken}, clientMode: CLIENT_MODE
    })
    if (!groupDetail || !DISCUSSION || !groupDetail.discussion_enabled) redirect('/404')

    const {isManager} = analyzeGroupMembershipAndCheckProfilePermissions(groupDetail, currProfile)
    if (!isManager) redirect(`/event/${groupDetail.name}?tab=discussion`)

    const [categories, teams] = await Promise.all([
        getCategories({params: {groupId: groupDetail.id, authToken}, clientMode: CLIENT_MODE}).catch(() => []),
        getTeams({params: {groupId: groupDetail.id, authToken}, clientMode: CLIENT_MODE}).catch(() => [])
    ])

    return <div className="page-width-md min-h-[calc(100svh-48px)] px-3 py-6">
        <BoardManagement lang={lang} group={groupDetail} categories={categories} teams={teams}/>
    </div>
}
