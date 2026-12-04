import { getCurrProfile, selectLang } from "@/app/actions"
import Link from "next/link"
import Img from "@/components/Img"
import LangSwitcher from "@/components/client/LangSwitcher"
import ProfileMenu from "@/components/client/ProfileMenu"
import { headers } from "next/headers"
import HeaderSearchBar from "@/components/client/HeaderSearchBar"
import HeaderSignInBtn from "@/components/client/HeaderSignInBtn"
import MessagesHeaderLink from "@/components/client/MessagesHeaderLink"
import {MESSAGES} from "@/app/config"

export default async function Header({sticky = true}:{sticky?: boolean}) {
    const { type, lang } = await selectLang()
    const headersList = await headers()

    const currentPath = headersList.get('x-current-path')
    const profile = await getCurrProfile()

    return <header className={`w-full h-[48px] shadow-sm bg-(--background) ${sticky ? 'sticky top-0 z-999' : ''}`}>
        <div className="page-width w-full flex-row-item-center justify-between items-center h-[48px]">
            <div className="flex-row-item-center">
                <Link href="/" prefetch={false} className="sm:block hidden">
                    <Img src={process.env.NEXT_PUBLIC_APP_LOGO || '/images/logo_horizontal.svg'} width={102} height={32} priority alt={process.env.NEXT_PUBLIC_APP_TITLE || "Social Layer"}/>
                </Link>
                <Link href="/" prefetch={false} className="sm:hidden block">
                    <Img src="/images/sola_logo_compact.png" width={32} height={32} priority alt="Social Layer"/>
                </Link>
                <Link href="/discover" prefetch={false}
                   className={`ml-3 text-xs font-semibold ${currentPath?.includes('discover') ? 'text-primary-foreground' : ''}`}>
                    {lang['Discover']}
                </Link>
                {!!profile && <Link href="/my-events/attended" prefetch={false}
                                 className={`ml-3 text-xs font-semibold ${currentPath?.includes('/my-events/') ? 'text-primary-foreground' : ''}`}>
                    {lang['My Events']}
                </Link>}
                {/* Signed-in only, like My Events: the hub is entirely about
                    your own forms, and it redirects to /signin anyway. */}
                {!!profile && <Link href="/forms"
                                 className={`ml-3 text-xs font-semibold ${currentPath?.startsWith('/forms') ? 'text-primary-foreground' : ''}`}>
                    {lang['Forms']}
                </Link>}
            </div>
            <div className="flex-row-item-center text-xs relative">
                <HeaderSearchBar lang={lang} />
                <span className="w-[0.5px] h-3 bg-gray-400 mx-2" />
                <div className="cursor-pointer">
                    <LangSwitcher value={type} refresh={true} />
                </div>
                <span className="w-[0.5px] h-3 bg-gray-400 mx-2" />
                {MESSAGES && !!profile &&
                    <>
                        <MessagesHeaderLink label={lang['DM Messages']} active={!!currentPath?.startsWith('/messages')}/>
                        <span className="w-[0.5px] h-3 bg-gray-400 mx-2" />
                    </>
                }
                {
                    !profile ?
                        <HeaderSignInBtn lang={lang} />
                        :<ProfileMenu profile={profile} lang={lang} currentPath={currentPath!} />
                }
            </div>
        </div>
    </header>
}
