# Veilora 贡献指南

本文统一说明开发检查、格式和 Git 提交流程，适用于人工及 AI 贡献者。本地环境搭建见 [README](README.md)；AI 的任务边界与各应用规则入口见 [AGENTS.md](AGENTS.md)。

## 代码检查与格式

在 workspace 根目录按改动范围选择检查。只改文档时，检查本次文档的 Markdown 格式与链接，不需要初始化环境或运行应用测试。

| 命令                                            | 用途                                                   |
| ----------------------------------------------- | ------------------------------------------------------ |
| `pnpm lint`                                     | 对全仓执行 ESLint 静态检查。                           |
| `pnpm exec eslint --max-warnings=0 apps/server` | 只检查指定应用；按目标替换应用路径。                   |
| `pnpm typecheck`                                | 先检查根 ESLint 配置，再检查各应用的 TypeScript 类型。 |
| `pnpm exec prettier --check <文件路径>`         | 检查改动文件的格式；替换为实际路径。                   |
| `pnpm test` / `pnpm test:integration`           | 运行已有测试 / API 集成测试；按受影响行为选择。        |
| `pnpm build`                                    | 验证应用能否构建；在改动影响构建产物或配置时运行。     |

API 集成测试会创建并清理一次性数据库和媒体目录。将 `TEST_DATABASE_URL` 指向有 `CREATEDB` 权限的本地 PostgreSQL 账号；未设置时使用 `DATABASE_URL`。应用自身的数据库账号不需要此权限。

- ESLint 和插件统一安装在 workspace 根目录，以 [ESLint Flat Config](eslint.config.ts) 为准，不在应用内重复安装。各应用沿用自己的 TypeScript 配置；React Hooks 规则只用于公开站和后台，Next.js 规则用于公开站和后台。
- ESLint 检查代码正确性和部分类型相关问题，Prettier 负责格式。新增格式规则应放在 Prettier 配置中，不让 ESLint 重复校验。
- 修复既有 lint 问题后运行 `pnpm lint --prune-suppressions`，清理已失效的[基线项](eslint-suppressions.json)，不要为新问题扩大基线。遇到 Next.js 媒体或导航提示，不为消除提示改变已确认的图片撤销、服务端输出或分页行为。

## 本地 Git 钩子

在仓库根目录运行 `pnpm install` 安装 Husky 钩子；需要重新初始化时运行 `pnpm run prepare`。

- `pre-commit` 通过 [lint-staged](.lintstagedrc.json) 对暂存的 JS/TS 文件运行 ESLint，对暂存的受支持文件检查 Prettier 格式，不自动改写。格式不符时，只格式化本次相关文件并重新核对、按需暂存。
- `commit-msg` 通过 commitlint 校验实际提交信息。类型检查和测试按改动范围运行，不绑进提交钩子。本地钩子不代替远端检查。

## Git 提交规范

- 使用 [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/)：`type(scope): subject`。类型和校验规则以 [commitlint 配置](.commitlintrc.json)为准。`scope` 可省略；单应用变更优先用 `web`、`admin`、`server`，跨应用或仓库级变更可不填。
- 一个提交只表达一个目的。标题用中文简明说明实际变更，末尾不加句号，例如 `fix(web): 保留切换语言前的筛选条件`、`chore: 配置 Git 钩子`。
- 需要正文时与标题空一行；破坏性变更用 `!` 或 `BREAKING CHANGE:` 标记并说明影响和迁移方式。保留 commitlint 对 Git 自动生成的合并、回滚等消息的默认例外，不重写旧提交。

## 提交操作流程

1. AI 先确认已获得 [Git 操作授权](AGENTS.md#git-操作授权)。提交前检查 `git status --short` 和 `git diff --cached`，只暂存本次相关改动，不使用 `git add -A`。暂存区已有无关改动时，不擅自移动或提交。
2. AI 拟写或修正提交信息时，使用项目内的 [`committing-with-commitlint` Skill](.agents/skills/committing-with-commitlint/SKILL.md)，不安装到用户目录。使用 `pnpm exec commitlint --print-config json` 查看本仓库生效的规则。
3. 将完整拟提交消息（含正文和脚注，如有）通过标准输入交给 `pnpm exec commitlint` 预检。钩子失败时修正后重试，不用 `--no-verify`、`HUSKY=0` 等方式绕过。
