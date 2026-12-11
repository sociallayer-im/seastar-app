import {EventRole, EventRoleType} from '@sola/sdk'

/** The roles a person is listed under, in the order the pickers offer them. */
export const PEOPLE_ROLES: EventRoleType[] = ['co_host', 'speaker', 'judge']

export const liveRoles = (roles: EventRole[] | null | undefined): EventRole[] =>
    (roles || []).filter(r => !r._destroy)

/**
 * The role an account or group already holds on this event, if any. Each holds
 * at most one role per event (the API's unique index), so a second entry for
 * the same person would be dropped on save — callers say so instead of adding it.
 */
export const roleOfAccount = (roles: EventRole[] | null | undefined, kind: 'User' | 'Group', accountId: string): EventRole | undefined =>
    liveRoles(roles).find(r => r.item_type === kind && !!r.item_id && String(r.item_id) === String(accountId))

export const blankPerson = (role: EventRoleType, name: string): EventRole => ({
    role, item_id: null, item_type: 'User', display_name: name, image_url: null, email: ''
})

export const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

/** Someone added by an email that has no account: the organizer names them. */
export const emailPerson = (role: EventRoleType, email: string): EventRole => ({
    role, item_id: null, item_type: 'User', display_name: '', image_url: null, email
})

/** An email-only entry still waiting for the name shown on the event. */
export const needsName = (r: EventRole) => !r._destroy && !r.item_id && !!r.email?.trim() && !r.display_name?.trim()
