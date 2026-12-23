import { readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Client } from "pg";
import { manifest } from "@/lib/manifest";

const databaseUrl = process.env.DATABASE_URL || "postgresql:///injenerate";

function makeClient(): Client {
  if (databaseUrl.startsWith("postgresql:///")) {
    return new Client({
      host: "/var/run/postgresql",
      database: databaseUrl.replace(/^postgresql:\/\//, "").replace(/^\//, ""),
      user: process.env.USER || "ubuntu",
    });
  }
  return new Client({ connectionString: databaseUrl });
}

async function canConnect(): Promise<boolean> {
  const client = makeClient();
  try {
    await client.connect();
    await client.end();
    return true;
  } catch {
    try {
      await client.end();
    } catch {
      // ignore
    }
    return false;
  }
}

describe("saved character catalog", () => {
  it("keeps the SQL catalog aligned with the live manifest", () => {
    const sql = readFileSync(
      path.resolve(__dirname, "../../supabase/migrations/20261223120000_saved_characters.sql"),
      "utf8",
    );
    for (const category of manifest.categories) {
      expect(sql).toContain(`('${category.id}'`);
    }
    for (const asset of manifest.assets) {
      expect(sql).toContain(`('${asset.id}', '${asset.category}')`);
    }
    for (const background of manifest.backgrounds) {
      expect(sql).toContain(`('${background.id}')`);
    }
  });
});

describe("row-level security", () => {
  let client: Client | null = null;
  let ready = false;

  beforeAll(async () => {
    ready = await canConnect();
    if (!ready) return;
    client = makeClient();
    await client.connect();
  });

  afterAll(async () => {
    await client?.end();
  });

  it("lets an anonymous visitor insert a valid character and blocks reads", async () => {
    if (!ready || !client) return;
    await client.query("begin");
    try {
      await client.query("set local role anon");
      const visitor = "2f1c0a6e-7b44-4d2a-9c1e-6a8b0d4f1234";
      await client.query(
        `insert into public.saved_characters
          (visitor_id, combo_key, pick, background_id, source, config_hash)
         values ($1, $2, $3::jsonb, 'bg-transparent', 'download', 'abcd1234')`,
        [
          visitor,
          `rls-anon-${Date.now()}`,
          JSON.stringify({
            body: "body-bronzy",
            clothing: "clothing-black-leather-jacket",
            face: "face-smile-black",
            mask: "mask-neon-bandana",
          }),
        ],
      );
      await expect(client.query("select id from public.saved_characters")).rejects.toThrow(/permission denied/i);
    } finally {
      await client.query("rollback");
    }
  });

  it("rejects junk traits at the database", async () => {
    if (!ready || !client) return;
    await client.query("begin");
    try {
      await client.query("set local role anon");
      await expect(
        client.query(
          `insert into public.saved_characters
            (visitor_id, combo_key, pick, background_id, source, config_hash)
           values ($1, $2, $3::jsonb, 'bg-transparent', 'save', 'abcd1234')`,
          [
            "2f1c0a6e-7b44-4d2a-9c1e-6a8b0d4f1234",
            `rls-junk-${Date.now()}`,
            JSON.stringify({
              body: "not-a-body",
              clothing: null,
              face: "face-smile-black",
              mask: null,
            }),
          ],
        ),
      ).rejects.toThrow(/invalid trait/i);
    } finally {
      await client.query("rollback");
    }
  });

  it("lets only an admin read saved characters", async () => {
    if (!ready || !client) return;
    const adminId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const otherId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
    await client.query("insert into auth.users (id, email) values ($1, $2) on conflict do nothing", [
      adminId,
      "admin@example.com",
    ]);
    await client.query("insert into auth.users (id, email) values ($1, $2) on conflict do nothing", [
      otherId,
      "other@example.com",
    ]);
    await client.query("insert into public.admins (user_id) values ($1) on conflict do nothing", [adminId]);
    await client.query(
      `insert into public.saved_characters
        (visitor_id, combo_key, pick, background_id, source, config_hash)
       values ($1, $2, $3::jsonb, 'bg-teal', 'save', 'abcd1234')
       on conflict (visitor_id, combo_key) do nothing`,
      [
        "2f1c0a6e-7b44-4d2a-9c1e-6a8b0d4f9999",
        "rls-admin-read",
        JSON.stringify({
          body: "body-bronzy",
          clothing: "clothing-black-leather-jacket",
          face: "face-smile-black",
          mask: "mask-neon-bandana",
        }),
      ],
    );

    await client.query("begin");
    try {
      await client.query("set local role authenticated");
      await client.query("select set_config('request.jwt.claim.sub', $1, true)", [otherId]);
      const hidden = await client.query("select id from public.saved_characters");
      expect(hidden.rowCount).toBe(0);
    } finally {
      await client.query("rollback");
    }

    await client.query("begin");
    try {
      await client.query("set local role authenticated");
      await client.query("select set_config('request.jwt.claim.sub', $1, true)", [adminId]);
      const visible = await client.query("select id from public.saved_characters");
      expect((visible.rowCount ?? 0) > 0).toBe(true);
    } finally {
      await client.query("rollback");
    }
  });

  it("lets anon upsert through the publishable function without returning saved-character contents", async () => {
    if (!ready || !client) return;
    await client.query("begin");
    try {
      await client.query("set local role anon");
      const result = await client.query(
        `select * from public.upsert_saved_character($1,$2,$3::jsonb,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [
          "2f1c0a6e-7b44-4d2a-9c1e-6a8b0d4f7777",
          "publishable-upsert",
          JSON.stringify({
            body: "body-bronzy",
            clothing: "clothing-black-leather-jacket",
            face: "face-smile-black",
            mask: "mask-neon-bandana",
          }),
          "bg-teal",
          "Late night leather",
          "download",
          null,
          null,
          null,
          null,
          "abcd1234",
        ],
      );
      expect(Object.keys(result.rows[0] ?? {}).sort()).toEqual(["id", "name", "source"]);
      expect(result.rows[0]?.source).toBe("download");
      await expect(client.query("select pick, preview_bytes from public.saved_characters")).rejects.toThrow(
        /permission denied/i,
      );
    } finally {
      await client.query("rollback");
    }
  });

  it("keeps one row per visitor and combination and upgrades download to save", async () => {
    if (!ready || !client) return;
    const visitor = "2f1c0a6e-7b44-4d2a-9c1e-6a8b0d4f5555";
    const pick = JSON.stringify({
      body: "body-espresso",
      clothing: null,
      face: "face-smile-red",
      mask: null,
    });
    await client.query("select public.upsert_saved_character($1,$2,$3::jsonb,$4,$5,$6,$7,$8,$9,$10,$11)", [
      visitor,
      "combo-upgrade",
      pick,
      "bg-cream",
      null,
      "download",
      null,
      null,
      null,
      null,
      "abcd1234",
    ]);
    const upgraded = await client.query<{ source: string; name: string | null }>(
      "select source, name from public.upsert_saved_character($1,$2,$3::jsonb,$4,$5,$6,$7,$8,$9,$10,$11)",
      [visitor, "combo-upgrade", pick, "bg-cream", "Red day", "save", null, null, null, null, "abcd1234"],
    );
    expect(upgraded.rows[0]?.source).toBe("save");
    expect(upgraded.rows[0]?.name).toBe("Red day");
    const again = await client.query<{ source: string }>(
      "select source from public.upsert_saved_character($1,$2,$3::jsonb,$4,$5,$6,$7,$8,$9,$10,$11)",
      [visitor, "combo-upgrade", pick, "bg-cream", null, "download", null, null, null, null, "abcd1234"],
    );
    expect(again.rows[0]?.source).toBe("save");
    const count = await client.query<{ n: string }>(
      "select count(*)::text as n from public.saved_characters where visitor_id = $1 and combo_key = $2",
      [visitor, "combo-upgrade"],
    );
    expect(count.rows[0]?.n).toBe("1");
  });
});
