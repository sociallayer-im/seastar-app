import {SolaSdkFunctionParams} from '../types'
import {request, requestText, Paginated} from '../request'
import {Poll, PollDetail, PollDraft} from './types'

/**
 * Polls on a group's event home. Same two switches as discussion — soon's
 * POLL_ENABLED and the group's `poll_enabled` — and either one off makes every
 * endpoint here 404. Treat a 404 as "no polls here", not as an error.
 */

export const getPolls = async ({params, clientMode}: SolaSdkFunctionParams<{
    groupId: string,
    status?: 'open' | 'closed',
    page?: number,
    limit?: number,
    authToken?: string,
}>) => {
    return await request<Paginated<Poll>>('/polls', {
        params: {group_id: params.groupId, status: params.status, page: params.page, limit: params.limit},
        authToken: params.authToken,
        clientMode,
        noCache: true
    })
}

export const getPoll = async ({params, clientMode}: SolaSdkFunctionParams<{
    pollId: string,
    authToken?: string,
}>) => {
    return await request<PollDetail>(`/polls/${params.pollId}`, {
        authToken: params.authToken, clientMode, noCache: true
    })
}

export const createPoll = async ({params, clientMode}: SolaSdkFunctionParams<{
    draft: PollDraft,
    authToken: string,
}>) => {
    return await request<PollDetail>('/polls', {
        method: 'POST', body: {poll: params.draft},
        authToken: params.authToken, clientMode
    })
}

export const updatePoll = async ({params, clientMode}: SolaSdkFunctionParams<{
    pollId: string,
    draft: Partial<PollDraft>,
    authToken: string,
}>) => {
    return await request<PollDetail>(`/polls/${params.pollId}`, {
        method: 'PATCH', body: {poll: params.draft},
        authToken: params.authToken, clientMode
    })
}

export const deletePoll = async ({params, clientMode}: SolaSdkFunctionParams<{
    pollId: string,
    authToken: string,
}>) => {
    return await request(`/polls/${params.pollId}`, {
        method: 'DELETE', authToken: params.authToken, clientMode
    })
}

/**
 * Cast or change a vote. Pass exactly the field the poll type calls for:
 * `optionId` (single), `optionIds` — the full set (multiple), `value` (number).
 * Returns the refreshed detail so the caller can replace its state wholesale.
 */
export const votePoll = async ({params, clientMode}: SolaSdkFunctionParams<{
    pollId: string,
    optionId?: string,
    optionIds?: string[],
    value?: number,
    authToken: string,
}>) => {
    return await request<PollDetail>(`/polls/${params.pollId}/vote`, {
        method: 'POST',
        body: {option_id: params.optionId, option_ids: params.optionIds, value: params.value},
        authToken: params.authToken, clientMode
    })
}

export const retractVote = async ({params, clientMode}: SolaSdkFunctionParams<{
    pollId: string,
    authToken: string,
}>) => {
    return await request<PollDetail>(`/polls/${params.pollId}/vote`, {
        method: 'DELETE', authToken: params.authToken, clientMode
    })
}

export const pollAction = async ({params, clientMode}: SolaSdkFunctionParams<{
    pollId: string,
    action: 'close' | 'flag' | 'unflag' | 'restore',
    reason?: string,
    authToken: string,
}>) => {
    return await request(`/polls/${params.pollId}/${params.action}`, {
        method: 'POST',
        body: params.reason ? {reason: params.reason} : undefined,
        authToken: params.authToken, clientMode
    })
}

/**
 * CSV export, returned as text for the caller to hand to the browser.
 * `by=voter` is refused (403) by soon unless choices are
 * visible — a silent aggregate would be read as a roster.
 */
export const exportPollCsv = async ({params, clientMode}: SolaSdkFunctionParams<{
    pollId: string,
    by: 'option' | 'voter',
    authToken: string,
}>) => {
    return await requestText(`/polls/${params.pollId}/export?by=${params.by}`, params.authToken, clientMode)
}
