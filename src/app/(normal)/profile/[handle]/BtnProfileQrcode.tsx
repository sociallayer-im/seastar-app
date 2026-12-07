'use client'

import useModal from "@/components/client/Modal/useModal"
import {ReactNode, useRef} from "react"
import QRcode from "@/components/client/QRcode"
import {cfImage, getAvatar, profilePath} from "@/utils"
import {Profile} from '@sola/sdk'

export default function BtnProfileQrcode(props: { profile: Profile, children: ReactNode }) {
    const {openModal, showLoading, closeModal} = useModal()
    const handleShowQrcode = () => {
        const loadingId = showLoading()
        const bg = new Image()
        bg.src = '/images/qrcode_bg.png'
        bg.onload = () => {
            closeModal(loadingId)
            openModal({
                content: () => <ProfileCard profile={props.profile} close={close}/>
            })
        }
    }

    return <div onClick={handleShowQrcode}>
        {props.children}
    </div>
}

function ProfileCard(props: {profile: Profile,  close: () => void }) {
    const cardRef = useRef(null)

    const url = `${window.location.origin}${profilePath(props.profile)}`
    return <div className="w-[316px] h-[486px]">
        <div className="card relative w-[316px] h-[486px]" ref={cardRef}>
            <img src="/images/qrcode_bg.png"
                className="block w-[316px] h-[486px] absolute left-0 top-0" alt=""/>
            <div className="absolute left-[106px] top-[185px] w-[104px] h-[104px]">
                <QRcode size={[104, 104]} text={url}/>
            </div>
            <img className='avatar w-[32px] h-[32px] rounded-full block absolute left-[142px] top-[222px]'
                src={cfImage(getAvatar(props.profile.id, props.profile.image_url), { width: 80, height: 80, fit: 'cover' })} alt=""/>
            <div className="absolute font-semibold text-base text-center top-[330px] leading-[22px] w-full">
                {props.profile.nickname || props.profile.name}
            </div>
        </div>
    </div>
}
