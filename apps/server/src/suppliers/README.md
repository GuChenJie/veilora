# Suppliers module

## Purpose and scope

This module manages upstream suppliers for hosiery products. A supplier is a sourcing role, not necessarily a company. `kind` records that role and nullable `legal_entity_type` separately records the legal or registered form. Neither a factory nor a legal entity has a separate table.

## Data model

### `supplier`

- Identity and type: `id`, `name`, `kind`, `legal_entity_type`
- Notes and archive status: `notes`, `archived_at`

Supplier-level platform, store, and main business fields are not collected. Product sourcing links remain on `product_supplier`. The migration drops the removed columns and their values; reverting it recreates the columns but does not recover their old values.

### `product_supplier`

Many-to-many join between `hosiery_product` and `supplier`, with composite primary key `(product_id, supplier_id)`. It carries relationship-specific procurement attributes: `supplier_sku`, `source_url`, `min_order_quantity`, `quote_price`, `currency`, `lead_time_days`, `is_primary`, and `notes`. A partial unique index allows no more than one primary supplier for each product.

Deleting a supplier through the API is a soft delete (`archived_at`) to preserve product sourcing history. Product associations remain stored. New writes use an atomic transaction for the supplier and its product links.

## Admin API

All routes are under `/api/admin/suppliers` and require the existing `AdminGuard`.

| Method   | Path               | Result                                                                                                          |
| -------- | ------------------ | --------------------------------------------------------------------------------------------------------------- |
| `GET`    | `/`                | List suppliers; optional `q` searches by supplier name. Includes kind, archive status and linked product count. |
| `GET`    | `/product-options` | Active hosiery products available for linking in the admin editor.                                              |
| `GET`    | `/:id`             | Supplier fields and its product sourcing links.                                                                 |
| `POST`   | `/`                | Create a supplier and optional product sourcing links; returns `{ id }`.                                        |
| `PUT`    | `/:id`             | Replace supplier fields and its product sourcing links atomically; returns `{ id }`.                            |
| `DELETE` | `/:id`             | Archive the supplier; returns `204`, preserving associations.                                                   |

Inputs are strict Zod objects. Product IDs are validated; MOQ, price and lead-time values have range checks; duplicate product links in one supplier payload are rejected.

## Admin UI

The admin shell exposes the “丝袜供应商” navigation route (`#/suppliers`), which can be bookmarked or opened directly. The page supports list/search, create/edit/archive, supplier role, legal entity type, notes, and many-to-many product sourcing conditions.

## Verification

`suppliers.service.spec.ts` uses isolated fakes for the transaction/repository boundary and covers create/link persistence, update/not-found, archive, and read mapping. DTO validation cases live beside the service tests. Run via `pnpm --filter @veilora/server test`.

Database-specific FK and migration behavior should additionally be exercised by the existing PostgreSQL integration suite when a dedicated `TEST_DATABASE_URL` is available.
