// Kept out of CashierClient.tsx: that module is 'use client', and a server
// component importing a plain object from it receives a client reference,
// not the object.
// Only the handful of strings this page shows, so the whole dictionary is not
// shipped to a page that exists to open one payment sheet.
export const CASHIER_TEXT = {
    zh: {
        title: '微信支付',
        preparing: '正在准备支付…',
        openInWechat: '请用手机微信打开此链接完成支付。',
        cancelled: '已取消支付。',
        retry: '重新支付',
        failed: '支付未完成，请稍后重试。',
        expired: '支付链接已失效，请回到原页面重新发起支付。',
        done: '支付已提交，正在确认。',
        doneElsewhere: '支付已提交。请回到原来的页面查看结果。',
        back: '返回活动页面',
        error: '暂时无法发起支付：'
    },
    en: {
        title: 'WeChat Pay',
        preparing: 'Preparing payment…',
        openInWechat: 'Open this link in WeChat on your phone to pay.',
        cancelled: 'Payment cancelled.',
        retry: 'Pay again',
        failed: 'Payment did not go through. Please try again.',
        expired: 'This payment link has expired. Go back to the event page and start the payment again.',
        done: 'Payment submitted, confirming.',
        doneElsewhere: 'Payment submitted. Go back to the page you started from to see the result.',
        back: 'Back to the event',
        error: 'Could not start the payment: '
    }
}

export type CashierText = typeof CASHIER_TEXT.zh
