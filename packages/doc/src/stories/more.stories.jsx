/* 由 dumi demo 批量生成的 stories —— 源文件: docs/Examples/Other，分组与标题继承自 dumi 文档 */
import React from "react";
import { fn } from "storybook/test";

import demo1 from "../../docs/Examples/Other/demo1.jsx";
import demo2 from "../../docs/Examples/Other/demo2.jsx";
import demo3 from "../../docs/Examples/Other/demo3.jsx";
import demo4 from "../../docs/Examples/Other/demo4.jsx";
import demo5 from "../../docs/Examples/Other/demo5.jsx";
import demo6 from "../../docs/Examples/Other/demo6.jsx";
import demo7 from "../../docs/Examples/Other/demo7.jsx";
import demo8 from "../../docs/Examples/Other/demo8.jsx";
import demo9 from "../../docs/Examples/Other/demo9.jsx";
import demo10 from "../../docs/Examples/Other/demo10.jsx";
import demo11 from "../../docs/Examples/Other/demo11.jsx";
import demo12 from "../../docs/Examples/Other/demo12.jsx";
import demo13 from "../../docs/Examples/Other/demo13.jsx";

const expandEventArgTypes = {
  onExpandedRowsChange: {
    control: false,
    description: "展开行键集合变化时触发",
    table: { category: "Events" },
  },
  onExpand: {
    control: false,
    description: "点击展开图标时触发，参数包含展开状态和行数据",
    table: { category: "Events" },
  },
};

const createExpandEventArgs = () => ({
  onExpandedRowsChange: fn(),
  onExpand: fn(),
});

export default {
  title: "更多用法",
};

export const Demo1 = {
  name: "异步加载子级",
  args: {
    loadChildrenData: fn(),
    ...createExpandEventArgs(),
  },
  argTypes: {
    loadChildrenData: {
      control: false,
      description: "异步加载子级数据时触发，原示例返回子级数据 Promise",
      table: { category: "Events" },
    },
    ...expandEventArgTypes,
  },
  render: (args) => React.createElement(demo1, args),
};

export const Demo2 = {
  name: "自定义展开行渲染",
  args: {
    expandRowHeight: 100,
    ...createExpandEventArgs(),
  },
  argTypes: {
    expandRowHeight: {
      control: "number",
      description: "展开行的高度，单位为像素",
    },
    ...expandEventArgTypes,
  },
  render: (args) => React.createElement(demo2, args),
};

export const Demo3 = {
  name: "数据汇总",
  render: () => React.createElement(demo3),
};

export const Demo4 = {
  name: "固定数据行",
  render: () => React.createElement(demo4),
};

export const Demo5 = {
  name: "行、列合并",
  render: () => React.createElement(demo5),
};

export const Demo6 = {
  name: "按列分组&分组汇总",
  render: () => React.createElement(demo6),
};

export const Demo7 = {
  name: "通过合并列实现数据分组样式",
  render: () => React.createElement(demo7),
};

export const Demo8 = {
  name: "右键菜单",
  render: () => React.createElement(demo8),
};

export const Demo9 = {
  name: "动态控制列属性",
  render: () => React.createElement(demo9),
};

export const Demo10 = {
  name: "表头行、列合并",
  render: () => React.createElement(demo10),
};

export const Demo11 = {
  name: "自动行高，行高度随内容撑高",
  args: {
    autoRowHeight: true,
  },
  argTypes: {
    autoRowHeight: {
      control: "boolean",
      description: "是否根据单元格内容自动计算行高",
    },
  },
  render: (args) => React.createElement(demo11, args),
};

export const Demo12 = {
  name: "自动行高，自定义展开行",
  args: {
    autoRowHeight: true,
    ...createExpandEventArgs(),
  },
  argTypes: {
    autoRowHeight: {
      control: "boolean",
      description: "是否根据单元格及展开行内容自动计算行高",
    },
    ...expandEventArgTypes,
  },
  render: (args) => React.createElement(demo12, args),
};

export const Demo13 = {
  name: "嵌套子表格",
  render: () => React.createElement(demo13),
};

