// Run from the Ark root. Render type and plans once, outside the Worker CPU budget.
const { chromium } = require("playwright");
const { writeFileSync } = require("node:fs");
const { deflateSync } = require("node:zlib");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage();
  for (const lang of ["id", "en"])
    for (const plan of ["kos8", "kos6", "padel", "multi", "default"]) {
      const data = await page.evaluate(
        ({ lang, plan }) => {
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
            padel: "Padel",
            multi: en ? "Shared court" : "Serbaguna",
            default: en ? "Land options" : "Pilihan lahan",
          }[plan];
          text(title, 26, generic ? 98 : 78, 37, "white");
          if (generic) text("25 × 12 m    /    300 m²", 28, 142, 18, "#cbe6ed");
          else {
            text(
              en ? "Monthly pre-tax profit" : "Laba bulanan sebelum pajak",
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
              en ? "Cost (Rp million)" : "Modal (Rp juta)",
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
        { lang, plan },
      );
      const bytes = Buffer.from(data, "base64");
      writeFileSync(
        `viz/kencong-${lang}-${plan}.` + (plan === "default" ? "png" : "bin"),
        plan === "default" ? bytes : deflateSync(bytes),
      );
    }
  await browser.close();
})();
