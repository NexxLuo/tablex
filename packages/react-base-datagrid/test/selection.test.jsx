import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, fireEvent, waitFor } from "@testing-library/react";
import DataGrid from "../src/index.js";

function makeData(count) {
  return new Array(count).fill(0).map((_, i) => ({
    id: "row-" + i,
    name: "名称-" + i
  }));
}

const columns = [
  { key: "id", dataIndex: "id", title: "ID", width: 150 },
  { key: "name", dataIndex: "name", title: "名称", width: 200 }
];

describe("selection（signal 直达重渲）", () => {
  it("点击行选中：高亮类直达重渲，不经过引用传播", async () => {
    const onSelectChange = vi.fn();
    const { container } = render(
      <DataGrid
        rowKey="id"
        columns={columns}
        data={makeData(20)}
        selectMode="multiple"
        rowSelectClassName="my-selected"
        onSelectChange={onSelectChange}
        __testHeight={400}
      />
    );
    await waitFor(() =>
      expect(container.querySelectorAll(".tablex-table-row").length).toBeGreaterThan(0)
    );

    // 点击首行数据区（onRow click 选中）
    const row0 = container.querySelector('[data-rowindex="0"]');
    fireEvent.click(row0);
    await waitFor(() => {
      expect(row0.className).toContain("my-selected");
    });

    // 勾选其他行不影响首行（signal selector 布尔化，粒度=订阅粒度）
    const row1 = container.querySelector('[data-rowindex="1"]');
    fireEvent.click(row1);
    await waitFor(() => expect(row1.className).toContain("my-selected"));
    expect(row0.className).toContain("my-selected");

    expect(onSelectChange).toHaveBeenCalled();
  });

  it("表头全选：全部行高亮", async () => {
    const { container } = render(
      <DataGrid
        rowKey="id"
        columns={columns}
        data={makeData(10)}
        selectMode="multiple"
        rowSelectClassName="my-selected"
        onSelectChange={() => {}}
        __testHeight={400}
      />
    );
    await waitFor(() =>
      expect(container.querySelectorAll(".tablex-table-row").length).toBeGreaterThan(0)
    );

    // 表头全选 checkbox
    const headCheckbox = container.querySelector(
      '.tablex-table-head-container input[type="checkbox"]'
    );
    expect(headCheckbox).toBeTruthy();
    fireEvent.click(headCheckbox);

    await waitFor(() => {
      const selected = container.querySelectorAll(".my-selected");
      expect(selected.length).toBe(10);
    });
  });

  it("rowSelection.areaSelectEnabled 动态切换立即生效", async () => {
    const data = makeData(10);
    const onChange = vi.fn();
    const { container, rerender } = render(
      <DataGrid
        rowKey="id"
        columns={columns}
        data={data}
        rowSelection={{
          type: "checkbox",
          areaSelectEnabled: true,
          onChange
        }}
        __testHeight={400}
      />
    );
    await waitFor(() =>
      expect(container.querySelectorAll(".tablex-table-row").length).toBeGreaterThan(0)
    );

    const dragSelect = (fromIdx, toIdx) => {
      const fromRow = container.querySelector(`[data-rowindex="${fromIdx}"]`);
      const toRow = container.querySelector(`[data-rowindex="${toIdx}"]`);
      const fromCell = fromRow.querySelector(".tablex-table-row-cell");
      fireEvent.mouseDown(fromCell, { clientX: 20, clientY: 100 });
      fireEvent.mouseMove(window, { clientX: 20, clientY: 220 });
      fireEvent.mouseUp(toRow, { clientX: 20, clientY: 220 });
    };

    // areaSelectEnabled=true：拖拽勾选 0~2 行
    dragSelect(0, 2);
    await waitFor(() => {
      expect(onChange).toHaveBeenCalled();
      const [keys] = onChange.mock.calls[onChange.mock.calls.length - 1];
      expect(keys).toEqual(["row-0", "row-1", "row-2"]);
    });

    // 动态关闭 areaSelectEnabled=false：拖拽不再触发区域勾选
    onChange.mockClear();
    rerender(
      <DataGrid
        rowKey="id"
        columns={columns}
        data={data}
        rowSelection={{
          type: "checkbox",
          areaSelectEnabled: false,
          onChange
        }}
        __testHeight={400}
      />
    );
    dragSelect(4, 6);
    expect(onChange).not.toHaveBeenCalled();

    // 再次开启 areaSelectEnabled=true：拖拽恢复生效
    rerender(
      <DataGrid
        rowKey="id"
        columns={columns}
        data={data}
        rowSelection={{
          type: "checkbox",
          areaSelectEnabled: true,
          onChange
        }}
        __testHeight={400}
      />
    );
    dragSelect(4, 6);
    await waitFor(() => {
      expect(onChange).toHaveBeenCalled();
      const [keys] = onChange.mock.calls[onChange.mock.calls.length - 1];
      expect(keys).toEqual(["row-0", "row-1", "row-2", "row-4", "row-5", "row-6"]);
    });
  });

  it("actions.selectAll / unSelectAll 无参调用同步更新行高亮、复选框与表头全选框", async () => {
    const actions = {};
    const onSelectChange = vi.fn();
    const onSelectAll = vi.fn();
    const onUnSelectAll = vi.fn();
    const { container } = render(
      <DataGrid
        rowKey="id"
        columns={columns}
        data={makeData(6)}
        selectMode="multiple"
        rowSelectClassName="my-selected"
        actions={actions}
        onSelectChange={onSelectChange}
        onSelectAll={onSelectAll}
        onUnSelectAll={onUnSelectAll}
        __testHeight={400}
      />
    );
    await waitFor(() =>
      expect(container.querySelectorAll(".tablex-table-row").length).toBe(6)
    );

    // silent=true 时不改动状态也不触发回调
    expect(actions.selectAll(true)).toHaveLength(6);
    expect(container.querySelectorAll(".my-selected").length).toBe(0);
    expect(onSelectChange).not.toHaveBeenCalled();

    // 默认无参调用 selectAll()：行高亮、复选框、表头全选框均勾选，且回调各触发一次
    actions.selectAll();
    await waitFor(() => {
      expect(container.querySelectorAll(".my-selected").length).toBe(6);
      expect(
        container.querySelectorAll(".tablex-table-row .tablex__checkbox--checked").length
      ).toBe(6);
      expect(
        container.querySelector(".tablex-table-head-container .tablex__checkbox--checked")
      ).toBeTruthy();
    });
    expect(onSelectAll).toHaveBeenCalledTimes(1);
    expect(onSelectChange).toHaveBeenCalledTimes(1);

    // 默认无参调用 unSelectAll()：清空行高亮与复选框
    actions.unSelectAll();
    await waitFor(() => {
      expect(container.querySelectorAll(".my-selected").length).toBe(0);
      expect(
        container.querySelectorAll(".tablex-table-row .tablex__checkbox--checked").length
      ).toBe(0);
      expect(
        container.querySelector(".tablex-table-head-container .tablex__checkbox--checked")
      ).toBeNull();
    });
    expect(onUnSelectAll).toHaveBeenCalledTimes(1);
    expect(onSelectChange).toHaveBeenCalledTimes(2);
  });
});
