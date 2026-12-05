import BadgePageData, {BadgePageDataProps} from "@/app/(normal)/badge/[badgeid]/data"
import {cfImage, awaitProps, AsyncProps} from '@/utils'
import {selectLang} from '@/app/actions'
import NoData from '@/components/NoData'
import SwapBtn from '@/app/(normal)/badge/[badgeid]/SwapBtn'
import {BadgeReceipt, CreatorLink} from '@/app/(normal)/badge-class/[badgeclassid]/BadgeParts'


export default async function BadgePage(props: AsyncProps<BadgePageDataProps>) {
    const data = await BadgePageData(await awaitProps(props))

    return data.isPrivate && !data.isOwner
        ? <PrivateBadge {...data} />
        : <PublicBadge {...data}/>
}


async function PublicBadge({badge, isOwner, groupCreator}: Awaited<ReturnType<typeof BadgePageData>>) {
    const {lang} = await selectLang()
    return <div className="page-width min-h-[calc(100vh-48px)] pt-6! pb-16!">
        <div className="w-full flex flex-col justify-start items-start">
            <div className="w-full max-w-[500px] mx-auto shrink-0 grid grid-cols-1 gap-6">
                <img src={cfImage(badge.badge_class.image_url, { width: 320, height: 320, fit: 'cover' })}
                       width={160} height={160}
                       alt=""
                       className="w-[160px] h-[160px]  mx-auto object-cover rounded-full"/>

                <div className="font-semibold text-2xl text-center">{badge.badge_class.title}</div>

                <div className="grid grid-cols-1 gap-3 text-sm">
                    <CreatorLink lang={lang} creator={badge.creator} groupCreator={groupCreator}
                                 className="whitespace-nowrap flex-row-item-center justify-center mx-auto bg-secondary rounded-full py-2 px-3"/>
                </div>
            </div>

            <div className="w-full max-w-[500px] mx-auto p-3 bg-secondary rounded-lg mb-3 text-sm mt-6">
                <BadgeReceipt lang={lang} badge={badge}/>
            </div>

            {isOwner &&
                <div className="w-full max-w-[500px] mx-auto py-3 mb-3 text-sm">
                    <SwapBtn badge={badge}/>
                </div>
            }
        </div>
    </div>
}

async function PrivateBadge({groupCreator, badge}: Awaited<ReturnType<typeof BadgePageData>>) {
    const {lang} = await selectLang()

    return <div className="page-width min-h-[calc(100vh-48px)] pt-6! pb-16!">
        <div className="w-full flex flex-col justify-start items-start">
            <div className="w-full max-w-[500px] mx-auto shrink-0 grid grid-cols-1 gap-6">
                <img src={"/images/badge_private.png"}
                       width={160} height={160}
                       alt=""
                       className="w-[160px] h-[160px]  mx-auto object-cover rounded-full"/>

                <div className="font-semibold text-2xl text-center">🔒</div>

                <div className="grid grid-cols-1 gap-3 text-sm">
                    <CreatorLink lang={lang} creator={badge.creator} groupCreator={groupCreator}
                                 className="whitespace-nowrap flex-row-item-center justify-center mx-auto bg-secondary rounded-full py-2 px-3"/>
                </div>
            </div>

            <div className="w-full max-w-[500px] mx-auto p-3 bg-secondary rounded-lg mb-3 text-sm mt-6">
                <NoData/>
            </div>

            <div
                className="mb-3 text-yellow-500 flex-row-item-center p-2 mx-auto w-full max-w-[500px] bg-amber-50 rounded-lg">
                <i className="uil-info-circle text-2xl mr-2"/>
                <div>
                    <b>{lang["Privacy Badge"]}</b>: {lang['Only the creator and the recipient of the badge can view the details']}
                </div>
            </div>

        </div>
    </div>
}