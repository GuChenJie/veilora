# Veilora 后端目录与代码生成规范

适用于 `apps/server`。从业务能力找代码，同一个功能的 HTTP 入口、业务规则、数据访问和单元测试放在一起。顶层的 `main.ts` 负责启动，`app.module.ts` 负责组装，不放业务规则。NestJS 的模块注册和导出规则见[官方 Modules 文档](https://docs.nestjs.com/modules)。

## 目录示例

以下是一个中型 REST API 的示意树，不是 Veilora 首版模块清单。`orders`、`preferences` 以及示例 DTO 不作为首版功能生成。

```text
apps/server/
├── src/
│   ├── main.ts
│   ├── app.module.ts
│   ├── auth/
│   │   └── auth.module.ts
│   ├── orders/
│   │   └── orders.module.ts
│   └── users/
│       ├── users.module.ts
│       ├── account/
│       │   ├── user-account.module.ts
│       │   ├── user-account.controller.ts
│       │   ├── user-account.service.ts
│       │   ├── user-account.service.spec.ts
│       │   ├── user-account.repository.ts
│       │   ├── user-lookup.service.ts
│       │   └── dto/
│       │       └── create-user.dto.ts
│       ├── profile/
│       │   ├── user-profile.controller.ts
│       │   ├── user-profile.service.ts
│       │   ├── user-profile.service.spec.ts
│       │   └── dto/
│       │       └── update-user-profile.dto.ts
│       └── preferences/
│           ├── user-preferences.module.ts
│           ├── user-preferences.controller.ts
│           ├── user-preferences.service.ts
│           ├── user-preferences.service.spec.ts
│           ├── user-preferences.repository.ts
│           └── dto/
│               └── update-user-preferences.dto.ts
└── test/
    └── users.e2e-spec.ts
```

## 拆分与依赖

- **按职责拆分，不按文件数量拆分。** 示例里 `account/` 和 `preferences/` 各有独立的持久化职责，可以分别组装；简单的 `profile/` 由 `UsersModule` 注册 controller 和 service。不强制每个目录都有 module，也不为简单流程自动加 repository 或 lookup service。
- **Controller 不决定业务结果。** 它接收 HTTP 请求、使用本功能的 DTO、调用 service 并返回响应。比如发布作品能否通过由发布逻辑判断，不分别写在公开站、后台或多个 controller 中。
- **Repository 围绕业务查询组织。** 当查询、写入或存储职责需要独立维护时，按功能封装 TypeORM 访问。不生成通用 CRUD 基类，也不把 Repository 每个方法机械包装成同名的 Service 方法。SQL 迁移由 `apps/server/src/database/migrations/` 管理。
- **跨模块共享明确的能力。** 例如鉴权需要账号查询时，依赖用户模块明确导出的查询 provider；`user-lookup.service.ts` 只有在确有独立查询职责时才建立。不引用对方的内部 repository，不为解除循环依赖而随意把业务规则挪入 `common/`。
- **测试跟随行为。** Service 单测就近放置；HTTP 端到端测试在 `test/` 中按业务能力命名，使用 `*.e2e-spec.ts`。数据库查询、约束或事务的集成测试使用应用迁移后的真实 PostgreSQL，不用 SQLite 代替。参见 [NestJS Testing 文档](https://docs.nestjs.com/fundamentals/testing)。
