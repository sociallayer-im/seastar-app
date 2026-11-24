export interface CsvInviteIssue { row: number; reason: 'format' | 'email' | 'duplicate' | 'empty' }

const emailPattern = /^[a-z0-9!#$%&'*+/=?^_`{|}~.-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*$/i
const emailHeaders = new Set(['email', 'email address', 'e-mail', '邮箱', '电子邮箱', '邮箱地址'])

export function isInviteEmail(value: string) {
    const [local, domain] = value.split('@')
    return value.length <= 254 && !!domain?.includes('.') && domain.split('.').every(label => label.length <= 63) && local.length <= 64 && !local.startsWith('.') &&
        !local.endsWith('.') && !local.includes('..') && emailPattern.test(value)
}

function readRow(line: string, separator: string): string[] | null | undefined {
    const fields: string[] = []
    let field = ''
    let quoted = false
    let closed = false
    for (let i = 0; i < line.length; i++) {
        const char = line[i]
        if (quoted) {
            if (char === '"' && line[i + 1] === '"') { field += '"'; i++ }
            else if (char === '"') { quoted = false; closed = true }
            else field += char
        } else if (char === separator) {
            fields.push(field.trim())
            field = ''
            closed = false
        } else if (char === '"') {
            if (field.trim() || closed) return null
            quoted = true
            field = ''
        } else if (closed && char.trim()) {
            return null
        } else {
            field += char
        }
    }
    return quoted ? undefined : [...fields, field.trim()]
}

export function parseInviteCsv(text: string, existing: string[] = []) {
    const lines = text.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/)
    const start = lines.findIndex(line => line.trim() && !/^<Please enter user emails or usernames, one record per line>$/i.test(line.trim()))
    const receivers: string[] = []
    const issues: CsvInviteIssue[] = []
    if (start < 0) return {receivers, issues}
    const seen = new Set(existing.map(value => value.trim().toLowerCase()))
    const separators = [',', ';', '\t']
    const withHeader = separators.map(separator => ({separator, header: readRow(lines[start], separator)}))
        .find(({header}) => header?.some(field => emailHeaders.has(field.toLowerCase())))
    const separator = withHeader?.separator || ','
    const emailIndex = withHeader?.header?.findIndex(field => emailHeaders.has(field.toLowerCase())) ?? -1
    for (let i = start + (withHeader ? 1 : 0); i < lines.length; i++) {
        const line = lines[i].trim()
        if (!line) continue
        const row = i + 1
        let fields = readRow(lines[i], separator)
        // A spreadsheet may wrap notes or other non-email fields across lines.
        // If a quoted field never closes, report the original row and recover
        // at the next physical line.
        if (fields === undefined && emailIndex >= 0) {
            let record = lines[i]
            for (let end = i + 1; end < lines.length && fields === undefined; end++) {
                record += '\n' + lines[end]
                if (!lines[end].includes('"')) continue
                fields = readRow(record, separator)
                if (fields?.length === withHeader?.header?.length) {
                    i = end
                    break
                }
            }
        }
        if (!fields || (emailIndex === -1 ? fields.length !== 1 : fields.length !== withHeader?.header?.length)) {
            issues.push({row, reason: 'format'})
            continue
        }
        const email = fields[emailIndex < 0 ? 0 : emailIndex].toLowerCase()
        if (!email) issues.push({row, reason: 'empty'})
        else if (!isInviteEmail(email)) issues.push({row, reason: 'email'})
        else if (seen.has(email)) issues.push({row, reason: 'duplicate'})
        else { seen.add(email); receivers.push(email) }
    }
    return {receivers, issues}
}

export default async function resolveLocalCsvFile(file: File) {
    if (!/\.csv$/i.test(file.name)) throw new Error('file_type')
    const data = await file.arrayBuffer()
    try {
        return new TextDecoder('utf-8', {fatal: true}).decode(data)
    } catch {
        throw new Error('encoding')
    }
}
