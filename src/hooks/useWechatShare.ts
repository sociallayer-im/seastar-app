'use client'

import {useEffect} from 'react'
import {wechatJsSdkAvailable, wechatReady} from '@/utils/wechatJsSdk'

export interface WechatShareData {
    title: string
    desc: string
    link: string
    imgUrl: string
}

/**
 * Configures WeChat's native "..." share sheet (Send to Chat / Moments) for
 * the current page, when opened inside WeChat's in-app browser.
 *
 * A no-op everywhere else: outside WeChat's browser there is no `wx` bridge
 * and no native share sheet to configure — the plain share-intent buttons
 * next to this cover that case instead.
 */
export default function useWechatShare(data: WechatShareData | null) {
    useEffect(() => {
        if (!data || !wechatJsSdkAvailable()) return

        let cancelled = false
        // A failed config (stale ticket, mismatched url, wrong domain) is
        // logged by wechatReady; the plain share buttons stay usable.
        wechatReady().then(wx => {
            if (cancelled || !wx) return
            wx.updateAppMessageShareData(data)
            wx.updateTimelineShareData({title: data.title, link: data.link, imgUrl: data.imgUrl})
        })

        return () => {
            cancelled = true
        }
    }, [data])
}
