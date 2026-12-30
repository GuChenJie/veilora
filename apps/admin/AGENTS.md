# Veilora 管理后台

## 职责与模板

- `apps/admin` 负责运营界面，不直连数据库，不自行决定图片公开资格或发布结果；鉴权、权限和发布状态均以 NestJS API 为准。隐藏按钮或路由保护不能替代服务端鉴权。
- 后台独立部署，仅通过[私网 HTTPS 入口](../../doc/veilora-technical-stack.md#首版部署与入口)提供，使用预置管理员的账号密码登录。凭据初始化和会话规则以[用户与角色设计](../../doc/veilora-admin-access.md)为准。
- 后台使用安全 Cookie 携带 NestJS 签发的会话标识，以 API 返回的会话状态为准。登录后固定有效 8 小时，刷新或继续操作不续期，到期要求重新登录；主动退出应使当前服务端会话失效，不提供「记住我」。
- 采用 **Next.js 16 App Router、React 19、严格 TypeScript 和 Tailwind CSS v4**，复用 [TailAdmin 官方 Next.js 免费版](https://github.com/TailAdmin/free-nextjs-admin-dashboard)。版本、差异及升级步骤见[模板维护指南](README.md)。
- 按首版业务选用所需的后台外壳、侧栏、表格、表单和弹窗，保留许可声明。导航按已确认业务规划，不整体导入示例菜单、页面、假数据或依赖。业务代码按功能放置，模板组件仅负责界面，不承载发布规则。

## TailAdmin 开发约定（中文合并版）

以下约定译自上游 `AGENTS.md`；文件虽以 Pro 为标题，Veilora 只采用免费仓库中与当前需求有关的实现。上游示例和未启用的依赖不是新增功能授权。

- **命令与依赖**：上游最低要求 Node.js 20.9；本仓库继承 Node.js 24+ 与 pnpm workspace。使用 `pnpm --filter @veilora/admin dev|build|start|lint|typecheck`（一次选一个脚本）。格式与 ESLint 以根仓库[贡献指南](../../CONTRIBUTING.md)为准；上游用 `prettier-plugin-tailwindcss` 排类名，本仓库不单独引入格式化配置。新增依赖前先查 `package.json`，未经确认不安装。
- **Next.js 版本约定**：不要沿用旧版 Next.js 的 API、目录或文件约定。修改前先阅读本应用安装版本的 `node_modules/next/dist/docs/`，并遵循弃用提示。上游由 Next.js 自动写入英文提示；Veilora 在此维护中文约定，通过 `next.config.ts` 关闭自动生成。
- **导入与命名**：`@/*` 指向 `src/*`，跨目录用别名、功能内部用相对路径。文件和目录用 kebab-case；页面、布局和容器使用 `export default function`，共享原语可以具名导出。
- **模块结构**：页面都置于 `src/app/[locale]`；括号路由组不进入 URL。`(admin)` 提供侧栏和页头，`(full-width-pages)/(auth)` 为无后台外壳的登录页面，`[...rest]` 处理未知路径。上游约定另有 `(main)`、`(others)`、`(support)` 以及备选 `(layouts)`；Veilora 只保留实际需要的分组。新增已批准的后台页面时，选择相应路由组并同步 `src/layout/app-layout/sidebar/data.tsx`；重命名既有 URL 时，在 `next.config.ts` 的 `redirects()` 中设置永久重定向。
- **组件结构**：`components/ui` 是 Base UI + cva 原语；`components/common` 放面包屑、卡片等通用组件；`components/main/<功能>` 放业务；`components/full-width-pages` 放全宽页组件。`layout/app-layout/{header,sidebar}` 管理后台外壳。每个组件有明确的 props 类型；复杂组件按功能放在同一目录，由 `index.tsx` 组合，拆出展示、类型、静态数据和工具，不把状态分散到纯展示层。
- **后台业务路由与面包屑约定**：列表统一使用 `/<resource>`，新增统一使用 `/<resource>/add`，编辑统一使用 `/<resource>/edit/<id>`；不带 ID 的 `/<resource>/edit` 必须重定向到列表。列表行点击进入编辑，列表“新增”按钮进入新增路由，编辑页返回列表；创建成功后以 `replace` 进入新记录的编辑路由，详情读取 404 时重定向列表。详情页统一使用 `PageBreadcrumb`，层级为“列表名称 > 新增/编辑名称”，列表页仅显示列表名称；不要在内容区另造不一致的面包屑。路由页只负责 locale/metadata 和装配，交互留在业务组件。列表搜索采用输入框与 submit 按钮的同一 form，统一使用 `cluster search-row`，仅提交后应用筛选。新增后台资源时遵守此约定并更新路由验收。
- **组件使用**：优先复用 `@/components/ui/*`；在原语中扩展变体，不在各调用处覆盖；用 `@/utils` 的 `cn` 合并类名。页面以 `PageBreadcrumb` 标题和 `ComponentCard` 分区，声明页面 metadata（标题需翻译时用 `generateMetadata`）。对话框、抽屉和提示优先用 `ui/dialog`、`ui/sheet`、`ui/tooltip`。认证表单采用 `react-hook-form` + `zodResolver` + `ui/field` / `ui/input`；现有复杂编辑器保留与 API 一致的受控字段和原生表单语义。复用 `ui/table`，只有确实需要表格模型时才评估上游的 TanStack Table。
- **客户端边界与状态**：Hooks、事件、浏览器 API 所在模块声明 `"use client"`。需要服务端本地化的 `[locale]` 布局与页面校验语言并调用 `setRequestLocale(locale)`。根布局按 `NextIntlClientProvider` → `ThemeProvider` → `DirectionProvider` → `TooltipProvider` 的顺序组织，Veilora 在内层接入业务会话。使用 `useTheme`、`useSidebar`，无必要不新增全局 Provider。
- **多语言**：`Link`、`useRouter`、`usePathname`、`redirect` 统一从 `@/i18n/navigation` 导入（`notFound`、`useParams` 可从 Next.js 导入）。`src/i18n/routing.ts` 使用 `localePrefix: "never"`；`src/proxy.ts` 负责语言协商，不代理或鉴权 API。客户端用 `useTranslations`，服务端用 `getTranslations`，按功能分命名空间。新增界面文案同步 `src/messages` 中**所有启用语言**。`src/i18n/languages.ts` 维护语言方向；上游指南列出 `en/ar/es/de`（`ar` 是 RTL），本项目只启用 `zh-CN`、`en`。作品原文不翻译；标签使用 API 的本地化标签；业务错误保留 API 返回内容。
- **样式**：令牌定义在 `src/app/globals.css` 的 `@theme`，不要创建 `tailwind.config`。使用 `@tailwindcss/forms` 和 `tw-animate-css`，复用 `brand-*`、`gray-*`、`font-outfit`、`text-heading-*`、`text-title-*`、`shadow-theme-*`、焦点环及模板断点 `2xsm`、`xsm`、`3xl`。样式优先使用令牌，不在新 `className` 中写色值或像素常量；暗色样式用 `.dark` / `dark:`。优先复用 `menu-item-*`、`custom-scrollbar`、`no-scrollbar` 等 `@utility`。
- **方向与图标**：用 `ms/me`、`ps/pe`、`start/end`、`border-s/e`、`rounded-s/e`、`text-start/end` 等逻辑属性。箭头、翻页符号用 `rtl:rotate-180` 或 `rtl:-scale-x-100` 镜像，滑动方向用 `ltr:` / `rtl:` 调整。图标放在 `src/icons/<kebab-name>.tsx`，以 `IconProps` 具名导出并经 `@/icons` 聚合，不在业务组件里直接写 SVG。上游多色资产经 SVGR 引用，本项目只保留需要的静态资产。
- **上游可选组件**：如有后续需求并获批，ApexCharts 须用 `dynamic(..., { ssr: false })`，配置对象使用主题对应色值；FullCalendar、Swiper、flatpickr 在客户端组件中导入。第三方样式覆盖集中在 `globals.css` 末尾，原始 CSS 在根布局导入。当前不安装这些演示组件及依赖。

## 首版范围

供应商后台沿用 `main` 分支已确认的供应商数据模型和 `/api/admin/suppliers` 契约；不要把供应商级采购备注、报价或商品来源链接暴露到公开站。供应商类型与法律主体类型是独立维度，商品供应关系保留供应商货号、MOQ、报价、币种、交期和主要供应商标记。

- 首版唯一的「站点所有者」是预置管理员 `admin`，可录入作品、商品和供应商，查看原图，审核作品与图片，以及发布、暂停和恢复作品；供应商采购关系只在后台维护。审核与发布分别触发。
- 作品和商品标签从[预置词表](../../doc/veilora-tag-vocabulary.md)按适用对象选择；不提供新增标签或输入自由文本标签的入口。
- 围绕「逐套管理作品」组织列表和编辑流程：上传、排序、选封面、逐图记来源和授权、设置作品浏览分类、按需关联商品。上传仅限静态 JPEG、PNG、WebP；单张最多 20 MB、5000 万像素，显示 API 返回的拒绝原因。
- 每个作品只录入一份原文，区分当前公开内容、文案待修改稿和图片待修改稿。预览、审核、发布、手动暂停和恢复均以作品为单位；不提供作品翻译或分语言发布界面。预览不分享、不计公开浏览。已公开图片失去资格时按 API 状态展示作品暂停，不自动恢复。
- 作品与图片的审核及发布操作历史仅供后端留档。
- 恢复前明确展示本次要审核和公开的内容，只恢复通过审核的内容；有修正时直接公开通过审核的修正版，不先放出旧稿。
- 商品录入遵循领域规则：品牌、款号、主要类别，实际存在的颜色—尺码组合，以及已确认可补录的规格差异。光泽度填写在整款或该商品的颜色上，同一颜色下各尺码共用该值。不生成颜色与尺码的全组合，不推测缺失属性。
- 统计只展示已确认的两项：作品列表显示各作品的详情浏览和推荐点击总计，不按语言拆分，不新增独立统计页。作品发布者与后台实际操作人不混用。

## 不得扩张

- 不加模板演示仪表盘、独立统计报表、批量导入、后台生图、购买链接、市场上架、库存订单、供货渠道或报价管理。
- 不加邀请、角色配置、公共用户管理、初始化入口或密码找回及重置入口。后台登录页不预填默认密码。

## 验收

- 按变更验证列表和原文录入流程、上传失败反馈、API 拒绝时不显示成功、作品审核后手动发布、暂停后须重新审核并手动恢复，以及预览没有公开入口。
- 依据：[首发需求](../../doc/veilora-mvp.md)、[图片发布规范](../../doc/veilora-content-policy.md)、[丝袜领域模型](../../doc/veilora-hosiery-domain.md)。
