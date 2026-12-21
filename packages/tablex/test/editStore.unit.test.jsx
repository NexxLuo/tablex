import { describe, it, expect, vi } from "vitest";
import EditStore, {
  replaceRowsInData,
  filterTreeExcludingKeys
} from "../src/editStore.js";

describe("EditStore 纯逻辑单元测试", () => {
  describe("replaceRowsInData & filterTreeExcludingKeys 不可变工具", () => {
    it("replaceRowsInData：树形替换仅更新命中节点与祖先路径，未受影响兄弟保持原引用", () => {
      const sibling = Object.freeze({ id: "p2", name: "父2" });
      const untouchedChild = Object.freeze({ id: "c2", name: "子2" });
      const targetChild = Object.freeze({ id: "c1", name: "子1" });
      const parent1 = Object.freeze({
        id: "p1",
        name: "父1",
        children: Object.freeze([targetChild, untouchedChild])
      });
      const tree = Object.freeze([parent1, sibling]);

      const replaced = new Map([["c1", { id: "c1", name: "子1-新" }]]);
      const next = replaceRowsInData(tree, replaced, "id");

      expect(next).not.toBe(tree);
      expect(next[1]).toBe(sibling); // 兄弟节点引用不变
      expect(next[0]).not.toBe(parent1); // 祖先节点生成新引用
      expect(next[0].children[0].name).toBe("子1-新");
      expect(next[0].children[1]).toBe(untouchedChild); // 未改子节点引用不变
      // 原始冻结树未被修改
      expect(targetChild.name).toBe("子1");
    });

    it("replaceRowsInData：空替换集合直接返回原引用", () => {
      const data = [{ id: "1", name: "a" }];
      expect(replaceRowsInData(data, new Map(), "id")).toBe(data);
      expect(replaceRowsInData(data, {}, "id")).toBe(data);
    });

    it("filterTreeExcludingKeys：不可变过滤树节点，绝不修改冻结节点的 children", () => {
      const c1 = Object.freeze({ id: "c1", name: "留" });
      const c2 = Object.freeze({ id: "c2", name: "删" });
      const p1 = Object.freeze({
        id: "p1",
        name: "父1",
        children: Object.freeze([c1, c2])
      });
      const p2 = Object.freeze({ id: "p2", name: "父2" });
      const tree = Object.freeze([p1, p2]);

      const next = filterTreeExcludingKeys(tree, new Set(["c2"]), "id");
      expect(next).not.toBe(tree);
      expect(next[1]).toBe(p2);
      expect(next[0].children).toEqual([c1]);
      // 原始冻结节点 children 未被原地改写
      expect(p1.children).toHaveLength(2);
    });
  });

  describe("非受控模式（dataControled = false）", () => {
    it("单行与批量写入均原地更新工作行、不覆盖 rowKey，并精准 bump 版本信号", () => {
      const store = new EditStore("id");
      const r1 = { id: "1", name: "a", remark: "r1", total: 10, hiddenMeta: "" };
      const r2 = { id: "2", name: "b", remark: "r2", total: 20, hiddenMeta: "" };
      store.syncData([r1, r2], "id");

      const rowListener = vi.fn();
      store.rowVersionSignal.subscribe(rowListener);

      // 1. 单行写入：仅 bump 被改行 1 的版本号，未改行 2 版本号不变
      const mod1 = store.writeValues(
        { id: "hack-id", name: "a1", hiddenMeta: "p" },
        r1,
        { dataControled: false }
      );
      expect(mod1).toHaveLength(1);
      expect(mod1[0]).toBe(r1); // 保持原对象引用
      expect(r1.id).toBe("1"); // rowKey 不可被覆盖
      expect(r1.name).toBe("a1");
      expect(r1.hiddenMeta).toBe("p");
      expect(rowListener).toHaveBeenCalledTimes(1);
      expect(store.rowVersionSignal.get()["1"]).toBe(1);
      expect(store.rowVersionSignal.get()["2"]).toBeUndefined();

      // 2. 再次写入同行：版本递增
      store.writeValues({ total: 99 }, r1, { dataControled: false });
      expect(r1.total).toBe(99);
      expect(rowListener).toHaveBeenCalledTimes(2);
      expect(store.rowVersionSignal.get()["1"]).toBe(2);
      expect(store.rowVersionSignal.get()["2"]).toBeUndefined();

      // 3. 批量数组协议写入
      const modBatch = store.writeValues(
        [
          { id: "1", remark: "r1-new" },
          { id: "2", name: "b1" }
        ],
        null,
        { dataControled: false }
      );
      expect(modBatch).toEqual([r1, r2]);
      expect(r1.remark).toBe("r1-new");
      expect(r2.name).toBe("b1");
      expect(store.rowVersionSignal.get()["1"]).toBe(3);
      expect(store.rowVersionSignal.get()["2"]).toBe(1);
    });

    it("getFlatRows 命中单槽缓存，data 引用不变时不重复遍历", () => {
      const store = new EditStore("id");
      const data = [{ id: "1", children: [{ id: "1-1" }] }];
      store.syncData(data, "id");

      const first = store.getFlatRows();
      const second = store.getFlatRows();
      expect(first).toBe(second);
      expect(first.map(r => r.id)).toEqual(["1", "1-1"]);

      // data 引用更新后缓存自动失效
      const data2 = [{ id: "2" }];
      store.syncData(data2, "id");
      const third = store.getFlatRows();
      expect(third).not.toBe(first);
      expect(third.map(r => r.id)).toEqual(["2"]);
    });
  });

  describe("受控模式（dataControled = true）", () => {
    it("写时按行浅拷贝，绝不改动冻结行；多次写入累积在同一草稿上", () => {
      const store = new EditStore("id");
      const r1 = Object.freeze({ id: "1", a: "a0", b: "b0" });
      const r2 = Object.freeze({ id: "2", a: "a2", b: "b2" });
      const data = Object.freeze([r1, r2]);
      store.syncData(data, "id");

      store.writeValues({ a: "a1" }, r1, { dataControled: true });
      store.writeValues({ b: "b1" }, r1, { dataControled: true });

      // 原对象完全不变
      expect(r1.a).toBe("a0");
      expect(r1.b).toBe("b0");

      // getEffectiveRow 即使传旧引用或 key 均返回最新草稿
      const eff1 = store.getEffectiveRow(r1);
      const eff2 = store.getEffectiveRow("1");
      expect(eff1).toBe(eff2);
      expect(eff1).toEqual({ id: "1", a: "a1", b: "b1" });
      expect(store.getEffectiveRow(r2)).toBe(r2);

      // getFlatRows 返回带草稿的列表
      const flat = store.getFlatRows();
      expect(flat[0]).toEqual({ id: "1", a: "a1", b: "b1" });
      expect(flat[1]).toBe(r2);
    });

    it("syncData(clearStaleDrafts=true) 仅清理引用已变或被删除行的草稿，保留未变行的草稿", () => {
      const store = new EditStore("id");
      const r1 = Object.freeze({ id: "1", name: "旧1" });
      const r2 = Object.freeze({ id: "2", name: "旧2" });
      const r3 = Object.freeze({ id: "3", name: "旧3" });
      store.syncData([r1, r2, r3], "id");

      store.writeValues({ name: "草稿1" }, r1, { dataControled: true });
      store.writeValues({ name: "草稿2" }, r2, { dataControled: true });
      store.writeValues({ name: "草稿3" }, r3, { dataControled: true });

      // 外部仅替换 r1、保留 r2 原引用、移除 r3
      const r1New = Object.freeze({ id: "1", name: "外部新1" });
      store.syncData([r1New, r2], "id", { clearStaleDrafts: true });

      expect(store.drafts.has("1")).toBe(false);
      expect(store.drafts.has("2")).toBe(true);
      expect(store.drafts.has("3")).toBe(false);
      expect(store.getEffectiveRow("1").name).toBe("外部新1");
      expect(store.getEffectiveRow("2").name).toBe("草稿2");
    });

    it("rollback 清空草稿并对被草稿覆盖过的行 bump rowVersionSignal", () => {
      const store = new EditStore("id");
      const r1 = Object.freeze({ id: "1", name: "原值" });
      store.syncData([r1], "id");

      store.writeValues({ name: "草稿" }, r1, { dataControled: true });
      expect(store.getEffectiveRow("1").name).toBe("草稿");

      const prevRowVer = store.rowVersionSignal.get()["1"] || 0;
      store.rollback([r1]);
      expect(store.drafts.size).toBe(0);
      expect(store.getEffectiveRow("1").name).toBe("原值");
      expect(store.rowVersionSignal.get()["1"]).toBe(prevRowVer + 1);
    });
  });

  describe("会话增删改组合与 getModifiedData 派生", () => {
    it("新增行后编辑再删除：不计入 deletedRows，也不残留在 inserted/changed", () => {
      const store = new EditStore("id");
      const orig = { id: "1", name: "原1" };
      store.syncData([orig], "id");

      const added = { id: "new-1", name: "" };
      store.recordInserted([added], [orig, added]);
      store.writeValues({ name: "临时新增" }, added, { dataControled: false });
      store.recordDeleted([added], [orig]);

      const state = store.getModifiedData({
        ignoreEmptyRow: true,
        addAsChanged: false,
        isEmptyRow: r => !r.name
      });
      expect(state.inserted).toHaveLength(0);
      expect(state.changed).toHaveLength(0);
      expect(state.deleted).toHaveLength(0);
      expect(state.data).toEqual([orig]);
    });

    it("已有行编辑后删除：归入 deletedRows 且包含编辑前/后记录，不再出现在 changed", () => {
      const store = new EditStore("id");
      const orig = Object.freeze({ id: "1", name: "原1" });
      store.syncData([orig], "id");

      store.writeValues({ name: "删前改过" }, orig, { dataControled: true });
      store.recordDeleted([orig], []);

      const state = store.getModifiedData({ dataControled: true });
      expect(state.changed).toHaveLength(0);
      expect(state.deleted).toHaveLength(1);
      expect(state.deleted[0].name).toBe("删前改过");
    });

    it("ignoreEmptyRow 与 addAsChanged 组合正确过滤新增行", () => {
      const store = new EditStore("id");
      const a1 = { id: "a1", name: "" }; // 空行
      const a2 = { id: "a2", name: "模板默认值" }; // 非空但未手动编辑
      const a3 = { id: "a3", name: "" }; // 将被编辑
      store.recordInserted([a1, a2, a3], [a1, a2, a3]);
      store.writeValues({ name: "手填" }, a3, { dataControled: false });

      const isEmptyRow = r => !r.name;

      // addAsChanged=false, ignoreEmptyRow=true：仅 a3 进 inserted，a1 从 data 剔除
      const res1 = store.getModifiedData({
        ignoreEmptyRow: true,
        addAsChanged: false,
        isEmptyRow
      });
      expect(res1.inserted.map(r => r.id)).toEqual(["a3"]);
      expect(res1.data.map(r => r.id)).toEqual(["a2", "a3"]);

      // addAsChanged=true, ignoreEmptyRow=true：a2、a3 均进 inserted，a1 仍被过滤
      const res2 = store.getModifiedData({
        ignoreEmptyRow: true,
        addAsChanged: true,
        isEmptyRow
      });
      expect(res2.inserted.map(r => r.id)).toEqual(["a2", "a3"]);

      // addAsChanged=true, ignoreEmptyRow=false：a1、a2、a3 全部保留
      const res3 = store.getModifiedData({
        ignoreEmptyRow: false,
        addAsChanged: true,
        isEmptyRow
      });
      expect(res3.inserted.map(r => r.id)).toEqual(["a1", "a2", "a3"]);
      expect(res3.data.map(r => r.id)).toEqual(["a1", "a2", "a3"]);
    });
  });

  describe("动态切换 rowKey 与缺失主键行防护", () => {
    it("syncData 切换 rowKey 后按新主键索引并清理旧会话草稿", () => {
      const store = new EditStore("acct_id");
      const r1 = { acct_id: "a1", name: "科目1" };
      const r2 = { acct_id: "a2", name: "科目2" };
      store.syncData([r1, r2], "acct_id");
      store.writeValues({ name: "科目1-草稿" }, r1, { dataControled: true });
      expect(store.drafts.size).toBe(1);

      const s1 = { req_id: "q1", code: "REQ_001" };
      const s2 = { req_id: "q2", code: "REQ_002" };
      const s3 = { req_id: "q3", code: "REQ_003" };
      store.syncData([s1, s2, s3], "req_id");

      expect(store.rowKey).toBe("req_id");
      expect(store.drafts.size).toBe(0);
      expect(store.changedKeys.size).toBe(0);
      expect(store.getEffectiveRow(s1)).toBe(s1);
      expect(store.getEffectiveRow(s2)).toBe(s2);
      expect(store.getEffectiveRow(s3)).toBe(s3);
    });

    it("数据行缺少 rowKey 字段时 getEffectiveRow 返回原行对象，不因 undefined 键冲突全部指向末行", () => {
      const store = new EditStore("id");
      const r1 = { name: "第一行" };
      const r2 = { name: "第二行" };
      const r3 = { name: "第三行" };
      store.syncData([r1, r2, r3], "id");

      expect(store.getEffectiveRow(r1)).toBe(r1);
      expect(store.getEffectiveRow(r2)).toBe(r2);
      expect(store.getEffectiveRow(r3)).toBe(r3);
      expect(store.getEffectiveRow(undefined)).toBeUndefined();
      expect(store.getEffectiveRow(null)).toBeNull();
    });
  });
});
