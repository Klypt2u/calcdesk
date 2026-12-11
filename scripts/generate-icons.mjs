import sharp from "sharp";
import { mkdir } from "node:fs/promises";

const base = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="10" fill="#10203a"/>
  <rect x="14" y="11" width="36" height="12" rx="2" fill="#f2f5f8"/>
  <g fill="#f2f5f8">
    <rect x="14" y="28" width="8" height="8" rx="1.5"/>
    <rect x="28" y="28" width="8" height="8" rx="1.5"/>
    <rect x="42" y="28" width="8" height="8" rx="1.5"/>
    <rect x="14" y="41" width="8" height="8" rx="1.5"/>
    <rect x="28" y="41" width="8" height="8" rx="1.5"/>
  </g>
  <rect x="42" y="41" width="8" height="8" rx="1.5" fill="#8eabc9"/>
</svg>`;

const maskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" fill="#10203a"/>
  <rect x="18" y="15" width="28" height="10" rx="2" fill="#f2f5f8"/>
  <g fill="#f2f5f8">
    <rect x="18" y="29" width="6" height="6" rx="1.2"/>
    <rect x="29" y="29" width="6" height="6" rx="1.2"/>
    <rect x="40" y="29" width="6" height="6" rx="1.2"/>
    <rect x="18" y="39" width="6" height="6" rx="1.2"/>
    <rect x="29" y="39" width="6" height="6" rx="1.2"/>
  </g>
  <rect x="40" y="39" width="6" height="6" rx="1.2" fill="#8eabc9"/>
</svg>`;

await mkdir("public/icons", { recursive: true });
const sizes = [192, 512];
for (const size of sizes) {
  await sharp(Buffer.from(base)).resize(size, size).png().toFile(`public/icons/icon-${size}.png`);
}
await sharp(Buffer.from(maskable)).resize(512, 512).png().toFile("public/icons/icon-maskable-512.png");
await sharp(Buffer.from(base)).resize(180, 180).png().toFile("public/icons/apple-touch-icon.png");
console.log("Generated PWA icons.");
