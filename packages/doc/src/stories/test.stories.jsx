import React from "react";
import demo1 from "../../docs/Examples/Test/demo1.jsx";
import demo2 from "../../docs/Examples/Test/demo2.jsx";

export default {
  title: "测试示例",
};

export const Demo1 = {
  name: "示例1",
  render: (args) => React.createElement(demo1, args),
};

export const Demo2 = {
  name: "示例2",
  render: (args) => React.createElement(demo2, args),
};
