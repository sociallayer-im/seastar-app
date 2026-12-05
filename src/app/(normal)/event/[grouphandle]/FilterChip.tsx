import type {ReactNode} from 'react'

export default function FilterChip({active, disabled, onClick, small, children}: {
    active: boolean,
    disabled?: boolean,
    onClick: () => void,
    small?: boolean,
    children: ReactNode
}) {
    return <button onClick={onClick} disabled={disabled}
        className={`shrink-0 ${small ? 'text-xs rounded-full px-2.5' : 'text-sm rounded-full px-3'} py-1 border duration-200 disabled:opacity-50 ${
            active ? 'bg-gray-900 text-white border-gray-900' : 'border-gray-200 hover:border-gray-400'}`}>
        {children}
    </button>
}
