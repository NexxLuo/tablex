/* 基于 react-live 的源码实时预览；性能测试场见 playground.stories.jsx */
import React from "react";
import Playground from "../../docs/Playground";

const codeStyle = {
  padding: "1px 5px",
  margin: "0 2px",
  fontSize: 12,
  background: "#f0f0f0",
  border: "1px solid #e0e0e0",
  borderRadius: 3,
  fontFamily: "monospace",
};

export default {
  title: "实时预览",
  component: Playground,
  tags: ["no-panel"],
};

export const LivePlayground = {
  name: "实时预览",
  render: () => (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0, height: "100%" }}>
      <div
        style={{
          marginBottom: 12,
          padding: "10px 14px",
          background: "#fafafa",
          border: "1px solid #e8e8e8",
          borderLeft: "4px solid #1890ff",
          borderRadius: 2,
          flexShrink: 0,
        }}
      >
        <div style={{ fontSize: 15, fontWeight: 600, color: "#262626", marginBottom: 4 }}>
          实时预览
        </div>
        <div style={{ fontSize: 13, color: "#595959", lineHeight: 1.6 }}>
          编辑源代码，实时预览渲染结果。源代码中可直接使用
          <code style={codeStyle}>Table</code>、<code style={codeStyle}>DraggableTable</code> 以及
          <code style={codeStyle}>antd</code> 中的所有组件。
        </div>
      </div>
      <div style={{ flex: 1, minHeight: 0 }}>
        <Playground />
      </div>
    </div>
  ),
};
