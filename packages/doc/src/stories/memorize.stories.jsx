/* 配置记忆示例 */
import React from "react";
import demo from "../../docs/Examples/Memorize/index.tsx";

export default {
  title: "配置记忆",
  tags: ["no-panel"],
};

export const Memorize = {
  name: "配置记忆",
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
          表格属性配置、自动记忆
        </div>
        <div style={{ fontSize: 13, color: "#595959", lineHeight: 1.6 }}>
          点击左下角按钮、列头菜单，可对表格属性进行配置，如：列宽、列固定、显示/隐藏、列顺序。配置完成后将会自动保存数据，下次预览此表格将会保持当前的状态呈现。
        </div>
      </div>
      <div style={{ flex: 1, minHeight: 0 }}>
        {React.createElement(demo)}
      </div>
    </div>
  ),
};
