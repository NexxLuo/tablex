import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, fireEvent, waitFor, cleanup } from "@testing-library/react";
import Table from "../src/index.js";

afterEach(cleanup);

describe("Editable 校验（alwaysValidate + editValuesSignal 覆盖层）", () => {
  it("新增空行 → 点确定校验失败 → 选择值后错误消失 → 再点确定校验通过并保存", async () => {
    const actions = {};
    const onEditSave = vi.fn();
    const validatorCalls = [];

    const columns = [
      {
        key: "EntityFieldId",
        dataIndex: "EntityFieldId",
        title: "字段",
        width: 200,
        validator: (value, row) => {
          validatorCalls.push({ value, row: { ...row } });
          return {
            valid: value !== undefined && value !== null && value !== "",
            message: "字段不能为空"
          };
        },
        editor: (value, row, index, onChange) => (
          <select
            data-testid="entity-field-select"
            defaultValue={value || ""}
            onChange={e => {
              const v = e.target.value;
              onChange({
                EntityFieldId: v,
                AttributeName: v ? "attr_" + v : "",
                DisplayName: v ? "显示_" + v : ""
              });
            }}
          >
            <option value="">请选择</option>
            <option value="f1">字段1</option>
            <option value="f2">字段2</option>
          </select>
        )
      },
      {
        key: "MatchType",
        dataIndex: "MatchType",
        title: "匹配方式",
        width: 120,
        editor: (value, row, index, onChange) => (
          <input
            value={value == null ? "" : value}
            onChange={e => onChange({ MatchType: e.target.value })}
          />
        )
      },
      {
        key: "AttributeName",
        dataIndex: "AttributeName",
        title: "参数名",
        width: 180,
        validator: value => ({
          valid: value !== undefined && value !== null && value !== "",
          message: "参数名不能为空"
        }),
        editor: (value, row, index, onChange) => (
          <input
            data-testid="attr-name-input"
            value={value == null ? "" : value}
            onChange={e => onChange({ AttributeName: e.target.value })}
          />
        )
      }
    ];

    const { container, getByTestId } = render(
      <Table
        rowKey="DataSourceParameterId"
        editable={true}
        isAppend={true}
        alwaysValidate={true}
        validateTrigger="onChange"
        editTools={["edit", "add", "delete"]}
        actions={actions}
        data={[]}
        onEditSave={onEditSave}
        rowTemplate={() => ({
          MatchType: 0,
          Joiner: 0,
          IgnoreWhenEmpty: false
        })}
        columns={columns}
        __testHeight={300}
      />
    );

    // 1. 新增空行
    actions.addRange();
    const select = await waitFor(() => getByTestId("entity-field-select"));

    // 2. 直接点击确定按钮：EntityFieldId 为空，校验不通过
    const getOkBtn = () =>
      Array.from(container.querySelectorAll("button")).find(btn =>
        btn.textContent.includes("确定")
      );
    validatorCalls.length = 0;
    fireEvent.click(getOkBtn());
    await waitFor(() => expect(validatorCalls.length).toBeGreaterThan(0));
    expect(onEditSave).not.toHaveBeenCalled();
    expect(validatorCalls[validatorCalls.length - 1].value).toBeUndefined();

    // 3. 选择数据：validateTrigger="onChange" 触发校验并通过
    validatorCalls.length = 0;
    fireEvent.change(select, { target: { value: "f1" } });
    await waitFor(() => {
      expect(getByTestId("attr-name-input").value).toBe("attr_f1");
    });
    expect(validatorCalls.length).toBeGreaterThan(0);
    expect(validatorCalls[validatorCalls.length - 1].value).toBe("f1");

    // 4. 再次点击确定按钮：validateAll 应拿到最新值 f1，校验通过并触发 onEditSave
    validatorCalls.length = 0;
    fireEvent.click(getOkBtn());
    await waitFor(() => expect(onEditSave).toHaveBeenCalledTimes(1));
    expect(validatorCalls.length).toBeGreaterThan(0);
    expect(validatorCalls[validatorCalls.length - 1].value).toBe("f1");
    expect(validatorCalls[validatorCalls.length - 1].row.AttributeName).toBe("attr_f1");

    const [changedRows, newRows, editType] = onEditSave.mock.calls[0];
    expect(editType).toBe("add");
    expect(changedRows).toHaveLength(1);
    expect(changedRows[0].EntityFieldId).toBe("f1");
    expect(changedRows[0].AttributeName).toBe("attr_f1");
    expect(newRows).toHaveLength(1);
    expect(newRows[0].EntityFieldId).toBe("f1");
  });

  it("编辑过程中直接调用 validateAll / validateData / validateChanged 均能读到覆盖层最新值", async () => {
    const actions = {};
    const columns = [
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
            data-testid="name-input"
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
        isAppend={true}
        ignoreEmptyRow={false}
        actions={actions}
        data={[]}
        columns={columns}
        __testHeight={300}
      />
    );

    actions.addRange();
    const input = await waitFor(() => getByTestId("name-input"));

    // 未输入时校验失败
    expect(await actions.validateAll()).toBe(false);
    expect(await actions.validateData()).toBe(false);

    // 输入后（未点击保存，仅在 editValuesSignal 覆盖层）校验应通过
    fireEvent.change(input, { target: { value: "有效值" } });
    await waitFor(() => expect(input.value).toBe("有效值"));

    expect(await actions.validateAll()).toBe(true);
    expect(await actions.validateData()).toBe(true);
    expect(await actions.validateChanged()).toBe(true);
  });

  it("首次保存因其他列失败后，补全该列再次保存应保留前序已填值并通过校验", async () => {
    const actions = {};
    const onEditSave = vi.fn();
    const columns = [
      {
        key: "col1",
        dataIndex: "col1",
        title: "列1",
        width: 150,
        validator: value => ({
          valid: !!value,
          message: "列1必填"
        }),
        editor: (value, row, index, onChange) => (
          <input
            data-testid="col1-input"
            value={value == null ? "" : value}
            onChange={e => onChange({ col1: e.target.value })}
          />
        )
      },
      {
        key: "col2",
        dataIndex: "col2",
        title: "列2",
        width: 150,
        validator: value => ({
          valid: !!value,
          message: "列2必填"
        }),
        editor: (value, row, index, onChange) => (
          <input
            data-testid="col2-input"
            value={value == null ? "" : value}
            onChange={e => onChange({ col2: e.target.value })}
          />
        )
      }
    ];

    const { getByTestId } = render(
      <Table
        rowKey="id"
        editable={true}
        isAppend={true}
        alwaysValidate={true}
        validateTrigger="onChange"
        actions={actions}
        data={[]}
        onEditSave={onEditSave}
        columns={columns}
        __testHeight={300}
      />
    );

    actions.addRange();
    const col1Input = await waitFor(() => getByTestId("col1-input"));
    const col2Input = getByTestId("col2-input");

    // 只填 col1，点击确定：col2 校验失败
    fireEvent.change(col1Input, { target: { value: "v1" } });
    await waitFor(() => expect(col1Input.value).toBe("v1"));
    await actions.saveEdit();
    expect(onEditSave).not.toHaveBeenCalled();

    // 补全 col2，再次点击确定：col1 和 col2 均通过校验并保存
    fireEvent.change(col2Input, { target: { value: "v2" } });
    await waitFor(() => expect(col2Input.value).toBe("v2"));
    await actions.saveEdit();

    expect(onEditSave).toHaveBeenCalledTimes(1);
    const [changedRows, newRows] = onEditSave.mock.calls[0];
    expect(changedRows[0].col1).toBe("v1");
    expect(changedRows[0].col2).toBe("v2");
    expect(newRows[0].col1).toBe("v1");
    expect(newRows[0].col2).toBe("v2");
  });
});
