# Suppliers module

## Purpose and scope

This module manages upstream counterparties for hosiery products. A supplier is one unified business entity: a factory is represented by `kind = factory`, not by a separate factory record. The same record may represent a factory-and-trading operation, ecommerce company, trading company, brand owner, distributor, wholesaler, agent, individual business, or another upstream type.

The `platform` field records where the supplier was found (1688 by default); it is separate from `kind`. Factory capability fields are optional so non-manufacturing counterparties can leave them empty.

## Data model

### `supplier`

- Identity/type: `id`, `name`, `kind`
- Dropshipping: `dropship_scope` (`none`, `domestic`, `international`, `domestic_and_international`), `dropship_domestic_address`, `dropship_international_address`
- Discovery/platform: `platform`, `platform_shop_url`, `platform_years`, `supplier_rating`, `platform_badge`, `main_business`
- Business/production profile: `legal_name`, `founded_on`, `legal_representative`, `enterprise_status`, `area_sqm`, `employee_count`, `production_employee_count`, `equipment_count`, `equipment_summary`, `core_materials`, `warehouse_province`, `online_platform_count`, `oem_percent`, `odm_percent`, `rd_engineer_count`, `annual_new_style_count`, `sample_lead_days`, `quality_inspection_type`
- Location/contact: `province`, `city`, `district`, `address`, `contact_name`, `contact_phone`, `contact_wechat`
- Lifecycle: `notes`, `archived_at`

Platform-supplied quality/return/support metrics and certification report fields are intentionally excluded for now. Unknown optional values remain `NULL` rather than being represented as zero.

### `product_supplier`

Many-to-many join between `hosiery_product` and `supplier`, with composite primary key `(product_id, supplier_id)`. It carries relationship-specific procurement attributes: `supplier_sku`, `source_url`, `min_order_quantity`, `quote_price`, `currency`, `lead_time_days`, `is_primary`, and `notes`. A partial unique index allows no more than one primary supplier for each product.

Deleting a supplier through the API is a soft delete (`archived_at`) to preserve product sourcing history. Product associations remain stored. New writes use an atomic transaction for the supplier and its product links.

## Admin API

All routes are under `/api/admin/suppliers` and require the existing `AdminGuard`.

| Method   | Path               | Result                                                                                                                                |
| -------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`    | `/`                | List suppliers; optional `q` searches name/address. Includes kind, dropship scope, location, archive status and linked product count. |
| `GET`    | `/product-options` | Active hosiery products available for linking in the admin editor.                                                                    |
| `GET`    | `/:id`             | Supplier fields and its product sourcing links.                                                                                       |
| `POST`   | `/`                | Create a supplier and optional product sourcing links; returns `{ id }`.                                                              |
| `PUT`    | `/:id`             | Replace supplier fields and its product sourcing links atomically; returns `{ id }`.                                                  |
| `DELETE` | `/:id`             | Archive the supplier; returns `204`, preserving associations.                                                                         |

Inputs are strict Zod objects. IDs and dates are validated; count, percentage, MOQ, price and lead-time values have range checks; duplicate product links in one supplier payload are rejected.

## Admin UI

The admin shell exposes the “丝袜供应商” navigation route (`#/suppliers`), which can be bookmarked or opened directly. The page supports list/search, create/edit/archive, supplier type, dropship capability and domestic/international address placeholders, optional business/production profile, contacts, notes, and many-to-many product sourcing conditions.

## Verification

`suppliers.service.spec.ts` uses isolated fakes for the transaction/repository boundary and covers create/link persistence, update/not-found, archive, and read mapping. DTO validation cases live beside the service tests. Run via `pnpm --filter @veilora/server test`.

Database-specific FK and migration behavior should additionally be exercised by the existing PostgreSQL integration suite when a dedicated `TEST_DATABASE_URL` is available.
