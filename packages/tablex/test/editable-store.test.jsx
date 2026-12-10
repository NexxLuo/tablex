import React from "react";
import { flushSync } from "react-dom";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, fireEvent, waitFor, cleanup } from "@testing-library/react";
import Table from "../src/index.js";
import { hasKeyInArray } from "../../react-base-datagrid/src/signal.js";

afterEach(cleanup);

describe("EditStore 三模式契约与回归测试", () => {
  it("模式 1（shouldClone 内置工具栏）：绝不污染冻结原始 props.data，二次编辑取消同样可回滚", async () => {
    const actions = {};
    const frozenData = Object.freeze([
      Object.freeze({ id: "r1", name: "初始1", extra: "orig" }),
      Object.freeze({ id: "r2", name: "初始2", extra: "orig2" })
    ]);

    const columns = [
      { key: "id", dataIndex: "id", title: "ID", width: 100 },
      {
        key: "name",
        dataIndex: "name",
        title: "名称",
        width: 150,
        editor: (value, row, index, onChange) => (
          <input
            data-testid={`input-${row.id}`}
            value={value == null ? "" : value}
            onChange={e => {
              // 同时测试不规范直接写 row.extra 与规范 onChange
              row.extra = "mutated-" + e.target.value;
              onChange({ name: e.target.value });
            }}
          />
        )
      }
    ];

    const { getByTestId, container } = render(
      <Table
        rowKey="id"
        editable={true}
        editTools={["edit", "add", "delete"]}
        actions={actions}
        data={frozenData}
        columns={columns}
        __testHeight={300}
      />
    );

    // 第一次编辑 → 修改 → 取消：原始 frozenData 零改动，页面恢复"初始1"
    actions.edit();
    const input1 = await waitFor(() => getByTestId("input-r1"));
    fireEvent.change(input1, { target: { value: "改1" } });
    await waitFor(() => expect(input1.value).toBe("改1"));
    expect(frozenData[0].name).toBe("初始1");
    expect(frozenData[0].extra).toBe("orig");

    actions.cancelEdit();
    await waitFor(() => {
      expect(container.querySelector('[data-rowindex="0"]').textContent).toContain("初始1");
    });
    expect(frozenData[0].name).toBe("初始1");

    // 再次编辑 → 修改 → 保存（不换 props.data）→ 二次编辑 → 修改 → 取消：应回滚到"已保存"而非残留"二次改"
    actions.edit();
    const input2 = await waitFor(() => getByTestId("input-r1"));
    fireEvent.change(input2, { target: { value: "已保存" } });
    await waitFor(() => expect(input2.value).toBe("已保存"));
    await actions.saveEdit();
    await waitFor(() => {
      expect(container.querySelector('[data-rowindex="0"]').textContent).toContain("已保存");
    });
    // 原始 props.data 始终未变
    expect(frozenData[0].name).toBe("初始1");
    expect(frozenData[0].extra).toBe("orig");

    // 二次编辑再取消
    actions.edit();
    const input3 = await waitFor(() => getByTestId("input-r1"));
    fireEvent.change(input3, { target: { value: "二次未保存" } });
    await waitFor(() => expect(input3.value).toBe("二次未保存"));
    actions.cancelEdit();
    await waitFor(() => {
      expect(container.querySelector('[data-rowindex="0"]').textContent).toContain("已保存");
    });
    expect(actions.getData()[0].name).toBe("已保存");
    expect(actions.getData()[0].extra).toBe("mutated-已保存");
  });

  it("模式 2（非受控直连 editAll）：editor 中 row.xxx = yyy 与 onChange 均直接反映到外部 dataSource", async () => {
    const dataSource = [
      { id: "r1", name: "旧名", directFlag: "" },
      { id: "r2", name: "行2", directFlag: "" }
    ];

    const columns = [
      { key: "id", dataIndex: "id", title: "ID", width: 100 },
      {
        key: "name",
        dataIndex: "name",
        title: "名称",
        width: 150,
        editor: (value, row, index, onChange) => (
          <input
            data-testid={`direct-input-${row.id}`}
            value={value == null ? "" : value}
            onChange={e => {
              // 模拟外部系统直接改 row 属性
              row.directFlag = "FLAG_" + e.target.value;
              onChange({ name: e.target.value });
            }}
          />
        )
      }
    ];

    const { getByTestId } = render(
      <Table
        rowKey="id"
        editable={true}
        editAll={true}
        data={dataSource}
        columns={columns}
        __testHeight={300}
      />
    );

    const input = await waitFor(() => getByTestId("direct-input-r1"));
    fireEvent.change(input, { target: { value: "直改值" } });
    await waitFor(() => expect(input.value).toBe("直改值"));

    // 外部未点击保存，直接读取传入的 dataSource 即拿到最新值
    expect(dataSource[0].name).toBe("直改值");
    expect(dataSource[0].directFlag).toBe("FLAG_直改值");
    expect(dataSource[1].name).toBe("行2");
  });

  it("模式 3（dataControled=true）：写时按行浅拷贝，绝不修改冻结原始 props.data；取消可回滚，外部推新行自动清草稿", async () => {
    const actions = {};
    const onEditSave = vi.fn();
    const initialData = Object.freeze([
      Object.freeze({ id: "r1", name: "受控1" }),
      Object.freeze({ id: "r2", name: "受控2" })
    ]);

    const columns = [
      { key: "id", dataIndex: "id", title: "ID", width: 100 },
      {
        key: "name",
        dataIndex: "name",
        title: "名称",
        width: 150,
        validator: value => ({
          valid: !!value,
          message: "必填"
        }),
        editor: (value, row, index, onChange) => (
          <input
            data-testid={`ctrl-input-${row.id}`}
            value={value == null ? "" : value}
            onChange={e => onChange({ name: e.target.value })}
          />
        )
      }
    ];

    const { getByTestId, rerender } = render(
      <Table
        rowKey="id"
        editable={true}
        editAll={true}
        dataControled={true}
        alwaysValidate={true}
        actions={actions}
        data={initialData}
        onEditSave={onEditSave}
        columns={columns}
        __testHeight={300}
      />
    );

    const input = await waitFor(() => getByTestId("ctrl-input-r1"));
    fireEvent.change(input, { target: { value: "草稿值" } });
    await waitFor(() => expect(input.value).toBe("草稿值"));

    // 冻结的原始 props.data 绝不被修改（若原地修改会直接抛 TypeError）
    expect(initialData[0].name).toBe("受控1");

    // 校验与 getDataState 均能读到草稿值
    expect(await actions.validateAll()).toBe(true);
    const state1 = actions.getDataState();
    expect(state1.changed).toHaveLength(1);
    expect(state1.changed[0].name).toBe("草稿值");
    expect(state1.data[0].name).toBe("草稿值");
    expect(initialData[0].name).toBe("受控1");

    // 外部通过 props.data 推送 r1 新引用时，旧草稿自动失效并展示外部新值
    const updatedFromParent = Object.freeze([
      Object.freeze({ id: "r1", name: "外部联动新值" }),
      initialData[1]
    ]);
    rerender(
      <Table
        rowKey="id"
        editable={true}
        editAll={true}
        dataControled={true}
        alwaysValidate={true}
        actions={actions}
        data={updatedFromParent}
        onEditSave={onEditSave}
        columns={columns}
        __testHeight={300}
      />
    );
    await waitFor(() => expect(getByTestId("ctrl-input-r1").value).toBe("外部联动新值"));

    // 再次编辑并走 saveEdit，onEditSave 收到不可变合成新数据，updatedFromParent 仍未变
    fireEvent.change(getByTestId("ctrl-input-r1"), { target: { value: "最终受控保存" } });
    await waitFor(() => expect(getByTestId("ctrl-input-r1").value).toBe("最终受控保存"));
    await actions.saveEdit();
    expect(onEditSave).toHaveBeenCalledTimes(1);
    expect(onEditSave.mock.calls[0][1][0].name).toBe("最终受控保存");
    expect(updatedFromParent[0].name).toBe("外部联动新值");
  });

  it("兼容历史内部调用：外部传入旧 record 引用调用 validateAsync([oldRecord]) 仍校验最新值", async () => {
    const tableRef = React.createRef();
    const initialData = Object.freeze([
      Object.freeze({ id: "r1", name: "" })
    ]);
    const oldRecordRef = initialData[0];

    const columns = [
      { key: "id", dataIndex: "id", title: "ID", width: 100 },
      {
        key: "name",
        dataIndex: "name",
        title: "名称",
        width: 150,
        validator: value => ({
          valid: value !== undefined && value !== null && value !== "",
          message: "必填"
        }),
        editor: (value, row, index, onChange) => (
          <input
            data-testid="legacy-input"
            value={value == null ? "" : value}
            onChange={e => onChange({ name: e.target.value })}
          />
        )
      }
    ];

    const { getByTestId } = render(
      <Table
        ref={tableRef}
        rowKey="id"
        editable={true}
        editAll={true}
        dataControled={true}
        data={initialData}
        columns={columns}
        __testHeight={300}
      />
    );

    const input = await waitFor(() => getByTestId("legacy-input"));
    expect(await tableRef.current.validateAsync([oldRecordRef])).toBe(false);

    fireEvent.change(input, { target: { value: "已填" } });
    await waitFor(() => expect(input.value).toBe("已填"));

    // 即使传入的仍是编辑前保存的 oldRecordRef（其 .name 仍为 ""），validateAsync 仍应校验最新草稿值
    expect(oldRecordRef.name).toBe("");
    expect(await tableRef.current.validateAsync([oldRecordRef])).toBe(true);
  });

  it("性能不退化：2000 行 perfCache 开启时输入单格，仅重渲染本行，绝不触发其他行重渲染", async () => {
    const data = Array.from({ length: 2000 }, (_, i) => ({
      id: "row-" + i,
      name: "名称-" + i,
      remark: "备注-" + i
    }));

    const renderCounts = {
      row0Name: 0,
      row1Name: 0,
      row2Name: 0
    };

    const columns = [
      { key: "id", dataIndex: "id", title: "ID", width: 100 },
      {
        key: "name",
        dataIndex: "name",
        title: "名称",
        width: 150,
        editor: (value, row, index, onChange) => {
          if (row.id === "row-0") renderCounts.row0Name++;
          if (row.id === "row-1") renderCounts.row1Name++;
          if (row.id === "row-2") renderCounts.row2Name++;
          return (
            <input
              data-testid={`perf-name-${row.id}`}
              value={value == null ? "" : value}
              onChange={e => onChange({ name: e.target.value })}
            />
          );
        }
      },
      {
        key: "remark",
        dataIndex: "remark",
        title: "备注",
        width: 150,
        editor: (value, row, index, onChange) => (
          <input
            data-testid={`perf-remark-${row.id}`}
            value={value == null ? "" : value}
            onChange={e => onChange({ remark: e.target.value })}
          />
        )
      }
    ];

    const { getByTestId } = render(
      <Table
        rowKey="id"
        editable={true}
        editAll={true}
        perfCache={true}
        data={data}
        columns={columns}
        __testHeight={400}
      />
    );

    const input = await waitFor(() => getByTestId("perf-name-row-0"));
    const beforeRow0Name = renderCounts.row0Name;
    const beforeRow1Name = renderCounts.row1Name;
    const beforeRow2Name = renderCounts.row2Name;

    // 连续输入 5 次，仅 row-0 重渲染，其余行（row-1、row-2 等）渲染次数均保持不变
    for (let i = 1; i <= 5; i++) {
      fireEvent.change(input, { target: { value: "新值" + i } });
    }
    await waitFor(() => expect(input.value).toBe("新值5"));

    expect(renderCounts.row0Name).toBeGreaterThan(beforeRow0Name);
    expect(renderCounts.row1Name).toBe(beforeRow1Name);
    expect(renderCounts.row2Name).toBe(beforeRow2Name);
  });

  it("同行跨列条件渲染（ListSet 场景）：修改属性类型列后，属性名列 editor 立即在 Select 与 Input 间切换，且只读计算列自动刷新", async () => {
    const actions = {};
    const columns = [
      {
        key: "type",
        dataIndex: "type",
        title: "属性类型",
        width: 140,
        editor: (value, row, index, onChange) => (
          <select
            data-testid={`type-select-${row.__KEY__}`}
            value={value || ""}
            onChange={e => onChange({ type: e.target.value })}
          >
            <option value="">无</option>
            <option value="componentProps">内置属性</option>
            <option value="componentAttribute">扩展属性</option>
          </select>
        )
      },
      {
        key: "name",
        dataIndex: "name",
        title: "属性名",
        width: 200,
        editor: (value, row, index, onChange) => {
          if (row.type === "componentProps") {
            return (
              <select
                data-testid={`name-select-${row.__KEY__}`}
                value={value || ""}
                onChange={e => onChange({ name: e.target.value })}
              >
                <option value="">请选择</option>
                <option value="disabled">disabled</option>
                <option value="visible">visible</option>
              </select>
            );
          }
          return (
            <input
              data-testid={`name-input-${row.__KEY__}`}
              value={value == null ? "" : value}
              onChange={e => onChange({ name: e.target.value })}
            />
          );
        }
      },
      {
        key: "preview",
        dataIndex: "preview",
        title: "预览（只读计算列）",
        width: 160,
        render: (_, row) => `${row.type || "none"}:${row.name || ""}`
      }
    ];

    const { getByTestId, queryByTestId, container } = render(
      <Table
        rowKey="__KEY__"
        virtual={false}
        editable={true}
        isAppend={true}
        validateTrigger="onChange"
        editTools={["add", "edit", "delete"]}
        actions={actions}
        data={[{ __KEY__: 0, type: "componentAttribute", name: "customAttr" }]}
        columns={columns}
        __testHeight={300}
      />
    );

    actions.edit();
    // 初始 type=componentAttribute：属性名列应渲染 Input
    const typeSelect = await waitFor(() => getByTestId("type-select-0"));
    expect(getByTestId("name-input-0")).toBeTruthy();
    expect(queryByTestId("name-select-0")).toBeNull();
    expect(container.textContent).toContain("componentAttribute:customAttr");

    // 将 type 改为 componentProps：属性名列 editor 立即切换为 Select，且只读预览列同步更新
    fireEvent.change(typeSelect, { target: { value: "componentProps" } });
    await waitFor(() => {
      expect(getByTestId("name-select-0")).toBeTruthy();
      expect(queryByTestId("name-input-0")).toBeNull();
      expect(container.textContent).toContain("componentProps:customAttr");
    });

    // 切回 componentAttribute：属性名列 editor 立即切回 Input
    fireEvent.change(typeSelect, { target: { value: "componentAttribute" } });
    await waitFor(() => {
      expect(getByTestId("name-input-0")).toBeTruthy();
      expect(queryByTestId("name-select-0")).toBeNull();
    });
  });

  it("树形数据 insertData / modifyData / deleteData 与只读列联动正常", async () => {
    const actions = {};
    const treeData = [
      {
        id: "p1",
        name: "父1",
        qty: 2,
        total: 20,
        children: [{ id: "c1", name: "子1", qty: 1, total: 10 }]
      }
    ];

    const columns = [
      { key: "id", dataIndex: "id", title: "ID", width: 100 },
      {
        key: "name",
        dataIndex: "name",
        title: "名称",
        width: 150,
        editor: (value, row, index, onChange) => (
          <input
            data-testid={`tree-input-${row.id}`}
            value={value == null ? "" : value}
            onChange={e => onChange({ name: e.target.value, total: 999 })}
          />
        )
      },
      {
        key: "total",
        dataIndex: "total",
        title: "合计",
        width: 100
      }
    ];

    const { container, getByTestId } = render(
      <Table
        rowKey="id"
        editable={true}
        editAll={true}
        perfCache={true}
        expandedRowKeys={["p1"]}
        actions={actions}
        data={treeData}
        columns={columns}
        __testHeight={300}
      />
    );

    const childInput = await waitFor(() => getByTestId("tree-input-c1"));
    fireEvent.change(childInput, { target: { value: "子1改" } });
    await waitFor(() => expect(childInput.value).toBe("子1改"));
    // 同行只读列 total 因 rowVersionSignal 实时刷新
    await waitFor(() => {
      expect(container.textContent).toContain("999");
    });

    // 插入子节点
    actions.insertData({
      parentKey: "p1",
      data: [{ id: "c2", name: "子2", qty: 3, total: 30 }],
      editing: true
    });
    await waitFor(() => expect(getByTestId("tree-input-c2")).toBeTruthy());

    // modifyData 修改子节点并检查 findData 能找到最新值
    actions.modifyData([{ id: "c2", name: "子2改", total: 88 }]);
    const found = actions.findData(r => r.name === "子2改", { focused: false });
    expect(found).toBeTruthy();
    expect(found.row.total).toBe(88);

    // 删除新增节点不计入 deleted，删除已有节点计入 deleted
    actions.deleteData(["c2"]);
    expect(actions.getDataState().deleted).toHaveLength(0);
    actions.deleteData(["c1"]);
    expect(actions.getDataState().deleted).toHaveLength(1);
    expect(actions.getDataState().deleted[0].id).toBe("c1");
  });

  it("hasKeyInArray 支持小数组和大数组 O(1) Set 缓存", () => {
    const small = ["a", "b", "c"];
    expect(hasKeyInArray(small, "b")).toBe(true);
    expect(hasKeyInArray(small, "z")).toBe(false);

    const large = Array.from({ length: 1000 }, (_, i) => "k-" + i);
    expect(hasKeyInArray(large, "k-0")).toBe(true);
    expect(hasKeyInArray(large, "k-999")).toBe(true);
    expect(hasKeyInArray(large, "missing")).toBe(false);
  });

  it("onEditSave 中父组件同步更新 dataSource（如清除 __validate 错误）后，endEdit 不应用保存前快照覆盖新数据", async () => {
    const tableRef = React.createRef();

    function ImportLikeWrapper() {
      const [dataSource, setDataSource] = React.useState([
        {
          __row_key: "row-1",
          code: "bad",
          __validate: {
            code: { error: true, msg: "编码格式错误", title: "编码" }
          }
        }
      ]);

      const onEditSave = (changedRows, allRows, type) => {
        if (type === "edit") {
          const next = [...dataSource];
          changedRows.forEach(row => {
            const target = next.find(i => i.__row_key === row.__row_key);
            for (let field in target) {
              if (field === "__validate" || field === "__row_key") continue;
              target[field] = row[field];
              target.__validate[field] = { error: false, msg: "", title: "" };
            }
          });
          // 模拟 React 17 async/microtask 中 setState 立即提交父组件更新
          flushSync(() => {
            setDataSource(next.slice());
          });
        }
      };

      const columns = [
        {
          key: "error_info",
          dataIndex: "error_info",
          title: "状态",
          width: 60,
          render: (_, record) => {
            const hasErr = Boolean(record.__validate?.code?.error);
            return (
              <span data-testid="error-status">{hasErr ? "error" : "ok"}</span>
            );
          }
        },
        {
          key: "code",
          dataIndex: "code",
          title: "编码",
          width: 160,
          onCell: record => {
            const info = record.__validate?.code || { error: false, msg: "" };
            if (info.error && !tableRef.current?.isEditing()) {
              return {
                style: {
                  boxShadow: "0px 0px 3px red inset",
                  borderRadius: "2px"
                },
                title: info.msg
              };
            }
            return { title: "" };
          },
          editor: (value, row, index, onChange) => (
            <input
              data-testid="code-input"
              value={value == null ? "" : value}
              onChange={e => onChange({ code: e.target.value })}
            />
          )
        }
      ];

      return (
        <Table
          ref={tableRef}
          rowKey="__row_key"
          editable={true}
          validateTrigger="onChange"
          editTools={["edit", "delete"]}
          dataSource={dataSource}
          columns={columns}
          onEditSave={onEditSave}
          __testHeight={300}
        />
      );
    }

    const { container, getByTestId } = render(<ImportLikeWrapper />);

    // 初始展示错误状态与错误单元格样式
    expect(getByTestId("error-status").textContent).toBe("error");
    const getCodeCell = () =>
      container.querySelector('.tablex-table-row-cell[data-columnkey="code"]');
    expect(getCodeCell().getAttribute("title")).toBe("编码格式错误");
    expect(getCodeCell().style.boxShadow).toContain("red");

    // 点击编辑按钮，输入正确值
    const editBtn = Array.from(container.querySelectorAll("button")).find(btn =>
      btn.textContent.includes("编辑")
    );
    fireEvent.click(editBtn);
    const input = await waitFor(() => getByTestId("code-input"));
    fireEvent.change(input, { target: { value: "good" } });
    await waitFor(() => expect(input.value).toBe("good"));

    // 点击内置“确定”按钮完成编辑
    const okBtn = Array.from(container.querySelectorAll("button")).find(btn =>
      btn.textContent.includes("确定")
    );
    fireEvent.click(okBtn);

    await waitFor(() => {
      expect(tableRef.current.isEditing()).toBe(false);
    });

    // 完成后应保留父组件清除错误后的新数据，不再展示错误样式与错误信息
    expect(getByTestId("error-status").textContent).toBe("ok");
    expect(getCodeCell().textContent).toContain("good");
    expect(getCodeCell().getAttribute("title")).toBe("");
    expect(getCodeCell().style.boxShadow).toBe("");
    expect(tableRef.current.api.getData()[0].__validate.code.error).toBe(false);

    // 再次进入编辑后点取消，仍应保持正确值与无错误状态
    const editBtn2 = Array.from(container.querySelectorAll("button")).find(btn =>
      btn.textContent.includes("编辑")
    );
    fireEvent.click(editBtn2);
    await waitFor(() => expect(getByTestId("code-input").value).toBe("good"));
    const cancelBtn = Array.from(container.querySelectorAll("button")).find(btn =>
      btn.textContent.includes("取消")
    );
    fireEvent.click(cancelBtn);
    await waitFor(() => expect(tableRef.current.isEditing()).toBe(false));
    expect(getByTestId("error-status").textContent).toBe("ok");
    expect(getCodeCell().getAttribute("title")).toBe("");
  });

  it("onEditSave 返回 Promise 且在 resolve 前更新父组件 dataSource 时，endEdit 不应覆盖父组件新数据", async () => {
    const tableRef = React.createRef();

    function AsyncSaveWrapper() {
      const [dataSource, setDataSource] = React.useState([
        { id: "r1", name: "旧值", serverTag: "old", hasError: true }
      ]);

      const onEditSave = changedRows => {
        return new Promise(resolve => {
          setTimeout(() => {
            setDataSource([
              {
                id: "r1",
                name: changedRows[0].name,
                serverTag: "from-server",
                hasError: false
              }
            ]);
            setTimeout(resolve, 10);
          }, 10);
        });
      };

      const columns = [
        {
          key: "name",
          dataIndex: "name",
          title: "名称",
          width: 150,
          editor: (value, row, index, onChange) => (
            <input
              data-testid="async-name-input"
              value={value == null ? "" : value}
              onChange={e => onChange({ name: e.target.value })}
            />
          )
        },
        {
          key: "serverTag",
          dataIndex: "serverTag",
          title: "服务端标记",
          width: 150
        }
      ];

      return (
        <Table
          ref={tableRef}
          rowKey="id"
          editable={true}
          editTools={["edit"]}
          dataSource={dataSource}
          columns={columns}
          onEditSave={onEditSave}
          __testHeight={300}
        />
      );
    }

    const { container, getByTestId } = render(<AsyncSaveWrapper />);

    const editBtn = Array.from(container.querySelectorAll("button")).find(btn =>
      btn.textContent.includes("编辑")
    );
    fireEvent.click(editBtn);
    const input = await waitFor(() => getByTestId("async-name-input"));
    fireEvent.change(input, { target: { value: "新值" } });
    await waitFor(() => expect(input.value).toBe("新值"));

    const okBtn = Array.from(container.querySelectorAll("button")).find(btn =>
      btn.textContent.includes("确定")
    );
    fireEvent.click(okBtn);

    await waitFor(() => expect(tableRef.current.isEditing()).toBe(false));
    expect(container.textContent).toContain("from-server");
    expect(tableRef.current.api.getData()[0].hasError).toBe(false);
    expect(tableRef.current.api.getData()[0].serverTag).toBe("from-server");
  });

  it("completeEdit 中 onComplete 同步更新父组件 dataSource 时，endEdit 不应覆盖父组件新数据", async () => {
    const tableRef = React.createRef();

    function CompleteEditWrapper() {
      const [dataSource, setDataSource] = React.useState([
        { id: "r1", name: "旧值", cleaned: false }
      ]);

      const onComplete = changedState => {
        flushSync(() => {
          setDataSource([
            { id: "r1", name: changedState.changed[0].name, cleaned: true }
          ]);
        });
      };

      const columns = [
        {
          key: "name",
          dataIndex: "name",
          title: "名称",
          width: 150,
          editor: (value, row, index, onChange) => (
            <input
              data-testid="complete-name-input"
              value={value == null ? "" : value}
              onChange={e => onChange({ name: e.target.value })}
            />
          )
        },
        {
          key: "cleaned",
          dataIndex: "cleaned",
          title: "已清理",
          width: 100,
          render: val => (val ? "YES" : "NO")
        }
      ];

      return (
        <Table
          ref={tableRef}
          rowKey="id"
          editable={true}
          editTools={["edit"]}
          dataSource={dataSource}
          columns={columns}
          onComplete={onComplete}
          __testHeight={300}
        />
      );
    }

    const { container, getByTestId } = render(<CompleteEditWrapper />);
    tableRef.current.api.edit();
    const input = await waitFor(() => getByTestId("complete-name-input"));
    fireEvent.change(input, { target: { value: "改后值" } });
    await waitFor(() => expect(input.value).toBe("改后值"));

    await tableRef.current.api.completeEdit();
    await waitFor(() => expect(tableRef.current.isEditing()).toBe(false));
    expect(container.textContent).toContain("YES");
    expect(tableRef.current.api.getData()[0].cleaned).toBe(true);
  });
});
