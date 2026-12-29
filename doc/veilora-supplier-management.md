# 丝袜供应商数据设计

## 当前建模结论

供应商与工厂不再拆分。系统统一用 `supplier` 表表示一个渠道上游主体，通过 `kind` 标记主体类型；企业身份、工厂生产能力和供应商平台信息都作为同一供应商记录的字段。生产能力字段可空，贸易、电商等非生产型主体无需填写。

`kind` 当前枚举：

- `factory`：工厂
- `factory_and_trade`：工贸一体
- `ecommerce_company`：电子商务公司
- `trading_company`：贸易公司
- `brand_owner`：品牌方/品牌商
- `distributor`：经销商
- `wholesaler`：批发商
- `agent`：代理商
- `individual_business`：个体经营者/个体工商户
- `other`：其他

平台渠道由独立的 `platform` 字段记录，避免把“1688”这类获客渠道与工厂/贸易商这类主体类型混为一谈。

## 代发能力

`dropship_scope` 枚举如下：

- `none`：不代发
- `domestic`：代发国内
- `international`：代发国外
- `domestic_and_international`：代发国内和国外

同时提供可空字段 `dropship_domestic_address`、`dropship_international_address`，当前允许地址留空，后续可再演进为独立仓库/发货点结构。

## 商品采购关联

商品与供应商通过 `product_supplier` 多对多关联。同一丝袜商品可以保留多个备选供应商，同一供应商也可以提供多个商品。供应商货号、商品来源链接、MOQ、报价、币种、交期和主要供应商标记属于采购关系本身，因此保存在关联表。

## 截图信息映射

截图中的天台诉吻服饰有限公司应作为一条 `supplier` 记录。根据“超级工厂”和生产能力信息，可选择“工厂”；若确认其同时经营贸易，则选择“工贸一体”。截图中的面积、人员、设备、OEM/ODM、研发、打样、质检、核心物料和仓储信息直接录入供应商的生产能力字段。

平台提供的动态指标及认证信息（例如回头率、品质达标率、支揽率、Intertek 认证编号及报告日期）当前不进入结构化模型。
