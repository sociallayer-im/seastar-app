// The last few keywords this browser searched for. Kept only in localStorage:
// nothing about them is sent anywhere.
const KEY = 'sola_recent_searches'
const MAX = 8

export const getRecentSearches = (): string[] => {
    try {
        const list = JSON.parse(localStorage.getItem(KEY) || '[]')
        return Array.isArray(list) ? list.filter(k => typeof k === 'string').slice(0, MAX) : []
    } catch {
        return []
    }
}

export const addRecentSearch = (keyword: string) => {
    const value = keyword.trim()
    if (!value) return
    try {
        const list = [value, ...getRecentSearches().filter(k => k.toLowerCase() !== value.toLowerCase())]
        localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)))
    } catch {
        // Storage can be full or disabled; recent searches are a nicety.
    }
}

export const clearRecentSearches = () => {
    try {
        localStorage.removeItem(KEY)
    } catch {
        // see addRecentSearch
    }
}
