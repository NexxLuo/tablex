/* 由 dumi demo 批量生成的 stories —— 源文件: docs/Examples/Editable，分组与标题继承自 dumi 文档 */
import React from "react";
import { fn } from "storybook/test";

import demo1 from "../../docs/Examples/Editable/demo1.jsx";
import demo2 from "../../docs/Examples/Editable/demo2.jsx";
import demo3 from "../../docs/Examples/Editable/demo3.jsx";
import demo4 from "../../docs/Examples/Editable/demo4.jsx";
import demo5 from "../../docs/Examples/Editable/demo5.jsx";
import demo6 from "../../docs/Examples/Editable/demo6.jsx";
import demo7 from "../../docs/Examples/Editable/demo7.jsx";
import demo8 from "../../docs/Examples/Editable/demo8.jsx";
import demo9 from "../../docs/Examples/Editable/demo9.jsx";

export default {
  title: "编辑",
};

export const Demo1 = {
  name: "基本编辑及验证",
  args: {
    keyboardNavigation: true,
    alwaysValidate: true,
    hiddenToolsWhenEditting: ["delete"],
    checkStrictly: false,
    editTools: ["edit", "add", "delete"],
    validateTrigger: "onChange",
    onEditSave: fn(),
  },
  argTypes: {
    keyboardNavigation: { control: "boolean" },
    alwaysValidate: { control: "boolean" },
    hiddenToolsWhenEditting: { control: "object" },
    checkStrictly: { control: "boolean" },
    editTools: { control: "object" },
    validateTrigger: {
      control: "select",
      options: ["onChange", "onBlur", "onSave"],
    },
    onEditSave: {
      control: false,
      description: "保存编辑时触发，参数为变更行、最新数据和编辑类型；此示例会返回拒绝的 Promise。",
      table: { category: "Events" },
    },
  },
  render: (args) => React.createElement(demo1, args),
};

export const Demo2 = {
  name: "编辑器无边框",
  args: {
    editorNoBorder: true,
    editAll: true,
    validateTrigger: "onChange",
    onEditSave: fn(),
  },
  argTypes: {
    editorNoBorder: { control: "boolean" },
    editAll: { control: "boolean" },
    validateTrigger: {
      control: "select",
      options: ["onChange", "onBlur", "onSave"],
    },
    onEditSave: {
      control: false,
      description: "保存编辑时触发，记录参数后更新表格数据。",
      table: { category: "Events" },
    },
  },
  render: (args) => React.createElement(demo2, args),
};

export const Demo3 = {
  name: "只读模式",
  args: {
    readOnly: true,
    onEditSave: fn(),
  },
  argTypes: {
    readOnly: { control: "boolean" },
    onEditSave: {
      control: false,
      description: "保存编辑时触发，记录参数后更新表格数据。",
      table: { category: "Events" },
    },
  },
  render: (args) => React.createElement(demo3, args),
};

export const Demo4 = {
  name: "数据联动",
  args: {
    editable: true,
    defaultAddCount: 1,
    isAppend: true,
    alwaysValidate: true,
    validateTrigger: "onChange",
    onEditSave: fn(),
    onComplete: fn(),
    onCancel: fn(),
  },
  argTypes: {
    editable: {
      control: "boolean",
      description: "是否启用表格编辑功能。",
    },
    defaultAddCount: {
      control: { type: "number", min: 1, max: 10, step: 1 },
      description: "点击新增按钮时默认追加的行数。",
    },
    isAppend: {
      control: "boolean",
      description: "新增行时是否追加到表格末尾。",
    },
    alwaysValidate: {
      control: "boolean",
      description: "是否始终执行校验。",
    },
    validateTrigger: {
      control: "select",
      options: ["onChange", "onBlur", "onSave"],
      description: "触发单元格校验的时机。",
    },
    onEditSave: {
      control: false,
      description: "保存编辑时触发，记录变更行、最新数据和编辑类型。",
      table: { category: "Events" },
    },
    onComplete: {
      control: false,
      description: "点击「完成」按钮调用 completeEdit 时触发。",
      table: { category: "Events" },
    },
    onCancel: {
      control: false,
      description: "取消编辑时触发。",
      table: { category: "Events" },
    },
  },
  render: (args) => React.createElement(demo4, args),
};

export const Demo5 = {
  name: "新增多行",
  args: {
    defaultAddCount: 5,
    onEditSave: fn(),
    onCancel: fn(),
  },
  argTypes: {
    defaultAddCount: { control: "number" },
    onEditSave: {
      control: false,
      description: "保存编辑时触发，记录参数后更新表格数据。",
      table: { category: "Events" },
    },
    onCancel: {
      control: false,
      description: "取消编辑时触发。",
      table: { category: "Events" },
    },
  },
  render: (args) => React.createElement(demo5, args),
};

export const Demo6 = {
  name: "新增数据时忽略空数据行",
  args: {
    ignoreEmptyRow: true,
    onEditSave: fn(),
  },
  argTypes: {
    ignoreEmptyRow: { control: "boolean" },
    onEditSave: {
      control: false,
      description: "保存编辑时触发，记录参数后更新表格数据。",
      table: { category: "Events" },
    },
  },
  render: (args) => React.createElement(demo6, args),
};

export const Demo7 = {
  name: "自定义工具栏",
  args: {
    defaultAddCount: 1,
    editToolsConfig: {
      position: "top",
      editText: "自定义编辑按钮及图标",
      editIcon: "message",
    },
    onEditSave: fn(),
  },
  argTypes: {
    defaultAddCount: { control: "number" },
    editToolsConfig: { control: "object" },
    onEditSave: {
      control: false,
      description: "保存编辑时触发，记录参数后更新表格数据。",
      table: { category: "Events" },
    },
  },
  render: (args) => React.createElement(demo7, args),
};

export const Demo8 = {
  name: "自定义编辑",
  args: {
    validateTrigger: "onChange",
    selectOnRowClick: false,
    checkStrictly: false,
    onComplete: fn(),
    onEditSave: fn(),
  },
  argTypes: {
    validateTrigger: {
      control: "select",
      options: ["onChange", "onBlur", "onSave"],
    },
    selectOnRowClick: { control: "boolean" },
    checkStrictly: { control: "boolean" },
    onComplete: {
      control: false,
      description: "完成编辑时触发，参数为修改后的数据。",
      table: { category: "Events" },
    },
    onEditSave: {
      control: false,
      description: "保存编辑时触发，记录变更行、最新数据和编辑类型。",
      table: { category: "Events" },
    },
  },
  render: (args) => React.createElement(demo8, args),
};

export const Demo9 = {
  name: "大数据量树形数据编辑",
  args: {
    editable: true,
    selectMode: "multiple",
    checkStrictly: false,
    validateTrigger: "onChange",
    isAppend: true,
    onEditSave: fn(),
    onSelectChange: fn(),
    onExpand: fn(),
    onExpandedRowsChange: fn(),
    onMenuClick: fn(),
  },
  argTypes: {
    editable: {
      control: "boolean",
      description: "是否启用表格编辑功能。",
    },
    selectMode: {
      control: "select",
      options: ["multiple", "single", "none"],
      description: "行选择模式。",
    },
    checkStrictly: {
      control: "boolean",
      description: "树形选择时父子节点是否级联勾选。",
    },
    validateTrigger: {
      control: "select",
      options: ["onChange", "onBlur", "onSave"],
      description: "触发单元格校验的时机。",
    },
    isAppend: {
      control: "boolean",
      description: "新增行时是否追加到表格末尾。",
    },
    onEditSave: {
      control: false,
      description: "保存编辑时触发，参数为变更行、最新数据和编辑类型。",
      table: { category: "Events" },
    },
    onSelectChange: {
      control: false,
      description: "选中行变化时触发，参数为选中键、选中行及触发行信息。",
      table: { category: "Events" },
    },
    onExpand: {
      control: false,
      description: "单行展开或收起时触发，参数为展开状态和当前行数据。",
      table: { category: "Events" },
    },
    onExpandedRowsChange: {
      control: false,
      description: "展开行键集合变化时触发，参数为当前展开的键数组。",
      table: { category: "Events" },
    },
    onMenuClick: {
      control: false,
      description: "点击右键菜单项时触发，参数为菜单项 key 和对应行数据。",
      table: { category: "Events" },
    },
  },
  render: (args) => React.createElement(demo9, args),
};

