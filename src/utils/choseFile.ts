interface ChooseFileOption {
    accepts?: string[];
    validator?: (file: File) => void;
}

function chooseFile (opts?: ChooseFileOption): Promise<File[]> {
    return new Promise((resolve, reject) => {
        const el = document.createElement('input')
        el.id = 'choose-file'
        el.style.position = 'absolute'
        el.style.visibility = 'hidden'
        el.style.top = '0'
        el.style.left = '0'

        el.type = 'file'
        el.accept = opts?.accepts?.join(',') || ''
        el.addEventListener('change', () => {
            if (!el.files?.length) {
                return
            }

            const files = Array.from(el.files)
            el.remove()
            const { validator } = opts || {}
            try {
                files.forEach((file) => {
                    // An empty type is a picker that did not say (some Android
                    // WebViews); the uploader checks the bytes instead.
                    if (opts?.accepts?.length && file.type && !opts.accepts.includes(file.type)) {
                        throw new Error('')
                    }

                    if (validator) {
                        validator(file)
                    }
                })
            } catch (e) {
                // Thrown inside the listener this went nowhere and the
                // caller's await never settled.
                reject(e)
                return
            }
            resolve(files)
        })

        window.addEventListener('focus', ()=> {
            if (!el.files?.length) {
                el.remove()
            }
        })

        document.body.appendChild(el)
        el.click()
    })
}

export default chooseFile
