import {SocialMedia} from '@sola/sdk'
import {Media_Meta} from '@/utils/social_media_meta'
import CopyText from '@/components/client/CopyText'
import ClickToCopy from '@/components/client/ClickToCopy'

// Header pieces shared by the profile and group pages.

/** Top-right handle: a link to the settings page for the owner, click-to-copy for everyone else. */
export function HandleCorner({name, editHref}: {name: string, editHref?: string}) {
    return <div className="absolute right-3 top-3">
        {editHref
            ? <a className="flex-row-item-center hover:text-blue-500 cursor-pointer" href={editHref}>
                <div className='text-xs'>{name}</div>
                <i className="cursor-pointer uil-cog text-lg ml-1"/>
            </a>
            : <ClickToCopy text={name}>
                <div className="flex-row-item-center hover:text-blue-500 cursor-pointer">
                    <div className='text-xs'>{name}</div>
                    <i className="uil-copy-alt ml-1"/>
                </div>
            </ClickToCopy>
        }
    </div>
}

/** Social link icons that expand on hover/focus to show each value. */
export function SocialLinks({links, durationClass}: {links: SocialMedia, durationClass: string}) {
    return <div tabIndex={0}
                className={`inline-block max-h-7 hover:max-h-[200px] transition-all ${durationClass} overflow-hidden mb-3 cursor-pointer group`}>
        <div className="flex flex-row justify-start text-xs group-hover:flex-col">
            {(Object.keys(links) as Array<keyof SocialMedia>).map((key) => {
                return <div key={key}
                            className="flex-row-item-center grow-0 shrink-0">
                    <div className="w-8 text-center">
                        <i className={`${Media_Meta[key]!.icon} text-lg mr-1`}/>
                    </div>
                    {Media_Meta[key]!.valueType === 'url' ?
                        <a href={links[key]!}
                           className="group-hover:inline hidden hover:underline"
                           target="_blank">{links[key]}</a>
                        : <a className="group-hover:inline hidden hover:underline">
                            <CopyText
                                value={links[key]}>
                                {links[key]}
                            </CopyText>
                        </a>
                    }
                </div>
            })}
        </div>
    </div>
}
