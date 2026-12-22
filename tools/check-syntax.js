import { readdirSync, statSync } from 'node:fs';
import { extname, join, relative, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DEFAULT_SCAN_DIRS = ['src', 'tests', 'tools'];
const JS_EXTENSIONS = new Set(['.js', '.mjs']);

function collectJsFiles(dirPath, out) {
  let entries;
  try {
    entries = readdirSync(dirPath, { withFileTypes: true });
  } catch (err) {
    if (err && err.code === 'ENOENT') return;
    throw err;
  }
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const fullPath = join(dirPath, entry.name);
    if (entry.isDirectory()) {
      collectJsFiles(fullPath, out);
    } else if (entry.isFile() && JS_EXTENSIONS.has(extname(entry.name))) {
      out.push(fullPath);
    }
  }
}

export function checkSyntax(rootDir, scanDirs = DEFAULT_SCAN_DIRS) {
  const root = resolve(rootDir);
  const files = [];
  for (const dir of scanDirs) {
    const fullDir = join(root, dir);
    try {
      if (statSync(fullDir).isDirectory()) {
        collectJsFiles(fullDir, files);
      }
    } catch (err) {
      if (!err || err.code !== 'ENOENT') throw err;
    }
  }

  const failures = [];
  for (const filePath of files) {
    const result = spawnSync(process.execPath, ['--check', filePath], {
      encoding: 'utf8',
    });
    if (result.error) {
      failures.push({
        file: relative(root, filePath).replaceAll('\\', '/'),
        error: result.error.message,
      });
    } else if (result.status !== 0) {
      const detail = (result.stderr || result.stdout || `exit code ${result.status}`).trim();
      failures.push({
        file: relative(root, filePath).replaceAll('\\', '/'),
        error: detail,
      });
    }
  }

  return {
    ok: failures.length === 0,
    checkedCount: files.length,
    failures,
  };
}

function isMainModule() {
  if (!process.argv[1]) return false;
  return import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
}

if (isMainModule()) {
  const repoRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));
  const result = checkSyntax(repoRoot);
  if (!result.ok) {
    console.error(`Syntax check failed (${result.failures.length}/${result.checkedCount} files):`);
    for (const failure of result.failures) {
      console.error(`\n[SYNTAX ERROR] ${failure.file}`);
      console.error(failure.error);
    }
    process.exit(1);
  }
  console.log(`Syntax check passed: ${result.checkedCount} files validated with node --check.`);
}
