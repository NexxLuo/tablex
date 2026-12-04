import React from "react";
import { addons, types } from "storybook/manager-api";
import { DocsSearchTool } from "./DocsSearchTool";

addons.setConfig({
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

addons.register("tablex/docs-search", () => {
  addons.add("tablex/docs-search/tool", {
    type: types.TOOL,
    title: "文档全文搜索",
    match: ({ viewMode }) => viewMode === "story" || viewMode === "docs",
    render: () => React.createElement(DocsSearchTool),
  });
});
