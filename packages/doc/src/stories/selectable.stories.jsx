/* 由 dumi demo 批量生成的 stories —— 源文件: docs/Examples/Selectable，分组与标题继承自 dumi 文档 */
import React from "react";
import { fn } from "storybook/test";

import demo1 from "../../docs/Examples/Selectable/demo1.jsx";
import demo2 from "../../docs/Examples/Selectable/demo2.jsx";
import demo3 from "../../docs/Examples/Selectable/demo3.jsx";
import demo4 from "../../docs/Examples/Selectable/demo4.jsx";
import demo5 from "../../docs/Examples/Selectable/demo5.jsx";
import demo6 from "../../docs/Examples/Selectable/demo6.jsx";
import demo7 from "../../docs/Examples/Selectable/demo7.jsx";
import demo8 from "../../docs/Examples/Selectable/demo8.jsx";

export default {
  title: "行选择",
};

export const Demo1 = {
  name: "无选择",
  args: {
    type: "none",
    orderNumber: false,
    onSelectChange: fn(),
    onSelect: fn(),
    onCheck: fn(),
    onChange: fn(),
  },
  argTypes: {
    type: {
      control: "select",
      options: ["none", "radio", "checkbox"],
      description: "rowSelection.type：选择框类型，none 表示不启用行选择。",
    },
    orderNumber: {
      control: "boolean",
      description: "是否显示序号列。",
    },
    onSelectChange: {
      control: false,
      description: "选中行变化时触发，参数为选中键、选中行、触发行键及附加信息。",
      table: { category: "Events" },
    },
    onSelect: {
      control: false,
      description: "选中单行时触发，参数为当前行、选中状态、已选行及半选信息。",
      table: { category: "Events" },
    },
    onCheck: {
      control: false,
      description: "复选状态变化时触发，参数为当前行、勾选状态、已勾选行及半选信息。",
      table: { category: "Events" },
    },
    onChange: {
      control: false,
      description: "勾选结果变化时触发，参数为勾选键、勾选行及半选信息。",
      table: { category: "Events" },
    },
  },
  render: (args) => React.createElement(demo1, args),
};

export const Demo2 = {
  name: "单选模式（默认）",
  args: {
    selectType: "single",
    showCheckbox: false,
    checkOnSelect: true,
    selectOnCheck: true,
    onSelectChange: fn(),
    onSelect: fn(),
    onCheck: fn(),
    onChange: fn(),
  },
  argTypes: {
    selectType: {
      control: "select",
      options: ["single", "multiple", "none"],
    },
    showCheckbox: { control: "boolean" },
    checkOnSelect: { control: "boolean" },
    selectOnCheck: { control: "boolean" },
    onSelectChange: {
      control: false,
      description: "选中行变化时触发，参数为选中键、选中行、触发行键及附加信息。",
      table: { category: "Events" },
    },
    onSelect: {
      control: false,
      description: "选中单行时触发，参数为当前行、选中状态、已选行及半选信息。",
      table: { category: "Events" },
    },
    onCheck: {
      control: false,
      description: "复选状态变化时触发，参数为当前行、勾选状态、已勾选行及半选信息。",
      table: { category: "Events" },
    },
    onChange: {
      control: false,
      description: "勾选结果变化时触发，参数为勾选键、勾选行及半选信息。",
      table: { category: "Events" },
    },
  },
  render: (args) => React.createElement(demo2, args),
};

export const Demo3 = {
  name: "多选模式",
  args: {
    selectType: "multiple",
    showCheckbox: true,
    checkOnSelect: true,
    selectOnCheck: true,
    onSelectChange: fn(),
    onSelect: fn(),
    onCheck: fn(),
    onChange: fn(),
  },
  argTypes: {
    selectType: {
      control: "select",
      options: ["single", "multiple", "none"],
    },
    showCheckbox: { control: "boolean" },
    checkOnSelect: { control: "boolean" },
    selectOnCheck: { control: "boolean" },
    onSelectChange: {
      control: false,
      description: "选中行变化时触发，参数为选中键、选中行、触发行键及附加信息。",
      table: { category: "Events" },
    },
    onSelect: {
      control: false,
      description: "选中单行时触发，参数为当前行、选中状态、已选行及半选信息。",
      table: { category: "Events" },
    },
    onCheck: {
      control: false,
      description: "复选状态变化时触发，参数为当前行、勾选状态、已勾选行及半选信息。",
      table: { category: "Events" },
    },
    onChange: {
      control: false,
      description: "勾选结果变化时触发，参数为勾选键、勾选行及半选信息。",
      table: { category: "Events" },
    },
  },
  render: (args) => React.createElement(demo3, args),
};

export const Demo4 = {
  name: "复选框多选模式&行单选",
  args: {
    selectType: "single",
    showCheckbox: true,
    checkOnSelect: true,
    selectOnCheck: true,
    onSelectChange: fn(),
    onSelect: fn(),
    onCheck: fn(),
    onChange: fn(),
  },
  argTypes: {
    selectType: {
      control: "select",
      options: ["single", "multiple", "none"],
    },
    showCheckbox: { control: "boolean" },
    checkOnSelect: { control: "boolean" },
    selectOnCheck: { control: "boolean" },
    onSelectChange: {
      control: false,
      description: "选中行变化时触发，参数为选中键、选中行、触发行键及附加信息。",
      table: { category: "Events" },
    },
    onSelect: {
      control: false,
      description: "选中单行时触发，参数为当前行、选中状态、已选行及半选信息。",
      table: { category: "Events" },
    },
    onCheck: {
      control: false,
      description: "复选状态变化时触发，参数为当前行、勾选状态、已勾选行及半选信息。",
      table: { category: "Events" },
    },
    onChange: {
      control: false,
      description: "勾选结果变化时触发，参数为勾选键、勾选行及半选信息。",
      table: { category: "Events" },
    },
  },
  render: (args) => React.createElement(demo4, args),
};

export const Demo5 = {
  name: "禁止部分行选中",
  args: {
    disabledCheckedKeys: [
      "Row0-Col0",
      "Row1-Col0",
      "Row2-Col0",
      "Row3-Col0",
      "Row4-Col0",
    ],
    onSelectChange: fn(),
    onCheck: fn(),
    onChange: fn(),
  },
  argTypes: {
    disabledCheckedKeys: { control: "object" },
    onSelectChange: {
      control: false,
      description: "选中行变化时触发，参数为选中键、选中行、触发行键及附加信息。",
      table: { category: "Events" },
    },
    onCheck: {
      control: false,
      description: "复选状态变化时触发，参数为当前行、勾选状态、已勾选行及半选信息。",
      table: { category: "Events" },
    },
    onChange: {
      control: false,
      description: "勾选结果变化时触发，参数为勾选键、勾选行及半选信息。",
      table: { category: "Events" },
    },
  },
  render: (args) => React.createElement(demo5, args),
};

export const Demo6 = {
  name: "树形数据多选，级联控制半选、选中状态",
  args: {
    checkStrictly: true,
    onSelectChange: fn(),
  },
  argTypes: {
    checkStrictly: { control: "boolean" },
    onSelectChange: {
      control: false,
      description: "选中行变化时触发，记录参数后保留原有控制台输出。",
      table: { category: "Events" },
    },
  },
  render: (args) => React.createElement(demo6, args),
};

export const Demo7 = {
  name: "自定义多选框列",
  args: {
    onChange: fn(),
  },
  argTypes: {
    onChange: {
      control: false,
      description: "自定义复选框列表头状态变化时触发，参数为传递给表格的勾选状态。",
      table: { category: "Events" },
    },
  },
  render: (args) => React.createElement(demo7, args),
};

export const Demo8 = {
  name: "快捷选中数据，shift&拖拽",
  args: {
    areaSelectEnabled: true,
    checkStrictly: true,
    onSelectChange: fn(),
    onSelect: fn(),
    onCheck: fn(),
    onChange: fn(),
  },
  argTypes: {
    areaSelectEnabled: { control: "boolean" },
    checkStrictly: { control: "boolean" },
    onSelectChange: {
      control: false,
      description: "选中行变化时触发，参数为选中键、选中行、触发行键及附加信息。",
      table: { category: "Events" },
    },
    onSelect: {
      control: false,
      description: "选中单行时触发，参数为当前行、选中状态、已选行及半选信息。",
      table: { category: "Events" },
    },
    onCheck: {
      control: false,
      description: "复选状态变化时触发，参数为当前行、勾选状态、已勾选行及半选信息。",
      table: { category: "Events" },
    },
    onChange: {
      control: false,
      description: "勾选结果变化时触发，参数为勾选键、勾选行及半选信息。",
      table: { category: "Events" },
    },
  },
  render: (args) => React.createElement(demo8, args),
};

