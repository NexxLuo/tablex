/* 由 dumi demo 批量生成的 stories —— 源文件: docs/Examples/Draggable，分组与标题继承自 dumi 文档 */
import React from "react";
import { fn } from "storybook/test";

import demo1 from "../../docs/Examples/Draggable/demo1.tsx";
import demo2 from "../../docs/Examples/Draggable/demo2.tsx";
import demo3 from "../../docs/Examples/Draggable/demo3.tsx";
import demo4 from "../../docs/Examples/Draggable/demo4.tsx";
import demo5 from "../../docs/Examples/Draggable/demo5.tsx";
import demo6 from "../../docs/Examples/Draggable/demo6.tsx";
import demo7 from "../../docs/Examples/Draggable/demo7.tsx";

const dragEventArgTypes = {
  onDragBegin: {
    control: false,
    description: "拖动开始时触发",
    table: { category: "Events" },
  },
  onDragEnd: {
    control: false,
    description: "拖动结束时触发",
    table: { category: "Events" },
  },
  onDrop: {
    control: false,
    description: "拖动元素放置时触发",
    table: { category: "Events" },
  },
  onDragComplete: {
    control: false,
    description: "拖动放置完成并更新数据后触发",
    table: { category: "Events" },
  },
};

const createDragEventArgs = () => ({
  onDragBegin: fn(),
  onDragEnd: fn(),
  onDrop: fn(),
  onDragComplete: fn(),
});

export default {
  title: "拖动表格",
};

export const Demo1 = {
  name: "仅拖动排序",
  args: {
    allowDragLevel: false,
    ...createDragEventArgs(),
  },
  argTypes: {
    allowDragLevel: {
      control: "boolean",
      description: "是否允许拖动到其他行内部以改变层级",
    },
    ...dragEventArgTypes,
  },
  render: (args) => React.createElement(demo1, args),
};

export const Demo2 = {
  name: "可改变层级",
  args: {
    allowDragLevel: true,
    ...createDragEventArgs(),
  },
  argTypes: {
    allowDragLevel: {
      control: "boolean",
      description: "是否允许拖动到其他行内部以改变层级",
    },
    ...dragEventArgTypes,
  },
  render: (args) => React.createElement(demo2, args),
};

export const Demo3 = {
  name: "拖拽元素",
  args: {
    useDragHandle: true,
    allowDragLevel: true,
    ...createDragEventArgs(),
  },
  argTypes: {
    useDragHandle: {
      control: "boolean",
      description: "是否使用独立的拖动按钮列",
    },
    allowDragLevel: {
      control: "boolean",
      description: "是否允许拖动到其他行内部以改变层级",
    },
    ...dragEventArgTypes,
  },
  render: (args) => React.createElement(demo3, args),
};

export const Demo4 = {
  name: "自定义拖拽元素",
  args: {
    useDragHandle: true,
    allowDragLevel: true,
    dragHandleText: "D",
    ...createDragEventArgs(),
  },
  argTypes: {
    useDragHandle: {
      control: "boolean",
      description: "是否使用独立的拖动按钮列",
    },
    allowDragLevel: {
      control: "boolean",
      description: "是否允许拖动到其他行内部以改变层级",
    },
    dragHandleText: {
      control: "text",
      description: "dragHandleRender 自定义渲染的拖动把手内容",
    },
    ...dragEventArgTypes,
  },
  render: (args) => React.createElement(demo4, args),
};

export const Demo5 = {
  name: "拖拽元素选择器",
  args: {
    dragHandleSelector: ".customDragHandle",
    ...createDragEventArgs(),
  },
  argTypes: {
    dragHandleSelector: {
      control: "text",
      description: "当前行内拖动把手元素的 CSS 选择器",
    },
    ...dragEventArgTypes,
  },
  render: (args) => React.createElement(demo5, args),
};

export const Demo6 = {
  name: "使用 tableRef",
  args: {
    scrollTargetIndex: 15,
    allowDragLevel: true,
    useDragHandle: false,
    onScrollToItem: fn(),
    ...createDragEventArgs(),
  },
  argTypes: {
    scrollTargetIndex: {
      control: { type: "number", min: 0, max: 19, step: 1 },
      description: "点击 scroll to 按钮时滚动定位的目标行索引",
    },
    allowDragLevel: {
      control: "boolean",
      description: "是否允许拖动到其他行内部以改变层级",
    },
    useDragHandle: {
      control: "boolean",
      description: "是否使用独立的拖动按钮列",
    },
    onScrollToItem: {
      control: false,
      description: "点击 scroll to 按钮调用 tableRef.scrollToItem 时触发，参数为目标行索引",
      table: { category: "Events" },
    },
    ...dragEventArgTypes,
  },
  render: (args) => React.createElement(demo6, args),
};

export const Demo7 = {
  name: "结合表格编辑",
  args: {
    useDragHandle: true,
    onEditSave: fn(),
    ...createDragEventArgs(),
  },
  argTypes: {
    useDragHandle: {
      control: "boolean",
      description: "是否使用独立的拖动按钮列",
    },
    onEditSave: {
      control: false,
      description: "编辑保存时触发，参数包含变更行、新数据和编辑类型",
      table: { category: "Events" },
    },
    ...dragEventArgTypes,
  },
  render: (args) => React.createElement(demo7, args),
};

