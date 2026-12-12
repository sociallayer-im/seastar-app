'use client'

import {isWechatBrowser} from '@/utils/wechat_pay'
import {WECHAT_LOGIN} from '@/app/config'

// WeChat's own SDK script — not npm-installed, WeChat serves it directly and
// expects pages to load it from here.
const JSSDK_SRC = 'https://res.wx.qq.com/open/js/jweixin-1.6.0.js'

// Every JS-SDK call any page makes: wx.config may run once per page, and a
// second call would replace the first one's list.
const JS_API_LIST = ['updateAppMessageShareData', 'updateTimelineShareData', 'openLocation']

declare global {
    interface Window {
        wx?: any
    }
}

let jssdkLoad: Promise<void> | null = null
let ready: {url: string, promise: Promise<any | null>} | null = null

function loadJsSdkScript(): Promise<void> {
    if (window.wx) return Promise.resolve()
    if (jssdkLoad) return jssdkLoad
    jssdkLoad = new Promise((resolve, reject) => {
        const script = document.createElement('script')
        script.src = JSSDK_SRC
        script.onload = () => resolve()
        script.onerror = () => reject(new Error('failed to load WeChat JS-SDK'))
        document.head.appendChild(script)
    })
    return jssdkLoad
}

/** Whether this page can use the JS-SDK: inside WeChat, on a build with WeChat set up (soda.fan). */
export function wechatJsSdkAvailable() {
    return WECHAT_LOGIN && isWechatBrowser()
}

/**
 * The configured `wx` for the current page, or null when the JS-SDK is not
 * available or its config fails (bad signature, domain not allowed). Signs
 * each page URL once.
 */
export function wechatReady(): Promise<any | null> {
    if (!wechatJsSdkAvailable()) return Promise.resolve(null)
    const url = window.location.href.split('#')[0]
    if (ready?.url === url) return ready.promise

    const promise = (async () => {
        try {
            const res = await fetch(`/api/wechat/jsapi-signature?url=${encodeURIComponent(url)}`)
            if (!res.ok) return null
            const {appId, timestamp, nonceStr, signature} = await res.json()
            await loadJsSdkScript()
            if (!window.wx) return null
            window.wx.config({debug: false, appId, timestamp, nonceStr, signature, jsApiList: JS_API_LIST})
            return await new Promise<any | null>(resolve => {
                window.wx.ready(() => resolve(window.wx))
                window.wx.error((err: unknown) => {
                    console.error('wechat jssdk config failed', err)
                    resolve(null)
                })
            })
        } catch (e) {
            console.error('wechat jssdk setup failed', e)
            return null
        }
    })()
    ready = {url, promise}
    return promise
}
