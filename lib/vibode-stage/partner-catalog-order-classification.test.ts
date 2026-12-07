/**
 * Partner catalog order migrations are not registration documents.
 * Synthetic SQL stays in memory. No database or provider call.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import {
  isPartnerCatalogMigrationFileName,
  isPartnerCatalogOrderMigrationFileName,
  isPartnerCatalogRegistrationMigrationFileName,
  listPartnerCatalogMigrations,
  parsePartnerCatalogSql,
  partnerCatalogOrderMigrationIssues,
} from "./partner-catalog";
import { detectPartnerCatalogDrift } from "./partner-catalog-drift";
import { detectPartnerCatalogSyncDrift } from "./partner-catalog-sync-drift";

const ROOT = process.cwd();
const ORDER = "20261001230000_vibode_stage_partner_catalog_order.sql";

test("catalog order stays outside registration while registration SQL stays insert-only", () => {
  const files = listPartnerCatalogMigrations(ROOT);
  assert.equal(files.includes(ORDER), true);
  assert.equal(isPartnerCatalogMigrationFileName(ORDER), true);
  assert.equal(isPartnerCatalogOrderMigrationFileName(ORDER), true);
  assert.equal(isPartnerCatalogRegistrationMigrationFileName(ORDER), false);

  const registration = files.filter((fileName) => isPartnerCatalogRegistrationMigrationFileName(fileName));
  assert.ok(registration.length > 0);
  assert.equal(registration.includes(ORDER), false);
  for (const fileName of registration) {
    const parsed = parsePartnerCatalogSql(readFileSync(
      path.join(ROOT, "supabase/migrations", fileName),
      "utf8",
    ));
    assert.equal(parsed.updatesProduct, false, fileName);
    assert.equal(parsed.updatesVariant, false, fileName);
  }

  const orderSql = readFileSync(path.join(ROOT, "supabase/migrations", ORDER), "utf8");
  const parsedOrder = parsePartnerCatalogSql(orderSql);
  assert.deepEqual([...parsedOrder.productIds], []);
  assert.deepEqual([...parsedOrder.variantIds], []);
  assert.deepEqual([...parsedOrder.partnerIds], []);
  assert.deepEqual([...parsedOrder.skus], []);
  assert.deepEqual(partnerCatalogOrderMigrationIssues(ORDER, orderSql), []);
  assert.deepEqual(detectPartnerCatalogDrift(), []);
  assert.deepEqual(detectPartnerCatalogSyncDrift(), []);
});

test("order classification rejects other product writes and nearby filenames", () => {
  const registrationName = "20260101010101_vibode_stage_partner_catalog_demo.sql";
  const nearby = "20260101010101_vibode_stage_partner_catalog_order_prices.sql";
  const unknown = "20260101010101_vibode_stage_notes.sql";
  assert.equal(isPartnerCatalogRegistrationMigrationFileName(registrationName), true);
  assert.equal(isPartnerCatalogOrderMigrationFileName(registrationName), false);
  assert.equal(isPartnerCatalogRegistrationMigrationFileName(nearby), true);
  assert.equal(isPartnerCatalogOrderMigrationFileName(nearby), false);
  assert.equal(isPartnerCatalogMigrationFileName(unknown), false);
  assert.equal(isPartnerCatalogRegistrationMigrationFileName(unknown), false);
  assert.equal(isPartnerCatalogOrderMigrationFileName(unknown), false);

  const priceUpdate = "update public.vibode_stage_products set price_amount = 1 where product_id = 'prod-not-registered';";
  const parsedPrice = parsePartnerCatalogSql(priceUpdate);
  assert.equal(parsedPrice.updatesProduct, true);
  assert.equal(parsedPrice.productIds.includes("prod-not-registered"), true);
  assert.equal(
    partnerCatalogOrderMigrationIssues(registrationName, priceUpdate)
      .some((item) => item.code === "SQL_IDENTITY_MISMATCH"),
    true,
  );
  assert.equal(
    partnerCatalogOrderMigrationIssues(nearby, priceUpdate)
      .some((item) => item.code === "SQL_IDENTITY_MISMATCH"),
    true,
  );

  const disguised = `
    update public.vibode_stage_products set sort_order = 1, price_amount = 9 where product_id = 'prod-x';
    update public.vibode_stage_variants set sku = 'changed' where variant_id = 'var-x';
    create or replace function public.vibode_stage_reorder_partner_catalog(p_partner_id text, p_items jsonb)
    returns jsonb language plpgsql as $$ begin return '{}'::jsonb; end $$;
    revoke all on function public.vibode_stage_reorder_partner_catalog(text, jsonb) from public;
    grant execute on function public.vibode_stage_reorder_partner_catalog(text, jsonb) to service_role;
  `;
  assert.equal(
    partnerCatalogOrderMigrationIssues(ORDER, disguised)
      .some((item) => item.code === "SQL_UPDATES_PRODUCT"),
    true,
  );

  const orderSql = readFileSync(path.join(ROOT, "supabase/migrations", ORDER), "utf8");
  const publicGrant = `${orderSql}\ngrant execute on function public.vibode_stage_reorder_partner_catalog(text, jsonb) to anon;`;
  assert.equal(
    partnerCatalogOrderMigrationIssues(ORDER, publicGrant)
      .some((item) => item.code === "SQL_IDENTITY_MISMATCH"),
    true,
  );
});
