import {discoverData} from '@sola/sdk'
import {getCurrProfile} from '@/app/actions'
import {CLIENT_MODE} from '@/app/config'
import {anonymousRevalidate} from '@/app/publicCache'

export default async function DiscoverPageData() {
    const [data, currProfile] = await Promise.all([
        discoverData({clientMode: CLIENT_MODE, revalidate: await anonymousRevalidate()}),
        getCurrProfile()
    ])
    return {
        ...data,
        currProfile,
        enableGoogleMap: process.env.NEXT_PUBLIC_ENABLE_GOOGLE_MAP === 'true'
    }
}