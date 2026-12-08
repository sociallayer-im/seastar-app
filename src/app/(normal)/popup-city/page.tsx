import { getCurrProfile, selectLang } from '@/app/actions'
import { getPopupCities } from '@sola/sdk'
import Avatar from '@/components/Avatar'
import Img from '@/components/Img'
import { cfImage, displayProfileName, getAvatar, isPlatformAdmin } from '@/utils'
import DisplayDateTime from '@/components/client/DisplayDateTime'
import ManagActions from '@/components/client/ManagActions'
import { CLIENT_MODE } from '@/app/config'
import { anonymousRevalidate } from '@/app/publicCache'
import { popupCityStartFormat, popupCityStatus, sortPopupCities, todayYmd } from '@/utils/popupCity'
import { PopupCityStatusPill } from '@/components/client/PopupCities'
import PopupCityRequests from '@/components/client/PopupCityRequests'

export default async function PopupCityListPage() {
    const { lang } = await selectLang()
    const [currProfile, popupCities] = await Promise.all([
        getCurrProfile(),
        getPopupCities({ clientMode: CLIENT_MODE, revalidate: await anonymousRevalidate() })
    ])

    const today = todayYmd()
    const sortedPopupCities = sortPopupCities(popupCities, today)

    return <div className="page-width min-h-svh pt-0 sm:pt-6 pb-16!">
        {isPlatformAdmin(currProfile) && <PopupCityRequests lang={lang}/>}

        <h2 className="text-2xl font-semibold mb-3 md:flex-row flex items-center justify-between flex-col">
            {lang['Pop-up Cities']}
        </h2>

        <div className="grid md:grid-cols-4 sm:grid-cols-3 grid-cols-2 gap-2">
            {sortedPopupCities.map((popupCity, index) => {
                return <a key={index} href={`/event/${popupCity.group.name}`}
                    className="h-[292px] rounded-sm shadow-sm p-3 duration-200 hover:translate-y-[-6px] relative">
                    
                    <div className="relative rounded-sm h-[148px] mb-3 overflow-hidden bg-gray-100">
                        <PopupCityStatusPill status={popupCityStatus(popupCity, today)} lang={lang}/>
                        <Img className="object-cover w-full h-full rounded-sm"
                            width={227} height={148}
                            src={cfImage(popupCity.image_url || popupCity.banner_image_url || getAvatar(popupCity.id), { width: 454, height: 296, fit: 'cover' })} alt="" />
                    </div>
                    <div className="webkit-box-clamp-1 text-xs h-4">
                        {popupCity.start_date && popupCity.end_date && <>
                            <DisplayDateTime format={popupCityStartFormat(popupCity)} dataTimeStr={popupCity.start_date} />
                            <span className="mx-1">-</span>
                            <DisplayDateTime format={'MMM DD, YYYY'} dataTimeStr={popupCity.end_date} />
                        </>}
                    </div>
                    <div className="webkit-box-clamp-2 text-lg font-semibold leading-5 h-10 mb-4">
                        {popupCity.title}
                    </div>

                    <div className="flex items-end flex-row justify-between">
                        <div className="flex-1">
                            {!!popupCity.location && <div className="flex-row-item-center text-xs">
                                <i className={'uil-location-point mr-0.5'}></i>
                                <div className="webkit-box-clamp-1">{popupCity.location}</div>
                            </div>}
                            <div className="flex-row-item-center text-xs">
                                <Avatar profile={popupCity.group} size={14} className="mr-0.5" />
                                <div className="webkit-box-clamp-1">by {displayProfileName(popupCity.group)}</div>
                            </div>
                        </div>
                        <div
                            className="hidden sm:block whitespace-nowrap text-xs bg-primary py-1.5 px-2 rounded-sm font-semibold ml-1">
                            {lang['View events']}
                        </div>
                    </div>
                    {isPlatformAdmin(currProfile) &&
                        <ManagActions group={popupCity} popupCity={popupCity} lang={lang}/>}
                </a>
            })
            }
        </div>
    </div>
}
