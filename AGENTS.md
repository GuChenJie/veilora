# Veilora 工程约定

## 应用与规则入口

- [`apps/web`](apps/web/AGENTS.md)：Next.js 公开站，负责浏览、界面和标签双语展示，以及作品原文 SEO。
- [`apps/admin`](apps/admin/AGENTS.md)：独立管理界面，负责内容录入、审核与发布操作。
- [`apps/api`](apps/api/AGENTS.md)：NestJS 服务，统一执行鉴权、发布规则和数据访问。
- 作品、媒体、鉴权与商品的数据库关系参照[首版 ER 图](doc/veilora-erd.md)。
- 三个应用由同一个 `pnpm workspace` 管理。公开站和管理后台通过 API 访问数据，不直连 PostgreSQL、不导入 Drizzle 表模型，也不跨应用导入私有实现。

## 范围约束

- 开工前读取目标应用的 `AGENTS.md` 和本任务涉及的设计文档。[首发需求](doc/veilora-mvp.md)与[设计核查](doc/veilora-design-review.md)定义业务范围，[技术选型](doc/veilora-technical-stack.md)标明技术决策的确认状态。草案、历史方案、目录示例、演示代码和后续商业化规划都不是实施授权。
- 只修改当前任务需要的页面、行为和接口。未经确认，不顺手增加功能、路由、依赖、共享包或部署单元，不做无关重构，不为未来功能生成占位目录或页面。
- 遇到未确认的产品规则、技术选型或缺失的 API 契约，先指出具体缺口，继续不受影响的部分；不擅自补齐业务规则，不把 mock 数据或临时实现接入正式流程。
- 文档或设计任务不触发工程初始化。实施任务按受影响行为验证，未能运行的检查如实说明。
