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
import demo15 from "../../docs/Examples/Other/demo15.jsx";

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
  args: {
    selectMode: "multiple",
    orderNumber: true,
    summaryTitle: "合计:",
    summaryCol1Type: "min",
    summaryCol2Type: "max",
    summaryCol3Type: "sum",
    summaryCol4Type: "avg",
    onSelectChange: fn(),
  },
  argTypes: {
    selectMode: {
      control: "select",
      options: ["multiple", "single", "none"],
      description: "行选择模式",
    },
    orderNumber: {
      control: "boolean",
      description: "是否显示序号列",
    },
    summaryTitle: {
      control: "text",
      description: "summary.title.text：汇总行标题文本",
    },
    summaryCol1Type: {
      control: "select",
      options: ["min", "max", "sum", "avg"],
      description: "column-1 的汇总计算方式",
    },
    summaryCol2Type: {
      control: "select",
      options: ["min", "max", "sum", "avg"],
      description: "column-2 的汇总计算方式",
    },
    summaryCol3Type: {
      control: "select",
      options: ["min", "max", "sum", "avg"],
      description: "column-3 的汇总计算方式",
    },
    summaryCol4Type: {
      control: "select",
      options: ["min", "max", "sum", "avg"],
      description: "column-4 的汇总计算方式",
    },
    onSelectChange: {
      control: false,
      description: "选中行变化时触发",
      table: { category: "Events" },
    },
  },
  render: (args) => React.createElement(demo3, args),
};

export const Demo4 = {
  name: "固定数据行",
  args: {
    selectMode: "single",
    orderNumber: false,
    frozenRowHeight: 40,
    frozenTopCount: 2,
    frozenBottomCount: 2,
    onSelectChange: fn(),
  },
  argTypes: {
    selectMode: {
      control: "select",
      options: ["single", "multiple", "none"],
      description: "行选择模式",
    },
    orderNumber: {
      control: "boolean",
      description: "是否显示序号列",
    },
    frozenRowHeight: {
      control: { type: "number", min: 24, max: 100, step: 2 },
      description: "frozenRender.rowHeight：固定数据行的行高（px）",
    },
    frozenTopCount: {
      control: { type: "number", min: 0, max: 5, step: 1 },
      description: "frozenRender.top：顶部固定行数",
    },
    frozenBottomCount: {
      control: { type: "number", min: 0, max: 5, step: 1 },
      description: "frozenRender.bottom：底部固定行数",
    },
    onSelectChange: {
      control: false,
      description: "选中行变化时触发",
      table: { category: "Events" },
    },
  },
  render: (args) => React.createElement(demo4, args),
};

export const Demo5 = {
  name: "行、列合并",
  args: {
    virtual: true,
    selectMode: "multiple",
    orderNumber: true,
    rowSpanCount: 15,
    colSpanCount: 2,
    onSelectChange: fn(),
  },
  argTypes: {
    virtual: {
      control: "boolean",
      description: "是否启用虚拟滚动",
    },
    selectMode: {
      control: "select",
      options: ["multiple", "single", "none"],
      description: "行选择模式",
    },
    orderNumber: {
      control: "boolean",
      description: "是否显示序号列",
    },
    rowSpanCount: {
      control: { type: "number", min: 1, max: 30, step: 1 },
      description: "第 7 行 nick-1 列的纵向合并行数（rowSpan）",
    },
    colSpanCount: {
      control: { type: "number", min: 1, max: 3, step: 1 },
      description: "第 2 行 nick-1 列的横向合并列数（colSpan）",
    },
    onSelectChange: {
      control: false,
      description: "选中行变化时触发",
      table: { category: "Events" },
    },
  },
  render: (args) => React.createElement(demo5, args),
};

export const Demo6 = {
  name: "按列分组&分组汇总",
  args: {
    editable: true,
    loading: false,
    selectMode: "multiple",
    groupedColumnKey: ["column-1"],
    showSummary: true,
    onEditSave: fn(),
    onSelectChange: fn(),
    ...createExpandEventArgs(),
  },
  argTypes: {
    editable: {
      control: "boolean",
      description: "是否启用编辑功能",
    },
    loading: {
      control: "boolean",
      description: "是否显示加载状态",
    },
    selectMode: {
      control: "select",
      options: ["multiple", "single", "none"],
      description: "行选择模式",
    },
    groupedColumnKey: {
      control: "object",
      description: "按哪些列 dataIndex 进行分组（例如 ['column-1'] 或 []）",
    },
    showSummary: {
      control: "boolean",
      description: "是否显示分组汇总信息（groupedColumnSummary）",
    },
    onEditSave: {
      control: false,
      description: "保存编辑时触发",
      table: { category: "Events" },
    },
    onSelectChange: {
      control: false,
      description: "选中行变化时触发",
      table: { category: "Events" },
    },
    ...expandEventArgTypes,
  },
  render: (args) => React.createElement(demo6, args),
};

export const Demo7 = {
  name: "通过合并列实现数据分组样式",
  args: {
    indentSize: 20,
    expandOnRowClick: false,
    orderNumber: true,
    selectMode: "multiple",
    onSelectChange: fn(),
    ...createExpandEventArgs(),
  },
  argTypes: {
    indentSize: {
      control: { type: "number", min: 0, max: 60, step: 2 },
      description: "树形子级每层缩进宽度（px）",
    },
    expandOnRowClick: {
      control: "boolean",
      description: "是否允许点击整行展开或收起子级",
    },
    orderNumber: {
      control: "boolean",
      description: "是否显示自定义多级序号列",
    },
    selectMode: {
      control: "select",
      options: ["multiple", "single", "none"],
      description: "行选择模式",
    },
    onSelectChange: {
      control: false,
      description: "选中行变化时触发",
      table: { category: "Events" },
    },
    ...expandEventArgTypes,
  },
  render: (args) => React.createElement(demo7, args),
};

export const Demo8 = {
  name: "右键菜单",
  args: {
    orderNumber: true,
    hoverable: true,
    selectMode: "multiple",
    onMenuClick: fn(),
    onSelectChange: fn(),
  },
  argTypes: {
    orderNumber: {
      control: "boolean",
      description: "是否显示序号列",
    },
    hoverable: {
      control: "boolean",
      description: "是否显示鼠标悬停行样式",
    },
    selectMode: {
      control: "select",
      options: ["multiple", "single", "none"],
      description: "行选择模式",
    },
    onMenuClick: {
      control: false,
      description: "点击右键菜单项时触发，参数为菜单项 key 和对应行数据",
      table: { category: "Events" },
    },
    onSelectChange: {
      control: false,
      description: "选中行变化时触发",
      table: { category: "Events" },
    },
  },
  render: (args) => React.createElement(demo8, args),
};

export const Demo9 = {
  name: "动态控制列属性",
  args: {
    hideIdColumn: false,
    column1Width: 100,
    column2Fixed: "none",
    orderNumber: true,
    selectMode: "multiple",
    onSelectChange: fn(),
  },
  argTypes: {
    hideIdColumn: {
      control: "boolean",
      description: "动态隐藏/显示 id 列（column.hidden）",
    },
    column1Width: {
      control: { type: "number", min: 60, max: 320, step: 10 },
      description: "动态控制 column-1 列宽（px）",
    },
    column2Fixed: {
      control: "select",
      options: ["none", "left", "right"],
      description: "动态控制 column-2 列固定方向",
    },
    orderNumber: {
      control: "boolean",
      description: "是否显示序号列",
    },
    selectMode: {
      control: "select",
      options: ["multiple", "single", "none"],
      description: "行选择模式",
    },
    onSelectChange: {
      control: false,
      description: "选中行变化时触发",
      table: { category: "Events" },
    },
  },
  render: (args) => React.createElement(demo9, args),
};

export const Demo10 = {
  name: "表头行、列合并",
  args: {
    orderNumber: true,
    bordered: true,
    headerRowHeight: 40,
    col5RowSpan: 2,
    col6ColSpan: 2,
    sortable: false,
    onSort: fn(),
  },
  argTypes: {
    orderNumber: {
      control: "boolean",
      description: "是否显示序号列",
    },
    bordered: {
      control: "boolean",
      description: "是否显示表格边框",
    },
    headerRowHeight: {
      control: { type: "number", min: 24, max: 80, step: 2 },
      description: "表头单行高度（px）",
    },
    col5RowSpan: {
      control: { type: "number", min: 1, max: 3, step: 1 },
      description: "column-5 表头的纵向合并行数（rowSpan）",
    },
    col6ColSpan: {
      control: { type: "number", min: 1, max: 2, step: 1 },
      description: "column-6-1 表头的横向合并列数（colSpan）",
    },
    sortable: {
      control: "boolean",
      description: "是否允许点击列标题排序",
    },
    onSort: {
      control: false,
      description: "排序变化时触发",
      table: { category: "Events" },
    },
  },
  render: (args) => React.createElement(demo10, args),
};

export const Demo11 = {
  name: "自动行高，行高度随内容撑高",
  args: {
    autoRowHeight: true,
    autoHeight: false,
  },
  argTypes: {
    autoRowHeight: {
      control: "boolean",
      description: "是否根据单元格内容自动计算行高",
    },
    autoHeight: {
      control: "boolean",
      description: "是否自动高度，为 true 时表格高度随内容自适应且内部不出现纵向滚动条",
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
  args: {
    expandRowHeight: 200,
    autoRowHeight: false,
    orderNumber: true,
    expandOnRowClick: false,
    selectMode: "multiple",
    onSelectChange: fn(),
    ...createExpandEventArgs(),
  },
  argTypes: {
    expandRowHeight: {
      control: { type: "number", min: 80, max: 400, step: 10 },
      description: "展开的子表格区域高度（px）",
    },
    autoRowHeight: {
      control: "boolean",
      description: "是否自动计算行高",
    },
    orderNumber: {
      control: "boolean",
      description: "是否显示序号列",
    },
    expandOnRowClick: {
      control: "boolean",
      description: "是否允许点击整行展开或收起子表格",
    },
    selectMode: {
      control: "select",
      options: ["multiple", "single", "none"],
      description: "行选择模式",
    },
    onSelectChange: {
      control: false,
      description: "选中行变化时触发",
      table: { category: "Events" },
    },
    ...expandEventArgTypes,
  },
  render: (args) => React.createElement(demo13, args),
};

export const Demo15 = {
  name: "API方法（scrollToRow等）",
  args: {
    align: "center",
    selectMode: "multiple",
    orderNumber: true,
    onSelectChange: fn(),
    ...createExpandEventArgs(),
  },
  argTypes: {
    align: {
      control: "select",
      options: ["auto", "start", "center", "end"],
      description: "scrollToRow / scrollToItem 滚动对齐方式",
    },
    selectMode: {
      control: "select",
      options: ["multiple", "single", "none"],
      description: "行选择模式",
    },
    orderNumber: {
      control: "boolean",
      description: "是否显示序号列",
    },
    onSelectChange: {
      control: false,
      description: "选中行变化时触发",
      table: { category: "Events" },
    },
    ...expandEventArgTypes,
  },
  render: (args) => React.createElement(demo15, args),
};

