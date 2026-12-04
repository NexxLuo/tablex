import React from "react";
import { addons } from "storybook/preview-api";
import "../docs/Examples/Other/styles.css";
import "./docs.css";

const DOCS_SEARCH_JUMP_EVENT = "TABLEX_DOCS_SEARCH_JUMP";

function flashHighlight(el) {
  if (!el) return;
  el.classList.remove("tablex-search-highlight");
  // 强制重排以重播动画
  void el.offsetWidth;
  el.classList.add("tablex-search-highlight");
  setTimeout(() => {
    el.classList.remove("tablex-search-highlight");
  }, 2400);
}

function findNextSiblingMatching(startEl, selector) {
  let cur = startEl ? startEl.nextElementSibling : null;
  while (cur) {
    if (cur.matches(selector)) return cur;
    if (/^H[1-2]$/.test(cur.tagName)) break;
    cur = cur.nextElementSibling;
  }
  return null;
}

function locateAndScrollToTarget({ anchor, targetText, kind }) {
  const root = document.querySelector(".sbdocs-content") || document;
  const headingEl = anchor ? document.getElementById(anchor) : null;

  let targetEl = null;

  if (kind === "prop" && targetText) {
    const scopeTable = headingEl ? findNextSiblingMatching(headingEl, "table") : null;
    const tables = scopeTable ? [scopeTable] : Array.from(root.querySelectorAll("table"));
    for (const table of tables) {
      const rows = Array.from(table.querySelectorAll("tbody tr"));
      const matched = rows.find((tr) => {
        const firstCell = tr.querySelector("td");
        return firstCell && firstCell.textContent.trim() === targetText;
      });
      if (matched) {
        targetEl = matched;
        break;
      }
    }
  } else if (kind === "api" && targetText) {
    // 优先在对应章节下的代码块中定位包含该方法名的行或代码块
    let cur = headingEl ? headingEl.nextElementSibling : root.firstElementChild;
    while (cur && (!headingEl || !/^H[1-2]$/.test(cur.tagName))) {
      if (cur.textContent && cur.textContent.includes(targetText)) {
        const codeLines = Array.from(cur.querySelectorAll("pre, code, span")).filter(
          (node) =>
            node.childElementCount === 0 &&
            node.textContent &&
            node.textContent.trim() === targetText
        );
        targetEl = codeLines[0] || cur;
        break;
      }
      cur = cur.nextElementSibling;
    }
  }

  if (!targetEl) {
    targetEl = headingEl;
  }

  if (targetEl) {
    targetEl.scrollIntoView({ behavior: "smooth", block: "center" });
    flashHighlight(targetEl);
    return true;
  }
  return false;
}

if (typeof window !== "undefined" && !window.__tablexDocsSearchBound) {
  window.__tablexDocsSearchBound = true;
  addons.getChannel().on(DOCS_SEARCH_JUMP_EVENT, (payload) => {
    if (!payload) return;
    let attempts = 0;
    const tryJump = () => {
      if (locateAndScrollToTarget(payload) || attempts >= 8) return;
      attempts += 1;
      setTimeout(tryJump, 120);
    };
    tryJump();
  });
}

/** 全局参数：表格类组件需要足够的渲染高度 */
export const parameters = {
  layout: "fullscreen",
  docs: {
    toc: {
      title: "目录",
      headingSelector: "h2, h3",
    },
  },
  options: {
    storySort: {
      includeNames: true,
      order: [
        "开始",
        ["简介", "属性", "API方法"],
        "基础用法",
        "行选择",
        "编辑",
        "更多用法",
        "自定义组件",
        "拖动表格",
        ["属性", "*"],
        "配置记忆",
        "实时预览",
        "性能测试场",
        ["*", "编辑性能"],
      ],
    },
  },
};

/** 让 demo 组件在可视区域内可伸缩，方便观察虚拟滚动 */
export const decorators = [
  (Story) => (
    <div
      style={{
        height: "100vh",
        display: "flex",
        flexDirection: "column",
        padding: "8px 12px",
        boxSizing: "border-box",
      }}
    >
      <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
        <Story />
      </div>
    </div>
  ),
];
