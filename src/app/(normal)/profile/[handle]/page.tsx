import {CANONICAL_ORIGIN} from '@/app/config'
import {
    ProfileData,
    ProfileDataProps,
} from "@/app/(normal)/profile/[handle]/data"
import {redirect} from "next/navigation"
import BtnShowAddress from "@/app/(normal)/profile/[handle]/BtnShowAddress"
import {selectLang} from "@/app/actions"
import BtnProfileQrcode from "@/app/(normal)/profile/[handle]/BtnProfileQrcode"
import ClickToCopy from "@/components/client/ClickToCopy"
import MessageButton from "@/components/client/MessageButton"
import {buttonVariants} from "@/components/shadcn/Button"
import TabGroups from "@/app/(normal)/profile/[handle]/TabGroups/TabGroups"
import TabEvents from "@/app/(normal)/profile/[handle]/TabEvents/TabEvents"
import TabBadges from "@/app/(normal)/profile/[handle]/TabBadges/TabBadges"
import TabVouchers from "@/app/(normal)/profile/[handle]/TabVouchers/TabVouchers"
import NavTabs from "@/components/client/NavTabs"
import Avatar from '@/components/Avatar'
import {HandleCorner, SocialLinks} from '@/app/(normal)/ProfileHeaderParts'
import SelectedBadgeWannaSend from '@/components/client/SelectedBadgeWannaSend'
import {displayProfileName, getAvatar, isPlatformAdmin, pickSearchParam, AsyncProps, profilePath, profileHandle} from '@/utils'
import {Badge} from '@/components/shadcn/Badge'
import {cache} from 'react'

export const dynamic = 'force-dynamic'

const cachedProfileData = cache(ProfileData)

export async function generateMetadata(props: AsyncProps<ProfileDataProps>) {
    const searchParams = await props.searchParams

    const {
        tab
    } = searchParams

    const params = await props.params

    const {
        handle
    } = params

    const data = await cachedProfileData(handle, pickSearchParam(tab))
    if (!data.profile) {
        redirect('/error')
    } else {
        return {
            title: `${displayProfileName(data.profile)} | Social Layer`,
            openGraph: {
                title: `${displayProfileName(data.profile)} | Social Layer`,
                description: data.profile.bio || undefined,
                type: 'website',
                url: `${CANONICAL_ORIGIN}${profilePath(data.profile)}`,
                images: getAvatar(data.profile.id, data.profile.image_url),
            }
        }
    }
}

export default async function Profile(props: AsyncProps<ProfileDataProps>) {
    const searchParams = await props.searchParams

    const {
        tab: _tab,
        list
    } = searchParams

    const params = await props.params

    const {
        handle
    } = params

    const {profile, currProfile, isSelf, tab} = await cachedProfileData(handle, pickSearchParam(_tab))
    const lang = (await selectLang()).lang

    return <div className="bg-[#f8f8f8] min-h-svh w-full">
        <div className="page-width bg-[#f8f8f8] min-h-svh pl-0! pr-0! pt-0 sm:pt-6 pb-16!">
            <div className="flex flex-col items-start sm:flex-row">
                <div className="bg-white w-full sm:w-[375px] mb-3 relative">
                    <img src="/images/profile_bg.png" className="w-full h-[140px]"/>
                    <HandleCorner name={profile.name} editHref={isSelf ? `${profilePath(profile)}/edit` : undefined}/>

                    <div className="px-3 mt-[-40px]">
                        <Avatar profile={profile} size={60}/>
                        <div className="flex-row-item-center my-2">
                            <div className="font-semibold text-5">{profile.nickname || profile.name}</div>
                            {/* Platform-admin status is only ever knowable about
                                yourself: `admin` lives in the API's :self view,
                                so someone else's profile never carries it. */}
                            {isSelf && isPlatformAdmin(currProfile) &&
                                <Badge variant="hosting" className="ml-2">{lang['Admin']}</Badge>
                            }
                            {isSelf &&
                                <>
                                    {!!currProfile!.eth &&
                                        <BtnShowAddress address={currProfile!.eth} label={{
                                            title: lang['Wallet Address'],
                                            close: lang['Close'],
                                            copy: lang['Copy']
                                        }}>
                                            <i className="uil-wallet h-5 px-2 bg-gray-100 rounded-lg flex-row-item-center ml-2 cursor-pointer hover:bg-gray-200"/>
                                        </BtnShowAddress>}
                                    {!!currProfile!.email &&
                                        <BtnShowAddress address={currProfile!.email} label={{
                                            title: lang['Email Address'],
                                            close: lang['Close'],
                                            copy: lang['Copy']
                                        }}>
                                            <i className="uil-envelope h-5 px-2 bg-gray-100 rounded-lg flex-row-item-center ml-2 cursor-pointer hover:bg-gray-200"/>
                                        </BtnShowAddress>
                                    }
                                </>
                            }
                            <BtnProfileQrcode profile={profile}>
                                <i className="uil-qrcode-scan h-5 px-2 bg-gray-100 rounded-lg flex-row-item-center ml-2 cursor-pointer hover:bg-gray-200"/>
                            </BtnProfileQrcode>
                            {/* The user id: what support and admin tools ask for, and the only
                                stable link for accounts without a handle. */}
                            <ClickToCopy text={profile.id}
                                         className="h-5 px-2 bg-gray-100 rounded-lg flex-row-item-center ml-2 text-xs cursor-pointer hover:bg-gray-200 whitespace-nowrap">
                                {lang['Copy user ID']}
                            </ClickToCopy>
                            {!isSelf && !!currProfile &&
                                <MessageButton user={profile.name || profile.id} viewerId={currProfile.id} label={lang['DM Message']}
                                               className="h-5 px-2 bg-gray-100 rounded-lg flex-row-item-center ml-2 text-xs hover:bg-gray-200">
                                    <i className="uil-envelope mr-1"/>{lang['DM Message']}
                                </MessageButton>
                            }
                        </div>
                        {!!profile.social_links &&
                            <SocialLinks links={profile.social_links} durationClass="duration-300"/>
                        }

                        {!!profile.bio &&
                            <div className="text-xs mb-3">
                                {profile.bio}
                            </div>
                        }

                        {!!currProfile && <SelectedBadgeWannaSend
                            lang={lang}
                            toProfileHandle={profile.name !== currProfile.name ? profile.name : undefined}
                            profileDetail={currProfile}>
                            <div
                                className={`${buttonVariants({variant: 'special'})} w-full my-4 cursor-pointer`}>
                                <i className="uil-message mr-1 text-xl"/>
                                <span>
                                        {currProfile.name === profile.name
                                            ? lang['Send a badge']
                                            : lang['Send a badge to [1]'].replace('[1]', displayProfileName(profile))
                                        }
                                    </span>
                            </div>
                        </SelectedBadgeWannaSend>
                        }
                    </div>
                </div>

                <div className="flex-1 sm:ml-6 px-3 w-full">
                    {/* Only the selected tab's panel is built, so switching
                        never pays for a list nobody asked to see — and it's a
                        soft navigation, so the page isn't reloaded to do it. */}
                    <NavTabs
                        current={tab}
                        basePath={profilePath(profile)}
                        tabs={[
                            {key: 'events', label: lang['Events']},
                            {key: 'groups', label: lang['Groups']},
                            {key: 'badges', label: lang['Badges']},
                            ...(isSelf ? [{key: 'sending', label: lang['Sending']}] : [])
                        ]}>
                        <div className="tab-contents">
                            {tab === 'groups' && <TabGroups profile={profile}/>}

                            {tab === 'events' && <TabEvents name={profileHandle(profile)} list={pickSearchParam(list)}/>}

                            {tab === 'badges' && <TabBadges name={profileHandle(profile)}
                                                            isSelf={isSelf}/>
                            }

                            {tab === 'sending' && <TabVouchers name={profileHandle(profile)}/>}
                        </div>
                    </NavTabs>
                </div>
            </div>
        </div>
    </div>
}
