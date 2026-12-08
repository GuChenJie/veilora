# Veilora 首版预置标签词表

**已确认**：首版使用下列 40 个预置标签和本文所列的首页左栏顺序。管理员可给作品和商品选择适用的已有标签，不开放新增标签或自由文本标签。本文不定义数据库表结构或初始化脚本。

## 使用规则

- 每行是一个标签；稳定键用于识别同一词条，不是显示名，也不锁定数据库 ID 或 URL 参数。简中和英文共用同一个标签 ID。切换界面语言只切换名称，不改变关联、筛选或推荐。
- 除「穿着场景」可用于作品和商品外，以下其他内容标签首批只用于作品。商品按自身资料录入结构化袜型、颜色、花纹、光泽度等属性；给商品选了场景，也不会自动给关联作品加上该标签，反之亦然。
- 作品可以选多个标签，也可以不选。仅标注作品中明确出现或重点展示的特征；外观标签不代表每张图都具有该特征，不用来认定商品规格。袜型无法区分时留空，不靠商品名字、模特或看不清的细节猜测。
- 「全部」是清除首页筛选，不是标签。「含 AI 生成图」是按公开图片来源自动展示的说明，不允许手选，不参与筛选或推荐，也不计入下方内容词条。

## 视觉特征：丝袜款式

| 稳定键 | 简体中文 | English |
| --- | --- | --- |
| `shape.pantyhose` | 连裤袜 | Tights |
| `shape.ankle` | 踝袜 | Ankle Hosiery |
| `shape.knee_high` | 及膝袜 | Knee-High Hosiery |
| `shape.over_knee` | 过膝袜 | Over-the-Knee Hosiery |
| `shape.thigh_high` | 大腿袜 | Thigh-High Stockings |
| `shape.hosiery_top` | 丝袜上衣 | Hosiery Top |
| `shape.hosiery_bodysuit` | 丝袜连身衣 | Hosiery Bodysuit |
| `shape.hosiery_skirt` | 丝袜半裙 | Hosiery Skirt |
| `shape.hosiery_dress` | 丝袜连身裙 | Hosiery Dress |

款式用语沿用[丝袜领域模型](veilora-hosiery-domain.md)。不另外设「裙式连裤袜」或「丝袜裙装」等重复归类的标签；带附加裙摆但主体仍是连裤袜的作品，照样选「连裤袜」。

## 视觉特征：颜色、花纹与外观

| 稳定键 | 简体中文 | English |
| --- | --- | --- |
| `color.black` | 黑色 | Black |
| `color.white` | 白色 | White |
| `color.skin_tone` | 肤色 | Skin Tone |
| `color.gray` | 灰色 | Gray |
| `color.brown` | 棕色 | Brown |
| `color.red` | 红色 | Red |
| `appearance.fishnet` | 网眼 | Fishnet |
| `appearance.polka_dot` | 波点 | Polka Dots |
| `appearance.stripe` | 条纹 | Stripes |
| `appearance.check` | 格纹 | Checks |
| `appearance.floral` | 花卉 | Floral |
| `appearance.sheer_look` | 透肤观感 | Sheer Look |
| `appearance.faux_sheer` | 假透肤 | Faux Sheer |

颜色指作品中丝袜呈现的颜色，不是商品色号。「网眼」描述可辨认的网孔外观，不把印花网纹当作网眼。「透肤观感」描述画面，不等于实物透肤度；「假透肤」只在外观类型或资料明确时使用，不凭照片推断内里或加绒。首批不复制 D 数、纤维、尺码、裆型或五档光泽度等商品规格为标签。

## 穿搭风格

| 稳定键 | 简体中文 | English |
| --- | --- | --- |
| `style.minimal` | 简约 | Minimalist |
| `style.vintage` | 复古 | Vintage |
| `style.elegant` | 优雅 | Elegant |
| `style.preppy` | 学院风 | Preppy |

## 穿着场景（作品与商品共用）

| 稳定键 | 简体中文 | English |
| --- | --- | --- |
| `occasion.everyday` | 日常 | Everyday |
| `occasion.work` | 通勤 | Workwear |
| `occasion.date` | 约会 | Dates |
| `occasion.evening` | 宴会 | Evening Events |
| `occasion.travel` | 旅行 | Travel |
| `occasion.festive` | 节日 | Festive Occasions |

作品场景描述这套穿搭的用途或呈现，不必是照片的实际拍摄地点；商品只标注有资料支持的适穿场景。「通勤」不再另设「通勤风」；「保暖」「加固」不是场景。

## 搭配元素

| 稳定键 | 简体中文 | English |
| --- | --- | --- |
| `pairing.skirt` | 搭配半裙 | Styled with a Skirt |
| `pairing.dress` | 搭配连衣裙 | Styled with a Dress |
| `pairing.shorts` | 搭配短裤 | Styled with Shorts |
| `pairing.blazer` | 搭配西装外套 | Styled with a Blazer |
| `pairing.heels` | 搭配高跟鞋 | Styled with Heels |
| `pairing.loafers` | 搭配乐福鞋 | Styled with Loafers |

「搭配半裙／连衣裙」表示另有这件搭配服装，不等于丝袜本身是「丝袜半裙／丝袜连身裙」。

## 内容主题

| 稳定键 | 简体中文 | English |
| --- | --- | --- |
| `theme.detail` | 细节特写 | Detail Close-Ups |
| `theme.street` | 街拍 | Street Style Photos |

## 首页左栏

左栏只挂少量已有标签作为快捷筛选，不另建分类体系。首版顺序：**全部 → 日常 → 通勤 → 宴会 → 连裤袜 → 大腿袜 → 网眼**。其余内容标签可在详情页点击；首页仍只允许单选，编辑作品时可选择多个适用标签。

**录入示例**：一套黑色连裤袜搭配西装外套的通勤图，可以选「连裤袜、黑色、搭配西装外套、通勤」。即使没有关联商品也能这样标；不能因此填写材质或 D 数。若含公开的 AI 图，详情页另外显示「含 AI 生成图」，不作为相似作品的匹配依据。
