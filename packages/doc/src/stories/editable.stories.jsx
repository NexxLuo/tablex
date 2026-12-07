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
  render: () => React.createElement(demo4),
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
  render: () => React.createElement(demo9),
};

