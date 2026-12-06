/** `text` with every case-insensitive occurrence of `keyword` in bold. */
export default function Highlight({text, keyword}: { text: string | null | undefined, keyword: string }) {
    const value = text || ''
    const needle = keyword.trim()
    if (!needle) return <>{value}</>

    const pattern = new RegExp(`(${needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'ig')
    return <>
        {value.split(pattern).map((part, i) =>
            i % 2 === 1 ? <strong key={i} className="font-bold text-primary-foreground">{part}</strong> : part)}
    </>
}
