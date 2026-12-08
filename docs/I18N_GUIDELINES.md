# 多语言（i18n）准则（2026-12-08）

字典在 `src/lang/en.ts`、`src/lang/zh.ts`，键是英文原文，`Dictionary = typeof en`。
`pnpm i18n:check`（已并入 `pnpm lint`）按下面的规则检查，违反就失败。

## 加文案前

1. **先找现成的**。通用词（Back、Send、Accept、Delete、All、Events、Name、Hide、Publish、Settings、Cancel、Save……）只有一份，任何功能都直接用，
   不要再加 `DM Back`、`Search All`、`Notifications: Events`、`Publish card` 这种"功能名 + 通用词"的键。
   英文和中文都相同（不分大小写）的第二个键，检查会报出来，并提示该复用哪个。
2. **一句话一个键，用占位符**，不要把句子拆成几段拼：

   ```ts
   import {fill} from '@/lang'
   fill(lang['Send to {n} people'], {n: total})
   ```

   不要写 `lang['Should be equal or longer than'] + n + lang['characters']`，中文语序和英文不一样，拼出来往往不通。
   不要再写 `.replace('{x}', …)`：`fill` 会替换所有同名占位符，缺值时保留原样，方便发现。
3. **标点和大小写不同、用法也不同的才分开**。例如 `Available` 和 `Available:`（中文 `可用` / `可用：`），`Members` 和句中的 `members`。
   确实要保留两个相似的键时，把它们加进 `scripts/check-i18n.mts` 的 `SAME_TEXT_ALLOWED`，并写明原因。
4. **两种语言同时加**。只在一边有的键会报错；中文里没有中文（直接复制了英文）也会报错，品牌名、缩写等例外写在 `NO_CHINESE_ALLOWED`。

## 运行时拼出来的键

按后端返回的值拼键时（`` lang[`Notice ${action}`] ``、`` `Profile tag: ${tag}` ``），检查会从模板字符串的前缀识别出这一组键，不会把它们当成没人用。
因此这类键要用固定前缀，前缀至少 3 个字符，并且在代码里写成模板字符串。值来自后端时要有兜底：`lang[key] || lang['Notice other']`。

## 删功能时

删掉的界面用到的键一起删。检查会列出没有任何地方引用的键（"unused"），按列表删掉即可；删完运行 `npx tsc --noEmit`，静态引用了已删除键的地方会报类型错误。

## 字典的加载方式（不要改回去）

客户端组件通过 props 拿到 `lang`，不要在客户端代码里 `import` `en.ts` / `zh.ts`，否则整份字典会进入每个页面的公共包。
`src/lang/index.ts` 只放类型和不依赖字典的函数（`getLangType`、`fill`），客户端可以放心引入；字典本身只从 `src/lang/server.ts` 取。
原因见 `PERF_GUIDELINES.md`。

## 2026-12-08 的清理

- 1506 个键减到 1443 个：删掉 47 个没有引用的键，合并 16 组重复的键（`DM Back`→`Back`、`Search All`→`All`、`Event Canceled`→`Event cancelled`、`Create a Group`→`Create Group` 等）。
- 48 处 `.replace('{x}', …)` 改用 `fill()`。
- `CommunityProjectsPanel.tsx`、`InviteForm.tsx` 里写死的 `t('English', '中文')`（79 条不同文案）迁入字典：23 条复用已有词条，新增 57 条（含社区项目标签页的「项目」）。组件内不要再写 `zh ? '中文' : 'English'`，一律走字典。
