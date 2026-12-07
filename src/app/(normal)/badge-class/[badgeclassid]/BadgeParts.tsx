import {Badge, Profile} from '@sola/sdk'
import {Dictionary} from '@/lang'
import {cfImage, displayProfileName, getAvatar, profilePath} from '@/utils'
import Avatar from '@/components/Avatar'
import DynamicShowTime from './FormatTimeClientOnly'

// Pieces shared by the badge and badge-class pages.

/** "Creator" chip: the issuing group when there is one, otherwise the creator's profile. */
export function CreatorLink({lang, creator, groupCreator, className}: {
    lang: Dictionary,
    creator: Profile,
    groupCreator?: Profile,
    className: string
}) {
    const who = groupCreator || creator
    return <a href={groupCreator ? `/group/${who.name}` : profilePath(who)} className={className}>
        <div className="font-semibold">{lang['Creator']}</div>
        <Avatar className="mx-2" profile={who} size={24}/>
        <div>{displayProfileName(who)}</div>
    </a>
}

/** Receiver, reason and create time of one minted badge. */
export function BadgeReceipt({lang, badge}: {lang: Dictionary, badge: Pick<Badge, 'owner' | 'content' | 'created_at'>}) {
    return <>
        <div className="mb-3">
            <div className={"font-semibold mb-1"}>{lang['Receiver']}</div>
            <a href={profilePath(badge.owner)}
               className="flex-row-item-center">
                <img
                    className="w-6 h-6 rounded-full mr-2"
                    src={cfImage(getAvatar(badge.owner.id, badge.owner.image_url), { width: 48, height: 48, fit: 'cover' })} alt=""/>
                {badge.owner.nickname || badge.owner.name}
            </a>
        </div>

        {!!badge.content &&
            <div className="mb-3">
                <div className={"font-semibold mb-1"}>{lang['Reason']}</div>
                <div className="flex-row-item-center">
                    {badge.content}
                </div>
            </div>
        }

        <div>
            <div className={"font-semibold mb-1"}>{lang['Create Time']}</div>
            <div className="flex-row-item-center">
                <DynamicShowTime time={badge.created_at}/>
            </div>
        </div>
    </>
}
