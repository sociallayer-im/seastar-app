import {ClientMode} from '@sola/sdk'

export const CLIENT_MODE = process.env.NEXT_PUBLIC_CLIENT_MODE! as ClientMode

export const SOLA_APP_SUBDOMAINS =  ['app', 'www', 'seastar-dev', 'auth', 'beta', 'auth-beta', 'dashboard']

// Length of the emailed sign-in / bind code. Must match what soon generates
// (AuthController#generated_code) — the input's maxLength and the submit
// button's enable threshold both key off it, so a mismatch either truncates a
// valid code or leaves Confirm permanently disabled.
export const CODE_LENGTH = 6

// Subdomains that used to be the standalone auth app. This app now serves them,
// and middleware rewrites their '/' to /signin so the sign-in URLs already in
// circulation keep landing on the sign-in screen. Must stay a subset of
// SOLA_APP_SUBDOMAINS, or getGroupSubdomain would read "auth" as a group handle.
export const AUTH_HOST_SUBDOMAINS = ['auth', 'auth-beta']

// The one host this deployment wants to be reached on. Everything in
// CANONICAL_REDIRECT_HOSTS 308s to it, path and query preserved, and it is the
// origin stamped into absolute Open Graph URLs.
//
// Both are env-driven and both default to empty, because the two deployments
// disagree: SG serves the bare apex (sola.day) and folds app./www. into it,
// while CN's canonical host IS www.juluo.xyz and must not redirect anywhere.
// Unset means "no host normalisation", which is also what local dev wants —
// a hardcoded rule here would bounce localhost:4001 to production.
export const CANONICAL_HOST = process.env.NEXT_PUBLIC_CANONICAL_HOST || ''

// Hosts that should 308 to CANONICAL_HOST. Deliberately an explicit list rather
// than "anything that isn't canonical": auth.sola.day must keep answering on
// its own name (middleware rewrites its '/' to /signin), and every group
// subdomain — infinitacity.sola.day and any future one — renders in place. A
// catch-all would silently break both.
export const CANONICAL_REDIRECT_HOSTS = (process.env.NEXT_PUBLIC_CANONICAL_REDIRECT_HOSTS || '')
    .split(',').map(h => h.trim().toLowerCase()).filter(Boolean)

// Absolute origin for Open Graph / share URLs, which cannot be relative. Falls
// back to the canonical host so a deployment only has to set one variable.
export const CANONICAL_ORIGIN = process.env.NEXT_PUBLIC_CANONICAL_ORIGIN
    || (CANONICAL_HOST ? `https://${CANONICAL_HOST}` : 'https://sola.day')

// Third-party sign-in (Google) is only wired where an OAuth client exists and
// the origin is registered in the Google console.
export const THIRD_PARTY_LOGIN = process.env.NEXT_PUBLIC_THIRD_PARTY_LOGIN === 'true'

// WeChat 服务号 sign-in, CN only: it needs an appid/secret and a 网页授权域名
// verified in the 公众号 console, none of which exist for sola.day. Opt-in for
// that reason — a deployment without the configuration should not show it.
// The button additionally only renders inside the WeChat browser; see
// signin/page.tsx.
export const WECHAT_LOGIN = process.env.NEXT_PUBLIC_WECHAT_LOGIN === 'true'

// SMS sign-in, CN only and +86 only: the Aliyun 签名 and 模板 belong to a
// domestic company and can only deliver to mainland numbers. Opt-in for the
// same reason as WECHAT_LOGIN — soon's own PHONE_LOGIN_ENABLED is
// authoritative (the endpoints 404 without it) and this only hides UI.
//
// It also switches on the REQUIRED bind-phone step for WeChat accounts; see
// onboardingTarget. Turning it off leaves that step out entirely rather than
// stranding people on a page whose endpoints don't exist.
export const PHONE_LOGIN = process.env.NEXT_PUBLIC_PHONE_LOGIN === 'true'

// Whether a signed-in account must pick a username (the handle) before it can
// leave onboarding. On unless a deployment sets this to "false". CN does:
// juluo lets someone verify a phone and return to an OAuth client without
// creating a handle. /register stays available; it is just no longer a gate.
// getCurrProfile hides a nameless account only while this is on, because the
// rest of the app addresses people by that handle.
export const REQUIRE_HANDLE = process.env.NEXT_PUBLIC_REQUIRE_HANDLE !== 'false'

// Stripe card payments are SG-only (soon design/PAYMENTS_PLAN.md decision
// #13): set in .env.production, absent in .env.cn.production. The backend's
// STRIPE_ENABLED is authoritative — this flag only hides UI.
export const STRIPE_ENABLED = process.env.NEXT_PUBLIC_STRIPE_ENABLED === 'true'

// Discussion boards. Opt-in like PHONE_LOGIN, and for the same reason: soon's
// own DISCUSSION_ENABLED is authoritative — every discussion endpoint 404s
// without it — and this flag only decides whether the UI is drawn. A group
// additionally has to switch its own `discussion_enabled` on, so both this and
// the group's flag must be true before the tab appears.
export const DISCUSSION = process.env.NEXT_PUBLIC_DISCUSSION === 'true'

// Polls: identical shape. soon's POLL_ENABLED is authoritative; this only
// draws the tab, and the group's own `poll_enabled` must be on as well.
export const POLL = process.env.NEXT_PUBLIC_POLL === 'true'

// Hackathons: same shape again, paired with soon's HACKATHON_ENABLED and the
// group's `hackathon_enabled`.
export const HACKATHON = process.env.NEXT_PUBLIC_HACKATHON === 'true'

// Community profiles ("People" tab): same shape again, paired with soon's
// SOCIAL_PROFILE_ENABLED and the group's `social_profile_enabled`.
export const SOCIAL_PROFILE = process.env.NEXT_PUBLIC_SOCIAL_PROFILE === 'true'

// Direct messages: paired with soon's MESSAGES_ENABLED (site-wide, no per-group
// switch). Hides the header icon, menu item and every "Message" button.
export const MESSAGES = process.env.NEXT_PUBLIC_MESSAGES === 'true'

// WeChat Pay is the mirror image: CN only, set in .env.cn.production and
// absent from .env.production. The backend's WECHAT_PAY_ENABLED plus an
// actually-installed merchant are authoritative; this only hides UI.
export const WECHAT_PAY_ENABLED = process.env.NEXT_PUBLIC_WECHAT_PAY_ENABLED === 'true'

// Hosted JSAPI cashier (soon WechatCashier), two halves of one flow:
// - WECHAT_CASHIER, on a site whose domain is NOT registered with the WeChat
//   official account (sola.day): WeChat Pay goes through a signed link to the
//   cashier page — opened directly inside WeChat, or scanned as a QR code
//   from any other browser — instead of paying on this page.
// - WECHAT_CASHIER_API, on the site that HOSTS the cashier page (soda.fan):
//   the API that owns the orders it collects for. Unset, /wechat-pay is a 404.
export const WECHAT_CASHIER = process.env.NEXT_PUBLIC_WECHAT_CASHIER === 'true'
export const WECHAT_CASHIER_API = process.env.NEXT_PUBLIC_WECHAT_CASHIER_API || ''

// The next two are opt-OUT, unlike the flags above. Both features have always
// been unconditionally on, and .env.production is gitignored — an opt-in flag
// would make them vanish from SG the first time someone builds without that
// file. Only a deployment that explicitly writes "false" (CN) loses them.

// Sign-In with Ethereum. Off on CN: wallet software is largely unreachable
// there and the flow ends at a wallet that never appears.
export const WALLET_LOGIN = process.env.NEXT_PUBLIC_WALLET_LOGIN !== 'false'

// On-chain (PayHub/EVM) ticket payments. Off on CN.
export const CRYPTO_PAYMENT_ENABLED = process.env.NEXT_PUBLIC_CRYPTO_PAYMENT_ENABLED !== 'false'

// Whether any payment rail exists at all. With none, a ticket can only be free,
// so the price UI has nothing to offer.
//
// WeChat Pay must be in this disjunction: CN has crypto and Stripe both off,
// so leaving it out hides every price control on the deployment the rail was
// built for, and the symptom is "WeChat Pay does nothing" rather than
// anything pointing here.
export const PAYMENTS_ENABLED = CRYPTO_PAYMENT_ENABLED || STRIPE_ENABLED || WECHAT_PAY_ENABLED
// Show the optional email-binding step after sign-in only when enabled.
export const EMAIL_ONBOARDING = process.env.NEXT_PUBLIC_EMAIL_ONBOARDING !== 'false'
