import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import DataGrid from "../src/index.js";

function makeData(count, prefix = "row") {
  return new Array(count).fill(0).map((_, i) => ({
    id: prefix + "-" + i,
    name: "名称-" + i,
    value: i % 10
  }));
}

const columns = [
  { key: "id", dataIndex: "id", title: "ID", width: 150 },
  { key: "name", dataIndex: "name", title: "名称", width: 200 },
  { key: "value", dataIndex: "value", title: "值", width: 100 }
];

// 挂载的行元素集合（虚拟窗口内）
function mountedRows(container) {
  return Array.from(container.querySelectorAll(".tablex-table-row"));
}

function rowIndexes(container) {
  return mountedRows(container)
    .map(r => Number(r.dataset.rowindex))
    .filter(i => !isNaN(i));
}

describe("基础渲染与虚拟窗口", () => {
  it("渲染表头与视口内的行", async () => {
    const { container } = render(
      <DataGrid
        rowKey="id"
        columns={columns}
        data={makeData(1000)}
        __testHeight={400}
      />
    );

    await waitFor(() => {
      expect(mountedRows(container).length).toBeGreaterThan(0);
    });

    // 视口 400 - 表头 40 - 2 = 358px / 40px ≈ 9 行 + 两侧 overscan
    const idxs = rowIndexes(container);
    expect(idxs).toContain(0);
    expect(mountedRows(container).length).toBeLessThan(30);
    // 首行内容正确
    expect(container.querySelector('[data-rowindex="0"]').textContent).toContain(
      "row-0"
    );
  });

  it("列引用稳定时行级 memo 生效：无关重渲不重建行 DOM", async () => {
    const data = makeData(50);
    const { container, rerender } = render(
      <DataGrid
        rowKey="id"
        columns={columns}
        data={data}
        __testHeight={400}
      />
    );
    await waitFor(() => expect(mountedRows(container).length).toBeGreaterThan(0));

    const firstRowBefore = container.querySelector('[data-rowindex="0"]');
    // 无关 props 变化（引用稳定的数据/列）
    rerender(
      <DataGrid
        rowKey="id"
        columns={columns}
        data={data}
        bordered={true}
        __testHeight={400}
      />
    );
    const firstRowAfter = container.querySelector('[data-rowindex="0"]');
    expect(firstRowAfter).toBe(firstRowBefore);
  });

  it("行数据 rowKey 为 null/undefined/object 时不报错且正常渲染", async () => {
    const data = [
      { id: "r0", _key: null, name: "空主键行", value: 1 },
      { id: "r1", _key: undefined, name: "未定义主键行", value: 2 },
      { id: "r2", _key: { raw: 3 }, name: "对象主键行", value: 3 },
      { id: "r3", _key: 0, name: "数字零主键行", value: 4 }
    ];
    const { container } = render(
      <DataGrid
        rowKey="_key"
        columns={columns}
        data={data}
        __testHeight={400}
      />
    );

    await waitFor(() => {
      expect(mountedRows(container).length).toBe(4);
    });

    expect(container.querySelector('[data-rowindex="0"]').textContent).toContain(
      "空主键行"
    );
    expect(container.querySelector('[data-rowindex="2"]').textContent).toContain(
      "对象主键行"
    );
    expect(container.querySelector('[data-rowindex="3"]').textContent).toContain(
      "数字零主键行"
    );
  });

  it("虚拟模式下 autoRowHeight 测量实际行高且支持动态开关切换", async () => {
    const heights = [85, 169, 232];
    const origOffsetHeight = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      "offsetHeight"
    );
    Object.defineProperty(HTMLElement.prototype, "offsetHeight", {
      configurable: true,
      get() {
        if (this.classList && this.classList.contains("tablex-table-row")) {
          const idx = Number(this.dataset.rowindex);
          if (!isNaN(idx) && heights[idx] !== undefined) {
            return heights[idx];
          }
          return 40;
        }
        return origOffsetHeight && origOffsetHeight.get
          ? origOffsetHeight.get.call(this)
          : 0;
      }
    });

    try {
      const data = makeData(10);
      const { container, rerender } = render(
        <DataGrid
          rowKey="id"
          columns={columns}
          data={data}
          autoRowHeight={true}
          __testHeight={400}
        />
      );

      await waitFor(() => {
        const r1 = container.querySelector('[data-rowindex="1"]');
        expect(r1).not.toBeNull();
        expect(r1.style.top).toBe("85px");
      });

      const r0 = container.querySelector('[data-rowindex="0"]');
      const r1 = container.querySelector('[data-rowindex="1"]');
      const r2 = container.querySelector('[data-rowindex="2"]');
      expect(r0.style.top).toBe("0px");
      expect(r0.style.minHeight).toBe("85px");
      expect(r1.style.top).toBe("85px");
      expect(r1.style.minHeight).toBe("169px");
      expect(r2.style.top).toBe("254px");
      expect(r2.style.minHeight).toBe("232px");

      // 动态关闭 autoRowHeight：恢复固定行高 40px
      rerender(
        <DataGrid
          rowKey="id"
          columns={columns}
          data={data}
          autoRowHeight={false}
          __testHeight={400}
        />
      );
      await waitFor(() => {
        const row1 = container.querySelector('[data-rowindex="1"]');
        expect(row1.style.top).toBe("40px");
        expect(row1.style.height).toBe("40px");
      });

      // 重新开启 autoRowHeight：重新测量并按实际高度排布
      rerender(
        <DataGrid
          rowKey="id"
          columns={columns}
          data={data}
          autoRowHeight={true}
          __testHeight={400}
        />
      );
      await waitFor(() => {
        const row1 = container.querySelector('[data-rowindex="1"]');
        expect(row1.style.top).toBe("85px");
        expect(row1.style.minHeight).toBe("169px");
      });
    } finally {
      if (origOffsetHeight) {
        Object.defineProperty(
          HTMLElement.prototype,
          "offsetHeight",
          origOffsetHeight
        );
      } else {
        delete HTMLElement.prototype.offsetHeight;
      }
    }
  });

  it("autoRowHeight 下 expandedRowRender 展开行首次测量即按内容高度排布且重渲不塌陷", async () => {
    const expandedHeights = {
      "row-0": 63,
      "row-1": 126
    };
    const origOffsetHeight = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      "offsetHeight"
    );
    Object.defineProperty(HTMLElement.prototype, "offsetHeight", {
      configurable: true,
      get() {
        if (
          this.classList &&
          this.classList.contains("tablex-row-expandedRowRender")
        ) {
          const id = this.firstElementChild && this.firstElementChild.dataset.id;
          return expandedHeights[id] || 40;
        }
        if (this.classList && this.classList.contains("tablex-table-row")) {
          // 模拟 position:absolute 的展开子节点不撑开外层行，行自身始终为 40px
          return 40;
        }
        return origOffsetHeight && origOffsetHeight.get
          ? origOffsetHeight.get.call(this)
          : 0;
      }
    });

    try {
      const data = makeData(4);
      const renderProps = {
        rowKey: "id",
        columns,
        data,
        autoRowHeight: true,
        expandedRowKeys: ["row-0", "row-1"],
        expandedRowRender: record => (
          <div data-id={record.id}>expanded-{record.id}</div>
        ),
        __testHeight: 400
      };
      const { container, rerender } = render(<DataGrid {...renderProps} />);

      // 首次展开即按 .tablex-row-expandedRowRender 实测高度(63 / 126)排布，不卡在默认 100px
      await waitFor(() => {
        const exp0 = container.querySelector('[data-rowindex="1"]');
        expect(exp0).not.toBeNull();
        expect(exp0.style.minHeight).toBe("63px");
      });

      const exp0 = container.querySelector('[data-rowindex="1"]');
      const row1 = container.querySelector('[data-rowindex="2"]');
      const exp1 = container.querySelector('[data-rowindex="3"]');
      const row2 = container.querySelector('[data-rowindex="4"]');
      expect(exp0.style.top).toBe("40px");
      expect(row1.style.top).toBe("103px");
      expect(exp1.style.top).toBe("143px");
      expect(exp1.style.minHeight).toBe("126px");
      expect(row2.style.top).toBe("269px");

      // 模拟再次点击“展开所有”触发 expandedRowKeys 新引用重渲：高度保持一致，不塌陷为 40px
      rerender(
        <DataGrid {...renderProps} expandedRowKeys={["row-0", "row-1"]} />
      );
      await waitFor(() => {
        expect(container.querySelector('[data-rowindex="1"]').style.minHeight).toBe(
          "63px"
        );
        expect(container.querySelector('[data-rowindex="3"]').style.minHeight).toBe(
          "126px"
        );
        expect(container.querySelector('[data-rowindex="4"]').style.top).toBe(
          "269px"
        );
      });
    } finally {
      if (origOffsetHeight) {
        Object.defineProperty(
          HTMLElement.prototype,
          "offsetHeight",
          origOffsetHeight
        );
      } else {
        delete HTMLElement.prototype.offsetHeight;
      }
    }
  });

  it("autoHeight + autoRowHeight 全量测量撑开表格高度且无内部纵向滚动条，超 maxHeight 时恢复纵向滚动", async () => {
    const heights = [100, 150, 200, 250, 300]; // 总高 1000px
    const origOffsetHeight = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      "offsetHeight"
    );
    Object.defineProperty(HTMLElement.prototype, "offsetHeight", {
      configurable: true,
      get() {
        if (this.classList && this.classList.contains("tablex-table-row")) {
          const idx = Number(this.dataset.rowindex);
          if (!isNaN(idx) && heights[idx] !== undefined) {
            return heights[idx];
          }
          return 40;
        }
        return origOffsetHeight && origOffsetHeight.get
          ? origOffsetHeight.get.call(this)
          : 0;
      }
    });

    try {
      const data = makeData(5);
      const { container, rerender } = render(
        <DataGrid
          rowKey="id"
          columns={columns}
          data={data}
          autoHeight={true}
          autoRowHeight={true}
          __testHeight={400}
        />
      );

      // 无 maxHeight：5 行全部挂载，表体滚动容器高度等于实测总高 1000px 且禁止内部纵向滚动
      await waitFor(() => {
        const scroller = container.querySelector(".tablex-main .tablex-table-body > div");
        expect(scroller).not.toBeNull();
        expect(scroller.style.height).toBe("1000px");
      });

      expect(mountedRows(container).length).toBe(5);
      const scroller = container.querySelector(".tablex-main .tablex-table-body > div");
      expect(scroller.style.overflowY).toBe("hidden");
      expect(scroller.firstElementChild.style.height).toBe("1000px");

      // 设置 maxHeight 小于实测总高时：受 maxHeight 限制并恢复内部纵向滚动
      rerender(
        <DataGrid
          rowKey="id"
          columns={columns}
          data={data}
          autoHeight={true}
          autoRowHeight={true}
          maxHeight={300}
          __testHeight={400}
        />
      );
      await waitFor(() => {
        const cappedScroller = container.querySelector(".tablex-main .tablex-table-body > div");
        expect(cappedScroller.style.height).toBe("258px"); // 300 - header(40) - border(2)
        expect(cappedScroller.style.overflow).toBe("auto");
      });

      // 模拟容器宽度变化 / resetAfterIndex 触发 measure() 清空缓存后，已挂载行仍保留实测高度，不塌回 40px
      const tableRef = React.createRef();
      rerender(
        <DataGrid
          ref={tableRef}
          rowKey="id"
          columns={columns}
          data={data}
          autoHeight={true}
          autoRowHeight={true}
          __testHeight={400}
        />
      );
      await waitFor(() => {
        const s = container.querySelector(".tablex-main .tablex-table-body > div");
        expect(s.style.height).toBe("1000px");
      });
      tableRef.current.resetAfterIndex(0);
      await waitFor(() => {
        const r1 = container.querySelector('[data-rowindex="1"]');
        expect(r1.style.top).toBe("100px");
        expect(r1.style.minHeight).toBe("150px");
      });
    } finally {
      if (origOffsetHeight) {
        Object.defineProperty(
          HTMLElement.prototype,
          "offsetHeight",
          origOffsetHeight
        );
      } else {
        delete HTMLElement.prototype.offsetHeight;
      }
    }
  });
});
