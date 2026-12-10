import {Command, EditorState, Plugin} from "prosemirror-state"
import {EditorView} from "prosemirror-view"
import {defaultMarkdownParser, defaultMarkdownSerializer, schema as markdownSchema} from "./markdown"
import {toggleMark, wrapIn} from "prosemirror-commands"
import {wrapInList} from "./schema-list"
import {redo, undo} from "prosemirror-history"
import {editorSetup} from "./setup"
import {Ref, useEffect, useRef, useState, useImperativeHandle} from 'react'
import styles from '@/components/client/Editor/RichTextEditor.module.scss'
import useUploadImage from "@/hooks/useUploadImage"
import {pastedImages} from "./pastedImages"
import DropdownMenu from "@/components/client/DropdownMenu"
import {Input} from "@/components/shadcn/Input"
import {Button} from "@/components/shadcn/Button"
import useModal from "@/components/client/Modal/useModal"

export interface MenuItemForm {
    name: string
    title: string
    command: Command
    icon?: string
    hide?: boolean
}

// Whether an image node can be inserted at the selection.
function canInsertImage(state: EditorState) {
    const $from = state.selection.$from
    for (let d = $from.depth; d >= 0; d--) {
        const index = $from.index(d)
        if ($from.node(d).canReplaceWith(index, index, markdownSchema.nodes.image)) return true
    }
    return false
}

export interface EditorRef {
    initText?: (text: string) => void
}

function MenuButton({
    menuItemForm,
    editorState,
    editorView
}: { menuItemForm: MenuItemForm, editorState?: EditorState, editorView?: EditorView }) {
    const [enable, setEnable] = useState<boolean>(false)

    useEffect(() => {
        if (editorState) {
            const isAvailable = menuItemForm.command(editorState, undefined, editorView)
            setEnable(isAvailable)
        } else {
            setEnable(false)
        }
    }, [editorState])

    return <div className={enable ? 'menu-item' : 'menu-item disable'} title={menuItemForm.title} onClick={() => {
        if (editorState && editorView) {
            editorView?.focus()
            menuItemForm.command(editorState, editorView.dispatch, editorView)
        }
    }}>
        {
            menuItemForm.icon ? <i className={menuItemForm.icon}></i> : menuItemForm.name
        }
    </div>
}

export default function RichTextEditor({initText, onChange, editorRef}: {
    initText?: string,
    onChange?: (text: string) => any
    editorRef?: Ref<EditorRef>
}) {
    const containerRef = useRef<any>(null)
    const editorViewRef = useRef<any>(null)
    const [editorState, setEditorState] = useState<any>(null)
    const {uploadImage, uploadBlob} = useUploadImage()
    const {openModal} = useModal()
    const [editorMenuCommand, setEditorMenuCommand] = useState<{
        markerMenu: MenuItemForm[],
        listMenu: MenuItemForm[],
        insertMenu: MenuItemForm[],
        historyMenu: MenuItemForm[]
    }>({
        markerMenu: [],
        listMenu: [],
        insertMenu: [],
        historyMenu: []
    })
    const editorId = Math.random().toString(36).substring(7)

    const [text, setText] = useState<string | null>(null)

    useEffect(() => {
        if (text !== null) onChange?.(text)
    }, [text])

    const intiEditor = (text: string) => {
        if (containerRef.current && typeof window !== 'undefined') {
            const UpdateEditorView = new Plugin({
                view(editorView) {
                    return {
                        update(view, prevState) {
                            setEditorState(view.state)
                            if (!view.state.doc.eq(prevState.doc)) {
                                setText(defaultMarkdownSerializer.serialize(view.state.doc))
                            }
                        }
                    }
                }
            })

            const markerMenu: MenuItemForm[] = [
                {name: 'B', title: 'Bold', command: toggleMark(markdownSchema.marks.strong), icon: 'editor-icon-bold'},
                {name: 'I', title: 'Italic', command: toggleMark(markdownSchema.marks.em), icon: 'editor-icon-italic'},
                {
                    name: 'Quote',
                    title: 'Quote',
                    command: wrapIn(markdownSchema.nodes.blockquote),
                    icon: 'editor-icon-quote'
                },
            ]

            const listMenu: MenuItemForm[] = [
                {
                    name: 'Ordered List',
                    title: 'Ordered List',
                    command: wrapInList(markdownSchema.nodes.ordered_list),
                    icon: 'editor-icon-ordered-list'
                },
                {
                    name: 'Bullet List',
                    title: 'BulletList',
                    command: wrapInList(markdownSchema.nodes.bullet_list),
                    icon: 'editor-icon-unordered-list'
                }
            ]

            const insertMenu: MenuItemForm[] = [
                {
                    name: 'Link',
                    title: 'Link',
                    icon: 'editor-icon-link',
                    command: (editorState, dispatch, editorView) => {
                        const {from, to, empty} = editorState.selection
                        let isInLink: undefined | boolean = false
                        if (empty) {
                            const node = editorState.doc.nodeAt(from)
                            isInLink = node?.marks.some(mark => mark.type === markdownSchema.marks.link)
                        }
                        const enable = !isInLink && !editorState.doc.rangeHasMark(from, to, markdownSchema.marks.link)
                        if (enable && dispatch) {
                            openModal({
                                content: (close) => <DialogInsertUrl
                                    heading="Insert Link" urlLabel="Link" textLabel="Text (Optional)"
                                    close={close}
                                    onConfig={(href, text) => {
                                        const title = text || href
                                        if (!empty) {
                                            toggleMark(markdownSchema.marks.link, {
                                                href,
                                                title
                                            })(editorState, dispatch, editorView)
                                        } else {
                                            const schema = editorState.schema
                                            const node = schema.text(title, [markdownSchema.marks.link.create({
                                                title,
                                                href
                                            })])
                                            dispatch && dispatch(editorState.tr.replaceSelectionWith(node, false))
                                        }
                                        !!close && close()
                                        editorView?.focus()
                                    }}
                                />
                            })
                            return true
                        } else return enable && !dispatch
                    }
                },
                {
                    name: 'Upload Image',
                    title: 'Upload Image',
                    hide: true,
                    command: (state, dispatch, view) => {
                        const available = canInsertImage(state)

                        if (view && dispatch && available) {
                            uploadImage().then((url) => {
                                const attr = {
                                    src: url,
                                    title: '',
                                }
                                dispatch && dispatch(state.tr.replaceSelectionWith(markdownSchema.nodes.image.createAndFill(attr)!))
                                view && view.focus()
                            })
                            return true
                        } else {
                            return available
                        }
                    }
                },
                {
                    name: 'Url Image',
                    title: 'Url Image',
                    command: (state, dispatch, view) => {
                        const available = canInsertImage(state)

                        if (view && dispatch && available) {
                            openModal({
                                content: (close) => <DialogInsertUrl
                                    heading="Insert Image" urlLabel="Url" textLabel="Tittle (Optional)"
                                    onConfig={(src: string, title: string) => {
                                        const attr = {
                                            src,
                                            title,
                                        }
                                        dispatch && dispatch(state.tr.replaceSelectionWith(markdownSchema.nodes.image.createAndFill(attr)!))
                                        view && view.focus()
                                        !!close && close()
                                    }}
                                    close={close}/>
                            })
                            return true
                        } else {
                            return available
                        }
                    },
                    hide: true
                }
            ]

            const historyMenu: MenuItemForm[] = [
                {
                    name: 'Undo',
                    title: 'Undo',
                    icon: 'editor-icon-undo',
                    command: (state, dispatch) => {
                        return undo(state, dispatch)
                    }
                },
                {
                    name: 'Redo',
                    title: 'Redo',
                    icon: 'editor-icon-redo',
                    command: (state, dispatch) => {
                        return redo(state, dispatch)
                    }
                }
            ]

            if (editorViewRef.current) {
                editorViewRef.current.update({
                    state: EditorState.create({
                        doc: defaultMarkdownParser.parse(text || '')!,
                        plugins: [UpdateEditorView, pastedImages(uploadBlob), ...editorSetup({schema: markdownSchema})],
                    })
                })
            } else {
                editorViewRef.current = new EditorView(document.querySelector(`#${CSS.escape(editorId)}`), {
                    state: EditorState.create({
                        doc: defaultMarkdownParser.parse(text || '')!,
                        plugins: [UpdateEditorView, pastedImages(uploadBlob), ...editorSetup({schema: markdownSchema})],
                    })
                })
            }


            setEditorState(editorViewRef.current.state)
            setEditorMenuCommand({
                markerMenu,
                listMenu,
                insertMenu,
                historyMenu
            })
        }
    }

    useEffect(() => {
        intiEditor(initText || '')

        return () => {
            editorViewRef.current?.destroy()
        }
    }, [])

    // Unconditional: useImperativeHandle on a null/undefined ref is a no-op,
    // and calling it inside `if (editorRef)` broke the rules of hooks.
    useImperativeHandle(editorRef, () => ({
        initText: (text: string) => {
            intiEditor(text || '')
        }
    }))

    const runInsertCommand = (name: 'Upload Image' | 'Url Image') => {
        const targetCommand = editorMenuCommand.insertMenu.find(i => i.name === name)
        if (!!targetCommand && targetCommand.command(editorState, undefined, editorViewRef.current)) {
            targetCommand.command(editorState, editorViewRef.current?.dispatch, editorViewRef.current)
        }
    }

    const renderMenu = (items: MenuItemForm[]) => items.filter(item => !item.hide).map((item, index) => {
        return <MenuButton menuItemForm={item} key={index}
                           editorView={editorViewRef.current || undefined}
                           editorState={editorState || undefined}/>
    })

    return <div className={styles['editor-wrapper']}>
        <div className={'menubar'}>
            {renderMenu(editorMenuCommand.markerMenu)}
            <span className={'split'}/>
            {renderMenu(editorMenuCommand.listMenu)}

            <span className={'split'}/>
            {renderMenu(editorMenuCommand.insertMenu)}

            <DropdownMenu
                options={[{id: 'upload', label: 'Upload'}, {id: 'url', label: 'Url'}]}
                onSelect={(opt) => {
                    runInsertCommand(opt[0]?.id === 'upload' ? 'Upload Image' : 'Url Image')
                }}
                renderOption={(opt) => <div>{opt.label}</div>}
                valueKey={'id'}>
                <div className={'menu-item'}><i className={'editor-icon-photo'}/></div>
            </DropdownMenu>

            <span className={'split'}/>
            {renderMenu(editorMenuCommand.historyMenu)}
        </div>
        <div ref={containerRef} id={editorId}
             className={'editor'}
             style={{minHeight: `${160}px`, maxHeight: `${320}px`}}/>
    </div>
}

// The URL + optional text dialog behind "Insert Link" and "Url Image".
function DialogInsertUrl(props: {
    heading: string,
    urlLabel: string,
    textLabel: string,
    close?: () => any,
    onConfig?: (url: string, text: string) => any
}) {
    const [url, setUrl] = useState<string>('')
    const [text, setText] = useState<string>('')
    const [errMsg, setErrMsg] = useState<string>('')

    return <div className={styles['dialog-insert-link']}>
        <div className={styles['title']}>{props.heading}</div>
        <div className={styles['sub-title']}>{props.urlLabel}</div>
        <Input autoFocus value={url}
               className="w-full"
               onChange={e => {
                   setUrl(e.target.value)
               }}/>
        <div className={styles['err']}>{errMsg}</div>
        <div className={styles['sub-title']}>{props.textLabel}</div>
        <Input value={text}
               className="w-full"
               onChange={e => {
                   setText(e.target.value)
               }}/>
        <div className={styles['btns']}>
            <Button
                variant={"secondary"}
                onClick={() => {
                props.close && props.close()
            }}>Cancel</Button>
            <Button
                disabled={!url}
                variant="primary" onClick={() => {
                if (!url.startsWith('https://') && !url.startsWith('http://')) {
                    setErrMsg('Invalid url')
                } else {
                    setErrMsg('')
                    props.onConfig && props.onConfig(url, text)
                }
            }}>Confirm</Button>
        </div>
    </div>
}
