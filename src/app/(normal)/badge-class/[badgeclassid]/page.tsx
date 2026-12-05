import BadgeClassPageData, {
    BadgeClassPageDataProps
} from "@/app/(normal)/badge-class/[badgeclassid]/data"
import {cfImage, AsyncProps} from '@/utils'
import {selectLang} from '@/app/actions'
import {buttonVariants} from '@/components/shadcn/Button'
import {Badge} from '@sola/sdk'
import NoData from '@/components/NoData'
import {cache} from 'react'
import {BadgeReceipt, CreatorLink} from './BadgeParts'

const cachedBadgeClassPageData = cache(BadgeClassPageData)

export async function generateMetadata(props: AsyncProps<BadgeClassPageDataProps>) {
    const searchParams = await props.searchParams

    const {
        to
    } = searchParams

    const params = await props.params

    const {
        badgeclassid
    } = params

    const {badgeClass, isOwner, isPrivate} = await cachedBadgeClassPageData(badgeclassid, to)
    const title = isPrivate && !isOwner ? 'Private Badge' : badgeClass.title
    return {
        title: `${title} | Social Layer`,
    }
}

export default async function BadgeClassPage(props: AsyncProps<BadgeClassPageDataProps>) {
    const searchParams = await props.searchParams

    const {
        to
    } = searchParams

    const params = await props.params

    const {
        badgeclassid
    } = params

    const data = await cachedBadgeClassPageData(badgeclassid, to)

    return data.isPrivate && !data.isOwner
        ? <PrivateBadgeClassPage {...data} />
        : <PublicBadgeClassPage {...data} />
}


async function PublicBadgeClassPage({badgeClass, badges, isOwner, groupCreator}: Awaited<ReturnType<typeof BadgeClassPageData>>) {
    const {lang} = await selectLang()
    return <div className="page-width min-h-[calc(100vh-48px)] pt-6! pb-16!">
        <div className="w-full flex flex-col sm:flex-row justify-start items-start">
            <div className="w-full sm:w-[300px] shrink-0 grid grid-cols-1 gap-6">
                <img src={cfImage(badgeClass.image_url, { width: 320, height: 320, fit: 'cover' })}
                     alt=""
                     className="w-[224px] h-[224px]  mx-auto object-cover rounded-full"/>

                <div className="font-semibold text-2xl text-center">{badgeClass.title}</div>

                <div className="grid grid-cols-1 gap-3 text-sm">
                    <CreatorLink lang={lang} creator={badgeClass.creator} groupCreator={groupCreator}
                                 className="w-full whitespace-nowrap flex-row-item-center justify-center mx-auto bg-secondary rounded-full p-2"/>
                </div>

                {isOwner &&
                    <a className={`${buttonVariants({variant: "special"})} w-full`}
                       href={`/badge-class/${badgeClass.id}/send-badge`}>
                        <i className="uil-message text-xl"/>
                        {lang['Send a badge']}
                    </a>
                }
            </div>

            <div className="flex-1 sm:ml-8 w-full">
                <div className="my-3">
                    <span className="sm:text-2xl font-semibold mr-2 text-base">{badges.length}</span>
                    <span className="sm:text-xl text-base">{lang['Receivers']}</span>
                </div>

                {!badges.length && <div className="p-7 bg-secondary rounded-lg mb-3 text-sm">
                    <NoData/>
                </div>}

                {
                    badges.map((badge: Badge, i: number) => {
                        return <div key={i} className="p-3 bg-secondary rounded-lg mb-3 text-sm w-full">
                            <BadgeReceipt lang={lang} badge={badge}/>
                        </div>
                    })
                }
            </div>
        </div>
    </div>
}

async function PrivateBadgeClassPage({badgeClass}: Awaited<ReturnType<typeof BadgeClassPageData>>) {
    const {lang} = await selectLang()

    return <div className="page-width min-h-[calc(100vh-48px)] pt-6! pb-16!">
        <div className="w-full flex flex-col sm:flex-row justify-start items-start">
            <div className="w-full sm:w-[300px] shrink-0 grid grid-cols-1 gap-6">
                <img src={`/images/badge_private.png`}
                     alt=""
                     className="w-[224px] h-[224px]  mx-auto object-cover rounded-full"/>

                <div className="font-semibold text-2xl text-center">🔒</div>

                <div className="grid grid-cols-1 gap-3 text-sm">
                    <CreatorLink lang={lang} creator={badgeClass.creator}
                                 className="w-full whitespace-nowrap flex-row-item-center justify-center mx-auto bg-secondary rounded-full p-2"/>
                </div>
            </div>

            <div className="flex-1 sm:ml-8">
                <div className="mb-3 text-yellow-500 flex-row-item-center p-2 bg-amber-50 rounded-lg">
                    <i className="uil-info-circle text-2xl mr-2"/>
                    <div><b>{lang["Privacy Badge"]}</b>: {lang['Only the creator and the recipient of the badge can view the details']}</div>
                </div>
                <div className="p-8 bg-secondary rounded-lg mb-3 text-sm">
                    <NoData/>
                </div>
            </div>
        </div>
    </div>
}
