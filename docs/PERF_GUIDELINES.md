# 前端性能准则与保持措施(2026-12-08)

适用于 sola.day / soda.fan 这套架构:vinext(Vite 版 Next App Router)+ React 19
RSC,`vinext start` 跑在 Atlas 上,前面是 Traefik,**没有 CDN、没有 Rails 缓存**。
历史优化记录见 `PERF_OPTIMIZATION.md`;本文是**以后改代码时要守住的规则**。

## 一、2026-12-08 这一轮做了什么

起因:线上 JS/CSS **一直是未压缩下发的**(只有 HTML 有 Brotli),每个页面首屏
实际下载约 1 MB。vinext 的生产服务器只发送构建时已存在的 `.br/.gz/.zst` 文件,
不会动态压缩静态资源。

| 改动 | 位置 |
|---|---|
| 构建时预压缩 | `package.json`:`vinext build --precompress` |
| 语言包按语言拆成两个客户端模块 | `src/lang/client-dictionary-{en,zh}.ts`、`src/lang/server.ts` |
| Poppins 改 `display: 'swap'`(图标字体仍为 `block`) | `src/app/fonts.ts` |
| 未登录访客的公共读取走 30 秒进程内缓存 | `src/app/publicCache.ts`、SDK `revalidate` 选项 |
| 群组活动页 / 快闪城市页的"当前用户"与数据并行请求 | 对应 `data.ts` / `page.tsx` |
| 默认活动封面、个人页背景调色板量化(101K→40K、62K→21K) | `public/images/` |
| 补齐图标字体缺失的 4 个图标 | `src/app/fonts/unicons-used.*` |
| SDK 声明 `"sideEffects": false` | `packages/sola-sdk/package.json` |

实测(生产配置构建,模拟 4G 150ms/1.6Mbps,中位数):

| 页面 | 首屏 JS 传输 | FCP | LCP |
|---|---|---|---|
| 发现页 | 964K → 262K | 3.5s → 1.1s | 3.9s → 1.1s |
| 活动详情 | 964K → 275K | 4.0s → 1.0s | 4.5s → 2.4s |
| 快闪城市 | 906K → 240K | 3.6s → 0.8s | 4.3s → 1.5s |
| 个人页 | 939K → 262K | 3.3s → 0.9s | 6.1s → 2.8s |

未登录访客命中缓存时,服务端渲染从 0.3–0.7s 降到约 0.03s。

## 二、准则

按收益排序。前三条是"一旦违反就整站变慢、且不会报错"的类型,最需要守住。

### 1. 传输字节优先于一切

没有 CDN,用户离服务器远(国内用户到东京、海外用户到杭州),**每多一个往返、
每多 100K 都直接体现在首屏时间上**。优先级:压缩 > 减少首屏 JS > 减少请求数。

### 2. 静态资源必须预压缩

- 构建命令必须保留 `--precompress`。产物会多出 `.br/.gz/.zst`,`dist/client`
  体积约翻倍(4.5M → 8.5M),这是预期的,**不要为了镜像体积删掉**。
- 部署方式无论是 Atlas 构建还是本地构建 + overlay,都要把这些文件一起带上。
- 验证:`curl -sI -H 'accept-encoding: br' https://<站点>/_next/static/chunks/framework-*.js`
  应有 `content-encoding: br`。

### 3. 字体必须自托管(国内访问不到 Google Fonts)

- vinext 在**构建时静态解析** `next/font/google` 的参数对象。对象里出现它解析不了
  的东西(**注释**、变量、展开运算符)时,会**静默**退回到 `fonts.googleapis.com`,
  国内整站字体加载失败、文字被 `block` 隐藏最长 3 秒。
- 规则:`src/app/fonts.ts` 里的参数只写字面量,说明性注释写在调用上方。
- 正文字体用 `swap`(先用系统字体显示文字);只有图标字体用 `block`
  (否则会先显示一串乱码字符)。

### 4. 首屏只下载当前页面需要的东西

- 字典按语言拆分:**不要新建一个同时 import `en` 和 `zh` 的 `'use client'` 模块**,
  否则每个页面会重新下载两份语言包(各约 75K)。新增语言照
  `client-dictionary-en.ts` 的样子单独建一个文件。
- 编辑器、markdown 解析、地图、扫码、加密支付都已按需加载(`next/dynamic` 或点击时
  `await import()`)。**新引入的大依赖(>30K)也必须按需加载**,不能出现在公共页面的首屏里。
- 剩余首屏约 145K(br)主要是 React + vinext 运行时,这是下限。

### 5. 服务端取数:并行、少往返

- 同一个 loader 里互不依赖的请求放进同一个 `Promise.all`,包括"当前用户"
  (`getCurrProfile`)。权限判断等依赖结果的逻辑放在 `Promise.all` 之后。
- 注意 `Promise.all([await a(), b()])` 这种写法会让 `a` 变回串行(历史上出过)。

### 6. 公共数据缓存:只对未登录访客,只用进程内缓存

- 公共读取(发现页、快闪城市、群组活动列表、活动详情、群组详情)传
  `revalidate: await anonymousRevalidate()`(或在已拿到 token 时写
  `authToken ? undefined : PUBLIC_DATA_REVALIDATE`)。
- SDK 规则(`packages/sola-sdk/src/request.ts`):**带 token 的请求一律 `no-store`**,
  `revalidate` 被忽略。这是刻意的(见提交 `d74b567`),防止把一个人的数据
  缓存给另一个人。**不要放宽这条规则。**
- 缓存在每个 Node 进程的内存里(vinext 的 fetch 缓存,LRU 有上限),多副本之间不共享,
  重启即清空。页面 HTML 本身仍是 `no-store`。
- 产品代价:未登录访客最多晚约 30 秒(加上过期后后台刷新的一次)看到修改;登录用户
  (包括活动主办方)永远看到最新数据。新增缓存的接口前,先确认这个延迟可以接受。
- **不缓存的**:任何带个人状态的数据(是否报名、是否收藏、订单、通知)、搜索结果、
  需要审批的内容。

### 7. 图片

- 远程图片走 `Img` 组件(带尺寸和 `fetchPriority`),首屏最大的那张图才设高优先级。
- 放进 `public/` 的 PNG 先做调色板量化或转 WebP,目标单张 < 50K。

### 8. 不值得做的事(评估过,别重复投入)

- **合并 chunk**:HTTP/2 下多请求代价很小,合并反而让任何改动都使大包缓存失效。
- **为公共页面加 Suspense 流式渲染**:API 与前端同地区、公共数据已缓存,收益很小。
- **soda.fan 首字节约 1 秒**:主要是客户端到杭州的网络往返与 TLS,服务端处理仅
  0.1–0.2s,不是前端问题。

## 三、保持措施(每次发版)

1. **构建后跑检查脚本**,失败就不要部署:

   ```bash
   pnpm run build && pnpm run verify:build
   ```

   它检查三件会静默退化的事:预压缩文件是否存在、Google 字体是否自托管、
   中英文字典是否仍在各自的 chunk 里。脚本已验证会在破坏时报错。

2. **`pnpm run lint`** 会同时跑 `scripts/verify-icon-font.mjs`:代码里用到的
   `uil-*` 图标必须都在子集字体里。新加图标后执行
   `uv run --with fonttools --with brotli scripts/build-icon-font.py` 重新生成,
   否则线上那个图标是空白。

3. **部署后抽查线上**:

   ```bash
   # JS 应为 br,framework 约 56K(未压缩 190K)
   curl -s -o /dev/null -H 'accept-encoding: br' -w '%header{content-encoding} %{size_download}\n' \
     https://sola.day/_next/static/chunks/framework-<hash>.js
   ```

4. **改动以下文件时要特别小心**,它们承载了上面的约束:
   - `package.json` 的 `build` 脚本(`--precompress`)
   - `src/app/fonts.ts`(参数只写字面量)
   - `src/lang/server.ts`、`src/lang/client-dictionary-*.ts`(按语言拆分)
   - `packages/sola-sdk/src/request.ts`(带 token 不缓存)
   - `src/app/publicCache.ts`(缓存时长)

5. **新页面自检**:
   - 首屏 JS(br)是否在约 300K 以内?
   - loader 是否有串行等待?
   - 公共数据是否需要 `anonymousRevalidate()`?
   - 有没有把大依赖放进首屏?

## 四、本地测量方法

- 构建:临时把生产环境变量复制为 `.env.production` 再 `pnpm run build`,测完删除
  (不要提交)。注意服务端 bundle 的 `NEXT_PUBLIC_AUTH_FIELD` 取自 `.env`。
- 启动:`vinext start`,或用 `vinext/dist/server/prod-server.js` 的
  `startProdServer({outDir, port})`。**不要用 3000 端口**(本机 Rails 占用)。
- 浏览器指标:Playwright + Chromium,开 CDP 网络节流(150ms、1.6Mbps)模拟 4G,
  每页 3–5 次取中位数,记录 FCP/LCP 和 JS 传输字节(看 `encodedDataLength`,
  不是文件大小)。
- 首屏引用了哪些 chunk:
  `curl -s http://localhost:PORT/<页面> | grep -o '_next/static/chunks/[^"]*\.js' | sort -u`
