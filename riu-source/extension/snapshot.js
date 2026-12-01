const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const excluded = new Set(['.git', 'node_modules', '.venv', '__pycache__']);

async function inventory(root) {
  const entries = new Map();
  async function visit(dir) {
    for (const item of await fs.readdir(path.join(root, dir), { withFileTypes: true })) {
      if (excluded.has(item.name)) continue;
      const name = path.join(dir, item.name);
      if (item.isDirectory()) {
        entries.set(name, 'directory');
        await visit(name);
      } else if (item.isFile()) {
        entries.set(name, 'file');
      } else {
        entries.set(name, 'skipped');
      }
    }
  }
  await visit('');
  return entries;
}

async function capture(root, store, kind) {
  const id = new Date().toISOString().replace(/:/g, '-') + '_' + kind + '_' + randomUUID();
  await fs.mkdir(store, { recursive: true, mode: 0o700 });
  const temp = await fs.mkdtemp(path.join(store, '.pending-'));
  try {
    const data = path.join(temp, 'files');
    await fs.mkdir(data);
    const skipped = [];
    for (const [name, type] of await inventory(root)) {
      const target = path.join(data, name);
      if (type === 'directory') await fs.mkdir(target);
      else if (type === 'file') await fs.copyFile(path.join(root, name), target);
      else skipped.push(name);
    }
    await fs.writeFile(path.join(temp, 'skipped.json'), JSON.stringify(skipped));
    await fs.rename(temp, path.join(store, id));
    return id;
  } finally {
    await fs.rm(temp, { recursive: true, force: true });
  }
}

async function history(store) {
  try {
    return (await fs.readdir(store)).filter(id => /^\d{4}-.*_(checkpoint|recovery)_/.test(id)).sort().reverse();
  } catch (e) {
    if (e.code === 'ENOENT') return [];
    throw e;
  }
}

async function restore(root, store, id) {
  const snapshot = path.join(store, id);
  const data = path.join(snapshot, 'files');
  const target = await inventory(data);
  const current = await inventory(root);
  const skipped = new Set(JSON.parse(await fs.readFile(path.join(snapshot, 'skipped.json'), 'utf8')));
  function protectedPath(name) {
    for (let p = name; p !== '.'; p = path.dirname(p)) if (skipped.has(p)) return true;
    return false;
  }
  for (const [name, type] of current) {
    if (type === 'skipped' && target.has(name)) throw Error('A link or special file blocks restore at ' + name);
  }
  // Children precede their parents. Never recursively remove a project directory.
  for (const [name, type] of [...current].reverse()) {
    if (protectedPath(name) || type === 'skipped' || target.get(name) === type) continue;
    const dest = path.join(root, name);
    if (type === 'file') await fs.unlink(dest);
    else {
      try { await fs.rmdir(dest); }
      catch (e) { if (e.code !== 'ENOTEMPTY' || target.has(name)) throw e; }
    }
  }
  for (const [name, type] of target) {
    const dest = path.join(root, name);
    if (type === 'directory') await fs.mkdir(dest, { recursive: true });
    else {
      const temp = path.join(path.dirname(dest), '.before-agent-' + randomUUID());
      try {
        await fs.copyFile(path.join(data, name), temp);
        await fs.rename(temp, dest);
      } finally { await fs.rm(temp, { force: true }); }
    }
  }
}

module.exports = { capture, restore, history };
