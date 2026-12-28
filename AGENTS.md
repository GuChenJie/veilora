# Veilora 工程约定

## 应用与规则入口

- [`apps/web`](apps/web/AGENTS.md)：Next.js 公开站，负责浏览、界面和标签双语展示，以及作品原文 SEO。
- [`apps/admin`](apps/admin/AGENTS.md)：独立管理界面，负责内容录入、审核与发布操作。
- [`apps/api`](apps/api/AGENTS.md)：NestJS 服务，统一执行鉴权、发布规则和数据访问。
- 作品、媒体、鉴权与商品的数据库关系参照[首版 ER 图](doc/veilora-erd.md)。
- 三个应用由同一个 `pnpm workspace` 管理。公开站和管理后台通过 API 访问数据，不直连 PostgreSQL、不导入 TypeORM 实体，也不跨应用导入私有实现。

## 范围约束

- 开工前读取目标应用的 `AGENTS.md` 和本任务涉及的设计文档。[首发需求](doc/veilora-mvp.md)与[设计核查](doc/veilora-design-review.md)定义业务范围，[技术选型](doc/veilora-technical-stack.md)标明技术决策的确认状态。草案、历史方案、目录示例、演示代码和后续商业化规划都不是实施授权。
- 只修改当前任务需要的页面、行为和接口。未经确认，不顺手增加功能、路由、依赖、共享包或部署单元，不做无关重构，不为未来功能生成占位目录或页面。
- 遇到未确认的产品规则、技术选型或缺失的 API 契约，先指出具体缺口，继续不受影响的部分；不擅自补齐业务规则，不把 mock 数据或临时实现接入正式流程。
- 文档或设计任务不触发工程初始化。实施任务按受影响行为验证，未能运行的检查如实说明。

## Git 提交规范

- 使用 [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/)：`type(scope): subject`。类型和校验规则以 [commitlint 配置](.commitlintrc.json)为准。`scope` 可省略；单应用变更优先用 `web`、`admin`、`api`，跨应用或仓库级变更可不填。保留 commitlint 对 Git 自动生成的合并、回滚等消息的默认例外，不重写旧提交。
- 一个提交只表达一个目的。标题用中文或英文简明说明实际变更，英文以小写动词开头，末尾不加句号。示例：`fix(web): 保留切换语言前的筛选条件`、`chore: configure git hooks`。需要正文时与标题空一行；破坏性变更用 `!` 或 `BREAKING CHANGE:` 标记，并说明影响及迁移方式。
- 在仓库根目录运行 `pnpm install` 安装 Husky 钩子；需要重新初始化时运行 `pnpm run prepare`。`pre-commit` 通过 lint-staged 让 Prettier 只检查暂存文件，不自动改写；有格式问题时，只格式化本次相关文件并重新核对、暂存。`commit-msg` 校验实际提交信息。类型检查和测试按改动范围运行，不绑进提交钩子。钩子只在本地执行，不代替远端检查。
- AI 仅在用户明确要求提交或推送时执行相应操作。提交前检查 `git status --short` 和 `git diff --cached`，只暂存本次相关文件，不用 `git add -A`，不夹带已有改动；若暂存区已有无关变更，不擅自移动或提交。使用项目内的官方 [`committing-with-commitlint` Skill](.agents/skills/committing-with-commitlint/SKILL.md) 拟写和修正提交信息，无需安装到用户目录。以仓库配置为准，用 `pnpm exec commitlint --print-config json` 查看生效规则，将完整拟提交消息通过标准输入交给 `pnpm exec commitlint` 预检。钩子失败时修正后重试，不用 `--no-verify`、`HUSKY=0` 等绕过。
