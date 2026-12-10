import {Plugin, TextSelection} from "prosemirror-state"
import {EditorView} from "prosemirror-view"
import {Node} from "prosemirror-model"
import {schema} from "./markdown"

/**
 * Pasted and dropped images go to the datastore like the toolbar's "Upload",
 * so the description keeps a link instead of the whole picture.
 *
 * - A pasted screenshot, or an image file dropped in, is uploaded and inserted.
 * - Pasted HTML that carries an image inline (`<img src="data:image/…">`, as
 *   copying from some pages and apps gives) is parsed as usual, then each such
 *   image is uploaded and its src replaced with the link. Descriptions saved
 *   before this held the base64 itself — up to 24 MB for one event — and
 *   opening one in the editor converts it the same way.
 *
 * A failed upload leaves the inline image as it is (the upload shows its own
 * error) and is not retried in this editor.
 */
export function pastedImages(upload: (image: Blob) => Promise<string>) {
    return new Plugin({
        props: {
            handlePaste(view, event) {
                const data = event.clipboardData
                const files = imageFiles(data?.files)
                // Only a bare image: copying from Word or a web page also puts a
                // picture of the selection on the clipboard, beside the text
                // the user actually meant to paste.
                if (!files.length || data!.getData('text/plain') || data!.getData('text/html')) return false
                insertUploaded(view, files, upload)
                return true
            },
            handleDrop(view, event, _slice, moved) {
                const files = moved ? [] : imageFiles(event.dataTransfer?.files)
                if (!files.length) return false
                const at = view.posAtCoords({left: event.clientX, top: event.clientY})
                if (at) {
                    view.dispatch(view.state.tr.setSelection(TextSelection.near(view.state.doc.resolve(at.pos))))
                }
                insertUploaded(view, files, upload)
                return true
            },
        },
        view(view) {
            const tried = new Set<string>()
            const convertInline = (doc: Node) => {
                doc.descendants(node => {
                    const src = node.type === schema.nodes.image ? String(node.attrs.src || '') : ''
                    if (!src.startsWith('data:image/') || tried.has(src)) return
                    tried.add(src)
                    const blob = dataUrlToBlob(src)
                    if (!blob) return
                    upload(blob).then(url => {
                        if (view.isDestroyed) return
                        // Positions may have moved while uploading: find the
                        // image (and any copies of it) again in the current doc.
                        const tr = view.state.tr
                        view.state.doc.descendants((n, pos) => {
                            if (n.type === schema.nodes.image && n.attrs.src === src) {
                                tr.setNodeMarkup(pos, undefined, {...n.attrs, src: url})
                            }
                        })
                        if (tr.docChanged) view.dispatch(tr)
                    }).catch(() => {})
                })
            }
            convertInline(view.state.doc)
            return {
                update(view, prev) {
                    if (!view.state.doc.eq(prev.doc)) convertInline(view.state.doc)
                },
            }
        },
    })
}

const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp']

function imageFiles(list?: FileList | null): File[] {
    return Array.from(list || []).filter(file => IMAGE_TYPES.includes(file.type))
}

async function insertUploaded(view: EditorView, files: File[], upload: (image: Blob) => Promise<string>) {
    for (const file of files) {
        let url: string
        try {
            url = await upload(file)
        } catch {
            return
        }
        if (view.isDestroyed) return
        const node = schema.nodes.image.create({src: url, title: ''})
        view.dispatch(view.state.tr.replaceSelectionWith(node))
    }
    if (!view.isDestroyed) view.focus()
}

export function dataUrlToBlob(src: string): Blob | null {
    const match = /^data:(image\/(?:png|jpe?g|gif|webp));base64,([\s\S]*)$/i.exec(src)
    if (!match) return null
    try {
        const binary = atob(match[2].replace(/\s/g, ''))
        const bytes = new Uint8Array(binary.length)
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
        return new Blob([bytes], {type: match[1].toLowerCase()})
    } catch {
        return null
    }
}
