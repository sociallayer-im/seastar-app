import {CANONICAL_ORIGIN} from '@/app/config'
import GroupPageData, {GroupDataProps} from "@/app/(normal)/group/[handle]/data"
import {displayProfileName, getAvatar, pickSearchParam, AsyncProps} from '@/utils'
import {Badge} from "@/components/shadcn/Badge"
import {selectLang} from "@/app/actions"
import TabEvents from './TabEvents/TabEvents'
import TabBadges from "@/app/(normal)/group/[handle]/TabBadges/TabBadges"
import TabMembers from "@/app/(normal)/group/[handle]/TabMembers/TabMembers"
import TabVouchers from "@/app/(normal)/group/[handle]/TabVouchers/TabVouchers"
import Avatar from '@/components/Avatar'
import {HandleCorner, SocialLinks} from '@/app/(normal)/ProfileHeaderParts'
import CommentPanel from '@/components/client/CommentPanel'
import NavTabs from '@/components/client/NavTabs'
import { cache} from 'react'

export const dynamic = 'force-dynamic'

const cachedGroupPageData = cache(GroupPageData)

export async function generateMetadata(props: AsyncProps<GroupDataProps>) {
    const searchParams = await props.searchParams

    const {
        tab
    } = searchParams

    const params = await props.params

    const {
        handle
    } = params

    const {group} = await cachedGroupPageData(handle, pickSearchParam(tab))
    const lang = (await selectLang()).lang

    return {
        title: `${displayProfileName(group)} - ${lang['Group']} | ${process.env.NEXT_PUBLIC_APP_TITLE || "Social Layer"}`,
        openGraph: {
            title: `${displayProfileName(group)} - ${lang['Group']} | ${process.env.NEXT_PUBLIC_APP_TITLE || "Social Layer"}`,
            description: group.bio || undefined,
            type: 'website',
            url: `${CANONICAL_ORIGIN}/group/${group.name}`,
            images: getAvatar(group.id, group.image_url),
        }
    }
}

export default async function GroupPage(props: AsyncProps<GroupDataProps>) {
    const searchParams = await props.searchParams

    const {
        tab:_tab
    } = searchParams

    const params = await props.params

    const {
        handle
    } = params

    const {
        group,
        tab,
        currProfile,
        currUserIsManager,
        currUserIsIssuer,
        currUserIsMember,
        currUserIsOwner,
        currUserIsParentManager,
        members,
        teams,
        canSubmitEvent
    } = await cachedGroupPageData(handle, pickSearchParam(_tab))
    const lang = (await selectLang()).lang

    return <div className="bg-white min-h-svh w-full pb-16!">
        <div className="w-full mb-3 relative bg-[#f8f8f8]">
            <div className="h-[150px]" style={{background: 'url("/images/profile_bg.png")'}}>
                <div className="page-width relative">
                    <HandleCorner name={group.name} editHref={currUserIsOwner ? `/group/${group.name}/edit` : undefined}/>
                </div>
            </div>
            <div className="page-width pb-4!">
                <div>
                    <Avatar size={60} profile={group} className="mt-[-30px]"/>
                    <div className="flex-row-item-center my-2">
                        <div className="font-semibold text-5">{group.nickname || group.name}</div>
                        <Badge variant="outline" className="ml-1 text-xs italic">Group</Badge>
                    </div>
                    {!!group.location &&
                        <div className="flex-row-item-center my-2 text-sm">
                            <div className="mr-4"><i className="uil-location-point"></i>{group.location}</div>
                        </div>
                    }
                    <div className="text-xs my-3">
                        {group.bio}
                    </div>
                    {!!group.social_links &&
                        <SocialLinks links={group.social_links} durationClass="duration-1000"/>
                    }
                </div>
            </div>
        </div>

        <div className="page-width pl-0 pr-0 pb-12 pt-0">
            <div className="flex gap-6 items-start">
                {!!group.children?.length &&
                    <div className="hidden md:block w-[220px] shrink-0 pt-4">
                        <div className="font-semibold text-sm mb-3 text-gray-500">Sub Groups</div>
                        <div className="flex flex-col gap-2">
                            {group.children.map(child => (
                                <a key={child.id}
                                   href={`/group/${child.name}`}
                                   className="flex-row-item-center gap-2 px-3 py-2 rounded-lg bg-secondary hover:bg-gray-100 transition-colors">
                                    <Avatar size={32} profile={child}/>
                                    <div className="min-w-0">
                                        <div className="font-medium text-sm truncate">{child.nickname || child.name}</div>
                                        
                                    </div>
                                </a>
                            ))}
                        </div>
                    </div>
                }
                {/* No items-start: it shrink-wraps each child to its content,
                    which collapsed every tab panel to a few hundred pixels and
                    left most of a desktop row empty. The tab bar escaped it
                    only because it is passed w-full. */}
                <div className="flex flex-col flex-1 min-w-0">
                {/* Soft navigation, and the server builds only the tab that
                    was asked for — a group's badge or member list is not
                    something to fetch on the chance someone clicks. */}
                <NavTabs
                    className="w-full"
                    current={tab}
                    basePath={`/group/${group.name}`}
                    tabs={[
                        {key: 'events', label: lang['Events']},
                        {key: 'badges', label: lang['Badges']},
                        ...((currUserIsManager || currUserIsIssuer) ? [{key: 'sending', label: lang['Sending']}] : []),
                        {key: 'commend', label: lang['Comments']},
                        {key: 'members', label: lang['Members']}
                    ]}>
                    {tab === 'events' && <div className="grid grid-cols-1 gap-3 w-full">
                        <TabEvents handle={group.name}
                                   canPublishEvent={canSubmitEvent}
                                   currProfile={currProfile}/>
                    </div>
                    }

                    {tab === 'badges' && <div className="grid grid-cols-1 gap-3 w-full">
                        <TabBadges
                            handle={group.name}
                            isIssuer={currUserIsIssuer}
                            isManager={currUserIsManager}/>
                    </div>
                    }

                    {tab === 'members' && <div className="grid grid-cols-1 gap-3 w-full">
                        <TabMembers
                            group={group}
                            currProfile={currProfile}
                            lang={lang}
                            members={members}
                            isOwner={currUserIsOwner}
                            isMember={currUserIsMember}
                            isManager={currUserIsManager}
                            isParentManager={currUserIsParentManager}
                            teams={teams}/>
                    </div>
                    }

                    {tab === 'sending' && <div className="grid grid-cols-1 gap-3 w-full">
                        <TabVouchers handle={group.name}/>
                    </div>
                    }

                    {tab === 'commend' && <div className="py-4 w-full">
                        <CommentPanel
                            lang={lang}
                            currProfile={currProfile}
                            itemType="Group"
                            itemId={group.id}
                            commentType={'comment'}
                        />
                    </div>
                    }
                </NavTabs>
                </div>
            </div>
        </div>
    </div>
}

