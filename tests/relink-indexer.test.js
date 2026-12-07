const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const RelinkIndexer = require('../src/app/relink-indexer.js');

function mkTempTree() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'scctlm-relink-test-'));
  const mkdir = (rel) => fs.mkdirSync(path.join(root, rel), { recursive: true });
  const touch = (rel) => {
    const full = path.join(root, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, 'x');
    return full;
  };
  mkdir('Project/Images');
  mkdir('Project/Logos');
  mkdir('Project/node_modules/pkg');
  mkdir('Archive/Banner');
  return {
    root,
    imgA: touch('Project/Images/hero-banner.png'),
    imgB: touch('Project/Images/product-shot.jpg'),
    imgC: touch('Project/Images/icon-pack.png'),
    logoB: touch('Project/Logos/brand-mark.ai'),
    dupA: touch('Archive/Banner/hero-banner.png'),
    ignored: touch('Project/node_modules/pkg/hero-banner.png'),
    cleanup: () => fs.rmSync(root, { recursive: true, force: true })
  };
}

test('RelinkIndexer: async parallel indexing skips node_modules, supports O(1) exact/stem lookup and Everything live search by name & folder', async () => {
  const tree = mkTempTree();
  try {
    const idx = RelinkIndexer.createIndex();
    const added = await idx.indexDirectory(tree.root, { recursive: true, respectSkip: true });
    assert.strictEqual(added, 5, 'indexed 5 real files and skipped node_modules');

    // Exact O(1) lookup
    const exact = idx.findExact('hero-banner.png', false);
    assert.strictEqual(exact.length, 2);

    // Stem (anyExt) lookup: icon-pack.psd -> icon-pack.png
    const byStem = idx.findExact('icon-pack.psd', true);
    assert.strictEqual(byStem.length, 1);
    assert.strictEqual(byStem[0], tree.imgC);

    // Everything live search by name
    const byName = idx.searchLive('hero png', 'name', 10);
    assert.strictEqual(byName.length, 2);

    // Everything live search by folder
    const byFolder = idx.searchLive('archive banner', 'folder', 10);
    assert.strictEqual(byFolder.length, 1);
    assert.strictEqual(byFolder[0].path, tree.dupA);

    // Cache save & reload round-trip
    const cacheFile = path.join(tree.root, 'cache.txt');
    const saved = await idx.saveCache(cacheFile);
    assert.strictEqual(saved, true);

    const idx2 = RelinkIndexer.createIndex();
    const loaded = await idx2.loadCache(cacheFile);
    assert.strictEqual(loaded, true);
    assert.strictEqual(idx2.size(), 5);
    assert.strictEqual(idx2.findExact('brand-mark.ai', false)[0], tree.logoB);
  } finally {
    tree.cleanup();
  }
});

test('RelinkIndexer: Premiere Pro cascadeMatch auto-links siblings in same folder AND infers relative subfolder paths', async () => {
  const tree = mkTempTree();
  try {
    const idx = RelinkIndexer.createIndex();
    // User manually locates hero-banner.png from old drive X:\OldWork\Project\Images\hero-banner.png -> tree.imgA
    const unresolved = [
      { index: 1, name: 'product-shot.jpg', oldPath: 'X:\\OldWork\\Project\\Images\\product-shot.jpg' },
      { index: 2, name: 'icon-pack.psd', oldPath: 'X:\\OldWork\\Project\\Images\\icon-pack.psd' },
      { index: 3, name: 'brand-mark.ai', oldPath: 'X:\\OldWork\\Project\\Logos\\brand-mark.ai' },
      { index: 4, name: 'nonexistent.tif', oldPath: 'X:\\OldWork\\Project\\Images\\nonexistent.tif' }
    ];

    const res = idx.cascadeMatch(
      'X:\\OldWork\\Project\\Images\\hero-banner.png',
      tree.imgA,
      unresolved,
      { anyExt: true, recursive: true }
    );

    assert.strictEqual(res.count, 3, 'matched sibling exact, sibling anyExt, and relative-path subfolder');
    const byName = new Map(res.matched.map((m) => [m.item.name, m]));
    assert.strictEqual(byName.get('product-shot.jpg').target, tree.imgB);
    assert.strictEqual(byName.get('product-shot.jpg').via, 'sibling');

    assert.strictEqual(byName.get('icon-pack.psd').target, tree.imgC);
    assert.strictEqual(byName.get('icon-pack.psd').via, 'sibling');
    assert.strictEqual(byName.get('icon-pack.psd').extDiff, true);

    assert.strictEqual(byName.get('brand-mark.ai').target, tree.logoB);
    assert.strictEqual(byName.get('brand-mark.ai').via, 'relpath');

    // Regression: maxFiles cap resolves cleanly without hanging
    const capped = RelinkIndexer.createIndex();
    const cappedCount = await capped.indexDirectory(tree.root, { recursive: true, maxFiles: 2 });
    assert.ok(cappedCount >= 2 && cappedCount <= 5, 'maxFiles resolves without hanging');

    // Regression: POSIX absolute paths preserve leading slash in inferPrefixMap
    const posixMap = idx.inferPrefixMap('/Users/alice/Old/Proj/Images/a.png', '/Volumes/Drive/New/Proj/Images/a.png');
    assert.deepStrictEqual(posixMap, { oldRoot: '/Users/alice/Old', newRoot: '/Volumes/Drive/New' });
  } finally {
    tree.cleanup();
  }
});
