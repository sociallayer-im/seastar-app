// Cookies of the hosted cashier's authorize round trip (/api/wechat/cashier
// → open.weixin.qq.com → /wechat-pay). Their own names, so the sign-in and
// openid-backfill flows can never consume them.
export const CASHIER_STATE_COOKIE = 'wechat_cashier_state'
export const CASHIER_TOKEN_COOKIE = 'wechat_cashier_t'
