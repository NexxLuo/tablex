import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { createPortal } from "react-dom";
import { useStorybookApi } from "storybook/manager-api";

export const DOCS_SEARCH_JUMP_EVENT = "TABLEX_DOCS_SEARCH_JUMP";

const KIND_META = {
  prop: { label: "属性", bg: "#e6f7ff", color: "#096dd9", border: "#91d5ff" },
  api: { label: "API", bg: "#f6ffed", color: "#389e0d", border: "#b7eb8f" },
  section: { label: "章节", bg: "#f9f0ff", color: "#531dab", border: "#d3adf7" },
};

const FILTERS = [
  { key: "all", label: "全部" },
  { key: "prop", label: "属性" },
  { key: "api", label: "API" },
  { key: "section", label: "章节" },
];

function scoreItem(item, tokens) {
  const titleL = (item.title || "").toLowerCase();
  const sectionL = (item.section || "").toLowerCase();
  const pageL = (item.pageTitle || "").toLowerCase();
  const typeL = (item.type || "").toLowerCase();
  const excerptL = (item.excerpt || "").toLowerCase();
  const combined = `${titleL} ${sectionL} ${pageL} ${typeL} ${excerptL}`;

  let score = 0;
  for (const token of tokens) {
    if (!combined.includes(token)) return 0;
    if (titleL === token) score += 120;
    else if (titleL.startsWith(token)) score += 80;
    else if (titleL.includes(token)) score += 50;
    else if (excerptL.includes(token)) score += 25;
    else if (typeL.includes(token)) score += 15;
    else score += 10;
  }

  // 同分情况下优先展示属性和 API
  if (item.kind === "prop") score += 2;
  else if (item.kind === "api") score += 1;
  return score;
}

function HighlightText({ text, tokens }) {
  if (!text || !tokens.length) return text || null;
  const escaped = tokens
    .filter(Boolean)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!escaped.length) return text;

  const regex = new RegExp(`(${escaped.join("|")})`, "gi");
  const parts = String(text).split(regex);
  return parts.map((part, idx) =>
    idx % 2 === 1 ? (
      <mark
        key={idx}
        style={{
          background: "#ffe58f",
          color: "#262626",
          padding: "0 2px",
          borderRadius: 2,
        }}
      >
        {part}
      </mark>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

export function DocsSearchTool() {
  const api = useStorybookApi();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [filterKind, setFilterKind] = useState("all");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const inputRef = useRef(null);
  const listRef = useRef(null);

  const loadIndex = useCallback(() => {
    setLoading(true);
    fetch(`./docs-search-index.json?_t=${Date.now()}`)
      .then((res) => (res.ok ? res.json() : { items: [] }))
      .then((data) => {
        setItems(Array.isArray(data.items) ? data.items : []);
      })
      .catch(() => {
        setItems([]);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const openModal = useCallback(() => {
    setOpen(true);
    loadIndex();
  }, [loadIndex]);

  const closeModal = useCallback(() => {
    setOpen(false);
  }, []);

  // 全局快捷键：Cmd+Shift+K / Ctrl+Shift+K
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => {
          const next = !prev;
          if (next) loadIndex();
          return next;
        });
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [loadIndex]);

  useEffect(() => {
    if (open) {
      const t = setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 20);
      return () => clearTimeout(t);
    }
  }, [open]);

  const tokens = useMemo(
    () =>
      query
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean),
    [query]
  );

  const results = useMemo(() => {
    const filtered = filterKind === "all" ? items : items.filter((it) => it.kind === filterKind);
    if (!tokens.length) {
      // 未输入关键字时优先展示各章节 + 常用前几项
      const sections = filtered.filter((it) => it.kind === "section");
      return (sections.length > 0 ? sections : filtered).slice(0, 30);
    }
    return filtered
      .map((item) => ({ item, score: scoreItem(item, tokens) }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 50)
      .map((entry) => entry.item);
  }, [items, filterKind, tokens]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, filterKind, open]);

  useEffect(() => {
    if (!open || !listRef.current) return;
    const activeEl = listRef.current.querySelector(`[data-search-idx="${activeIndex}"]`);
    if (activeEl) {
      activeEl.scrollIntoView({ block: "nearest" });
    }
  }, [activeIndex, open]);

  const jumpToItem = useCallback(
    (item) => {
      if (!item) return;
      setOpen(false);

      const payload = {
        storyId: item.storyId,
        anchor: item.anchor,
        targetText: item.title,
        kind: item.kind,
      };

      const currentData = api.getCurrentStoryData?.();
      const samePage = currentData && currentData.id === item.storyId;

      if (!samePage) {
        api.selectStory(item.storyId);
        // 等待目标文档渲染完成后再触发滚动和高亮
        let done = false;
        const trigger = () => {
          if (done) return;
          done = true;
          api.off?.("docsRendered", onRendered);
          setTimeout(() => api.emit(DOCS_SEARCH_JUMP_EVENT, payload), 120);
        };
        const onRendered = () => trigger();
        api.on?.("docsRendered", onRendered);
        setTimeout(trigger, 600);
      } else {
        setTimeout(() => api.emit(DOCS_SEARCH_JUMP_EVENT, payload), 40);
      }
    },
    [api]
  );

  const onInputKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (results.length ? (prev + 1) % results.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) =>
        results.length ? (prev - 1 + results.length) % results.length : 0
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (results[activeIndex]) {
        jumpToItem(results[activeIndex]);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      closeModal();
    }
  };

  const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/i.test(navigator.platform);
  const shortcutHint = isMac ? "⌘⇧K" : "Ctrl+Shift+K";

  const modalNode =
    open && typeof document !== "undefined"
      ? createPortal(
          <div
            data-testid="docs-search-backdrop"
            onClick={closeModal}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 99999,
              background: "rgba(15, 23, 42, 0.45)",
              display: "flex",
              alignItems: "flex-start",
              justifyContent: "center",
              paddingTop: "7vh",
              fontFamily:
                '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
            }}
          >
            <div
              data-testid="docs-search-modal"
              onClick={(e) => e.stopPropagation()}
              style={{
                width: "min(840px, calc(100vw - 48px))",
                maxHeight: "82vh",
                background: "#ffffff",
                borderRadius: 12,
                boxShadow: "0 20px 50px rgba(0, 0, 0, 0.22)",
                display: "flex",
                flexDirection: "column",
                overflow: "hidden",
                border: "1px solid #e5e7eb",
              }}
            >
              {/* 顶部输入框 */}
              <div
                style={{
                  padding: "14px 20px",
                  borderBottom: "1px solid #f0f0f0",
                }}
              >
                <div
                  data-testid="docs-search-input-box"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    padding: "10px 14px",
                    gap: 10,
                    borderRadius: 8,
                    border: "1px solid #e2e8f0",
                    background: "#f8fafc",
                    transition:
                      "border-color 0.18s ease, background-color 0.18s ease, box-shadow 0.18s ease",
                  }}
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 16 16"
                    fill="none"
                    style={{
                      color: "#8c8c8c",
                      flexShrink: 0,
                      transition: "color 0.18s ease",
                    }}
                  >
                    <path
                      d="M7.25 12.5a5.25 5.25 0 1 0 0-10.5 5.25 5.25 0 0 0 0 10.5ZM14 14l-3-3"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </svg>
                  <input
                    ref={inputRef}
                    data-testid="docs-search-input"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={onInputKeyDown}
                    placeholder="搜索文档正文、属性名（如 rowHeight / onEditSave）、API 方法或描述..."
                    style={{
                      flex: 1,
                      border: "none",
                      outline: "none",
                      fontSize: 15,
                      color: "#1f2937",
                      background: "transparent",
                    }}
                  />
                  {query && (
                    <button
                      type="button"
                      data-testid="docs-search-clear"
                      onClick={() => {
                        setQuery("");
                        inputRef.current?.focus();
                      }}
                      style={{
                        border: "none",
                        background: "#e5e7eb",
                        color: "#4b5563",
                        borderRadius: 4,
                        padding: "2px 7px",
                        fontSize: 12,
                        cursor: "pointer",
                        transition: "background-color 0.15s ease, color 0.15s ease",
                      }}
                    >
                      清空
                    </button>
                  )}
                  <span
                    style={{
                      fontSize: 11,
                      color: "#9ca3af",
                      border: "1px solid #e5e7eb",
                      background: "#ffffff",
                      borderRadius: 4,
                      padding: "2px 6px",
                    }}
                  >
                    ESC
                  </span>
                </div>
              </div>

              {/* 分类筛选 */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "10px 20px",
                  background: "#fafafa",
                  borderBottom: "1px solid #f0f0f0",
                  gap: 8,
                }}
              >
                <div style={{ display: "flex", gap: 6 }}>
                  {FILTERS.map((f) => {
                    const active = filterKind === f.key;
                    return (
                      <button
                        key={f.key}
                        type="button"
                        onClick={() => setFilterKind(f.key)}
                        style={{
                          border: active ? "1px solid #1890ff" : "1px solid #e5e7eb",
                          background: active ? "#e6f7ff" : "#ffffff",
                          color: active ? "#096dd9" : "#595959",
                          borderRadius: 12,
                          padding: "2px 10px",
                          fontSize: 12,
                          cursor: "pointer",
                          fontWeight: active ? 600 : 400,
                        }}
                      >
                        {f.label}
                      </button>
                    );
                  })}
                </div>
                <span style={{ fontSize: 12, color: "#8c8c8c" }}>
                  {loading
                    ? "正在加载索引..."
                    : tokens.length
                    ? `共命中 ${results.length} 条`
                    : `共索引 ${items.length} 条文档条目`}
                </span>
              </div>

              {/* 结果列表 */}
              <div
                ref={listRef}
                data-testid="docs-search-results"
                style={{
                  flex: 1,
                  overflowY: "auto",
                  padding: "8px",
                }}
              >
                {results.length === 0 ? (
                  <div
                    style={{
                      padding: "36px 16px",
                      textAlign: "center",
                      color: "#8c8c8c",
                      fontSize: 13,
                    }}
                  >
                    未找到与「{query}」匹配的文档内容
                  </div>
                ) : (
                  results.map((item, idx) => {
                    const isActive = idx === activeIndex;
                    const badge = KIND_META[item.kind] || KIND_META.section;
                    const breadcrumb =
                      item.kind === "section"
                        ? item.pageTitle
                        : `${item.pageTitle} · ${item.section}`;

                    return (
                      <div
                        key={item.id}
                        data-search-idx={idx}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => jumpToItem(item)}
                        style={{
                          padding: "11px 14px",
                          borderRadius: 6,
                          cursor: "pointer",
                          background: isActive ? "#f0f7ff" : "transparent",
                          border: isActive ? "1px solid #bae7ff" : "1px solid transparent",
                          marginBottom: 4,
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 8,
                            marginBottom: 4,
                          }}
                        >
                          <span
                            style={{
                              fontSize: 12,
                              padding: "1px 7px",
                              borderRadius: 4,
                              background: badge.bg,
                              color: badge.color,
                              border: `1px solid ${badge.border}`,
                              flexShrink: 0,
                              fontWeight: 500,
                            }}
                          >
                            {badge.label}
                          </span>
                          <span
                            style={{
                              fontSize: 15,
                              fontWeight: 600,
                              color: "#1f2937",
                              fontFamily:
                                item.kind === "section" ? "inherit" : "ui-monospace, monospace",
                            }}
                          >
                            <HighlightText text={item.title} tokens={tokens} />
                          </span>
                          <span
                            style={{
                              marginLeft: "auto",
                              fontSize: 12,
                              color: "#8c8c8c",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {breadcrumb}
                          </span>
                        </div>

                        {item.excerpt && (
                          <div
                            style={{
                              fontSize: 13,
                              color: "#595959",
                              lineHeight: 1.55,
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              display: "-webkit-box",
                              WebkitLineClamp: 2,
                              WebkitBoxOrient: "vertical",
                            }}
                          >
                            <HighlightText text={item.excerpt} tokens={tokens} />
                          </div>
                        )}

                        {item.kind === "prop" && item.type && (
                          <div
                            style={{
                              marginTop: 4,
                              fontSize: 12,
                              color: "#6b7280",
                              fontFamily: "ui-monospace, monospace",
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                            }}
                          >
                            类型：<HighlightText text={item.type} tokens={tokens} />
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* 底部快捷键提示 */}
              <div
                style={{
                  padding: "8px 16px",
                  borderTop: "1px solid #f0f0f0",
                  background: "#fafafa",
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: 11,
                  color: "#8c8c8c",
                }}
              >
                <span>↑ ↓ 选择 · Enter 跳转定位 · 支持空格分词搜索</span>
                <span>快捷键：{shortcutHint}</span>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <button
        type="button"
        data-testid="docs-search-trigger"
        onClick={openModal}
        title={`全文搜索文档内容 (${shortcutHint})`}
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
          minWidth: 320,
          height: 30,
          padding: "0 12px",
          margin: "0 6px",
          borderRadius: 6,
          border: "1px solid rgba(0, 0, 0, 0.14)",
          background: "#f8fafc",
          color: "#475569",
          fontSize: 13,
          cursor: "pointer",
          lineHeight: 1,
          transition:
            "border-color 0.18s ease, background-color 0.18s ease, color 0.18s ease, box-shadow 0.18s ease",
        }}
      >
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
            <path
              d="M7.25 12.5a5.25 5.25 0 1 0 0-10.5 5.25 5.25 0 0 0 0 10.5ZM14 14l-3-3"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
          <span>搜索文档内容...</span>
        </span>
        <kbd
          style={{
            fontSize: 11,
            padding: "2px 5px",
            borderRadius: 3,
            background: "#ffffff",
            border: "1px solid #d1d5db",
            color: "#64748b",
            fontFamily: "inherit",
          }}
        >
          {shortcutHint}
        </kbd>
      </button>
      {modalNode}
    </>
  );
}
