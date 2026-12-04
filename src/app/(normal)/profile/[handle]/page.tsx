import {CANONICAL_ORIGIN} from '@/app/config'
import {
    ProfileData,
    ProfileDataProps,
} from "@/app/(normal)/profile/[handle]/data"
import {redirect} from "next/navigation"
import BtnShowAddress from "@/app/(normal)/profile/[handle]/BtnShowAddress"
import {selectLang} from "@/app/actions"
import BtnProfileQrcode from "@/app/(normal)/profile/[handle]/BtnProfileQrcode"
import MessageButton from "@/components/client/MessageButton"
import {buttonVariants} from "@/components/shadcn/Button"
import TabGroups from "@/app/(normal)/profile/[handle]/TabGroups/TabGroups"
import TabEvents from "@/app/(normal)/profile/[handle]/TabEvents/TabEvents"
import TabBadges from "@/app/(normal)/profile/[handle]/TabBadges/TabBadges"
import TabVouchers from "@/app/(normal)/profile/[handle]/TabVouchers/TabVouchers"
import NavTabs from "@/components/client/NavTabs"
import {Media_Meta} from "@/utils/social_media_meta"
import CopyText from "@/components/client/CopyText"
import {SocialMedia} from '@sola/sdk'
import Avatar from '@/components/Avatar'
import SelectedBadgeWannaSend from '@/components/client/SelectedBadgeWannaSend'
import {displayProfileName, getAvatar, isPlatformAdmin, pickSearchParam, AsyncProps} from '@/utils'
import {Badge} from '@/components/shadcn/Badge'
import ClickToCopy from '@/components/client/ClickToCopy'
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
                url: `${CANONICAL_ORIGIN}/profile/${data.profile.name}`,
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
                    <div className="absolute right-3 top-3">
                        {isSelf
                            ? <a className="flex-row-item-center hover:text-blue-500 cursor-pointer"
                                 href={`/profile/${profile.name}/edit`}>
                                <div className='text-xs'>{profile.name}</div>
                                <i className="cursor-pointer uil-cog text-lg ml-1"/>
                            </a>
                            : <ClickToCopy text={profile.name}>
                                <div className="flex-row-item-center hover:text-blue-500 cursor-pointer">
                                    <div className='text-xs'>{profile.name}</div>
                                    <i className="uil-copy-alt ml-1"/>
                                </div>
                            </ClickToCopy>
                        }
                    </div>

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
                            {!isSelf && !!currProfile &&
                                <MessageButton user={profile.name || profile.id} viewerId={currProfile.id} label={lang['DM Message']}
                                               className="h-5 px-2 bg-gray-100 rounded-lg flex-row-item-center ml-2 text-xs hover:bg-gray-200">
                                    <i className="uil-envelope mr-1"/>{lang['DM Message']}
                                </MessageButton>
                            }
                        </div>
                        {!!profile.social_links &&
                            <div tabIndex={0}
                                 className="inline-block max-h-7 hover:max-h-[200px] transition-all duration-300 overflow-hidden mb-3 cursor-pointer group">
                                <div className="flex flex-row justify-start text-xs group-hover:flex-col">
                                    {(Object.keys(profile.social_links!) as Array<keyof SocialMedia>).map((key) => {
                                        return <div key={key}
                                                    className="flex-row-item-center grow-0 shrink-0">
                                            <div className="w-8 text-center">
                                                <i className={`${Media_Meta[key]!.icon} text-lg mr-1`}/>
                                            </div>
                                            {Media_Meta[key]!.valueType === 'url' ?
                                                <a href={profile.social_links![key]!}
                                                   className="group-hover:inline hidden hover:underline"
                                                   target="_blank">{profile.social_links![key]}</a>
                                                : <a className="group-hover:inline hidden hover:underline">
                                                    <CopyText
                                                        value={profile.social_links![key]}>
                                                        {profile.social_links![key]}
                                                    </CopyText>
                                                </a>
                                            }
                                        </div>
                                    })
                                    }
                                </div>
                            </div>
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
                        basePath={`/profile/${profile.name}`}
                        tabs={[
                            {key: 'events', label: lang['Events']},
                            {key: 'groups', label: lang['Groups']},
                            {key: 'badges', label: lang['Badges']},
                            ...(isSelf ? [{key: 'sending', label: lang['Sending']}] : [])
                        ]}>
                        <div className="tab-contents">
                            {tab === 'groups' && <TabGroups profile={profile}/>}

                            {tab === 'events' && <TabEvents name={profile.name} list={pickSearchParam(list)}/>}

                            {tab === 'badges' && <TabBadges name={profile.name}
                                                            isSelf={isSelf}/>
                            }

                            {tab === 'sending' && <TabVouchers name={profile.name}/>}
                        </div>
                    </NavTabs>
                </div>
            </div>
        </div>
    </div>
}
