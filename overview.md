<!-- deepscan:meta commit: e229c4c780097044d577d8781cfc4f2d591c006c generated-at: 2026-10-29T15:47:38+08:00 -->

# Seastar App 代码概览

原版 Social Layer Web：围绕群组组织活动、报名与票务，并扩展日程、讨论、表单、徽章等社区功能。

本次按当前工作区扫描；基准为元数据中的 Git 提交，同时包含已有的 16 个已跟踪文件的未提交修改，尤其是登录、绑定、OAuth 和功能开关。未改动或提交这些业务文件；未读取私有环境变量的值。

## 项目信息

| 项目 | 当前源码事实 |
| --- | --- |
| 前端 | React 19、TypeScript 6 |
| 运行框架 | Vinext 1.0 beta，Vite 8；保留 Next App Router/RSC API 结构 |
| 样式 | Tailwind CSS 4、Sass、Radix/shadcn 风格组件、Lucide/Unicons |
| 工作区 | pnpm workspace，Node >=24.19.0，pnpm 10.32.1 |
| API SDK | 本地 packages/sola-sdk，经 @sola/sdk 路径别名引用源码 |
| 路由规模 | 110 个 page.tsx，7 个 API route.ts；不代表所有功能均在部署中启用 |
| 许可 | 根 package 为 private，未找到根 LICENSE；SDK package 标注 ISC |

README 的 yarn/storybook/cypress 命令与当前 package.json 不一致；应以实际 scripts 和迁移文档为准。不能因保留 next/navigation、next/headers 等导入就判断它仍通过 next dev/build 运行。

## 架构

- src/middleware.ts：域名规范化、认证域名入口、群组子域名识别，设置 x-event-home、x-current-path，以及登录 return/referer Cookie。
- src/app/**/page.tsx：服务端页面入口，获取语言和页面数据。
- 同目录 data.ts：组合 SDK 请求、当前账号、权限和业务状态，生成页面 View Model。
- src/components/client/** 与页面 Client Components：表单、按钮、弹窗和浏览器交互。
- packages/sola-sdk/src/**：按业务域组织的函数与 TypeScript 类型。
- packages/sola-sdk/src/request.ts：统一 REST JSON transport → 配置的 Soon /api/v1。
- React cache() 用于同一次服务端渲染去重，并非跨用户全局缓存。

数据主方向是：页面 data.ts → SDK 函数 → request() → Soon API → 页面数据 → 客户端交互组件。交互写操作也直接调用 SDK；部分操作用回调更新局部，部分仍刷新页面。

## 目录导航

```text
src/
  app/
    (normal)/        首页、搜索、活动、群组、个人页、管理及业务模块
    (auth)/          登录、注册、邮箱/手机绑定、OAuth 授权
    (iframe)/        日/周/列表/紧凑/场地日程及嵌入页
    (dashboard)/     面向仪表盘的活动/场地详情与编辑
    api/             健康检查、图片代理、公众号授权及 JSAPI 签名
    actions.ts       服务端 Cookie、当前账号、语言
    config.ts        品牌域名、登录/支付/社区功能开关
  components/       卡片、头像、富文本及复用组件
    client/         业务交互组件和 Modal 系统
    shadcn/         基础交互控件
    ui/             另一组基础 UI，尚未完全合并
  hooks/            上传、扫码、微信分享、日程弹窗等
  lang/             en.ts、zh.ts，服务端语言选择
  libs/dayjs.ts     统一时间工具配置
  utils/            权限、身份、回跳、图片、支付与二维码工具
  styles/           全局样式
packages/sola-sdk/src/
  request.ts        JSON、Bearer、错误、分页
  event/ group/     活动、票务、成员、邀请、场地、轨道
  auth/ profile/    身份与用户资料
  discussion/      分类、帖子、回复
  form/ poll/      表单、投票
  hackathon/       黑客松与项目
  badge/ voucher/  徽章及凭证
  oauth/           第三方应用与授权
```

## 核心入口与组件

| 文件 | 职责 |
| --- | --- |
| src/app/(normal)/layout.tsx | 页面壳、Header、StartupChecks、Modals、Toast、字体和 metadata |
| src/app/(normal)/page.tsx | 普通域名显示 Discover；群组子域名显示 GroupEventHome |
| src/app/(normal)/discover/data.ts | 并行获取发现页数据与当前账号 |
| src/components/CardEvent/index.tsx | 活动展示；时间展示拆分到 FormatEventTime.tsx |
| src/components/CardGroup.tsx、Avatar.tsx | 群组和账号显示 |
| src/components/client/AttendEventBtn.tsx | 免费报名、审批提示、申请表单 |
| src/components/client/DialogTicket.tsx | 票务交互，配合 SDK ticket 模块 |
| src/components/client/EventParticipantList.tsx | 名单、审批、签到等管理；支持局部刷新回调 |
| src/components/client/ProfileInput.tsx | 搜索/选择账号、手填收件人、多个接收者 |
| src/components/client/Modal/useModal.tsx | 模块级 memoryState/listeners 驱动弹窗队列和加载遮罩 |
| src/components/client/Modal/Modals.tsx | 全局弹窗渲染容器 |
| src/hooks/useScheduleEventPopup.tsx | 日程活动弹窗，按需加载，查询参数 popup 与窗口历史同步 |
| src/components/Img.tsx | 原生 img 的 lazy/eager、fetchPriority、decoding 策略 |
| src/hooks/useUploadImage.tsx | 选图、保留 MIME、上传并等待图片可读取 |

## 数据结构与业务边界

- Profile/ProfileDetail：公开账号与完整资料，定义在 packages/sola-sdk/src/profile/types.ts。
- Group/GroupDetail/Membership：唯一 name 标识、nickname 显示名称、权限、功能开关和成员关系，定义在 group/types.ts。
- Event/EventWithJoinStatus/EventDetail：活动基础数据、查看者标记和完整详情；关联 group、place、venue、track、owner、form、recurring。
- Participant：报名生命周期与 payment_status 分开。待审核不是已报名，支付待确认也不是报名完成；签到以 checked_in_at 判断。
- Ticket/PaymentMethod/TicketItem：票种、支付方式和具体订单分离，定义在 event/types.ts。
- EventForm/FormSubmission：活动申请表与答案；独立表单域另有接口。
- Category/Topic/Reply：群组内讨论，含不同可见范围，定义在 discussion/types.ts。
- IDs 普遍按字符串使用，不应改成 JS number 或把显示名称当作稳定 ID。

## 关键数据流：浏览活动并报名

1. src/app/(normal)/event/detail/[eventid]/page.tsx 调用同目录 data.ts。
2. data.ts 并行解析 getCurrProfile() 与 getEventDetailById()。详情传 includeParticipants:false，避免首次响应携带整份名单。
3. 获取详情后，并行读取群组、周期活动、申请表单和查看者订单状态。
4. analyzeGroupMembershipAndCheckProfilePermissions() 与当前报名/订单结果派生操作权限及按钮状态。后端返回的 403/404 不应当作有效详情继续渲染。
5. 免费活动通过 AttendEventBtn 调用 attendEventWithoutTicket()，POST /events/:id/participants；申请答案放在 form_answers 中。
6. 有票种活动通过 createTicketPayment() POST /events/:id/tickets/:ticketId/rsvp，返回 participant 与 ticket_item，再按 Stripe、微信或链上支付流程继续。订单号不能用活动号或票种号替代。
7. 页面依据 attending/pending/payment_status 更新反馈；AttendEventBtn 有 onAttended 时局部回调，没有时仍有延时 window.location.reload()，不能直接照搬到 Surf 的无闪烁交互。
8. 参与者名单通过 getEventParticipants() 单独拉取，并使用 requestAllPages()，而不是依赖首次详情嵌入名单。

创建活动时 createEvent() 将角色与票种内联交给后端事务提交；updateEvent() 则更新活动后再同步角色、票种，二者并非同一更新方式。

## 登录与邀请

- src/app/actions.ts 的 getServerSideAuth() 从 Cookie 读取身份，getCurrProfile() 经 React cache() 在请求内去重。
- 浏览器 getAuth()/setAuth() 等位于 src/utils/index.ts。Web Cookie 机制不能直接搬到小程序 wx storage。
- src/utils/index.ts 的 onboardingTarget() 处理手机号 → 邮箱 → 用户名，再由 returnTarget()/clientRedirectToReturn() 回原入口；顺序与账号合并条件有关。
- 手机、Google、SIWE、公众号授权等由 src/app/config.ts 开关及 Soon 后端配置共同控制。公众号网页授权不同于 Surf 的 wx.login 小程序 code 换身份。
- 邀请表单位于 src/app/(normal)/group/[handle]/management/invite/InviteForm.tsx，支持账号列表、CSV 导入、角色选择和可复用邀请码。
- SDK sendInvite() 会检查逐收件人错误，但未发送 Surf 新增的 require_confirmation 参数；其既有行为不能当作 Surf 已改进后的确认邀请规范。
- src/app/(normal)/invite/[inviteid]/data.ts 未登录时直接转 /404；当前 Surf 的登录后返回邀请页比这条旧流程更完整。
- DialogInviteDetail.tsx 区分普通邀请与邀请码接受，后者需要 code 参数；不能丢弃 code 只复制 invite ID。

## 日程、搜索与上传

- src/app/(normal)/event/[grouphandle]/calendar/page.tsx 实际重定向到 schedule/list；原版不是一个独立的全站个人月历。
- 完整日程实现主要在 src/app/(iframe)/schedule/：day、week、list、compact、venue 五类。utils.ts 统一筛选/转换，日视图 data.ts 处理并发重叠和跨日/全天项。
- 时间处理参考 src/libs/dayjs.ts、schedule/utils.ts、对应视图 data.ts；迁移时必须保留群组/活动时区，不能直接将 ISO 字符串截断当本地时间。
- 搜索入口 src/app/(normal)/search/{data.ts,page.tsx,SearchResult.tsx}；SDK service.tsx 将后端 users/badge_classes 映射为 profiles/badgeClasses。该 search helper catch 后返回空集合，调用方不能据此可靠区分“无结果”和“请求失败”。
- uploadFile() 实际是上传图片；uploadDocument() 才保留原文件名上传附件，均使用 multipart Bearer 请求。部分注释还写 Cloudflare Images，应以部署中的 ObjectStore 实际配置为准。

## API 约定

packages/sola-sdk/src/request.ts 统一拼接配置 API 根地址与 /api/v1；按 authToken 加 Bearer，JSON 请求体、204 空响应、非2xx SolaApiError（status/code/description）在此处理。

- GET /discover、/search、/events、/events/:id、/groups、/users 等读接口。
- /events 筛选包括 owner_id、attendee_id、co_host_id、starred_id、start_date/end_date、timezone、search_title 等。
- 分页为 {data,meta}，meta.next_page；requestAllPages 默认最多20页，每页100，属于有边界的加载，不能把它称为无限全量。
- 认证/个性化 GET 通过 noCache:true 禁用缓存；公开读与静态资源按各自策略处理，不能跨用户复用账号数据。
- 网络环境通过 clientMode 和 constants.ts 配置；并非天然连接 Surf 的 soon.generic.dev，更不意味着两者共享数据库。

## 配置与启动

以 package.json 为准：

```sh
cd ~/zurich/soma/seastar-app
corepack enable
pnpm install --frozen-lockfile
pnpm dev
# 生产
pnpm build
pnpm start
# 静态检查
pnpm exec tsc --noEmit
pnpm lint
```

需要配置 API 地址、Cookie 字段与部署功能开关。主要入口为 src/app/config.ts、packages/sola-sdk/src/constants.ts、vite.config.ts；本次未复制或更改 .env*。

- NEXT_PUBLIC_API_URL / NEXT_PUBLIC_CLIENT_MODE：网络配置。
- NEXT_PUBLIC_CANONICAL_HOST / CANONICAL_ORIGIN / CANONICAL_REDIRECT_HOSTS：主域名与分享链接。
- PHONE_LOGIN、WECHAT_LOGIN、THIRD_PARTY_LOGIN、REQUIRE_HANDLE、EMAIL_ONBOARDING：身份能力与引导。
- STRIPE_ENABLED、WECHAT_PAY_ENABLED、CRYPTO_PAYMENT_ENABLED：支付 UI 能力。
- DISCUSSION、POLL、HACKATHON：与群组配置、后端开关共同决定功能是否展示。

Dockerfile 使用 Node + pnpm，构建 Vinext dist/ 并运行 Node 服务；原项目 ginger.yml/ginger.cn.yml 描述其部署。它不是当前 Surf 的静态 nginx Web 镜像。未在本次运行任何部署。

## 测试与文档状态

- 根 package.json 没有 test、storybook、cypress 脚本；SDK test 脚本是失败占位，不可视为已有测试套件。
- src/utils/qrcode/spec.ts 是二维码结构数据和算法模块，不是测试文件。
- docs/VITE_MIGRATION.md、docs/PERF_OPTIMIZATION.md 说明运行框架迁移、加载与性能决策；design/AUTH_INTEGRATION.md、design/DOMAIN_MIGRATION.md 有身份和域名背景。
- 本次为代码阅读与文档整理，未安装依赖、运行构建、执行支付/登录、修改业务代码或部署。

## 对 Surf 的参考方式

优先参照业务字段、接口请求和权限状态机：event/types.ts、group/types.ts、event/event.ts、event/ticket.ts、各页面 data.ts。UI 方面可参照 CardEvent、Avatar、ProfileInput、EventParticipantList 与日程的布局计算。

保留当前 Surf 已修复的确认邀请、无闪烁刷新、搜索失败区分和小程序身份流程；不要把旧 Web 的硬刷新、Cookie、服务端 redirect 或群组子域名假设直接复制进小程序。原版可作为较完整的业务参考，但实际权限与写接口仍以当前 surf-backend 源码和运行配置为准。
