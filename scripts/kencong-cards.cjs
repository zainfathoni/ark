// Run from the Ark root. Render type and plans once, outside the Worker CPU budget.
const { chromium } = require("playwright");
const { writeFileSync } = require("node:fs");
const { deflateSync } = require("node:zlib");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage();
  for (const lang of ["id", "en"])
    for (const variant of [
      "kos8",
      "kos6",
      "home2",
      "home3",
      ...[3, 4, 5].flatMap((n) => [0, 1, 2].map((i) => `compact${n}-${i}`)),
      "padel",
      "multi",
      "billiards2",
      "billiards3",
      "billiards4",
      "billiards5",
      "billiards6",
      "default",
    ]) {
      const data = await page.evaluate(
        ({ lang, variant }) => {
          const tables = variant.startsWith("billiards")
            ? Number(variant.at(-1))
            : 0;
          const compact = variant.startsWith("compact");
          const homes = Number(variant[7]),
            area = [24, 27.5, 30][variant.at(-1)];
          const plan = compact ? "compact" : tables ? "billiards" : variant;
          const en = lang === "en",
            generic = plan === "default";
          const c = document.createElement("canvas");
          c.width = 600;
          c.height = 345;
          const ctx = c.getContext("2d");
          function rect(x, y, w, h, color) {
            ctx.fillStyle = color;
            ctx.fillRect(x, y, w, h);
          }
          function text(s, x, y, size, color = "#153044") {
            ctx.fillStyle = color;
            ctx.font = `bold ${size}px Arial`;
            ctx.fillText(s, x, y);
          }
          rect(0, 0, 600, 345, "white");
          rect(0, 0, 600, 181, "#11344a");
          text("KENCONG    /    JEMBER", 28, 36, 13, "#82e6cd");
          const title = {
            kos8: en ? "8 rooms" : "Kos 8 kamar",
            kos6: en ? "6 rooms" : "Kos 6 kamar",
            home2: en ? "2 homes" : "2 paviliun",
            home3: en ? "3 homes" : "3 paviliun",
            compact: `${homes} × ${String(area).replace(".", en ? "." : ",")} m²`,
            padel: "Padel",
            multi: en ? "Shared court" : "Serbaguna",
            billiards: en
              ? `Billiards · ${tables} tables`
              : `Biliar · ${tables} meja`,
            default: en ? "Land options" : "Pilihan lahan",
          }[plan];
          text(title, 26, generic ? 98 : 78, tables ? 30 : 37, "white");
          if (generic) text("25 × 12 m    /    300 m²", 28, 142, 18, "#cbe6ed");
          else {
            text(
              compact || plan.startsWith("home")
                ? en
                  ? "Monthly after-tax profit"
                  : "Laba bulanan setelah PPh"
                : en
                  ? "Monthly pre-tax profit"
                  : "Laba bulanan sebelum pajak",
              28,
              106,
              16,
              "#82e6cd",
            );
            rect(28, 115, 244, 44, "white");
            text("Rp", 38, 145, 23);
          }
          rect(315, 30, 250, 120, "#a8dacb");
          if (plan.startsWith("kos") || generic) {
            const n = plan === "kos6" ? 6 : 8;
            for (let i = 0; i < n; i++)
              rect(441 - 15 * n + 30 * i, 91, 28, 50, "#15609b");
            text(en ? "Access" : "Akses", 418, 65, 14);
          } else if (compact) {
            for (let i = 0; i < 5; i++) {
              const x = 315 + i * 50;
              rect(x, 30, 1, 120, "#39645e");
              if (i >= homes) continue;
              rect(x + 1, 30, 49, 30, "#ffe4af");
              rect(x + 1, 60, 49, area * 2, "#15609b");
              text(String(i + 1), x + 20, 91, 16, "white");
            }
          } else if (plan.startsWith("home")) {
            const n = Number(plan.at(-1));
            text(en ? "Access" : "Akses", 418, 55, 14);
            for (let i = 0; i < n; i++) {
              const x = 445 - 35 * n + i * 70;
              rect(x, 70, 60, 60, "#15609b");
              text("36 m²", x + 9, 105, 14, "white");
            }
          } else if (plan === "billiards") {
            rect(363, 48, 200, 100, "#15609b");
            if (tables <= 4)
              text(en ? "Waiting" : "Tunggu", 380, 103, 13, "white");
            for (let i = 0; i < tables; i++) {
              const x = 515 - 56 * Math.floor(i / 2),
                y = 65 + 45 * (i % 2);
              rect(x, y, 30, 19, "#11344a");
              rect(x + 2, y + 2, 26, 15, "#82e6cd");
            }
          } else {
            const padel = plan === "padel";
            rect(361, 46, 204, 104, "#15609b");
            ctx.strokeStyle = "white";
            ctx.lineWidth = 1.5;
            const x = padel ? 363 : 396,
              y = padel ? 48 : 67,
              w = padel ? 200 : 134,
              h = padel ? 100 : 61;
            ctx.strokeRect(x, y, w, h);
            rect(462, y, 2, h, "white");
            const d = padel ? 31 : 46;
            ctx.strokeRect(x + d, y, w - 2 * d, h);
            if (padel) rect(x + d, 97, w - 2 * d, 2, "white");
            else {
              rect(x, 97, d, 2, "white");
              rect(x + w - d, 97, d, 2, "white");
            }
          }
          if (generic)
            text(
              en
                ? "Rooms, padel or a shared court?"
                : "Kos, padel atau lapangan serbaguna?",
              28,
              241,
              24,
            );
          else
            [
              plan === "billiards"
                ? en
                  ? "New cost (Rp million)"
                  : "Modal baru (Rp juta)"
                : en
                  ? "Cost (Rp million)"
                  : "Modal (Rp juta)",
              en ? "Annual ROI (%)" : "ROI tahunan (%)",
              en ? "Payback (years)" : "Balik modal (tahun)",
            ].forEach((s, i) => text(s, 28 + 185 * i, 215, 15));
          text(
            en
              ? "Scenario only  ·  Open the simulator to adjust inputs"
              : "Simulasi  ·  Buka untuk mengubah asumsi",
            28,
            294,
            14,
            "#356c67",
          );
          if (generic) {
            const out = document.createElement("canvas");
            out.width = 600;
            out.height = 315;
            out.getContext("2d").drawImage(c, 0, 0);
            return out.toDataURL().split(",")[1];
          }
          [..."0123456789.,-"].forEach((s, i) => text(s, i * 16, 339, 26));
          const pixels = ctx.getImageData(0, 0, 600, 345).data;
          let raw = "";
          for (let i = 0; i < pixels.length; i += 4) {
            if (i % 2400 === 0) raw += "\0";
            raw += String.fromCharCode(...pixels.subarray(i, i + 3));
          }
          return btoa(raw);
        },
        { lang, variant },
      );
      const bytes = Buffer.from(data, "base64");
      writeFileSync(
        `viz/kencong-${lang}-${variant}.` +
          (variant === "default" ? "png" : "bin"),
        variant === "default" ? bytes : deflateSync(bytes),
      );
    }
  await browser.close();
})();
