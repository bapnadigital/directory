import { MEMBER_CHUNKS } from "./data/members";
import { type Env, getMeta, now, setMeta, slugify } from "./db";
import { citySlug } from "./import";

// Trade-association member list: match each member to an existing listing
// (same business name in the same city) and enrich it, or add a new listing.
// Contact details are loaded in a separate pass, only once switched on.
type Row = [m: string, name: string, city: string, state: string, address: string, type: string, phone: string, email: string];
type Biz = { id: number; slug: string; name: string; city_slug: string | null; source: string; owner_id: number | null; plan: string };

/** Business name reduced to a comparison key. */
export const nameKey = (s: string) => s.toLowerCase().replace(/&/g, " and ").replace(/\bm\/s\.?/g, " ").replace(/\bprivate\b/g, "pvt").replace(/\blimited\b/g, "ltd")
  .replace(/jewelers/g, "jewellers").replace(/jewelry/g, "jewellery").replace(/[^a-z0-9]+/g, "");

const loadAll = async (env: Env) => (await env.DB.prepare(`SELECT id, slug, name, city_slug, source, owner_id, plan FROM businesses`).all<Biz>()).results;

export async function importMembers(env: Env): Promise<void> {
  let i = Number((await getMeta(env, "mem_chunk")) ?? 0);
  if (i >= MEMBER_CHUNKS.length) return;
  const all = await loadAll(env);
  const byKey = new Map<string, Biz>();
  const slugs = new Set<string>();
  const rank = (b: Biz) => (b.owner_id ? 3 : 0) + (b.source === "import" ? 2 : b.source === "jt2023" ? 1 : 0);
  for (const b of all) {
    slugs.add(b.slug);
    const k = `${nameKey(b.name)}|${b.city_slug ?? ""}`;
    const cur = byKey.get(k);
    if (!cur || rank(b) > rank(cur)) byKey.set(k, b);
  }
  const rows = JSON.parse(MEMBER_CHUNKS[i]) as Row[];
  const t = now();
  const stmts: D1PreparedStatement[] = [];
  let matched = 0, added = 0;
  for (const r of rows) {
    const [m, name, city, state, address, type] = r;
    const cs = citySlug(city || null);
    const hit = cs ? byKey.get(`${nameKey(name)}|${cs}`) : undefined;
    let slug: string;
    if (hit) {
      matched++;
      slug = hit.slug;
      if (!hit.owner_id) stmts.push(env.DB.prepare(`UPDATE businesses SET address = coalesce(address, ?1), state = coalesce(state, ?2) WHERE id = ?3`).bind(address || null, state || null, hit.id));
    } else {
      added++;
      slug = slugify(`${name} ${city}`) || `member-${m.toLowerCase()}`;
      if (slugs.has(slug)) slug = `${slug}-${m.slice(-4).toLowerCase()}`;
      if (slugs.has(slug)) slug = `${slug}-${m.slice(0, 2).toLowerCase()}`;
      slugs.add(slug);
      stmts.push(env.DB.prepare(`INSERT OR IGNORE INTO businesses (slug, name, city, city_slug, address, state, source, created_at) VALUES (?, ?, ?, ?, ?, ?, 'members', ?)`)
        .bind(slug, name, city || null, cs, address || null, state || null, t - 50000 - i));
      if (cs) byKey.set(`${nameKey(name)}|${cs}`, { id: 0, slug, name, city_slug: cs, source: "members", owner_id: null, plan: "free" });
    }
    stmts.push(env.DB.prepare(`INSERT OR REPLACE INTO member_map (m, business_id, is_new) SELECT ?, id, ? FROM businesses WHERE slug = ?`).bind(m, hit ? 0 : 1, slug));
    if (type) stmts.push(env.DB.prepare(`INSERT OR IGNORE INTO business_types (business_id, type) SELECT id, ? FROM businesses WHERE slug = ?`).bind(type, slug));
  }
  for (let s = 0; s < stmts.length; s += 100) await env.DB.batch(stmts.slice(s, s + 100));
  await setMeta(env, "mem_chunk", String(i + 1));
  await setMeta(env, "mem_matched", String(Number((await getMeta(env, "mem_matched")) ?? 0) + matched));
  await setMeta(env, "mem_added", String(Number((await getMeta(env, "mem_added")) ?? 0) + added));
}

/** Second pass, off until meta mem_contacts_ok = 1: phone and email into the members-only contact store. */
export async function importMemberContacts(env: Env): Promise<void> {
  if ((await getMeta(env, "mem_contacts_ok")) !== "1") return;
  if (Number((await getMeta(env, "mem_chunk")) ?? 0) < MEMBER_CHUNKS.length) return;
  const i = Number((await getMeta(env, "mem_cchunk")) ?? 0);
  if (i >= MEMBER_CHUNKS.length) return;
  const rows = JSON.parse(MEMBER_CHUNKS[i]) as Row[];
  const stmts: D1PreparedStatement[] = [];
  for (const r of rows) {
    const phone = r[6], email = r[7];
    if (!phone && !email) continue;
    const mobile = /^(\+?91[\s-]?)?[6-9]\d{9}\b/.test(phone.replace(/[\s-]/g, "").slice(0, 13)) ? phone : "";
    stmts.push(env.DB.prepare(`INSERT OR IGNORE INTO private_contacts (business_id, mobile, tel, email) SELECT business_id, ?, ?, ? FROM member_map WHERE m = ?`)
      .bind(mobile || null, mobile ? null : phone || null, email || null, r[0]));
  }
  for (let s = 0; s < stmts.length; s += 100) await env.DB.batch(stmts.slice(s, s + 100));
  await setMeta(env, "mem_cchunk", String(i + 1));
}

/**
 * Merge clean duplicate pairs: exactly one trade-directory row and one GST row
 * with the same name in the same city, neither claimed. The GST row is kept,
 * the other is copied to merged_backup, its address/contacts/categories move
 * across and its old address redirects.
 */
export async function mergeDuplicates(env: Env, limit = 150): Promise<void> {
  if ((await getMeta(env, "dedupe_done")) === "1") return;
  if (Number((await getMeta(env, "mem_chunk")) ?? 0) < MEMBER_CHUNKS.length) return;
  const all = await loadAll(env);
  const groups = new Map<string, Biz[]>();
  for (const b of all) {
    if (!b.city_slug) continue;
    const k = `${nameKey(b.name)}|${b.city_slug}`;
    const g = groups.get(k);
    if (g) g.push(b); else groups.set(k, [b]);
  }
  const pairs: [Biz, Biz][] = [];
  for (const g of groups.values()) {
    if (g.length !== 2 || g.some((b) => b.owner_id || b.plan !== "free")) continue;
    const keep = g.find((b) => b.source === "import"), drop = g.find((b) => b.source === "jt2023" || b.source === "members");
    if (keep && drop) pairs.push([keep, drop]);
  }
  if (!pairs.length) { await setMeta(env, "dedupe_done", "1"); return; }
  const t = now();
  const stmts: D1PreparedStatement[] = [];
  for (const [keep, drop] of pairs.slice(0, limit)) {
    const k = keep.id, d = drop.id;
    stmts.push(
      env.DB.prepare(`INSERT OR IGNORE INTO merged_backup (id, slug, name, city, city_slug, address, state, source, views, created_at, into_id, merged_at) SELECT id, slug, name, city, city_slug, address, state, source, views, created_at, ?, ? FROM businesses WHERE id = ?`).bind(k, t, d),
      env.DB.prepare(`UPDATE businesses SET address = coalesce(address, (SELECT address FROM businesses WHERE id = ?2)), state = coalesce(state, (SELECT state FROM businesses WHERE id = ?2)), views = views + (SELECT views FROM businesses WHERE id = ?2) WHERE id = ?1`).bind(k, d),
      env.DB.prepare(`INSERT OR IGNORE INTO private_contacts (business_id, mobile, tel, email) SELECT ?, mobile, tel, email FROM private_contacts WHERE business_id = ?`).bind(k, d),
      env.DB.prepare(`DELETE FROM private_contacts WHERE business_id = ?`).bind(d),
      env.DB.prepare(`INSERT OR IGNORE INTO business_types (business_id, type) SELECT ?, type FROM business_types WHERE business_id = ?`).bind(k, d),
      env.DB.prepare(`DELETE FROM business_types WHERE business_id = ?`).bind(d),
      env.DB.prepare(`UPDATE OR IGNORE saved SET business_id = ? WHERE business_id = ?`).bind(k, d),
      env.DB.prepare(`UPDATE enquiries SET business_id = ? WHERE business_id = ?`).bind(k, d),
      env.DB.prepare(`UPDATE invites SET business_id = ? WHERE business_id = ?`).bind(k, d),
      env.DB.prepare(`UPDATE member_map SET business_id = ? WHERE business_id = ?`).bind(k, d),
      env.DB.prepare(`DELETE FROM stats_daily WHERE business_id = ?`).bind(d),
      env.DB.prepare(`INSERT OR REPLACE INTO slug_redirects (old_slug, new_slug) VALUES (?, ?)`).bind(drop.slug, keep.slug),
      env.DB.prepare(`DELETE FROM businesses WHERE id = ? AND owner_id IS NULL`).bind(d),
    );
  }
  for (let s = 0; s < stmts.length; s += 104) await env.DB.batch(stmts.slice(s, s + 104));
  await setMeta(env, "dedupe_merged", String(Number((await getMeta(env, "dedupe_merged")) ?? 0) + Math.min(limit, pairs.length)));
  if (pairs.length <= limit) await setMeta(env, "dedupe_done", "1");
}
