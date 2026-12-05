import {awaitProps} from '@/utils'
import type {ReactNode} from 'react'
import GroupEventSettingData, { GroupEventSettingDataProps } from "@/app/(normal)/event/[grouphandle]/setting/data"
import { selectLang } from "@/app/actions"
import ExportEventParticipantBtn from "@/components/client/ExportEventParticipantBtn"
import ExportGroupEventBtn from "@/components/client/ExportGroupEventBtn"
import { buttonVariants } from "@/components/shadcn/Button"
import { DISCUSSION } from "@/app/config"

export default async function GroupEventSettingPage(props: GroupEventSettingDataProps) {
    const { groupDetail, venues, tracks, isManager } = await GroupEventSettingData(await awaitProps(props))
    const { lang } = await selectLang()

    return <div className="min-h-[calc(100svh-48px)] w-full">
        <div className="page-width-md min-h-[calc(100svh-48px)] px-3 pb-12! pt-0">
            <div className="py-6 font-semibold text-center text-xl">{lang['Group Event Setting']}</div>
            <div className="flex flex-col max-w-[800px] mx-auto">
                {/* The group's own profile (name, avatar, bio, links). Lives on
                    the /group route rather than /event, so it was reachable
                    only by typing the URL — every other setting on this page
                    had an entry point and this one did not. */}
                {/* The group's own profile (name, avatar, bio, links). Lives on
                    the /group route rather than /event, so it was reachable
                    only by typing the URL — every other setting on this page
                    had an entry point and this one did not. */}
                <SettingLink href={`/group/${groupDetail.name}/edit`} label={lang['Group Profile']}/>
                <SettingLink href={`/event/${groupDetail.name}/venues`} label={lang['Venues']} value={venues.length}/>
                <SettingLink href={`/event/${groupDetail.name}/teams`} label={lang['Teams']}/>
                {DISCUSSION && groupDetail.discussion_enabled &&
                    <SettingLink href={`/event/${groupDetail.name}/boards`} label={lang['Discussion Boards']}/>}
                <SettingLink href={`/event/${groupDetail.name}/tracks`} label={lang['Event Programs']} value={tracks.length}/>
                <SettingLink href={`/event/${groupDetail.name}/popup-city`} label={lang['Pop-up Cities']}
                    value={groupDetail.start_date ? lang['Enabled'] : lang['Not set']}/>
                <SettingLink href={`/event/${groupDetail.name}/tags`} label={lang['Tags']}
                    value={groupDetail.event_tag_list?.length || 0}/>
                <SettingLink href={`/event/${groupDetail.name}/timezone`} label={lang['Timezone']}
                    value={groupDetail.timezone || 'UTC'}/>
                <SettingLink href={`/event/${groupDetail.name}/banner`} label={lang['Banner']}/>
                <SettingLink href={`/event/${groupDetail.name}/permission`} label={lang['Event Permission']}/>
                {isManager &&
                    <SettingLink href={`/event/${groupDetail.name}/setting/email-members`} label="Email Members"
                        value={`${groupDetail.memberships_count ?? 0} members`}/>}

                <div className="flex sm:flex-row flex-col items-center justify-end gap-3">
                    <ExportGroupEventBtn lang={lang} groupId={groupDetail.id} />
                    <ExportEventParticipantBtn lang={lang} groupId={groupDetail.id} />
                    <SettingLink href={`https://dashboard.sola.day/event/${groupDetail.name}`} label="Dashboard" className=""/>
                </div>
            </div>
        </div>
    </div>
}

// One row of the settings list: a label, an optional current value, an arrow.
function SettingLink({href, label, value, className = 'mb-3'}: {
    href: string, label: string, value?: ReactNode, className?: string
}) {
    return <a href={href} className={`${buttonVariants({ variant: 'secondary' })} w-full ${className}`}>
        <div className="flex-row-item-center w-full justify-between">
            <div>{label}</div>
            <div className="font-normal flex-row-item-center">
                {value !== undefined && <div>{value}</div>}
                <i className="uil-arrow-right text-2xl" />
            </div>
        </div>
    </a>
}
