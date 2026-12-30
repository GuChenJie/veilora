import "reflect-metadata";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";
import { NestFactory } from "@nestjs/core";
import { Pool } from "pg";
import sharp from "sharp";
import { AppModule } from "../src/app.module";

// The fixture creates a disposable database and media directory. Use a dedicated CREATEDB role.
test(
  "works, media, authorization, and product specifications over HTTP",
  { timeout: 90_000 },
  async (t) => {
    const integrationUrl =
      process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;
    assert.ok(integrationUrl, "Set TEST_DATABASE_URL for integration tests");
    const databaseName = `veilora_test_${randomUUID().replaceAll("-", "")}`;
    const databaseUrl = new URL(integrationUrl);
    const controlUrl = databaseUrl.href;
    const control = new Pool({ connectionString: controlUrl });
    t.after(() => control.end());
    await control.query(`CREATE DATABASE ${databaseName}`);
    const mediaDir = await mkdtemp(join(tmpdir(), "veilora-test-"));
    let app: Awaited<ReturnType<typeof NestFactory.create>> | undefined;
    t.after(async () => {
      await app?.close();
      const cleanup = new Pool({ connectionString: controlUrl });
      try {
        await cleanup.query(`DROP DATABASE ${databaseName}`);
      } finally {
        await cleanup.end();
        await rm(mediaDir, { recursive: true, force: true });
      }
    });
    databaseUrl.pathname = `/${databaseName}`;
    const adminOrigin = "http://127.0.0.1:45172";
    Object.assign(process.env, {
      DATABASE_URL: databaseUrl.href,
      MEDIA_DIR: mediaDir,
      ADMIN_ORIGIN: adminOrigin,
      NODE_ENV: "test",
    });
    execFileSync(
      process.execPath,
      [resolve("dist-test/src/database/migrate.js")],
      { stdio: "inherit" },
    );
    const seed = (
      environment: "development" | "production",
      allowDefault: boolean,
      password?: string,
    ) =>
      spawnSync(process.execPath, [resolve("dist-test/src/database/seed.js")], {
        env: {
          ...process.env,
          NODE_ENV: environment,
          ALLOW_DEFAULT_ADMIN_PASSWORD: allowDefault ? "true" : undefined,
          INITIAL_ADMIN_PASSWORD: password,
        },
        encoding: "utf8",
      });
    for (const [environment, allowDefault, password] of [
      ["development", false, undefined],
      ["development", false, "admin"],
      ["production", true, undefined],
      ["production", true, "admin"],
    ] as const) {
      const result = seed(environment, allowDefault, password);
      assert.equal(result.status, 1, `Default credentials in ${environment}`);
      assert.match(result.stderr, /INITIAL_ADMIN_PASSWORD/);
    }
    const localSeed = seed("development", true);
    assert.equal(localSeed.status, 0, localSeed.stderr);
    const reseed = seed("production", false, "Test-Fixture1!");
    assert.equal(reseed.status, 0, reseed.stderr);
    app = await NestFactory.create(AppModule, { logger: ["error"] });
    await app.listen(0, "127.0.0.1");
    const origin = await app.getUrl();
    const admin = "/api/admin";
    const publicApi = "/api/public";
    let cookie = "";
    async function request(
      expected: number,
      path: string,
      method = "GET",
      body?: unknown,
      anonymous = false,
    ) {
      const headers = new Headers({
        Origin: adminOrigin,
        "User-Agent": "Veilora integration",
      });
      if (cookie && !anonymous) headers.set("Cookie", cookie);
      if (body !== undefined && !(body instanceof FormData))
        headers.set("Content-Type", "application/json");
      const response = await fetch(origin + path, {
        method,
        headers,
        body:
          body === undefined
            ? undefined
            : body instanceof FormData
              ? body
              : JSON.stringify(body),
      });
      assert.equal(
        response.status,
        expected,
        `${method} ${path}: ${await response.clone().text()}`,
      );
      return response;
    }
    let adminPassword = "admin";
    async function login() {
      const response = await request(200, `${admin}/session`, "POST", {
        loginName: "admin",
        password: adminPassword,
      });
      const header = response.headers.get("set-cookie")!;
      assert.match(header, /HttpOnly.*SameSite=Strict/);
      cookie = header.split(";")[0];
      const { expiresAt } = await response.json();
      assert.ok(
        Math.abs(new Date(expiresAt).valueOf() - Date.now() - 8 * 3600_000) <
          5000,
      );
    }
    await request(401, `${admin}/works`);
    await login();
    await request(200, `${admin}/session`);
    for (const invalidPassword of [
      "Short1!",
      "nouppercase1!",
      "NOLOWERCASE1!",
      "NoNumber!",
      "NoSpecial1",
      "Has Space1!",
      "中文Password1!",
      `${"A".repeat(126)}a1!`,
    ])
      await request(400, `${admin}/session/password`, "POST", {
        currentPassword: "admin",
        newPassword: invalidPassword,
      });
    await request(401, `${admin}/session/password`, "POST", {
      currentPassword: "wrong-password",
      newPassword: "Replacement1!",
    });
    await request(204, `${admin}/session/password`, "POST", {
      currentPassword: "admin",
      newPassword: "Replacement1!",
    });
    adminPassword = "Replacement1!";
    await request(
      401,
      `${admin}/session`,
      "POST",
      {
        loginName: "admin",
        password: "admin",
      },
      true,
    );
    const replacementLogin = await request(
      200,
      `${admin}/session`,
      "POST",
      {
        loginName: "admin",
        password: "Replacement1!",
      },
      true,
    );
    assert.match(
      replacementLogin.headers.get("set-cookie")!,
      /HttpOnly.*SameSite=Strict/,
    );
    cookie = replacementLogin.headers.get("set-cookie")!.split(";")[0];
    await request(400, `${admin}/session/password`, "POST", {
      currentPassword: "Replacement1!",
      newPassword: "Replacement1!",
    });
    const tags = await (await request(200, `${publicApi}/tags`)).json();
    assert.equal(tags.length, 40);
    const [tag, otherTag] = tags;
    const png = await sharp({
      create: { width: 80, height: 100, channels: 3, background: "#745b61" },
    })
      .png()
      .toBuffer();
    async function image(
      work: string,
      source = "original",
      rights = "cleared",
    ) {
      const form = new FormData();
      form.set(
        "file",
        new Blob([new Uint8Array(png)], { type: "image/png" }),
        "fixture.png",
      );
      form.set("source", source);
      form.set("rights", rights);
      const { id } = await (
        await request(201, `${work}/images`, "POST", form)
      ).json();
      return id as string;
    }
    const text = (path: string, title: string) =>
      request(204, `${path}/text`, "PUT", { title, body: null, alt: [] });
    const set = (path: string, ids: string[]) =>
      request(204, `${path}/image-set`, "PUT", {
        coverImageId: ids[0],
        imageIds: ids,
      });
    const review = (path: string, target = "work", status = 204) =>
      request(status, `${path}/review`, "POST", { target, result: "approved" });
    const approveImage = (path: string, id: string, status = 204) =>
      request(status, `${path}/images/${id}/review`, "POST", {
        result: "approved",
      });
    const publish = (path: string, target = "work", status = 204) =>
      request(status, `${path}/publish`, "POST", { target });
    async function draft(title: string, tagId: string) {
      const { id } = await (
        await request(201, `${admin}/works`, "POST")
      ).json();
      const path = `${admin}/works/${id}`;
      const publicPath = `${publicApi}/works/${id}`;
      const photo = await image(path);
      await approveImage(path, photo);
      await text(path, title);
      await set(path, [photo]);
      await request(204, `${path}/associations`, "PUT", {
        tagIds: [tagId],
        products: [],
      });
      return { id, path, publicPath, photo };
    }
    const original = await draft("作品原文", tag.id);
    const { path, publicPath, photo } = original;
    const extra = await image(path, "external", "unknown");
    await request(
      401,
      `${path}/images/${photo}/original`,
      "GET",
      undefined,
      true,
    );
    await request(200, `${path}/images/${photo}/original`);
    await request(404, publicPath);
    await approveImage(path, extra, 409);
    await set(path, [photo, extra]);
    await review(path, "work", 409);
    await request(204, `${path}/images/${extra}`, "PUT", {
      source: "external",
      rights: "cleared",
      sourceReference: "Fixture license",
    });
    await approveImage(path, extra);
    await review(path);
    await text(path, "作品原文已修订");
    await publish(path, "work", 409);
    await review(path);
    await publish(path);
    const before = await (await request(200, publicPath)).json();
    const uppercasePath = `${publicApi}/works/${original.id.toUpperCase()}`;
    const alternateDetail = await (await request(200, uppercasePath)).json();
    assert.equal(alternateDetail.id, original.id);
    assert.equal(before.publisher, "Veilora");
    assert.equal(before.images.length, 2);
    await request(200, before.images[1].regular);
    await text(path, "作品文案更新");
    await set(path, [photo]);
    const editor = await (await request(200, path)).json();
    const previewTitle = (textId: string) =>
      editor.texts.find((row: { id: string }) => row.id === textId)?.title;
    const previewImageIds = (setId: string) =>
      editor.sets.find((row: { id: string }) => row.id === setId)?.imageIds;
    assert.equal(previewTitle(editor.previews.text.textId), "作品文案更新");
    assert.deepEqual(previewImageIds(editor.previews.text.setId), [
      photo,
      extra,
    ]);
    assert.equal(previewTitle(editor.previews.images.textId), "作品原文已修订");
    assert.deepEqual(previewImageIds(editor.previews.images.setId), [photo]);
    await review(path, "text");
    await publish(path, "text");
    const afterText = await (await request(200, publicPath)).json();
    assert.equal(afterText.title, "作品文案更新");
    assert.equal(afterText.images.length, 2);
    assert.equal(afterText.firstPublishedAt, before.firstPublishedAt);
    await request(204, `${path}/images/${extra}/review`, "POST", {
      result: "rejected",
    });
    await request(404, publicPath);
    await request(404, before.images[0].regular);
    await request(404, before.images[1].regular);
    assert.deepEqual(
      await (await request(200, `${publicApi}/sitemap`)).json(),
      [],
    );
    await review(path, "work", 409);
    await approveImage(path, photo);
    await request(204, `${path}/associations`, "PUT", {
      tagIds: [tag.id],
      products: [],
    });
    await review(path);
    await publish(path);
    const restored = await (await request(200, publicPath)).json();
    assert.equal(restored.firstPublishedAt, before.firstPublishedAt);
    assert.equal(restored.images.length, 1);
    await request(404, before.images[1].regular);
    await request(204, `${path}/pause`, "POST");
    await review(path);
    await publish(path);

    const matching = await draft("共享标签", tag.id);
    await review(matching.path);
    await publish(matching.path);
    const newest = await draft("其他标签", otherTag.id);
    await review(newest.path);
    await publish(newest.path);
    const newCover = await image(matching.path);
    await approveImage(matching.path, newCover);
    await text(matching.path, "未发布文案");
    await set(matching.path, [newCover]);
    await review(matching.path, "images");
    await publish(matching.path, "images");
    const afterImages = await (await request(200, matching.publicPath)).json();
    assert.equal(afterImages.title, "共享标签");
    assert.deepEqual(
      afterImages.images.map(({ id }: { id: string }) => id),
      [newCover],
    );
    const detail = await (await request(200, publicPath)).json();
    assert.deepEqual(
      detail.recommendations.map(({ id }: { id: string }) => id),
      [matching.id, newest.id],
    );
    const listing = await (
      await request(200, `${publicApi}/works?tag=${tag.id}`)
    ).json();
    assert.deepEqual(
      listing.items.map(({ id }: { id: string }) => id),
      [matching.id, original.id],
    );
    await request(204, `${publicPath}/events`, "POST", { type: "view" });
    await request(204, `${matching.path}/pause`, "POST");
    await request(404, `${publicApi}/works/${matching.id}`);
    await request(204, `${publicPath}/events`, "POST", {
      type: "recommendation",
      targetId: matching.id,
    });
    const workList = await (await request(200, `${admin}/works`)).json();
    const stats = workList.find(({ id }: { id: string }) => id === original.id);
    assert.equal(stats.detailViews, 1);
    assert.equal(stats.recommendationClicks, 1);
    const destination = workList.find(
      ({ id }: { id: string }) => id === matching.id,
    );
    assert.equal(destination.detailViews, 0);
    assert.equal(destination.recommendationClicks, 0);

    const { id: brandId } = await (
      await request(201, `${admin}/brands`, "POST", {
        displayName: "Fixture Brand",
      })
    ).json();
    const data = {
      brandId,
      modelNumber: " 0001-A ",
      displayName: "Fixture Sheer Tights",
      categoryCode: "pantyhose",
      gloss: "matte",
      colorStatus: "available",
      sizeStatus: "available",
      colors: [
        { label: "黑色", brandColorCode: "01-BK", gloss: "high" },
        { label: "肤色" },
      ],
      sizes: [
        { label: "M" },
        { label: "L", ranges: [{ heightMinCm: 162, weightMaxKg: 72 }] },
      ],
      variants: [
        { color: 0, size: 0 },
        { color: 0, size: 1 },
        { color: 1, size: 1 },
      ],
      gussets: [
        { scope: "product", index: null, attributes: { t: "yes" } },
        { scope: "size", index: 1, attributes: { t: "no", rear: "yes" } },
      ],
      tagIds: [],
      fibers: [],
    };
    const { id: productId } = await (
      await request(201, `${admin}/products`, "POST", data)
    ).json();
    await request(409, `${admin}/products`, "POST", {
      ...data,
      modelNumber: "0001-A",
    });
    const product = await (
      await request(200, `${admin}/products/${productId}`)
    ).json();
    assert.equal(product.variants.length, 3);
    const selected = product.variants.find(
      (variant: { color: number; size: number }) =>
        product.colors[variant.color]?.label === "黑色" &&
        product.sizes[variant.size]?.label === "L",
    );
    assert.ok(selected);
    const renamed = await (
      await request(200, `${admin}/brands/${brandId}`, "PUT", {
        displayName: "Updated Fixture Brand",
        aliases: ["Unique Search Alias"],
      })
    ).json();
    assert.deepEqual(renamed, {
      id: brandId,
      displayName: "Updated Fixture Brand",
    });
    const searchResults = await (
      await request(200, `${admin}/products?q=Unique%20Search%20Alias`)
    ).json();
    assert.deepEqual(
      searchResults.map(({ id }: { id: string }) => id),
      [productId],
    );
    assert.equal(searchResults[0].brand, renamed.displayName);

    const { archivedAt, ...savedSpecifications } = product;
    await request(200, `${admin}/products/${productId}`, "PUT", {
      ...savedSpecifications,
      design: { waistband: "present" },
    });
    const updated = await (
      await request(200, `${admin}/products/${productId}`)
    ).json();
    assert.deepEqual(updated.variants, product.variants);
    assert.deepEqual(updated.design, { waistband: "present" });
    assert.equal(
      updated.sizes.find(({ label }: { label: string }) => label === "L")
        .ranges[0].heightMinCm,
      162,
    );

    const { id: anotherProductId } = await (
      await request(201, `${admin}/products`, "POST", {
        ...data,
        modelNumber: "2",
      })
    ).json();
    await request(204, `${path}/pause`, "POST");
    const association = {
      productId,
      purpose: "worn",
      images: [{ imageId: photo, variantId: selected.id }],
    };
    const writeAssociation = (status: number, products: unknown[]) =>
      request(status, `${path}/associations`, "PUT", {
        tagIds: [tag.id],
        products,
      });
    await writeAssociation(400, [
      { ...association, productId: anotherProductId },
    ]);
    await writeAssociation(400, [
      {
        ...association,
        images: [{ imageId: matching.photo, variantId: selected.id }],
      },
    ]);
    await writeAssociation(204, [association]);
    await request(204, `${admin}/products/${productId}/archive`, "POST");
    await writeAssociation(204, [association]);
    await writeAssociation(400, [
      { productId, purpose: "recommended", images: [] },
    ]);
    await review(path);
    await publish(path);
    const withProduct = await (await request(200, publicPath)).json();
    assert.equal(withProduct.products[0].modelNumber, "0001-A");
    assert.equal(withProduct.products[0].name, "Fixture Sheer Tights");
    const effective = withProduct.products[0].variants.find(
      (variant: { id: string }) => variant.id === selected.id,
    );
    assert.equal(effective.brandColorCode, "01-BK");
    assert.equal(effective.gloss, "high");
    assert.equal(effective.gusset.rear, "yes");
    assert.equal(withProduct.images[0].products[0].variantId, selected.id);
    await request(204, `${admin}/session/logout`, "POST");
    await request(401, `${admin}/session`);
    await login();
    const fixturePool = new Pool({ connectionString: databaseUrl.href });
    try {
      await fixturePool.query(
        "UPDATE admin_session SET expires_at = now() - interval '1 second'",
      );
    } finally {
      await fixturePool.end();
    }
    await request(401, `${admin}/session`);
  },
);
