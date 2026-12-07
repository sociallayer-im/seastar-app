import {selectLang} from '@/app/actions'
import RegisterForm from './RegisterForm'

export default async function Register() {
    const lang = (await selectLang()).lang

    return <div>
        <div className="absolute left-0 top-0 w-full h-[400px] opacity-[0.3] pointer-events-none"
            style={{background: 'linear-gradient(180deg, #9efedd, rgba(237, 251, 246, 0))'}} />
        <div className="w-full min-h-[calc(100svh-48px)] flex flex-row justify-center relative z-10">
            <div className="w-full max-w-[520px] mx-auto px-4 py-8">
                <h1 className="font-semibold text-2xl">{lang['Create a Group']}</h1>
                <p className="text-sm text-gray-500 mt-1 mb-6">{lang['Create a group intro']}</p>
                <RegisterForm lang={lang}/>
            </div>
        </div>
    </div>
}
