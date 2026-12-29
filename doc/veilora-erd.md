# Veilora 首版 ER 图

本文把已确认的首版需求映射到 PostgreSQL 的逻辑实体、基数和约束，供 TypeORM 实体和迁移、发布状态表及 API 契约使用。图中 `PK`、`FK`、`UK` 分别表示主键、外键和唯一键。跨图引用的实体可只画主键。复合约束和跨记录规则在图下列出。字段名和类型作为迁移设计的起点。[首发需求](veilora-mvp.md) · [设计核查](veilora-design-review.md) · [技术选型](veilora-technical-stack.md)

## 穿搭作品、文案和图片

```mermaid
erDiagram
    SITE_USER ||..o{ WORK : "作为发布者"
    WORK ||..o{ WORK_TEXT : "保存文案"
    WORK ||..o{ WORK_IMAGE_SET : "保存图片编排"
    WORK ||..o{ WORK_IMAGE : "拥有上传图片"
    WORK_TEXT ||--o{ WORK_IMAGE_ALT : "保存图片替代文本"
    WORK_IMAGE ||--o{ WORK_IMAGE_ALT : "对应原图"
    WORK_IMAGE ||--o{ IMAGE_DERIVATIVE : "生成展示图"
    WORK_IMAGE_SET ||--o{ WORK_IMAGE_SET_ITEM : "包含"
    WORK_IMAGE ||--o{ WORK_IMAGE_SET_ITEM : "被编排"
    WORK_IMAGE o|..o{ WORK_IMAGE_SET : "被选为封面"
    WORK ||--o| WORK_STATS : "累计浏览数据"

    SITE_USER {
        uuid id PK
        text public_name
    }
    WORK {
        uuid id PK
        uuid publisher_user_id FK
        text status "草稿、已发布、暂停"
        timestamptz first_published_at "首次发布前为空"
        integer review_cycle "暂停后进入新的审核轮次"
    }
    WORK_TEXT {
        uuid id PK
        uuid work_id FK
        text slot "公开版或待修改稿"
        integer revision "文案或替代文本改变时递增"
        text title
        text body "可空，保留原文"
    }
    WORK_IMAGE_ALT {
        uuid work_text_id PK,FK
        uuid image_id PK,FK
        text alt_text "保留原文"
    }
    WORK_IMAGE_SET {
        uuid id PK
        uuid work_id FK
        text slot "公开版或待修改稿"
        integer revision "图片编排或资格改变时递增"
        uuid cover_image_id FK "草稿可空，公开必填"
    }
    WORK_IMAGE_SET_ITEM {
        uuid image_set_id PK,FK
        uuid image_id PK,FK
        integer position
    }
    WORK_IMAGE {
        uuid id PK
        uuid work_id FK
        text original_storage_key UK
        text upload_mime
        bigint byte_size
        integer width
        integer height
        text source_kind
        text source_reference "来源地址或说明，选填"
        text rights_status
        text eligibility_status
        text public_key UK "受控展示图地址的标识，可空"
    }
    IMAGE_DERIVATIVE {
        uuid image_id PK,FK
        text kind PK "缩略图、常规图、放大图"
        text storage_key
        text mime
        integer width
        integer height
    }
    WORK_STATS {
        uuid work_id PK,FK
        bigint detail_view_count
        bigint recommendation_click_count
    }
```

- `WORK_TEXT` 和 `WORK_IMAGE_SET` 各自按 `(work_id, slot)` 唯一。一个作品最多各有一份公开版和一份待修改稿。首次发布前使用待修改稿。公开文案和图片编排可分别替换，发布后释放被替换的版本。`alt` 由文案版和同作品的图片标识定位，因此仅修改 `alt` 时可以走文案审核。
- 同一编排内 `(image_set_id, position)` 唯一。编排条目只能引用同一作品的图片，封面必须是该编排里的条目。首次发布要求标题和可公开封面，公开编排中的每张图均须符合已确认的审核与授权规则。单图作品的封面就是编排内唯一的图片。
- 网站的详情地址取作品 ID。公开浏览、SEO 和推荐基于 `WORK.status` 和当前公开版。首次发布时填入 `first_published_at`，之后保留该值。首页和推荐均按作品首次发布时间倒序，界面语言只影响界面元素及标签译名。暂停期间保留公开版供后台审核，公开查询统一排除暂停作品。[作品发布](veilora-mvp.md#作品发布)
- 文件稳定标识指向私有持久化目录。展示图请求按 `public_key` 和具体用途定位，在响应前检查作品已发布、该图片属于当前公开编排、且图片仍有公开资格。撤销单图资格时清空该图的 `public_key`，并在同一次发布状态变更中暂停作品。经重新审核公开的同一张图领取新标识，已撤销的地址持续失效。[图片发布规范](veilora-content-policy.md) · [图片存储与备份恢复](veilora-technical-stack.md#图片存储与备份恢复)
- 两项计数按作品累计。推荐点击计入显示推荐卡片的作品，进入详情的浏览计入访客实际打开的作品。尚无计数行时两项均按零读取。[浏览统计](veilora-mvp.md#浏览统计)

## 后台身份、会话和审核留档

```mermaid
erDiagram
    SITE_USER ||--o| ADMIN_CREDENTIAL : "具备后台登录资格"
    ADMIN_CREDENTIAL ||..o{ ADMIN_SESSION : "拥有登录会话"
    SITE_USER o|..o{ CONTENT_OPERATION : "执行人工操作"
    WORK ||..o{ CONTENT_OPERATION : "留下操作记录"
    WORK_IMAGE o|..o{ CONTENT_OPERATION : "作为审核对象或暂停触发图"

    SITE_USER {
        uuid id PK
        text public_name
        text status
        timestamptz created_at
    }
    WORK {
        uuid id PK
    }
    WORK_IMAGE {
        uuid id PK
    }
    ADMIN_CREDENTIAL {
        uuid user_id PK,FK
        text login_name UK
        text password_hash
        text role_code "首版站点所有者"
    }
    ADMIN_SESSION {
        uuid id PK
        uuid admin_user_id FK
        text token_hash UK
        timestamptz created_at
        timestamptz expires_at
        timestamptz revoked_at "退出后记录"
    }
    CONTENT_OPERATION {
        uuid id PK
        uuid work_id FK
        uuid image_id FK "可空，涉及的图片"
        uuid actor_user_id FK "系统执行时为空"
        text actor_kind "管理员或系统"
        text action "审核、发布、暂停、恢复"
        text target_kind "整套作品、文案、图片编排、单图"
        text result
        text reason "系统因图片暂停时必填"
        integer review_cycle "发生操作时的审核轮次"
        uuid text_id "审核或发布时涉及的文案标识"
        integer text_revision
        uuid image_set_id "审核或发布时涉及的编排标识"
        integer image_set_revision
        timestamptz occurred_at
    }
```

- 首版初始化一个 `admin` 凭据，角色固定为站点所有者。作品归属通过 `publisher_user_id` 表示，操作执行者另行记录。访客匿名浏览时只更新相应作品计数。[用户与角色设计](veilora-admin-access.md)
- NestJS 用会话标识查验 PostgreSQL 中的会话。到期时间为登录成功后 8 小时，主动退出写入 `revoked_at`。会话标识通过后台安全 Cookie 传递。[后台会话](veilora-technical-stack.md#后台会话)
- 审核留档记录当时审核的对象标识和修订号。文案或图片编排被替换后，留档仍能引用当时的标识。`CONTENT_OPERATION` 的 `text_id`、`image_set_id` 是历史标识，在操作发生时与 `work_id` 核对归属。选填的 `image_id` 也须属于同一作品。
- 首次发布和恢复依据对应文案与图片编排的整套审核结果。文案和图片单独发布时，检查对应对象当前修订的最新审核结果。影响公开资格的来源、授权或审核状态变化使相关图片编排的既有审核失效。作品暂停时增加 `review_cycle`，恢复依据该轮次的审核结果。涉及资格和公开状态的变更按作品串行处理，审核通过与手动发布分别执行。[首版内容操作记录](veilora-admin-access.md#首版内容操作记录) · [图片发布规范](veilora-content-policy.md)

## 丝袜商品、类别和实际规格

```mermaid
erDiagram
    HOSIERY_CATEGORY o|..o{ HOSIERY_CATEGORY : "下设子类别"
    HOSIERY_CATEGORY ||..o{ HOSIERY_PRODUCT : "归类"
    BRAND ||..o{ HOSIERY_PRODUCT : "识别品牌"
    BRAND ||--o{ BRAND_ALIAS : "可用别名查找"
    HOSIERY_PRODUCT ||--o| PRODUCT_DESIGN : "保存整款结构属性"
    HOSIERY_PRODUCT ||..o{ PRODUCT_COLOR : "提供颜色"
    HOSIERY_PRODUCT ||..o{ PRODUCT_SIZE : "提供尺码"
    PRODUCT_SIZE ||..o{ SIZE_FIT_RANGE : "给出适穿范围"
    HOSIERY_PRODUCT ||..o{ PRODUCT_VARIANT : "提供实际规格"
    PRODUCT_COLOR o|..o{ PRODUCT_VARIANT : "指定颜色"
    PRODUCT_SIZE o|..o{ PRODUCT_VARIANT : "指定尺码"
    HOSIERY_PRODUCT ||--o{ PRODUCT_FIBER : "记录纤维"
    FIBER ||--o{ PRODUCT_FIBER : "提供纤维词条"
    HOSIERY_PRODUCT ||..o{ PRODUCT_GUSSET : "记录整款或例外裆部结构"
    PRODUCT_COLOR o|..o| PRODUCT_GUSSET : "限定颜色例外"
    PRODUCT_SIZE o|..o| PRODUCT_GUSSET : "限定尺码例外"
    PRODUCT_VARIANT o|..o| PRODUCT_GUSSET : "限定实际组合例外"

    HOSIERY_CATEGORY {
        text code PK
        text parent_code FK "一级类别为空"
    }
    BRAND {
        uuid id PK
        text display_name
    }
    BRAND_ALIAS {
        uuid brand_id PK,FK
        text alias PK
    }
    HOSIERY_PRODUCT {
        uuid id PK
        uuid brand_id FK
        text model_number
        text category_code FK
        text display_name "选填原名"
        timestamptz archived_at "可空"
        text gloss_grade "整款共用值"
        text sheerness_grade
        numeric denier
        text thickness_label
        text fleece_status
        text fleece_grade
        text silkiness_grade
        text softness_grade
        text gender_code
        array pattern_codes
        array fabric_structure_codes
        array season_codes
        numeric temperature_min_c
        numeric temperature_max_c
        text temperature_conditions
        text color_dimension_status
        text size_dimension_status
    }
    PRODUCT_DESIGN {
        uuid product_id PK,FK
        text fixation_method
        text waistband
        text neckline
        text sleeve_length
        text hem
        text lower_body_coverage
        text leg_length
        text skirt_length
        text skirt_shape
        text bodice_connection
        text skirt_lining
        text foot_end
        text toe_post_status "夹趾，可与末端方式并存"
        text foot_shape
        text toe_reinforcement
        text panty_section_thickening
        text gusset_thickening
        text gusset_lining
        array extra_feature_codes
    }
    PRODUCT_COLOR {
        uuid id PK
        uuid product_id FK
        text label "原始颜色名"
        text brand_color_code "品牌色号，选填"
        text gloss_grade "颜色级补录"
    }
    PRODUCT_SIZE {
        uuid id PK
        uuid product_id FK
        text label "原始尺码标记"
    }
    SIZE_FIT_RANGE {
        uuid id PK
        uuid size_id FK
        numeric height_min_cm
        numeric height_max_cm
        numeric weight_min_kg
        numeric weight_max_kg
    }
    PRODUCT_VARIANT {
        uuid id PK
        uuid product_id FK
        uuid color_id FK "无该维度时可空"
        uuid size_id FK "无该维度时可空"
    }
    FIBER {
        text code PK
    }
    PRODUCT_FIBER {
        uuid product_id PK,FK
        text fiber_code PK,FK
        numeric percent "未知时留空"
    }
    PRODUCT_GUSSET {
        uuid id PK
        uuid product_id FK
        text scope "整款、颜色、尺码、实际组合"
        uuid color_id FK "仅颜色级例外"
        uuid size_id FK "仅尺码级例外"
        uuid variant_id FK "仅组合级例外"
        text presence
        text bottom_coverage
        text front_opening
        text front_opening_direction
        text pouch
        text pouch_shape
        text bottom_fastener
        text front_fastener
        text single_line_gusset
        text t_gusset
        text seamless_gusset
        text rear_gusset
        text butterfly_gusset
    }
```

- 商品至少有品牌、去掉首尾空格的款号和一个主要类别。`(brand_id, model_number)` 按原有大小写及符号精确去重。独立袜类和丝袜裙装选适用的二级类别，连裤袜维持一级。附加裙摆、一体袜腿等记录在 `extra_feature_codes`。后台按类别组织录入，API 校验属性适用性。[首版结构分类](veilora-hosiery-domain.md#首版结构分类) · [具体商品与规格](veilora-hosiery-domain.md#具体商品与规格)
- `HOSIERY_PRODUCT` 保存整款描述，首版固定选项以稳定代码记录，显示词由界面本地化。花纹选「无花纹」时与其他花纹互斥。纤维成分可多选，比例有依据才填写。[商品属性录入原则](veilora-design-review.md#已确认商品属性录入原则)
- `PRODUCT_DESIGN` 保存类别专属结构。字段适用性依据主体类别和实际结构。结构状态区分有、无、未知和不适用，脚型和脚尖加固按包脚规则录入。[结构与专属属性](veilora-hosiery-domain.md#首版结构分类) · [袜腿末端与脚部结构](veilora-hosiery-domain.md#袜腿末端与脚部结构)
- 颜色和尺码分别属于商品。`PRODUCT_VARIANT` 的颜色与尺码必须同属该商品，按实际供应组合记录。每款的颜色—尺码组合唯一，缺席的维度也参与判重。只有已确认该商品不具备某一维度时，该维度在实际规格行可空。资料未知时保留维度状态，待取得实际供应资料后建规格行。均码按真实尺码标记记录。适穿范围每组保留相互对应的身高与体重，绑定商品尺码。[具体商品与规格](veilora-hosiery-domain.md#具体商品与规格)
- 光泽度只存在于商品和商品颜色。同一颜色的 S、M、L 取同一个颜色级光泽度。无颜色补录时使用已确认适用于该颜色的整款值。五档为哑光、微光、缎面光、高光、油亮。[光泽度要求](veilora-mvp.md#后台录入)
- `PRODUCT_GUSSET` 每款最多一个整款条目，每个颜色、尺码或实际组合最多一个对应的范围条目。每个例外条目只引用与范围对应的一个同款规格实体，只填写有依据的差异字段。裆部加厚、裆衬和裤身加厚各自保存在整款结构属性里。西瓜裆使用 `rear_gusset`，与 T 裆、一线裆、无缝裆和蝴蝶裆分别记录。若颜色和尺码例外在某个实际组合下对同一字段给出不同值，图允许将有依据的值记在该实际组合。缺乏依据时该项仍记「未知」。[裆部结构](veilora-hosiery-domain.md#裆部结构)

## 共享标签与商品关联

```mermaid
erDiagram
    TAG ||--o{ TAG_LABEL : "具有界面译名"
    TAG ||--o{ WORK_TAG : "供作品选择"
    WORK ||--o{ WORK_TAG : "标注标签"
    TAG ||--o{ PRODUCT_SCENE_TAG : "供商品选择穿着场景"
    HOSIERY_PRODUCT ||--o{ PRODUCT_SCENE_TAG : "标注穿着场景"
    WORK ||..o{ WORK_PRODUCT : "关联具体商品"
    HOSIERY_PRODUCT ||..o{ WORK_PRODUCT : "在作品中使用"
    WORK_PRODUCT ||--o{ IMAGE_PRODUCT : "供单图引用"
    WORK_IMAGE ||--o{ IMAGE_PRODUCT : "标明对应商品"
    PRODUCT_VARIANT o|..o{ IMAGE_PRODUCT : "补充确认过的规格"

    WORK {
        uuid id PK
    }
    WORK_IMAGE {
        uuid id PK
    }
    HOSIERY_PRODUCT {
        uuid id PK
    }
    PRODUCT_VARIANT {
        uuid id PK
    }
    TAG {
        uuid id PK
        text code UK
        text group_code
    }
    TAG_LABEL {
        uuid tag_id PK,FK
        text locale PK
        text label
    }
    WORK_TAG {
        uuid work_id PK,FK
        uuid tag_id PK,FK
    }
    PRODUCT_SCENE_TAG {
        uuid product_id PK,FK
        uuid tag_id PK,FK
    }
    WORK_PRODUCT {
        uuid id PK
        uuid work_id FK
        uuid product_id FK
        text purpose "实拍穿着、AI 生成参考、推荐"
    }
    IMAGE_PRODUCT {
        uuid image_id PK,FK
        uuid work_product_id PK,FK
        uuid variant_id FK "可空，规格尚未确认时留空"
    }
```

- 首版预置 40 个标签，每个标签按语言存至多一个译名。首页快捷分类使用同一词表。筛选和推荐按标签 ID 关联。仅「穿着场景」组允许同时作为商品标签。作品与商品各自录入。「含 AI 生成图」由当前公开编排的图片来源计算，作为作品详情的说明。[预置标签词表](veilora-tag-vocabulary.md)
- `WORK_PRODUCT` 按 `(work_id, product_id, purpose)` 唯一，允许同款在同一作品中分别承担实拍穿着和 AI 生成参考等用途。单图只引用同一作品的实拍穿着或 AI 生成参考关联，所选规格必须属于该关联的商品。作品底部按商品 ID 去重并应用商品归档可见性。归档状态限制新增作品关联。商品归档后，既有关联保留，继续展示实拍穿着和 AI 生成参考记录，仅作推荐的归档商品从公开商品列表移除。[首发商品关联规则](veilora-mvp.md#后台录入)
- 标签和作品商品关联放在作品层，单图商品关联放在图片层。当前实现允许在草稿或暂停状态修改这些关联。保存关联会使此前整套审核失效。修改后的关联随首次发布或审核后恢复生效。

## 约束验收示例

| 场景                                       | 应能验证的结果                                                                                             |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| 一张封面的作品发布                         | 作品可不关联商品或标签。审核后手动发布，`first_published_at` 填一次。                                      |
| 已发布作品的标题和封面各有一份改稿         | 单独发布封面只替换公开图片编排。原公开文案和 SEO 标题继续展示。                                            |
| 审核后再修改候选稿                         | 审核所绑定的修订号和候选稿不再匹配，需要重新审核。                                                         |
| 一张当前公开的详情图授权失效               | 整个作品暂停。详情和该作品原先的展示图链接均不可公开访问。恢复使用新一轮审核通过的内容，首次发布时间保留。 |
| 黑色有 S、M、L，肤色有 M、L                | 记录五个实际组合。黑色各尺码共用黑色光泽度，肤色各尺码共用肤色光泽度。                                     |
| 商品整款为 T 裆，L 码明确为后加裆且无 T 裆 | L 码的结构条目记录这两项差异，其余尺码沿用整款属性。裆部加厚仍由独立字段给出。                             |
| 单图选了某款商品，提交另一商品的规格 ID    | 写入失败，原商品和原规格关联保持有效。                                                                     |
| 公开作品含 AI 图且缺某普通标签的英文名     | 英文界面显示 AI 来源说明，并隐藏缺译名的普通标签。原关联仍可按 ID 参与推荐。                               |

## 供应商与商品采购关联

```mermaid
erDiagram
    SUPPLIER ||--o{ PRODUCT_SUPPLIER : "供货"
    HOSIERY_PRODUCT ||--o{ PRODUCT_SUPPLIER : "采购来源"

    SUPPLIER {
        uuid id PK
        text name
        enum supplier_kind "工厂、工贸一体、电商、贸易、品牌、经销等"
        enum dropship_scope "不代发、国内、国外、国内和国外"
        text dropship_domestic_address "可空"
        text dropship_international_address "可空"
        text platform "默认 1688"
        text platform_shop_url
        integer platform_years
        text supplier_rating
        text platform_badge
        text main_business
        text legal_name
        date founded_on
        text legal_representative
        text enterprise_status
        numeric area_sqm
        integer employee_count
        integer production_employee_count
        integer equipment_count
        text equipment_summary
        text core_materials
        text warehouse_province
        integer online_platform_count
        numeric oem_percent
        numeric odm_percent
        integer rd_engineer_count
        integer annual_new_style_count
        integer sample_lead_days
        text quality_inspection_type
        text province
        text city
        text district
        text address
        text contact_name
        text contact_phone
        text contact_wechat
        text notes
        timestamptz archived_at
    }
    PRODUCT_SUPPLIER {
        uuid product_id PK,FK
        uuid supplier_id PK,FK
        text supplier_sku
        text source_url
        integer min_order_quantity
        numeric quote_price
        text currency
        integer lead_time_days
        boolean is_primary
        text notes
    }
```

- 供应商与工厂统一为 `SUPPLIER`。`kind` 描述上游主体类型，当前包括工厂、工贸一体、电子商务公司、贸易公司、品牌方、经销商、批发商、代理商、个体经营者和其他。生产能力字段作为供应商可选属性，非生产型供应商可以留空。
- `dropship_scope` 描述代发能力，取值为不代发、代发国内、代发国外、代发国内和国外；国内与国外代发地址分别保存且允许为空。
- 商品与供应商通过 `PRODUCT_SUPPLIER` 多对多关联。同一丝袜商品可以保留多个备选供应商，同一供应商可供应多个商品。供应商货号、商品来源链接、MOQ、报价、币种、交期和主要供应商标记属于采购关系本身。
