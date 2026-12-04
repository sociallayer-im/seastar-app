import {analyzeGroupMembershipAndCheckProfilePermissions} from '@/utils'
import {redirect} from 'next/navigation'
import {getGroupDetailByName, getTeams, getMembershipByGroupId} from '@sola/sdk'
import {getCurrProfile, getServerSideAuth, selectLang} from '@/app/actions'
import {CLIENT_MODE} from '@/app/config'
import TeamManagement from './TeamManagement'

export default async function TeamsPage(props: {params: Promise<{grouphandle: string}>}) {
    const {lang} = await selectLang()
    const authToken = await getServerSideAuth()
    const currProfile = await getCurrProfile()
    if (!authToken || !currProfile) {
        redirect(`/signin?return=/event/${(await props.params).grouphandle}/teams`)
    }

    // With the token, and load-bearing: TeamManagement seeds every checkbox
    // from this roster, so without it the private teams would show as having
    // nobody in them.
    const groupDetail = await getGroupDetailByName({
        params: {groupName: (await props.params).grouphandle, authToken},
        clientMode: CLIENT_MODE
    })
    if (!groupDetail) redirect('/404')

    const {isManager} = analyzeGroupMembershipAndCheckProfilePermissions(groupDetail, currProfile)
    // The API refuses anyway; this keeps a non-manager off a page whose every
    // control would 403.
    if (!isManager) redirect(`/group/${groupDetail.name}?tab=members`)

    const [teams, roster] = await Promise.all([
        getTeams({params: {groupId: groupDetail.id, authToken}, clientMode: CLIENT_MODE}).catch(() => []),
        groupDetail.memberships
            ? Promise.resolve(groupDetail.memberships)
            : getMembershipByGroupId({params: {groupId: groupDetail.id, authToken}, clientMode: CLIENT_MODE})
    ])

    return <div className="page-width-md min-h-[calc(100svh-48px)] px-3 py-6">
        <TeamManagement lang={lang} group={groupDetail} teams={teams}
            members={roster}/>
    </div>
}
