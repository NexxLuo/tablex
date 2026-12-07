/* 由 dumi demo 批量生成的 stories —— 源文件: docs/Examples/Basic，分组与标题继承自 dumi 文档 */
import React from "react";
import { fn } from "storybook/test";

import demo1 from "../../docs/Examples/Basic/demo1.jsx";
import demo2 from "../../docs/Examples/Basic/demo2.jsx";
import demo3 from "../../docs/Examples/Basic/demo3.jsx";
import demo4 from "../../docs/Examples/Basic/demo4.jsx";
import demo5 from "../../docs/Examples/Basic/demo5.jsx";
import demo6 from "../../docs/Examples/Basic/demo6.jsx";
import demo7 from "../../docs/Examples/Basic/demo7.jsx";
import demo8 from "../../docs/Examples/Basic/demo8.jsx";
import demo9 from "../../docs/Examples/Basic/demo9.jsx";
import demo10 from "../../docs/Examples/Basic/demo10.jsx";
import demo11 from "../../docs/Examples/Basic/demo11.jsx";
import demo12 from "../../docs/Examples/Basic/demo12.jsx";
import demo13 from "../../docs/Examples/Basic/demo13.jsx";

export default {
  title: "基础用法",
};

export const Demo1 = {
  name: "简单用例",
  args: {
    rowHeight: 40,
    loading: false,
    bordered: true,
    striped: true,
    hoverable: true,
    sortable: true,
    virtual: true,
    onSort: fn(),
    onColumnConfigChange: fn(),
  },
  argTypes: {
    rowHeight: {
      control: { type: "number", min: 24, max: 120, step: 1 },
      description: "数据行高，单位为像素。",
      table: { category: "表格属性" },
    },
    loading: {
      control: { type: "boolean" },
      description: "是否显示数据加载状态。",
      table: { category: "表格属性" },
    },
    bordered: {
      control: { type: "boolean" },
      description: "是否显示表格边框。",
      table: { category: "表格属性" },
    },
    striped: {
      control: { type: "boolean" },
      description: "是否显示奇偶行间隔底色。",
      table: { category: "表格属性" },
    },
    hoverable: {
      control: { type: "boolean" },
      description: "是否显示鼠标悬停行样式。",
      table: { category: "表格属性" },
    },
    sortable: {
      control: { type: "boolean" },
      description: "是否允许点击列标题排序。",
      table: { category: "表格属性" },
    },
    virtual: {
      control: { type: "boolean" },
      description: "是否启用虚拟滚动。",
      table: { category: "表格属性" },
    },
    onSort: {
      control: false,
      description: "排序变化事件，参数为排序列配置和表格数据。",
      table: { category: "事件" },
    },
    onColumnConfigChange: {
      control: false,
      description: "列配置变化事件，参数为列标识和变更配置。",
      table: { category: "事件" },
    },
  },
  render: (args) => React.createElement(demo1, args),
};

export const Demo2 = {
  name: "添加序号",
  args: { orderNumber: true },
  argTypes: {
    orderNumber: {
      control: { type: "boolean" },
      description: "是否显示序号列。",
      table: { category: "表格属性" },
    },
  },
  render: (args) => React.createElement(demo2, args),
};

export const Demo3 = {
  name: "自定义序号列",
  render: () => React.createElement(demo3),
};

export const Demo4 = {
  name: "行高设置",
  args: { rowHeight: "preset" },
  argTypes: {
    rowHeight: {
      control: {
        type: "select",
        options: ["preset", 30, 40, 80],
        labels: {
          preset: "原始奇偶行高（80 / 30）",
          30: "固定 30",
          40: "固定 40",
          80: "固定 80",
        },
      },
      description: "选择固定行高或示例原始的奇偶行高函数预设。",
      table: { category: "表格属性" },
    },
  },
  render: (args) => React.createElement(demo4, args),
};

export const Demo5 = {
  name: "分页",
  args: {
    showSizeChanger: true,
    showQuickJumper: false,
    showRefresh: false,
    onSelectChange: fn(),
    onPageChange: fn(),
    onRefresh: fn(),
  },
  argTypes: {
    showSizeChanger: {
      control: { type: "boolean" },
      description: "pagination.showSizeChanger：是否显示每页条数切换器。",
      table: { category: "分页属性" },
    },
    showQuickJumper: {
      control: { type: "boolean" },
      description: "pagination.showQuickJumper：是否显示快速跳页输入框。",
      table: { category: "分页属性" },
    },
    showRefresh: {
      control: { type: "boolean" },
      description: "是否显示分页刷新按钮。",
      table: { category: "分页属性" },
    },
    onSelectChange: {
      control: false,
      description: "选择变化事件，记录选中键、选中行及当前行信息。",
      table: { category: "事件" },
    },
    onPageChange: {
      control: false,
      description: "pagination.onPageChange：页码或每页条数变化事件。",
      table: { category: "事件" },
    },
    onRefresh: {
      control: false,
      description: "pagination.onRefresh：分页刷新事件，参数为当前页码和每页条数。",
      table: { category: "事件" },
    },
  },
  render: (args) => React.createElement(demo5, args),
};

export const Demo6 = {
  name: "自定义表头标题",
  render: () => React.createElement(demo6),
};

export const Demo7 = {
  name: "多表头",
  render: () => React.createElement(demo7),
};

export const Demo8 = {
  name: "多表头设置表头高度",
  args: { headerRowHeight: [30, 50, 70] },
  argTypes: {
    headerRowHeight: {
      control: { type: "object" },
      description: "表头行高，支持数字或按表头层级排列的数字数组。",
      table: { category: "表格属性" },
    },
  },
  render: (args) => React.createElement(demo8, args),
};

export const Demo9 = {
  name: "隐藏表头",
  args: { showHeader: false },
  argTypes: {
    showHeader: {
      control: { type: "boolean" },
      description: "是否显示表头。",
      table: { category: "表格属性" },
    },
  },
  render: (args) => React.createElement(demo9, args),
};

export const Demo10 = {
  name: "行边框、行 hover、奇偶行样式",
  args: { bordered: false, striped: false, hoverable: false },
  argTypes: {
    bordered: {
      control: { type: "boolean" },
      description: "是否显示表格边框。",
      table: { category: "表格属性" },
    },
    striped: {
      control: { type: "boolean" },
      description: "是否显示奇偶行间隔底色。",
      table: { category: "表格属性" },
    },
    hoverable: {
      control: { type: "boolean" },
      description: "是否显示鼠标悬停行样式。",
      table: { category: "表格属性" },
    },
  },
  render: (args) => React.createElement(demo10, args),
};

export const Demo11 = {
  name: "树形数据",
  args: {
    onExpandedRowsChange: fn(),
    onExpand: fn(),
  },
  argTypes: {
    onExpandedRowsChange: {
      control: false,
      description: "展开行键集合变化事件，参数为当前展开的键数组。",
      table: { category: "事件" },
    },
    onExpand: {
      control: false,
      description: "单行展开或收起事件，参数为展开状态和当前行数据。",
      table: { category: "事件" },
    },
  },
  render: (args) => React.createElement(demo11, args),
};

export const Demo12 = {
  name: "树样式",
  args: {
    indentSize: 30,
    showHeader: false,
    bordered: false,
    striped: false,
    hoverable: false,
  },
  argTypes: {
    indentSize: {
      control: { type: "number", min: 0, max: 80, step: 1 },
      description: "树形数据每层缩进距离，单位为像素。",
      table: { category: "表格属性" },
    },
    showHeader: {
      control: { type: "boolean" },
      description: "是否显示表头。",
      table: { category: "表格属性" },
    },
    bordered: {
      control: { type: "boolean" },
      description: "是否显示表格边框。",
      table: { category: "表格属性" },
    },
    striped: {
      control: { type: "boolean" },
      description: "是否显示奇偶行间隔底色。",
      table: { category: "表格属性" },
    },
    hoverable: {
      control: { type: "boolean" },
      description: "是否显示鼠标悬停行样式。",
      table: { category: "表格属性" },
    },
  },
  render: (args) => React.createElement(demo12, args),
};

export const Demo13 = {
  name: "根据行数据条数自动高度",
  args: { autoHeight: true },
  argTypes: {
    autoHeight: {
      control: { type: "boolean" },
      description: "是否根据行数据条数自动计算表格高度。",
      table: { category: "表格属性" },
    },
  },
  render: (args) => React.createElement(demo13, args),
};

