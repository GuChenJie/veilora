# Veilora 后台：TailAdmin 模板维护指南

## 上游基线

- [TailAdmin Free Next.js Admin Dashboard](https://github.com/TailAdmin/free-nextjs-admin-dashboard)，仓库版本 `2.5.2`，基准提交 [`28d5c8c98d87965fdd7fd387ad084b848e2b8807`](https://github.com/TailAdmin/free-nextjs-admin-dashboard/tree/28d5c8c98d87965fdd7fd387ad084b848e2b8807)，提交日期 2026-12-23。
- [TailAdmin MIT 许可](LICENSE.tailadmin.md)涵盖复用代码及网格装饰。Outfit 字体在本地打包，不在构建或浏览时请求外部字体服务，随附 [SIL OFL](src/app/fonts/OFL.txt)。
- 使用 Next.js 16 App Router、React 19、严格 TypeScript、Tailwind CSS v4、next-intl v4。表单和弹窗复用模板的 Base UI / cva 原语，登录使用 React Hook Form + Zod。具体安装版本以 workspace 锁文件为准。

## 上游与本地的对应关系

| 上游模块                                                      | Veilora 落点及边界                                                                                                                                                                   |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `app/[locale]`、`i18n/`、`proxy.ts`                           | 沿用 `localePrefix: "never"`。`/` 进入作品，`/works`、`/products`、`/suppliers` 是已有业务的独立入口，`/signin` 单独展示登录；语言不出现在地址中。简体中文为回退语言，支持英文界面。 |
| `app/[locale]/(admin)`、`layout/app-layout/`、`ui/sidebar`    | 保留作品、商品和供应商菜单。复用桌面折叠、移动抽屉、页头、浅色/深色、管理员菜单。语言切换复用 next-intl 的当前位置导航。                                                             |
| `(full-width-pages)/(auth)`、`components/others/auth/sign-in` | 采用双栏登录和显隐密码交互；不引入邮件登录、注册、第三方登录、忘记密码或「记住我」。                                                                                                 |
| `components/ui/`、`components/common/`、`app/globals.css`     | 复用按钮、字段、表格、对话框、面包屑、卡片、图标及主题令牌。只保留实际使用的样式和依赖。                                                                                             |
| `components/main/<功能>`                                      | Veilora 自有业务：作品、逐图与发布流程，商品、品牌和实际规格，以及供应商和商品供应关系。保留现有 API 的路径、字段和值；此处不复制后台服务的鉴权、审核或发布规则。                    |

## 启动、发布与验证

在仓库根目录运行 `pnpm --filter @veilora/admin dev`。默认监听 `127.0.0.1:45172`；`PORT` 和 `API_INTERNAL_ORIGIN` 见 [环境示例](.env.example)。生产用 `pnpm --filter @veilora/admin build` 后运行 `pnpm --filter @veilora/admin start`，在私网 HTTPS 入口对接。`API_INTERNAL_ORIGIN` 必须在构建与运行配置中保持一致；NestJS 的 `ADMIN_ORIGIN` 必须与浏览器访问后台的来源完全一致。

开发和生产构建显式使用 Next.js 自带的 Webpack：当前开发宿主上的 Turbopack PostCSS 子进程无法绑定内部端口。升级 Next.js 时，可用 `pnpm --filter @veilora/admin exec next build --turbopack` 验证是否能够恢复模板默认构建方式。

Next.js 同源重写仅转发 `/api/admin/*` 和 `/api/public/tags`。会话 Cookie 是 NestJS 发放的，登录、退出、固定 8 小时有效期与权限均以 API 为准。后台原图由浏览器直接请求受保护的 API，不经过 Next.js 图片优化器或其缓存。私网入口须允许现有 20 MiB 单图上传及 multipart 包装开销。升级 Next.js 或 next-intl 时，保留对后台 API 的 Proxy matcher 排除，并验证环回地址及 HTTPS 入口的语言重写不会被误判为外部请求。

升级时：

1. 将上游新旧提交在临时目录对照，只挑选影响当前组件的改动。先查看 [中文协作约定](AGENTS.md) 和已安装的 Next.js 文档，不整体覆盖业务目录、锁文件或配置。
2. 先对照路由组、`next-intl`、主题令牌、Base UI 原语、资源许可和依赖兼容性，再更新映射与基准提交。若上游条款或依赖发生变化，按仓库规则评估后再引入。
3. 运行 `pnpm --filter @veilora/admin typecheck`、`pnpm --filter @veilora/admin lint` 和 `pnpm --filter @veilora/admin build`。浏览器回归要覆盖未登录直访、错误凭据、退出和过期；深色/移动导航/中英切换；作品草稿与上传、审核后手动发布和恢复；品牌、商品与实际规格保存；供应商新建、商品采购关系、归档和搜索。原图及后台 API 不应向未登录用户公开。
