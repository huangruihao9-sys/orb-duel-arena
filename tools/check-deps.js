import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const JS_EXTENSIONS = new Set(['.js', '.mjs']);

const BROWSER_GLOBALS = [
  'window',
  'document',
  'navigator',
  'AudioContext',
  'webkitAudioContext',
  'CanvasRenderingContext2D',
  'requestAnimationFrame',
];

const BROWSER_GLOBAL_RE = new RegExp(
  `(?<![.\\w$])(?:globalThis\\s*\\.\\s*)?(${BROWSER_GLOBALS.join('|')})\\b`,
  'g',
);

const MATH_RANDOM_RE = /(?<![.\w$])Math\s*\.\s*random\s*\(/g;

const REGEX_PREV_KEYWORDS = new Set([
  'return',
  'throw',
  'case',
  'in',
  'of',
  'typeof',
  'void',
  'delete',
  'yield',
  'await',
  'new',
  'else',
  'do',
]);

function toPosix(p) {
  return p.replaceAll('\\', '/');
}

function classifyLayer(relPosix) {
  if (relPosix.startsWith('src/config/')) return 'config';
  if (relPosix.startsWith('src/protocol/')) return 'protocol';
  if (relPosix.startsWith('src/engine/')) return 'engine';
  if (relPosix.startsWith('src/client/')) return 'client';
  return 'other';
}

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

/**
 * Single-pass conservative JS scanner producing:
 * - codeWithStringTokens: comments stripped, string/static-template literals replaced with
 *   index tokens ("#N#") so keywords inside strings never trigger false import matches
 * - codeOnly: comments and string/template/regex contents replaced by spaces (for global/API scanning)
 * - stringTable: raw literal values indexed by N (with original 1-based line numbers)
 */
function stripSource(source) {
  const n = source.length;
  const withTokens = [];
  const codeOnly = [];
  const stringTable = [];
  const templateBraceDepths = [];

  let i = 0;
  let line = 1;
  let lastTokenType = 'start'; // 'start' | 'op' | 'keyword' | 'expr'
  let lastIdent = '';

  const canStartRegex = () =>
    lastTokenType === 'start' || lastTokenType === 'op' || lastTokenType === 'keyword';

  const pushSpace = (ch, toTokens, toCodeOnly) => {
    const out = ch === '\n' || ch === '\r' ? ch : ' ';
    if (toTokens) withTokens.push(out);
    if (toCodeOnly) codeOnly.push(out);
  };

  while (i < n) {
    const ch = source[i];
    const next = source[i + 1];

    // Single-line comment
    if (ch === '/' && next === '/') {
      while (i < n && source[i] !== '\n') {
        pushSpace(source[i], true, true);
        i += 1;
      }
      continue;
    }

    // Block comment
    if (ch === '/' && next === '*') {
      pushSpace(ch, true, true);
      pushSpace(next, true, true);
      i += 2;
      while (i < n) {
        const c = source[i];
        const c2 = source[i + 1];
        if (c === '\n') line += 1;
        pushSpace(c, true, true);
        i += 1;
        if (c === '*' && c2 === '/') {
          pushSpace(c2, true, true);
          i += 1;
          break;
        }
      }
      continue;
    }

    // Single or double quoted string
    if (ch === '\'' || ch === '"') {
      const quote = ch;
      const startLine = line;
      const rawChars = [];
      let newlines = 0;
      codeOnly.push(' ');
      i += 1;
      while (i < n) {
        const c = source[i];
        if (c === '\n') {
          line += 1;
          newlines += 1;
        }
        pushSpace(c, false, true);
        i += 1;
        if (c === '\\' && i < n) {
          const esc = source[i];
          if (esc === '\n') {
            line += 1;
            newlines += 1;
          }
          rawChars.push(c, esc);
          pushSpace(esc, false, true);
          i += 1;
          continue;
        }
        if (c === quote) break;
        rawChars.push(c);
      }
      const id = stringTable.length;
      stringTable.push({ value: rawChars.join(''), line: startLine });
      withTokens.push(`"#${id}#"`, '\n'.repeat(newlines));
      lastTokenType = 'expr';
      lastIdent = '';
      continue;
    }

    // Template literal start
    if (ch === '`') {
      const startLine = line;
      const rawChars = [];
      let hasInterpolation = false;
      let newlines = 0;
      codeOnly.push(' ');
      i += 1;
      while (i < n) {
        const c = source[i];
        if (c === '\\' && i + 1 < n) {
          const esc = source[i + 1];
          if (esc === '\n') {
            line += 1;
            newlines += 1;
          }
          rawChars.push(c, esc);
          pushSpace(c, false, true);
          pushSpace(esc, false, true);
          i += 2;
          continue;
        }
        if (c === '$' && source[i + 1] === '{') {
          hasInterpolation = true;
          withTokens.push('\n'.repeat(newlines), '{');
          codeOnly.push(' ', '{');
          templateBraceDepths.push(0);
          i += 2;
          lastTokenType = 'op';
          lastIdent = '';
          break;
        }
        if (c === '\n') {
          line += 1;
          newlines += 1;
        }
        pushSpace(c, false, true);
        i += 1;
        if (c === '`') {
          const id = stringTable.length;
          stringTable.push({ value: rawChars.join(''), line: startLine });
          withTokens.push(`"#${id}#"`, '\n'.repeat(newlines));
          lastTokenType = 'expr';
          lastIdent = '';
          break;
        }
        rawChars.push(c);
      }
      if (!hasInterpolation) continue;
      continue;
    }

    // Regex literal
    if (ch === '/' && next !== '/' && next !== '*' && canStartRegex()) {
      withTokens.push(' /regex/ ');
      codeOnly.push(' ');
      i += 1;
      let inClass = false;
      while (i < n) {
        const c = source[i];
        if (c === '\n') {
          line += 1;
          withTokens.push('\n');
          codeOnly.push('\n');
          i += 1;
          break;
        }
        pushSpace(c, false, true);
        i += 1;
        if (c === '\\' && i < n) {
          const esc = source[i];
          if (esc === '\n') {
            line += 1;
            withTokens.push('\n');
          }
          pushSpace(esc, false, true);
          i += 1;
          continue;
        }
        if (c === '[') inClass = true;
        else if (c === ']') inClass = false;
        else if (c === '/' && !inClass) {
          while (i < n && /[a-z]/i.test(source[i])) {
            codeOnly.push(' ');
            i += 1;
          }
          break;
        }
      }
      lastTokenType = 'expr';
      lastIdent = '';
      continue;
    }

    // Track braces for template literal expressions
    if (ch === '{' && templateBraceDepths.length > 0) {
      templateBraceDepths[templateBraceDepths.length - 1] += 1;
      withTokens.push(ch);
      codeOnly.push(ch);
      i += 1;
      lastTokenType = 'op';
      lastIdent = '';
      continue;
    }

    if (ch === '}' && templateBraceDepths.length > 0) {
      const top = templateBraceDepths[templateBraceDepths.length - 1];
      if (top === 0) {
        templateBraceDepths.pop();
        withTokens.push(ch);
        codeOnly.push(ch);
        i += 1;
        // Resume scanning template literal text
        while (i < n) {
          const c = source[i];
          if (c === '\\' && i + 1 < n) {
            const esc = source[i + 1];
            if (esc === '\n') line += 1;
            pushSpace(c, true, true);
            pushSpace(esc, true, true);
            i += 2;
            continue;
          }
          if (c === '$' && source[i + 1] === '{') {
            withTokens.push(' ', '{');
            codeOnly.push(' ', '{');
            templateBraceDepths.push(0);
            i += 2;
            lastTokenType = 'op';
            lastIdent = '';
            break;
          }
          if (c === '\n') line += 1;
          pushSpace(c, true, true);
          i += 1;
          if (c === '`') {
            lastTokenType = 'expr';
            lastIdent = '';
            break;
          }
        }
        continue;
      } else {
        templateBraceDepths[templateBraceDepths.length - 1] = top - 1;
      }
    }

    // Identifiers & keywords
    if (/[A-Za-z_$]/.test(ch)) {
      const start = i;
      while (i < n && /[\w$]/.test(source[i])) {
        withTokens.push(source[i]);
        codeOnly.push(source[i]);
        i += 1;
      }
      lastIdent = source.slice(start, i);
      lastTokenType = REGEX_PREV_KEYWORDS.has(lastIdent) ? 'keyword' : 'expr';
      continue;
    }

    // Numbers
    if (/[0-9]/.test(ch)) {
      while (i < n && /[\w.]/.test(source[i])) {
        withTokens.push(source[i]);
        codeOnly.push(source[i]);
        i += 1;
      }
      lastTokenType = 'expr';
      lastIdent = '';
      continue;
    }

    // Whitespace preserves previous token context
    if (/\s/.test(ch)) {
      if (ch === '\n') line += 1;
      withTokens.push(ch);
      codeOnly.push(ch);
      i += 1;
      continue;
    }

    // Punctuation / operators
    withTokens.push(ch);
    codeOnly.push(ch);
    i += 1;
    if (ch === ')' || ch === ']') {
      lastTokenType = 'expr';
    } else {
      lastTokenType = 'op';
    }
    lastIdent = '';
  }

  return {
    codeWithStringTokens: withTokens.join(''),
    codeOnly: codeOnly.join(''),
    stringTable,
  };
}

function lineNumberAt(text, index) {
  let line = 1;
  for (let i = 0; i < index; i += 1) {
    if (text[i] === '\n') line += 1;
  }
  return line;
}

function extractImports(codeWithStringTokens, stringTable) {
  const imports = [];
  const patterns = [
    // import/export ... from "#N#"
    /\b(?:import|export)\s*(?:\*(?:\s+as\s+[\w$]+)?|\{[\w$,\s]*\}|[\w$]+(?:\s*,\s*(?:\*\s*as\s+[\w$]+|\{[\w$,\s]*\}))?)\s*from\s*"#(\d+)#"/g,
    // side-effect import "#N#"
    /\bimport\s*"#(\d+)#"/g,
    // dynamic import("#N#")
    /\bimport\s*\(\s*"#(\d+)#"\s*\)/g,
  ];

  const seen = new Set();
  for (const pattern of patterns) {
    pattern.lastIndex = 0;
    let match;
    while ((match = pattern.exec(codeWithStringTokens)) !== null) {
      const entry = stringTable[Number(match[1])];
      if (!entry) continue;
      const key = `${entry.line}:${entry.value}`;
      if (!seen.has(key)) {
        seen.add(key);
        imports.push({ specifier: entry.value, line: entry.line });
      }
    }
  }
  return imports;
}

function resolveImportTarget(rootDir, fromFileAbs, specifier) {
  if (specifier.startsWith('.')) {
    const absTarget = resolve(dirname(fromFileAbs), specifier);
    return toPosix(relative(rootDir, absTarget));
  }
  if (specifier.startsWith('/')) {
    return specifier.slice(1);
  }
  return null;
}

function isAllowedClientEngineImport(targetRelPosix) {
  if (targetRelPosix === 'src/engine/MatchEngine.js' || targetRelPosix === 'src/engine/MatchEngine') {
    return true;
  }
  if (targetRelPosix.startsWith('src/engine/scenarios/')) {
    return true;
  }
  return false;
}

function checkImportBoundary(layer, fileRel, line, specifier, targetRelPosix, violations) {
  if (!targetRelPosix) return;

  if (layer === 'config' || layer === 'protocol') {
    if (
      targetRelPosix === 'src/engine' ||
      targetRelPosix.startsWith('src/engine/') ||
      targetRelPosix === 'src/client' ||
      targetRelPosix.startsWith('src/client/')
    ) {
      violations.push({
        file: fileRel,
        line,
        rule: `${layer}-no-engine-or-client-import`,
        message: `${fileRel}:${line} (${layer}) must not import "${specifier}" (resolved: ${targetRelPosix})`,
      });
    }
    return;
  }

  if (layer === 'engine') {
    if (targetRelPosix === 'src/client' || targetRelPosix.startsWith('src/client/')) {
      violations.push({
        file: fileRel,
        line,
        rule: 'engine-no-client-import',
        message: `${fileRel}:${line} (engine) must not import "${specifier}" (resolved: ${targetRelPosix})`,
      });
    }
    return;
  }

  if (layer === 'client') {
    if (targetRelPosix === 'src/engine' || targetRelPosix.startsWith('src/engine/')) {
      if (!isAllowedClientEngineImport(targetRelPosix)) {
        violations.push({
          file: fileRel,
          line,
          rule: 'client-no-engine-internal-import',
          message: `${fileRel}:${line} (client) must not import internal engine module "${specifier}" (resolved: ${targetRelPosix}). Allowed engine imports: src/engine/MatchEngine.js and src/engine/scenarios/**.`,
        });
      }
    }
  }
}

function checkForbiddenGlobals(layer, fileRel, codeOnly, violations) {
  if (layer !== 'config' && layer !== 'protocol' && layer !== 'engine') return;

  BROWSER_GLOBAL_RE.lastIndex = 0;
  let match;
  while ((match = BROWSER_GLOBAL_RE.exec(codeOnly)) !== null) {
    const globalName = match[1];
    const line = lineNumberAt(codeOnly, match.index);
    violations.push({
      file: fileRel,
      line,
      rule: `${layer}-no-browser-global`,
      message: `${fileRel}:${line} (${layer}) must not reference browser global "${globalName}"`,
    });
  }

  if (layer === 'engine') {
    MATH_RANDOM_RE.lastIndex = 0;
    while ((match = MATH_RANDOM_RE.exec(codeOnly)) !== null) {
      const line = lineNumberAt(codeOnly, match.index);
      violations.push({
        file: fileRel,
        line,
        rule: 'engine-no-math-random',
        message: `${fileRel}:${line} (engine) must not call Math.random(); use the injected deterministic RNG`,
      });
    }
  }
}

export function auditWorkspace(rootDir) {
  const root = resolve(rootDir);
  const srcDir = join(root, 'src');
  const files = [];

  try {
    if (statSync(srcDir).isDirectory()) {
      collectJsFiles(srcDir, files);
    }
  } catch (err) {
    if (!err || err.code !== 'ENOENT') throw err;
  }

  const violations = [];
  const layerCounts = {
    config: 0,
    protocol: 0,
    engine: 0,
    client: 0,
    other: 0,
  };

  for (const fileAbs of files) {
    const fileRel = toPosix(relative(root, fileAbs));
    const layer = classifyLayer(fileRel);
    layerCounts[layer] += 1;

    if (layer === 'other') continue;

    const source = readFileSync(fileAbs, 'utf8');
    const { codeWithStringTokens, codeOnly, stringTable } = stripSource(source);

    const imports = extractImports(codeWithStringTokens, stringTable);
    for (const imp of imports) {
      const targetRelPosix = resolveImportTarget(root, fileAbs, imp.specifier);
      checkImportBoundary(layer, fileRel, imp.line, imp.specifier, targetRelPosix, violations);
    }

    checkForbiddenGlobals(layer, fileRel, codeOnly, violations);
  }

  return {
    ok: violations.length === 0,
    checkedCount: files.length,
    auditedLayerCount:
      layerCounts.config + layerCounts.protocol + layerCounts.engine + layerCounts.client,
    layerCounts,
    violations,
  };
}

function isMainModule() {
  if (!process.argv[1]) return false;
  return import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
}

if (isMainModule()) {
  const repoRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));
  const result = auditWorkspace(repoRoot);
  const { config, protocol, engine, client, other } = result.layerCounts;
  const summary =
    `scanned ${result.checkedCount} src files ` +
    `(config: ${config}, protocol: ${protocol}, engine: ${engine}, client: ${client}, legacy/other: ${other})`;

  if (!result.ok) {
    console.error(`Dependency audit failed (${result.violations.length} violations; ${summary}):`);
    for (const v of result.violations) {
      console.error(`  - [${v.rule}] ${v.message}`);
    }
    process.exit(1);
  }
  console.log(`Dependency audit passed: 0 violations; ${summary}.`);
}
