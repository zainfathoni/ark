import { Buffer } from "node:buffer";
import { deflateSync, inflateSync } from "node:zlib";

const ark = "https://ark.zainf.dev/viz/kencong";
const host = "https://share.zainf.dev/kencong";
const plans = [
  "kos8",
  "kos6",
  "padel",
  "multi",
  "billiards",
  "home2",
  "home3",
  "compact",
];
const budgets = plans.map((_, i) => "o" + i);

function scenario(q) {
  const plan = q.get("plan"),
    lang = q.get("lang"),
    build = Number(q.get("build"));
  if (
    !plans.includes(plan) ||
    !["id", "en"].includes(lang) ||
    q.get("v") !== "1" ||
    !["bca", "ori"].includes(q.get("ref")) ||
    !(build >= 1.5 && build <= 6)
  )
    return;
  for (const name of plans) {
    if (
      (name === "billiards" || name.startsWith("home") || name === "compact") &&
      plan !== name &&
      !q.has(name)
    )
      continue;
    const raw = q.get(name) || "";
    if (!/^\d+(?:,\d+(?:\.\d{1,2})?){3,7}$/.test(raw)) return;
    if (name === "billiards" && raw.split(",").length < 7) return;
    if (name === "compact" && raw.split(",").length !== 7) return;
    const limits =
      name === "compact"
        ? [
            [200, 2500, 5],
            [0, 100, 1],
            [0, 300, 1],
            [3, 5, 1],
            [0, 2, 1],
            [0, 30, 1],
            [3, 5, 1],
          ]
        : name.startsWith("kos") || name.startsWith("home")
          ? [
              [200, name.startsWith("home") ? 2500 : 1500, 5],
              [0, 100, 1],
              [0, 300, 1],
              [0, 10, 0.1],
            ]
          : name === "billiards"
            ? [
                [10, 60, 1],
                [0, 10, 0.25],
                [0, 300, 1],
                [0, 20, 0.1],
                [0, 50, 0.1],
                [5, 50, 0.01],
                [0, 600, 1],
                [2, 6, 1],
              ]
            : [
                [name === "padel" ? 50 : 20, name === "padel" ? 300 : 150, 5],
                [0, 10, 0.25],
                [25, 1200, 0.25],
                [0, 10, 0.1],
                [0, 50, 0.1],
              ];
    if (
      raw.split(",").length > limits.length ||
      raw.split(",").some((x, i) => {
        const [a, b, d] = limits[i];
        return x < a || x > b || Math.abs(x / d - Math.round(x / d)) > 1e-7;
      })
    )
      return;
  }
  if (Math.abs(build * 20 - Math.round(build * 20)) > 1e-7) return;
  // Older court links used a fixed hourly cost and only stored four fields.
  const inputs = q.get(plan).split(",").map(Number);
  const [
    price,
    use,
    initial,
    f,
    v = plan === "padel" ? 20 : 5,
    table,
    roof,
    count = 4,
  ] = inputs;
  const compact = plan === "compact";
  const [, , , homes, size, premium, cap] = inputs;
  const area = compact ? [24, 27.5, 30][size] : 36;
  const rate = compact ? build * (1 + premium / 100) : build;
  let fixed = compact ? (1 + homes) * 0.05 : f;
  for (const [i, key] of budgets.entries()) {
    if (!q.has(key)) continue;
    const raw = q.get(key);
    const packed = /^x[0-9a-z]{1,3}(,[0-9a-z]{1,3}){5}$/.test(raw);
    if (!packed && !/^\d{1,5}(,\d{1,5}){5}$/.test(raw)) return;
    const values = packed
      ? raw
          .slice(1)
          .split(",")
          .map((x) => parseInt(x, 36))
      : raw.split(",").map(Number);
    if (values.some((v, j) => v > [10000, 10000, 20000, 6, 15000, 50][j]))
      return;
    const [power, clean, other, staff, pay, extra] = values;
    if (plans[i] === plan)
      fixed = (power + clean + other + staff * pay * (1 + extra / 100)) / 1000;
  }
  const home = compact || plan.startsWith("home");
  const n = compact
    ? homes
    : home
      ? Number(plan.at(-1))
      : plan === "kos8"
        ? 8
        : plan === "kos6"
          ? 6
          : 0;
  const pool = plan === "billiards";
  const k =
    initial +
    (pool
      ? count * table + roof
      : home
        ? n * area * rate * 1.1
        : n * (15 * build * 1.1 + 4));
  const hours = 26 * use * 12 * (pool ? count : 1);
  const occupancy = compact ? (use * Math.min(n, cap)) / n : use;
  const revenue = n
    ? (12 * n * price * occupancy) / 100000
    : (hours * price) / 1000;
  const costs =
    12 * fixed + (n ? revenue * (home ? 0.18 : 0.08) : (hours * v) / 1000);
  const cash = Math.round((revenue - costs) * 1e6) / 1e6;
  const en = lang === "en";
  const fmt = (x, d = 2) =>
    x.toLocaleString(en ? "en-US" : "id-ID", {
      maximumFractionDigits: d,
      useGrouping: false,
    });
  const values = [
    fmt(k),
    fmt((cash / k) * 100),
    cash > 0 ? fmt(k / cash, 1) : "-",
    ((cash * 1e6) / 12).toLocaleString(en ? "en-US" : "id-ID", {
      maximumFractionDigits: 0,
    }),
  ];
  const title = [
    "Kos 8 kamar",
    "Kos 6 kamar",
    "Padel",
    "Lapangan serbaguna",
    `Padel → Biliar · ${count} meja`,
    "2 paviliun",
    "3 paviliun",
    `${n} rumah × ${fmt(area)} m²`,
  ];
  const label = (
    en
      ? [
          "8 rooms",
          "6 rooms",
          "Padel",
          "Shared court",
          `Padel → Billiards · ${count} tables`,
          "2 family homes",
          "3 family homes",
          `${n} homes × ${fmt(area)} m²`,
        ]
      : title
  )[plans.indexOf(plan)];
  const query = new URLSearchParams(
    ["v", "lang", "plan", "build", "ref", ...plans, ...budgets]
      .filter((k) => q.has(k))
      .map((k) => [k, q.get(k)]),
  )
    .toString()
    .replaceAll("%2C", ",");
  const variant = compact ? `compact${n}-${size}` : pool ? plan + count : plan;
  return {
    query,
    lang,
    plan: variant,
    values,
    label,
    id: JSON.stringify([2, lang, variant, ...values]),
  };
}

// The template contains the RGB scanlines followed by one strip of number glyphs.
function png(template, values) {
  const raw = inflateSync(template),
    stride = 1801;
  if (raw.length !== stride * 345) throw Error("Invalid template");
  values.forEach((value, col) => {
    const top = col === 3 ? 122 : 228;
    let x = col === 3 ? 74 : 28 + 185 * col;
    for (const ch of value) {
      const glyph = "0123456789.,-".indexOf(ch);
      for (let y = 0; y < 30; y++) {
        const src = (315 + y) * stride + 1 + glyph * 48;
        raw.copy(raw, (top + y) * stride + 1 + x * 3, src, src + 48);
      }
      x += glyph < 10 ? 15 : 9;
    }
  });
  function chunk(type, data) {
    const buf = Buffer.alloc(12 + data.length);
    buf.writeUInt32BE(data.length);
    buf.write(type, 4);
    data.copy(buf, 8);
    let crc = -1;
    for (let i = 4; i < buf.length - 4; i++) {
      crc ^= buf[i];
      for (let b = 0; b < 8; b++)
        crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
    buf.writeUInt32BE(~crc >>> 0, buf.length - 4);
    return buf;
  }
  return Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    chunk("IHDR", Buffer.from("000002580000013b0802000000", "hex")),
    chunk("IDAT", deflateSync(raw.subarray(0, 315 * stride), { level: 1 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

async function image(db, s) {
  const existing = await db
    .prepare("SELECT png FROM cards WHERE id=?")
    .bind(s.id)
    .first();
  if (existing?.png) return new Uint8Array(existing.png);
  // One SQLite statement serializes the global limit. Keep failed attempts counted.
  const slot = await db
    .prepare(
      `INSERT INTO cards(id,day)
    SELECT ?,date('now','+7 hours') WHERE (SELECT count(*) FROM cards WHERE day=date('now','+7 hours')) <
      CASE WHEN date('now','+7 hours') = '2026-12-28' THEN 50
           WHEN date('now','+7 hours') < '2027-01-04' THEN 10
           ELSE 5 END
    ON CONFLICT(id) DO UPDATE SET day=excluded.day WHERE png IS NULL AND day<excluded.day`,
    )
    .bind(s.id)
    .run();
  if (!slot.meta.changes) return;
  const res = await fetch(`${ark}-${s.lang}-${s.plan}.bin?card=2`);
  if (!res.ok) throw Error("Template unavailable");
  const bytes = png(new Uint8Array(await res.arrayBuffer()), s.values);
  await db
    .prepare("UPDATE cards SET png=? WHERE id=?")
    .bind(Uint8Array.from(bytes).buffer, s.id)
    .run();
  return bytes;
}

export default {
  async fetch(request, env, ctx) {
    const u = new URL(request.url);
    if (
      !["GET", "HEAD"].includes(request.method) ||
      !["/kencong", "/kencong.png"].includes(u.pathname) ||
      u.search.length > 513
    )
      return new Response(null, { status: 404 });
    const s = scenario(u.searchParams);
    if (!s) return new Response(null, { status: 400 });
    if (u.pathname === "/kencong") {
      const query = s.query.replaceAll("&", "&amp;") + "&amp;card=2";
      const target = ark + ".html?" + query;
      const desc =
        s.lang === "en"
          ? "Investment scenario · Adjust costs, price and demand."
          : "Simulasi investasi · Ubah modal, tarif dan permintaan.";
      const title = `Kencong · ${s.label} · ${s.lang === "en" ? "Monthly profit" : "Laba bulanan"} Rp${s.values[3]} · ROI ${s.values[1]}%`;
      return new Response(
        `<!doctype html><html lang="${s.lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title><meta property="og:type" content="website"><meta property="og:title" content="${title}"><meta property="og:description" content="${desc}"><meta property="og:url" content="${host}?${query}"><meta property="og:image" content="${host}.png?${query}"><meta property="og:image:width" content="600"><meta property="og:image:height" content="315"><meta name="twitter:card" content="summary_large_image"><meta name="robots" content="noindex"><a href="${target}">${title}</a><script>location.replace(document.querySelector('a').href)</script></html>`,
        {
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "public,max-age=3600",
          },
        },
      );
    }
    if (request.method === "HEAD")
      return new Response(null, { headers: { "Content-Type": "image/png" } });
    const key = new Request(host + ".png?card=" + encodeURIComponent(s.id));
    try {
      const cached = await caches.default.match(key);
      if (cached) return cached;
      const bytes = await image(env.DB, s);
      if (bytes) {
        const result = new Response(bytes, {
          headers: {
            "Content-Type": "image/png",
            "Cache-Control": "public,max-age=31536000,immutable",
          },
        });
        ctx.waitUntil(caches.default.put(key, result.clone()));
        return result;
      }
    } catch {
      console.error("Preview unavailable");
    }
    return Response.redirect(`${ark}-${s.lang}-default.png`, 302);
  },
};
