const fs = require("fs");
const path = require("path");

const storiesDir = path.resolve(__dirname, "../src/stories");
const outputFile = path.resolve(__dirname, "../public/docs-search-index.json");

function sanitizeId(str) {
  return String(str || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function createSlugger() {
  const counts = new Map();
  return function slug(text) {
    const base = String(text || "")
      .trim()
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s_-]/gu, "")
      .replace(/\s+/g, "-");
    const count = counts.get(base) || 0;
    counts.set(base, count + 1);
    return count === 0 ? base : `${base}-${count}`;
  };
}

function stripMarkdown(text) {
  return String(text || "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/\\\|/g, "|")
    .replace(/\s+/g, " ")
    .trim();
}

function splitMarkdownTableRow(line) {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  const cells = [];
  let current = "";
  for (let i = 0; i < trimmed.length; i++) {
    if (trimmed[i] === "\\" && trimmed[i + 1] === "|") {
      current += "|";
      i++;
    } else if (trimmed[i] === "|") {
      cells.push(current.trim());
      current = "";
    } else {
      current += trimmed[i];
    }
  }
  cells.push(current.trim());
  return cells;
}

function resolveMeta(mdxPath, content) {
  const metaMatch = content.match(/<Meta\s+([^/>]+)\/>/);
  if (!metaMatch) return null;
  const attrs = metaMatch[1];
  const nameMatch = attrs.match(/\bname="([^"]+)"/);
  const titleMatch = attrs.match(/\btitle="([^"]+)"/);
  const ofMatch = attrs.match(/\bof=\{([^}]+)\}/);

  let title = titleMatch ? titleMatch[1] : "";
  const name = nameMatch ? nameMatch[1] : "Docs";

  if (!title && ofMatch) {
    const varName = ofMatch[1].trim();
    const importRegex = new RegExp(
      `import\\s+(?:\\*\\s+as\\s+)?${varName}\\s+from\\s+["']([^"']+)["']`
    );
    const importMatch = content.match(importRegex);
    if (importMatch) {
      const base = path.resolve(path.dirname(mdxPath), importMatch[1]);
      const candidates = [base, `${base}.js`, `${base}.jsx`, `${base}.ts`, `${base}.tsx`];
      const storyFile = candidates.find((p) => fs.existsSync(p) && fs.statSync(p).isFile());
      if (storyFile) {
        const storySrc = fs.readFileSync(storyFile, "utf8");
        const storyTitleMatch = storySrc.match(/export\s+default\s*\{[\s\S]*?title\s*:\s*["']([^"']+)["']/);
        if (storyTitleMatch) {
          title = storyTitleMatch[1];
        }
      }
    }
  }

  if (!title) return null;
  return {
    title,
    name,
    storyId: `${sanitizeId(title)}--${sanitizeId(name)}`,
    pageTitle: title === name ? title : `${title} / ${name}`,
  };
}

function extractApiMethodsFromCode(codeLines, context) {
  const results = [];
  const seen = new Set();

  // 1) actions = { methodName: (...) => ... } 形式
  let pendingComment = [];
  let inBlockComment = false;

  for (let i = 0; i < codeLines.length; i++) {
    const line = codeLines[i];
    const trimmed = line.trim();

    if (inBlockComment) {
      const cleaned = trimmed.replace(/\*\/.*$/, "").replace(/^\*\s?/, "").trim();
      if (cleaned && !cleaned.startsWith("@")) pendingComment.push(cleaned);
      if (trimmed.includes("*/")) inBlockComment = false;
      continue;
    }

    if (trimmed.startsWith("/**") || trimmed.startsWith("/*")) {
      const single = trimmed.replace(/^\/\*\*?/, "").replace(/\*\/$/, "").trim();
      if (single && !single.startsWith("@")) pendingComment.push(single);
      if (!trimmed.includes("*/")) inBlockComment = true;
      continue;
    }

    if (trimmed.startsWith("//")) {
      const text = trimmed.replace(/^\/\/\s?/, "").trim();
      if (text) pendingComment.push(text);
      continue;
    }

    // 匹配对象方法定义：addRange: (n: number) => {}, 或 insertData: ({
    const methodMatch = line.match(/^\s{2}([a-zA-Z_$][\w$]*)\s*:\s*\(/);
    if (methodMatch) {
      const methodName = methodMatch[1];
      if (!seen.has(methodName)) {
        seen.add(methodName);
        const signature = trimmed.replace(/\{\s*\}?,?$/, "").trim();
        const desc = pendingComment.join(" ");
        results.push({
          id: `${context.storyId}::api::${context.anchor}::${methodName}`,
          kind: "api",
          title: methodName,
          pageTitle: context.pageTitle,
          section: context.section,
          storyId: context.storyId,
          anchor: context.anchor,
          type: signature,
          excerpt: desc || signature,
        });
      }
      pendingComment = [];
      continue;
    }

    // 匹配顶层导入的工具函数调用示例：let ... = flatten(...) / unflatten(...)
    const importMatch = trimmed.match(/^import\s+[^;]*\{([^}]+)\}\s+from\s+["']tablex["']/);
    if (importMatch) {
      const names = importMatch[1]
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      for (const fnName of names) {
        if (seen.has(fnName)) continue;
        seen.add(fnName);
        // 查找后续代码里该函数的调用行和上方注释
        let desc = "";
        for (let j = i + 1; j < codeLines.length; j++) {
          if (codeLines[j].includes(`${fnName}(`)) {
            const comments = [];
            for (let k = j - 1; k > i; k--) {
              const t = codeLines[k].trim();
              if (t.startsWith("//")) comments.unshift(t.replace(/^\/\/\s?/, ""));
              else break;
            }
            desc = comments.join(" ") || codeLines[j].trim();
            break;
          }
        }
        results.push({
          id: `${context.storyId}::api::${context.anchor}::${fnName}`,
          kind: "api",
          title: fnName,
          pageTitle: context.pageTitle,
          section: context.section,
          storyId: context.storyId,
          anchor: context.anchor,
          type: `import { ${fnName} } from "tablex"`,
          excerpt: desc || `${fnName} 工具函数`,
        });
      }
      pendingComment = [];
      continue;
    }

    if (trimmed === "" || trimmed === "};" || trimmed === "},") {
      pendingComment = [];
    }
  }

  return results;
}

function parseMdxFile(mdxPath) {
  const content = fs.readFileSync(mdxPath, "utf8");
  const meta = resolveMeta(mdxPath, content);
  if (!meta) return [];

  const slug = createSlugger();
  const lines = content.split(/\r?\n/);
  const items = [];

  let currentHeading = meta.name;
  let currentAnchor = "";
  let currentProse = [];
  let inCodeBlock = false;
  let codeLines = [];
  let isApiDoc = meta.name.toLowerCase().includes("api");

  const flushSection = () => {
    if (!currentAnchor) {
      currentProse = [];
      return;
    }
    const excerpt = currentProse.join(" ").trim();
    items.push({
      id: `${meta.storyId}::section::${currentAnchor}`,
      kind: "section",
      title: currentHeading,
      pageTitle: meta.pageTitle,
      section: meta.pageTitle,
      storyId: meta.storyId,
      anchor: currentAnchor,
      type: "",
      excerpt: excerpt.slice(0, 220),
    });
    currentProse = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed.startsWith("```")) {
      if (!inCodeBlock) {
        inCodeBlock = true;
        codeLines = [];
      } else {
        inCodeBlock = false;
        if (isApiDoc) {
          const apiItems = extractApiMethodsFromCode(codeLines, {
            storyId: meta.storyId,
            pageTitle: meta.pageTitle,
            section: currentHeading,
            anchor: currentAnchor,
          });
          items.push(...apiItems);
        }
        codeLines = [];
      }
      continue;
    }

    if (inCodeBlock) {
      codeLines.push(line);
      continue;
    }

    // 跳过 import 和 <Meta />
    if (trimmed.startsWith("import ") || trimmed.startsWith("<Meta ") || trimmed === "") {
      continue;
    }

    // 标题
    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const headingText = stripMarkdown(headingMatch[2]);
      const headingSlug = slug(headingText);
      if (level >= 2) {
        flushSection();
        currentHeading = headingText;
        currentAnchor = headingSlug;
      }
      continue;
    }

    // Markdown 属性表格
    if (
      trimmed.startsWith("|") &&
      i + 1 < lines.length &&
      /^\|[\s:|-]+\|$/.test(lines[i + 1].trim())
    ) {
      const headers = splitMarkdownTableRow(trimmed).map((h) => stripMarkdown(h));
      const isPropTable = headers[0] === "名称" && headers.length >= 4;
      i += 2; // 跳过表头与分隔行
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        const cols = splitMarkdownTableRow(lines[i]);
        if (isPropTable && cols[0]) {
          const propName = stripMarkdown(cols[0]);
          const propType = stripMarkdown(cols[1] || "");
          const propDefault = stripMarkdown(cols[3] || "");
          const propDesc = stripMarkdown(cols[4] || "");
          items.push({
            id: `${meta.storyId}::prop::${currentAnchor}::${propName}`,
            kind: "prop",
            title: propName,
            pageTitle: meta.pageTitle,
            section: currentHeading,
            storyId: meta.storyId,
            anchor: currentAnchor,
            type: propType,
            defaultValue: propDefault,
            excerpt: propDesc || `${currentHeading}.${propName}`,
          });
        }
        i++;
      }
      i--; // 回退一行供外层循环递增
      continue;
    }

    // 跳过纯 badge 图片行
    if (trimmed.startsWith("[![")) continue;

    // 收集正文摘要
    const cleanText = stripMarkdown(trimmed.replace(/^>\s?/, "").replace(/^[-*\d.]+\s+/, ""));
    if (cleanText) {
      currentProse.push(cleanText);
    }
  }

  flushSection();
  return items;
}

function generateDocsSearchIndex() {
  if (!fs.existsSync(storiesDir)) return [];
  const files = fs
    .readdirSync(storiesDir)
    .filter((f) => f.endsWith(".mdx"))
    .sort();

  const allItems = [];
  for (const file of files) {
    allItems.push(...parseMdxFile(path.join(storiesDir, file)));
  }

  const nextJson = JSON.stringify({ version: 1, items: allItems }, null, 2);
  fs.mkdirSync(path.dirname(outputFile), { recursive: true });
  const prevJson = fs.existsSync(outputFile) ? fs.readFileSync(outputFile, "utf8") : "";
  if (prevJson !== nextJson) {
    fs.writeFileSync(outputFile, nextJson, "utf8");
  }
  return allItems;
}

if (require.main === module) {
  const items = generateDocsSearchIndex();
  console.log(`Generated docs search index: ${items.length} items -> ${outputFile}`);
}

module.exports = { generateDocsSearchIndex };
