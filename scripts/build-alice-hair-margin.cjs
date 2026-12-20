// Offline asset build (requires sharp). Alice's 800px portrait starts at
// (224, 160) in her full drawing. Export only the two outer strips, with
// 10px of overlap for the rig to join them to the original cutout.
const path = require("node:path");
const sharp = require("sharp");
const root = path.resolve(__dirname, "..");
const rig = require("../assets/images/avatar-l2d/alice/rig.json");

async function build() {
  const source = sharp(path.join(root, "images/avatars/alice-portrait.png"));
  const margin = rig.layers.hair_left;
  const scale = rig.exportSize / rig.canvas;
  const overlap = 10;
  const crop = (x, y, width, height) => source.clone()
    .extract({ left: 224 + x, top: 160 + y, width, height })
    .resize(width * scale, height * scale).png().toBuffer();

  const { x, y, w, h } = margin;
  const topHeight = overlap - y;
  const top = await crop(x, y, w, topHeight);
  const left = await crop(x, overlap, overlap - x, h - topHeight);
  await sharp({ create: { width: w * scale, height: h * scale, channels: 4, background: "transparent" } })
    .composite([{ input: top, left: 0, top: 0 }, { input: left, left: 0, top: topHeight * scale }])
    .webp({ quality: 94, effort: 6 })
    .toFile(path.join(root, "assets/images/avatar-l2d/alice", margin.file));
}

build().catch(error => { console.error(error); process.exitCode = 1; });
