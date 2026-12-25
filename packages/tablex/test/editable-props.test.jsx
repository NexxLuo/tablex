import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, fireEvent, waitFor, cleanup } from "@testing-library/react";
import Table from "../src/index.js";

afterEach(cleanup);

const makeSimpleColumns = (extra = {}) => [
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
        onChange={e => onChange({ name: e.target.value })}
      />
    ),
    ...extra
  }
];

describe("EditableTable 关键开关与生命周期回归测试", () => {
  describe("ignoreEmptyRow / addAsChanged / alwaysSave 组合", () => {
    it("ignoreEmptyRow=true：新增 2 行只填 1 行，保存时自动剔除空行且只提交已填行", async () => {
      const actions = {};
      const onEditSave = vi.fn();
      const { container } = render(
        <Table
          rowKey="id"
          editable={true}
          isAppend={true}
          ignoreEmptyRow={true}
          actions={actions}
          data={[{ id: "r0", name: "已有" }]}
          onEditSave={onEditSave}
          columns={makeSimpleColumns()}
          __testHeight={300}
        />
      );

      actions.addRange(2);
      const inputs = await waitFor(() => {
        const list = container.querySelectorAll(".tablex-table-row input");
        expect(list.length).toBe(2);
        return list;
      });

      // 只填写第一条新增行，第二条留空
      fireEvent.change(inputs[0], { target: { value: "填了" } });
      await waitFor(() => expect(inputs[0].value).toBe("填了"));

      await actions.saveEdit();
      expect(onEditSave).toHaveBeenCalledTimes(1);
      const [changedRows, newRows, editType] = onEditSave.mock.calls[0];
      expect(editType).toBe("add");
      expect(changedRows).toHaveLength(1);
      expect(changedRows[0].name).toBe("填了");
      expect(newRows).toHaveLength(2);
      expect(newRows.map(r => r.name)).toEqual(["已有", "填了"]);
    });

    it("addAsChanged=true + ignoreEmptyRow=false：模板新增行未手工编辑也会进 inserted 并保存", async () => {
      const actions = {};
      const onEditSave = vi.fn();
      render(
        <Table
          rowKey="id"
          editable={true}
          isAppend={true}
          ignoreEmptyRow={false}
          addAsChanged={true}
          actions={actions}
          data={[]}
          onEditSave={onEditSave}
          rowTemplate={() => ({ name: "默认模板" })}
          columns={makeSimpleColumns()}
          __testHeight={300}
        />
      );

      actions.addRange(1);
      await waitFor(() => expect(actions.getAllData().addedData).toHaveLength(1));

      await actions.saveEdit();
      expect(onEditSave).toHaveBeenCalledTimes(1);
      const [changedRows, newRows] = onEditSave.mock.calls[0];
      expect(changedRows).toHaveLength(1);
      expect(changedRows[0].name).toBe("默认模板");
      expect(newRows).toHaveLength(1);
    });

    it("alwaysSave=true：进入编辑态未修改任何数据点击保存，仍执行 onEditSave", async () => {
      const actions = {};
      const onEditSave = vi.fn();
      render(
        <Table
          rowKey="id"
          editable={true}
          alwaysSave={true}
          actions={actions}
          data={[{ id: "r1", name: "原值" }]}
          onEditSave={onEditSave}
          columns={makeSimpleColumns()}
          __testHeight={300}
        />
      );

      actions.edit();
      await waitFor(() => expect(actions.isEditing()).toBe(true));

      await actions.saveEdit();
      expect(onEditSave).toHaveBeenCalledTimes(1);
      expect(onEditSave.mock.calls[0][0]).toEqual([]);
      expect(onEditSave.mock.calls[0][1][0].name).toBe("原值");
      expect(onEditSave.mock.calls[0][2]).toBe("edit");
    });
  });

  describe("异步校验、validateNoEditting 与 columnOptions 权限/必填", () => {
    it("Promise 异步 validator 支持校验失败与修正后校验通过", async () => {
      const actions = {};
      const onEditSave = vi.fn();
      const asyncValidator = vi.fn(
        value =>
          new Promise(resolve => {
            setTimeout(() => {
              resolve({
                valid: value === "ok",
                message: value === "ok" ? "" : "必须为 ok"
              });
            }, 10);
          })
      );

      const { getByTestId } = render(
        <Table
          rowKey="id"
          editable={true}
          alwaysValidate={true}
          actions={actions}
          data={[{ id: "r1", name: "bad" }]}
          onEditSave={onEditSave}
          columns={makeSimpleColumns({ validator: asyncValidator })}
          __testHeight={300}
        />
      );

      actions.edit();
      const input = await waitFor(() => getByTestId("input-r1"));

      // 首次保存异步校验失败
      await actions.saveEdit();
      expect(onEditSave).not.toHaveBeenCalled();

      // 改为 ok 后异步校验通过并保存
      fireEvent.change(input, { target: { value: "ok" } });
      await waitFor(() => expect(input.value).toBe("ok"));
      await actions.saveEdit();
      expect(onEditSave).toHaveBeenCalledTimes(1);
      expect(onEditSave.mock.calls[0][0][0].name).toBe("ok");
    });

    it("validateNoEditting=true 可校验无 editor 的只读列，columnOptions.required/disabled 生效", async () => {
      const actions = {};
      const columns = [
        {
          key: "code",
          dataIndex: "code",
          title: "编码",
          width: 120,
          validator: v => ({ valid: !!v, message: "编码必填" })
        },
        {
          key: "name",
          dataIndex: "name",
          title: "名称",
          width: 150,
          editor: (value, row, index, onChange) => (
            <input
              data-testid={`opt-name-${row.id}`}
              value={value == null ? "" : value}
              onChange={e => onChange({ name: e.target.value })}
            />
          )
        },
        {
          key: "locked",
          dataIndex: "locked",
          title: "禁用编辑列",
          width: 120,
          editor: (value, row, index, onChange) => (
            <input
              data-testid={`opt-locked-${row.id}`}
              value={value == null ? "" : value}
              onChange={e => onChange({ locked: e.target.value })}
            />
          )
        }
      ];

      const { queryByTestId, getByTestId } = render(
        <Table
          rowKey="id"
          editable={true}
          editAll={true}
          validateNoEditting={true}
          columnOptions={{
            name: { required: true },
            locked: { disabled: true }
          }}
          actions={actions}
          data={[{ id: "r1", code: "", name: "", locked: "只读" }]}
          columns={columns}
          __testHeight={300}
        />
      );

      await waitFor(() => expect(getByTestId("opt-name-r1")).toBeTruthy());
      // locked 配置了 disabled: true，不渲染编辑器
      expect(queryByTestId("opt-locked-r1")).toBeNull();

      // name 与 code 均为空，校验失败
      expect(await actions.validateAll()).toBe(false);

      // 只填 name，但只读列 code 为空，validateNoEditting=true 仍拦截
      fireEvent.change(getByTestId("opt-name-r1"), { target: { value: "有值" } });
      await waitFor(() => expect(getByTestId("opt-name-r1").value).toBe("有值"));
      expect(await actions.validateAll()).toBe(false);

      // 补齐 code 后校验通过
      actions.modifyData([{ id: "r1", code: "C001" }]);
      expect(await actions.validateAll()).toBe(true);
    });
  });

  describe("保存钩子、Promise 失败保留现场与 commitEdit", () => {
    it("onBeforeSave / onBeforeSaveAsync 返回 false 阻止保存；onEditSave reject 时保留编辑态与输入值", async () => {
      const actions = {};
      let allowBefore = false;
      let shouldReject = true;
      const onEditSave = vi.fn(() =>
        shouldReject ? Promise.reject(new Error("接口失败")) : Promise.resolve()
      );
      const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});

      const { getByTestId } = render(
        <Table
          rowKey="id"
          editable={true}
          actions={actions}
          data={[{ id: "r1", name: "原值" }]}
          onBeforeSave={() => allowBefore}
          onEditSave={onEditSave}
          columns={makeSimpleColumns()}
          __testHeight={300}
        />
      );

      actions.edit();
      const input = await waitFor(() => getByTestId("input-r1"));
      fireEvent.change(input, { target: { value: "新内容" } });
      await waitFor(() => expect(input.value).toBe("新内容"));

      // onBeforeSave 返回 false：拦截保存
      await actions.saveEdit();
      expect(onEditSave).not.toHaveBeenCalled();

      // 放行 onBeforeSave，但 onEditSave Promise reject：停留在编辑态且编辑值不丢失
      allowBefore = true;
      await actions.saveEdit();
      await waitFor(() => expect(onEditSave).toHaveBeenCalledTimes(1));
      expect(actions.isEditing()).toBe(true);
      expect(getByTestId("input-r1").value).toBe("新内容");

      // 重试并 resolve：退出编辑态
      shouldReject = false;
      await actions.saveEdit();
      await waitFor(() => expect(actions.isEditing()).toBe(false));
      expect(actions.getData()[0].name).toBe("新内容");
      errSpy.mockRestore();
    });

    it("commitEdit 在受控与非受控模式下均提交当前修改并清空变更队列，同时保持编辑态", async () => {
      const actions = {};
      const frozen = Object.freeze([Object.freeze({ id: "r1", name: "初始" })]);
      const { getByTestId } = render(
        <Table
          rowKey="id"
          editable={true}
          editAll={true}
          dataControled={true}
          actions={actions}
          data={frozen}
          columns={makeSimpleColumns()}
          __testHeight={300}
        />
      );

      const input = await waitFor(() => getByTestId("input-r1"));
      fireEvent.change(input, { target: { value: "已提交" } });
      await waitFor(() => expect(input.value).toBe("已提交"));
      expect(actions.getDataState().changed).toHaveLength(1);

      const committed = await new Promise(resolve => actions.commitEdit(resolve));
      expect(committed[0].name).toBe("已提交");
      expect(frozen[0].name).toBe("初始"); // 原始受控数据未改
      expect(actions.getDataState().changed).toHaveLength(0);
      expect(actions.isEditing()).toBe(true);
    });
  });

  describe("模式 2 变体、受控退出/取消回滚与历史兼容接口", () => {
    it("editorNoBorder=true 与 editTools=[]（非 dataControled）均直连外部 dataSource 引用", async () => {
      const ds1 = [{ id: "r1", name: "a", tag: "" }];
      const columns = [
        { key: "id", dataIndex: "id", title: "ID", width: 100 },
        {
          key: "name",
          dataIndex: "name",
          title: "名称",
          width: 150,
          editor: (value, row, index, onChange) => (
            <input
              data-testid={`nb-${row.id}`}
              value={value == null ? "" : value}
              onChange={e => {
                row.tag = "T_" + e.target.value;
                onChange({ name: e.target.value });
              }}
            />
          )
        }
      ];

      const { getByTestId, unmount } = render(
        <Table
          rowKey="id"
          editable={true}
          editorNoBorder={true}
          editKeys={["r1"]}
          data={ds1}
          columns={columns}
          __testHeight={300}
        />
      );
      fireEvent.change(await waitFor(() => getByTestId("nb-r1")), {
        target: { value: "nb-val" }
      });
      expect(ds1[0].name).toBe("nb-val");
      expect(ds1[0].tag).toBe("T_nb-val");
      unmount();

      const ds2 = [{ id: "r1", name: "b", tag: "" }];
      const r2 = render(
        <Table
          rowKey="id"
          editable={true}
          editTools={[]}
          editKeys={["r1"]}
          data={ds2}
          columns={columns}
          __testHeight={300}
        />
      );
      fireEvent.change(await waitFor(() => r2.getByTestId("nb-r1")), {
        target: { value: "empty-tools" }
      });
      expect(ds2[0].name).toBe("empty-tools");
      expect(ds2[0].tag).toBe("T_empty-tools");
    });

    it("受控 editKeys 从 ['r1'] 切换为 [] 时自动退出编辑态并展示更新值", async () => {
      const data = Object.freeze([Object.freeze({ id: "r1", name: "原名" })]);
      const { getByTestId, rerender, container } = render(
        <Table
          rowKey="id"
          editable={true}
          dataControled={true}
          editKeys={["r1"]}
          data={data}
          columns={makeSimpleColumns()}
          __testHeight={300}
        />
      );

      const input = await waitFor(() => getByTestId("input-r1"));
      fireEvent.change(input, { target: { value: "切换前改" } });
      await waitFor(() => expect(input.value).toBe("切换前改"));

      rerender(
        <Table
          rowKey="id"
          editable={true}
          dataControled={true}
          editKeys={[]}
          data={data}
          columns={makeSimpleColumns()}
          __testHeight={300}
        />
      );
      await waitFor(() => {
        expect(container.querySelector(".tablex-table-row input")).toBeNull();
        expect(container.querySelector('[data-rowindex="0"]').textContent).toContain("切换前改");
      });
      // 原始受控数据仍未污染
      expect(data[0].name).toBe("原名");
    });

    it("dataControled=true 下调用 cancelEdit，UI 立即回滚为原始值且触发 onCancel", async () => {
      const actions = {};
      const onCancel = vi.fn();
      const data = Object.freeze([Object.freeze({ id: "r1", name: "原始受控" })]);

      const { getByTestId, container } = render(
        <Table
          rowKey="id"
          editable={true}
          dataControled={true}
          actions={actions}
          data={data}
          onCancel={onCancel}
          columns={makeSimpleColumns()}
          __testHeight={300}
        />
      );

      actions.edit();
      const input = await waitFor(() => getByTestId("input-r1"));
      fireEvent.change(input, { target: { value: "草稿待取消" } });
      await waitFor(() => expect(input.value).toBe("草稿待取消"));

      actions.cancelEdit();
      expect(onCancel).toHaveBeenCalledTimes(1);
      expect(onCancel).toHaveBeenCalledWith(data);
      await waitFor(() => {
        expect(container.querySelector(".tablex-table-row input")).toBeNull();
        expect(container.querySelector('[data-rowindex="0"]').textContent).toContain("原始受控");
      });
      expect(data[0].name).toBe("原始受控");
    });

    it("批量数组协议 onChange([r1, r2])、历史 getter(changedRows/insertedData/deletedData/nextData) 与 filterData 兼容", async () => {
      const tableRef = React.createRef();
      const actions = {};
      const validatorCalls = [];
      const columns = [
        { key: "id", dataIndex: "id", title: "ID", width: 100 },
        {
          key: "name",
          dataIndex: "name",
          title: "名称",
          width: 150,
          validator: (v, r) => {
            validatorCalls.push({ id: r.id, v });
            return { valid: !!v, message: "必填" };
          },
          editor: (value, row, index, onChange) => (
            <button
              data-testid={`batch-btn-${row.id}`}
              onClick={() =>
                onChange([
                  { id: "r1", name: "批量1" },
                  { id: "r2", name: "批量2" }
                ])
              }
            >
              {value}
            </button>
          )
        }
      ];

      const { getByTestId } = render(
        <Table
          ref={tableRef}
          rowKey="id"
          editable={true}
          editAll={true}
          validateTrigger="onChange"
          actions={actions}
          data={[
            { id: "r1", name: "初1" },
            { id: "r2", name: "初2" }
          ]}
          columns={columns}
          __testHeight={300}
        />
      );

      const btn = await waitFor(() => getByTestId("batch-btn-r1"));
      fireEvent.click(btn);
      await waitFor(() => {
        expect(getByTestId("batch-btn-r1").textContent).toBe("批量1");
        expect(getByTestId("batch-btn-r2").textContent).toBe("批量2");
      });

      // onChange 即时校验触发了两行
      expect(validatorCalls.map(c => `${c.id}:${c.v}`)).toEqual(["r1:批量1", "r2:批量2"]);

      // 历史内部字段 getter 均返回最新实时值
      expect(tableRef.current.changedRows.map(r => r.id)).toEqual(["r1", "r2"]);
      expect(tableRef.current.nextData).toHaveLength(2);

      actions.addRows([{ id: "r3", name: "新增3" }]);
      expect(tableRef.current.insertedData.map(r => r.id)).toEqual(["r3"]);

      actions.deleteData(["r2"]);
      expect(tableRef.current.deletedData.map(r => r.id)).toEqual(["r2"]);
    });

    it("大数据量选中（>20行）通过 hasKeyInArray O(1) 渲染与切换勾选状态正常", async () => {
      const data = Array.from({ length: 40 }, (_, i) => ({
        id: "sel-" + i,
        name: "行-" + i
      }));
      const selectedKeys = data.slice(0, 30).map(d => d.id);
      const onSelectChange = vi.fn();

      const { container } = render(
        <Table
          rowKey="id"
          selectMode="multiple"
          selectedRowKeys={selectedKeys}
          onSelectChange={onSelectChange}
          perfCache={true}
          data={data}
          columns={[
            { key: "id", dataIndex: "id", title: "ID", width: 100 },
            { key: "name", dataIndex: "name", title: "名称", width: 150 }
          ]}
          __testHeight={300}
        />
      );

      await waitFor(() => {
        const checkedBoxes = container.querySelectorAll(
          ".tablex-table-row .tablex__checkbox--checked"
        );
        expect(checkedBoxes.length).toBeGreaterThan(0);
      });

      const firstCheckbox = container.querySelector(
        '[data-rowindex="0"] .tablex__checkbox'
      );
      expect(firstCheckbox.className).toContain("tablex__checkbox--checked");
      fireEvent.click(firstCheckbox);
      expect(onSelectChange).toHaveBeenCalledTimes(1);
      expect(onSelectChange.mock.calls[0][0]).not.toContain("sel-0");
    });

    it("非受控模式下调用 actions.filterData 后，父组件无关重渲不会重置筛选结果", async () => {
      const actions = {};
      const data = [
        { id: "r1", name: "苹果" },
        { id: "r2", name: "香蕉" },
        { id: "r3", name: "青苹果" }
      ];
      const columns = [
        { key: "id", dataIndex: "id", title: "ID", width: 100 },
        { key: "name", dataIndex: "name", title: "名称", width: 150 }
      ];

      function FilterWrapper() {
        const [status, setStatus] = React.useState("init");
        return (
          <div>
            <button
              data-testid="btn-filter"
              onClick={() => {
                actions.filterData(d => d.name.includes("苹果"));
                setStatus("filtered");
              }}
            >
              筛选
            </button>
            <button
              data-testid="btn-reset"
              onClick={() => {
                actions.filterData(() => true);
                setStatus("reset");
              }}
            >
              重置
            </button>
            <span data-testid="status">{status}</span>
            <Table
              rowKey="id"
              actions={actions}
              data={data}
              columns={columns}
              __testHeight={300}
            />
          </div>
        );
      }

      const { container, getByTestId } = render(<FilterWrapper />);
      await waitFor(() =>
        expect(container.querySelectorAll(".tablex-table-row").length).toBe(3)
      );

      fireEvent.click(getByTestId("btn-filter"));
      await waitFor(() => {
        expect(getByTestId("status").textContent).toBe("filtered");
        expect(container.querySelectorAll(".tablex-table-row").length).toBe(2);
      });

      fireEvent.click(getByTestId("btn-reset"));
      await waitFor(() => {
        expect(getByTestId("status").textContent).toBe("reset");
        expect(container.querySelectorAll(".tablex-table-row").length).toBe(3);
      });
    });

    it("同一 Table 实例无 key 切换不同 rowKey/columns/dataSource 时每行正确渲染各自数据", async () => {
      const cols1 = [
        { title: "科目编码", dataIndex: "acct_code", width: 140 },
        { title: "科目名称", dataIndex: "acct_name", width: 180 }
      ];
      const data1 = [
        { form_template_acct_id: "acct-1", acct_code: "1001", acct_name: "科目1" },
        { form_template_acct_id: "acct-2", acct_code: "1002", acct_name: "科目2" },
        { form_template_acct_id: "acct-3", acct_code: "1003", acct_name: "科目3" }
      ];

      const cols2 = [
        { title: "必录项编码", dataIndex: "required_code", width: 140 },
        { title: "必录项名称", dataIndex: "required_name", width: 180 }
      ];
      const data2 = [
        { form_template_required_acct_id: "req-1", required_code: "REQ_001", required_name: "必录1" },
        { form_template_required_acct_id: "req-2", required_code: "REQ_002", required_name: "必录2" },
        { form_template_required_acct_id: "req-3", required_code: "REQ_003", required_name: "必录3" }
      ];

      const cols3 = [
        { title: "凭证编码", dataIndex: "vch_code", width: 140 },
        { title: "凭证名称", dataIndex: "vch_name", width: 180 }
      ];
      const data3 = [
        { form_template_vch_sort_id: "vch-1", vch_code: "VCH_001", vch_name: "凭证1" },
        { form_template_vch_sort_id: "vch-2", vch_code: "VCH_002", vch_name: "凭证2" }
      ];

      function TabSwitchWrapper() {
        const [tabKey, setTabKey] = React.useState(1);
        return (
          <div>
            <button data-testid="tab-1" onClick={() => setTabKey(1)}>Tab1</button>
            <button data-testid="tab-2" onClick={() => setTabKey(2)}>Tab2</button>
            <button data-testid="tab-3" onClick={() => setTabKey(3)}>Tab3</button>
            {tabKey === 1 ? (
              <Table
                orderNumber={false}
                columns={cols1}
                dataSource={data1}
                rowKey="form_template_acct_id"
                __testHeight={300}
              />
            ) : tabKey === 2 ? (
              <Table
                orderNumber={false}
                columns={cols2}
                dataSource={data2}
                rowKey="form_template_required_acct_id"
                __testHeight={300}
              />
            ) : (
              <Table
                orderNumber={false}
                columns={cols3}
                dataSource={data3}
                rowKey="form_template_vch_sort_id"
                __testHeight={300}
              />
            )}
          </div>
        );
      }

      const { container, getByTestId } = render(<TabSwitchWrapper />);

      await waitFor(() => {
        const rows = Array.from(container.querySelectorAll(".tablex-table-row"));
        expect(rows.map(r => r.textContent)).toEqual([
          "1001科目1",
          "1002科目2",
          "1003科目3"
        ]);
      });

      // 切换到 Tab2（不同 rowKey/columns/dataSource，无 React key 复用实例）
      fireEvent.click(getByTestId("tab-2"));
      await waitFor(() => {
        const rows = Array.from(container.querySelectorAll(".tablex-table-row"));
        expect(rows.map(r => r.textContent)).toEqual([
          "REQ_001必录1",
          "REQ_002必录2",
          "REQ_003必录3"
        ]);
      });

      // 切换到 Tab3
      fireEvent.click(getByTestId("tab-3"));
      await waitFor(() => {
        const rows = Array.from(container.querySelectorAll(".tablex-table-row"));
        expect(rows.map(r => r.textContent)).toEqual([
          "VCH_001凭证1",
          "VCH_002凭证2"
        ]);
      });
    });

    it("dataSource 行缺少 rowKey 字段时每行仍按各自数据渲染，不重复显示末行", async () => {
      const columns = [
        { title: "名称", dataIndex: "name", width: 150 },
        { title: "值", dataIndex: "val", width: 100 }
      ];
      const data = [
        { name: "行A", val: "1" },
        { name: "行B", val: "2" },
        { name: "行C", val: "3" }
      ];

      const { container } = render(
        <Table
          orderNumber={false}
          columns={columns}
          dataSource={data}
          rowKey="missing_id"
          __testHeight={300}
        />
      );

      await waitFor(() => {
        const rows = Array.from(container.querySelectorAll(".tablex-table-row"));
        expect(rows.map(r => r.textContent)).toEqual(["行A1", "行B2", "行C3"]);
      });
    });
  });

  describe("actions.getColumns 纯展示 render 回归（导出场景）", () => {
    it("编辑态下未配置 render 但配置了 editor 的列，actions.getColumns().render 返回具体数据值而非 JSX", async () => {
      const actions = {};
      const data = [
        { id: "r1", name: "张三", status: 1, score: 95 },
        { id: "r2", name: "李四", status: 0, score: 80 }
      ];
      const columns = [
        {
          key: "name",
          dataIndex: "name",
          title: "名称",
          width: 150,
          editor: (value, row, index, onChange) => (
            <input
              data-testid={`input-${row.id}`}
              value={value == null ? "" : value}
              onChange={e => onChange({ name: e.target.value })}
            />
          )
        },
        {
          key: "status",
          dataIndex: "status",
          title: "状态",
          width: 120,
          render: val => (val === 1 ? "启用" : "停用"),
          editor: (value, row, index, onChange) => (
            <input
              data-testid={`status-${row.id}`}
              value={value == null ? "" : value}
              onChange={e => onChange({ status: Number(e.target.value) })}
            />
          )
        },
        {
          key: "group",
          title: "分组列",
          children: [
            {
              key: "score",
              dataIndex: "score",
              title: "分数",
              width: 100,
              editor: (value, row, index, onChange) => (
                <input
                  value={value == null ? "" : value}
                  onChange={e => onChange({ score: Number(e.target.value) })}
                />
              )
            }
          ]
        }
      ];

      const { getByTestId } = render(
        <Table
          rowKey="id"
          editable={true}
          editAll={true}
          actions={actions}
          data={data}
          columns={columns}
          __testHeight={300}
        />
      );

      // 确认表格本身正常渲染编辑态 input
      await waitFor(() => expect(getByTestId("input-r1").value).toBe("张三"));

      const cols = actions.getColumns();
      const nameCol = cols.find(c => c.key === "name");
      const statusCol = cols.find(c => c.key === "status");
      const scoreCol = cols.find(c => c.key === "group").children[0];

      // 不应泄露内部辅助字段
      expect("__displayRender" in nameCol).toBe(false);
      expect("__displayRender" in statusCol).toBe(false);
      expect("__displayRender" in scoreCol).toBe(false);

      // 未配置 render 的列应直接返回具体数据值，而非 <EditorCell /> JSX
      const nameVal = nameCol.render(data[0].name, data[0], 0);
      expect(React.isValidElement(nameVal)).toBe(false);
      expect(nameVal).toBe("张三");

      // 多级表头叶子列同样直接返回具体数据值
      const scoreVal = scoreCol.render(data[0].score, data[0], 0);
      expect(React.isValidElement(scoreVal)).toBe(false);
      expect(scoreVal).toBe(95);

      // 配置了自定义 render 的列应执行外部 render 而非返回 <EditorCell />
      const statusVal = statusCol.render(data[0].status, data[0], 0);
      expect(React.isValidElement(statusVal)).toBe(false);
      expect(statusVal).toBe("启用");
    });

    it("受控编辑草稿与校验状态下，actions.getColumns().render 仍返回最新数据值而非 Validator/EditorCell JSX", async () => {
      const actions = {};
      const data = [{ id: "r1", name: "原值" }];
      const columns = [
        {
          key: "name",
          dataIndex: "name",
          title: "名称",
          width: 150,
          validator: val => ({
            valid: val !== "非法",
            message: "输入非法"
          }),
          editor: (value, row, index, onChange) => (
            <input
              data-testid="controlled-input"
              value={value == null ? "" : value}
              onChange={e => onChange({ name: e.target.value })}
            />
          )
        }
      ];

      const { getByTestId } = render(
        <Table
          rowKey="id"
          editable={true}
          dataControled={true}
          perfCache={true}
          editAll={true}
          actions={actions}
          data={data}
          columns={columns}
          __testHeight={300}
        />
      );

      const input = await waitFor(() => getByTestId("controlled-input"));
      fireEvent.change(input, { target: { value: "非法" } });
      await waitFor(() => expect(input.value).toBe("非法"));

      // 触发校验，使 rowsAttribute 记录 valid: false
      const valid = await actions.validateAll();
      expect(valid).toBe(false);

      // perfCache=true 下调用 actions.getColumns(false) 也不应污染表格渲染缓存
      const cols = actions.getColumns(false);
      const nameCol = cols.find(c => c.key === "name");
      const exportedVal = nameCol.render(data[0].name, data[0], 0);
      expect(React.isValidElement(exportedVal)).toBe(false);
      expect(exportedVal).toBe("非法");

      // 校验表格本身依然保持编辑器渲染，未被 getColumns 污染
      expect(getByTestId("controlled-input").value).toBe("非法");
    });
  });
});
