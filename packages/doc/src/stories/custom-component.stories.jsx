/* 由 dumi demo 批量生成的 stories —— 源文件: docs/Examples/Other，分组与标题继承自 dumi 文档 */
import React from "react";
import { fn } from "storybook/test";

import demo14 from "../../docs/Examples/Other/demo14.jsx";

export default {
  title: "自定义组件",
};

export const Demo14 = {
  name: "使用 react-sortable-hoc 实现行拖动",
  args: {
    distance: 10,
    onSortEnd: fn(),
  },
  argTypes: {
    distance: {
      control: { type: "number", min: 0, max: 50, step: 1 },
      description: "触发拖动前需要移动的距离（像素）",
    },
    onSortEnd: {
      control: false,
      description: "排序完成时触发，参数包含 oldIndex 和 newIndex",
      table: { category: "Events" },
    },
  },
  render: (args) => React.createElement(demo14, args),
};

