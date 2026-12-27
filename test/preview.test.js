const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

function createPreviewScreen() {
  const root = path.join(__dirname, "..", "public");
  const gradient = { addColorStop() {} };
  const ctx = new Proxy({
    measureText: (text) => ({ width: String(text).length * 12 }),
    createRadialGradient: () => gradient,
    createLinearGradient: () => gradient
  }, {
    get(target, key) { return target[key] ?? (() => {}); }
  });
  const context = vm.createContext({
    console,
    document: {
      createElement(tag) {
        return {
          tagName: tag,
          dataset: {},
          attrs: {},
          children: [],
          width: 0,
          height: 0,
          src: "",
          alt: "",
          setAttribute(name, value) { this.attrs[name] = value; },
          append(child) { this.children.push(child); },
          getContext() { return ctx; }
        };
      }
    }
  });
  context.window = context;
  for (const script of ["/shared/powerups.js", "/screen/previews.js"]) {
    vm.runInContext(fs.readFileSync(path.join(root, script), "utf8"), context, { filename: script });
  }
  return context;
}

const screen = createPreviewScreen();

for (const gameId of ["tank", "dodge", "push", "comet"]) {
  test(`Preview ${gameId} berupa canvas 440x275`, () => {
    const art = screen.createGamePreview({ id: gameId });
    assert.equal(art.className, "game-art");
    assert.equal(art.dataset.art, gameId);
    assert.equal(art.children.length, 1);
    const [canvas] = art.children;
    assert.equal(canvas.tagName, "canvas");
    assert.equal(canvas.width, 440);
    assert.equal(canvas.height, 275);
  });
}

test("Preview train tetap berupa gambar", () => {
  const art = screen.createGamePreview({ id: "train" });
  assert.equal(art.children.length, 1);
  assert.equal(art.children[0].tagName, "img");
  assert.equal(art.children[0].src, "/games/train/thumbnail.jpg");
});

test("Game tanpa drawer tidak mendapatkan anak preview", () => {
  const art = screen.createGamePreview({ id: "unknown" });
  assert.equal(art.children.length, 0);
});

test("Thumbnail dan video panduan Bola Ribut tersedia di server lokal", () => {
  const game = require("../games").find(({ id }) => id === "bola");
  const art = screen.createGamePreview(game);
  assert.equal(art.children[0].src, "/games/bola/thumbnail.jpg");
  for (const file of [art.children[0].src, ...game.guidePages.flatMap((page) => [page.video, page.videoFallback])]) {
    assert.ok(fs.statSync(path.join(__dirname, "../public", file)).size > 0);
  }
});
