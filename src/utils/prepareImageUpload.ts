/**
 * Gets a picked image ready for POST /upload/image: a type the backend
 * accepts, and a size a phone on a slow network can send. A 12 MP photo is
 * 5-10 MB; re-encoded at 2560 px it is a few hundred KB, which is the
 * difference between a cover that uploads and a spinner that never ends.
 */

export const UPLOAD_MAX_BYTES = 10 * 1024 * 1024
const MAX_EDGE = 2560
const SHRINK_ABOVE_BYTES = 1.5 * 1024 * 1024

export class ImageUploadError extends Error {}

const zh = () => typeof document !== 'undefined' && document.documentElement.lang.startsWith('zh')

export const uploadMessage = (key: 'type' | 'size' | 'login') => {
    const messages = {
        type: ['Unsupported image. Use a JPG, PNG, GIF or WebP file.', '不支持的图片格式，请使用 JPG、PNG、GIF 或 WebP'],
        size: ['Image is larger than 10 MB.', '图片超过 10MB'],
        login: ['Please login first', '请先登录'],
    }
    return messages[key][zh() ? 1 : 0]
}

/** The type from the file's first bytes, for pickers (some Android WebViews) that report none. */
async function sniffType(file: Blob): Promise<string | null> {
    const b = new Uint8Array(await file.slice(0, 12).arrayBuffer())
    const ascii = (from: number, to: number) => String.fromCharCode(...b.slice(from, to))
    if (b[0] === 0x89 && ascii(1, 4) === 'PNG') return 'image/png'
    if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg'
    if (ascii(0, 4) === 'GIF8') return 'image/gif'
    if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp'
    return null
}

const ALLOWED = ['image/png', 'image/jpeg', 'image/gif', 'image/webp']

async function shrink(file: Blob, type: string): Promise<Blob | null> {
    const bitmap = await createImageBitmap(file, {imageOrientation: 'from-image'})
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    // JPEG stays JPEG; PNG/WebP keep their type so transparency survives.
    return new Promise(resolve => canvas.toBlob(resolve, type, 0.85))
}

export async function prepareImageUpload(file: Blob): Promise<Blob> {
    const type = ALLOWED.includes(file.type) ? file.type : await sniffType(file)
    if (!type) throw new ImageUploadError(uploadMessage('type'))

    let out: Blob = file.type === type ? file : new Blob([file], {type})
    // GIFs would lose their animation on a canvas.
    if (type !== 'image/gif' && file.size > SHRINK_ABOVE_BYTES) {
        try {
            const small = await shrink(file, type)
            if (small && small.size < out.size && small.type === type) out = small
        } catch {
            // A browser that cannot decode it here: send the original.
        }
    }
    if (out.size > UPLOAD_MAX_BYTES) throw new ImageUploadError(uploadMessage('size'))
    return out
}
