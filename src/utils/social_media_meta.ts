import {SocialMedia} from "@sola/sdk"

export interface Media_Meta_Type {
    label: string
    icon: string,
    valueType: 'url' | 'username',
    eg: string
}

export const Media_Meta: { [index in keyof SocialMedia]: Media_Meta_Type } = {
    twitter: {
        label: 'X',
        icon: 'media-x',
        valueType: 'url',
        eg: 'eg. "https://x.com/xxx" \nor username "xxx" without "@"'
    },
    github: {
        label: 'Github',
        icon: 'media-github',
        valueType: 'url',
        eg: 'eg. https://github.com/xxxx \nor username "xxxx" without "@"'
    },
    discord: {
        label: 'Discord',
        icon: 'media-discord',
        valueType: 'username',
        eg: 'eg. sociallayer, username "xxxx" without "@"'
    },
    ens: {
        label: 'ENS',
        icon: 'media-ens',
        valueType: 'url',
        eg: 'eg. https://app.ens.domains/xxxx \nor xxxx.eth'
    },
    lens: {
        label: 'Lens',
        icon: 'media-lens',
        valueType: 'url',
        eg: 'eg. https://hay.xyz/u/xxxx \nor username "xxxx" without "@"'
    },
    nostr: {
        label: 'Nostr',
        icon: 'media-web',
        valueType: 'username',
        eg: 'eg. username "xxxx" without "@"'
    },
    // farcaster: {
    //     label: 'Farcaster',
    //     icon: 'media-farcaster',
    //     valueType: 'url',
    //     eg: 'eg. https://farcaster.app/xxxx \nor username "xxxx" without "@"'
    // },
    telegram: {
        label: 'Telegram',
        icon: 'media-telegram',
        valueType: 'url',
        eg: 'eg. https://t.me/xxxx \nor username "xxxx" without "@"'
    },
}

// The username inside each platform's profile URL; types without one store the raw value.
const PROFILE_URL_RE: Partial<Record<keyof SocialMedia, RegExp>> = {
    twitter: /https:\/\/x\.com\/([^\/]+)/,
    github: /https:\/\/github\.com\/([^\/]+)/,
    ens: /https:\/\/app\.ens\.domains\/([^\/]+)/,
    // https://hey.xyz/u/augustuscaesar
    lens: /https:\/\/hay\.xyz\/u\/([^\/]+)/,
    telegram: /https:\/\/t\.me\/([^\/]+)/,
}

export const urlToUsername = (url: string, type: keyof SocialMedia) => {
    const re = PROFILE_URL_RE[type]
    return (re && url.match(re)?.[1]) || url
}

export const usernameToUrl = (username: string, type: keyof Solar.SocialMedia) => {
    switch (type) {
        case "twitter":
            return `https://x.com/${username}`
        case "github":
            return `https://github.com/${username}`
        case "discord":
            return username
        case "ens":
            return `https://app.ens.domains/${username}`
        case "lens":
            return `https://hay.xyz/u/${username}`
        case "nostr":
            return username
        case "website":
            return username
        case "farcaster":
            return `https://farcaster.app/${username}`
        case "telegram":
            return `https://t.me/${username}`
        default:
            return username
    }
}
