import React from "react";
import { addons, types } from "storybook/manager-api";
import { create } from "storybook/theming";
import { DocsSearchTool } from "./DocsSearchTool";

const DEFAULT_STORY_ID = "开始--简介";

const tablexTheme = create({
  base: "light",
  brandTitle: "Tablex",
  brandUrl: "./",
  brandImage: "./tablex-logo.svg",
  brandTarget: "_self",
  colorPrimary: "#1677ff",
  colorSecondary: "#1677ff",
});

addons.setConfig({
  theme: tablexTheme,
  layoutCustomisations: {
    showPanel(state, defaultValue) {
      const entry = state.index?.[state.storyId];
      if (entry?.tags?.includes("no-panel")) {
        return false;
      }
      return defaultValue;
    },
  },
});

addons.register("tablex/default-story", (api) => {
  const hasExplicitPath = () => {
    if (typeof window === "undefined") return true;
    const params = new URLSearchParams(window.location.search);
    const p = params.get("path");
    return Boolean(p && p !== "/");
  };

  if (hasExplicitPath()) return;

  let navigated = false;
  const ensureDefaultStory = () => {
    if (navigated || hasExplicitPath()) return;
    const urlState = api.getUrlState();
    if (urlState?.storyId || (urlState?.path && urlState.path !== "/")) {
      navigated = true;
      return;
    }
    const entry = api.getData(DEFAULT_STORY_ID);
    if (entry) {
      navigated = true;
      api.selectStory(DEFAULT_STORY_ID);
    }
  };

  api.on("setIndex", ensureDefaultStory);

  // 静态构建站点下 index.json 可能在回调注册前已完成加载，轮询兜底直至命中默认页
  let tries = 0;
  const timer = setInterval(() => {
    tries += 1;
    ensureDefaultStory();
    if (navigated || tries >= 50) {
      clearInterval(timer);
    }
  }, 100);
});

addons.register("tablex/docs-search", () => {
  addons.add("tablex/docs-search/tool", {
    type: types.TOOL,
    title: "文档全文搜索",
    match: ({ viewMode }) => viewMode === "story" || viewMode === "docs",
    render: () => React.createElement(DocsSearchTool),
  });
});
