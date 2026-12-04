import { Poppins } from 'next/font/google'
import localFont from 'next/font/local'

export const poppins = Poppins({
    weight: ['400', '600'],
    display: 'block',
    subsets: ['latin'],
})

export const media_icons = localFont({
    src: [{path: './fonts/media_icons.woff2'}],
    display: 'block',
    variable: '--media-icon'
})

export const editor_icons = localFont({
    src: [{path: './fonts/editor_icons.woff'}],
    display: 'block',
    variable: '--editor-icon'
})

// Only the Unicons glyphs the app uses (scripts/build-icon-font.py); the full
// set is 21 files, all of which the browser fetched on every page.
export const icon = localFont({
    src: [{path: './fonts/unicons-used.woff2'}],
    display: 'block',
    variable: '--font-icon'
})
