import { createSignal } from "react-base-datagrid/lib/signal";
import { treeToFlatten } from "./utils";

/**
 * 不可变替换数据中的指定行(平表数组/树形结构均支持，不修改原数组和原节点)
 * @param {Array} data 数据(树或平表)
 * @param {Map|Object} replacedRowsMap Map<rowKey, row> 或 { [rowKey]: row }
 * @param {String} rowKey
 * @returns {Array} 新数据结构(未被替换的路径保持原引用)
 */
export function replaceRowsInData(data, replacedRowsMap, rowKey) {
  if (!Array.isArray(data) || !replacedRowsMap) return data || [];
  const isMap = replacedRowsMap instanceof Map;
  if (isMap ? replacedRowsMap.size === 0 : Object.keys(replacedRowsMap).length === 0) {
    return data;
  }

  const walk = rows => {
    let changed = false;
    const next = rows.map(r => {
      if (!r || typeof r !== "object") return r;
      const k = r[rowKey];
      const rep = isMap ? replacedRowsMap.get(k) : replacedRowsMap[k];
      const hasChildren = r.children instanceof Array && r.children.length > 0;
      const nextChildren = hasChildren ? walk(r.children) : r.children;
      const childrenChanged = hasChildren && nextChildren !== r.children;
      if (rep || childrenChanged) {
        changed = true;
        return rep
          ? hasChildren
            ? Object.assign({}, rep, { children: nextChildren })
            : rep
          : Object.assign({}, r, { children: nextChildren });
      }
      return r;
    });
    return changed ? next : rows;
  };

  return walk(data);
}

/**
 * 不可变过滤树/数组：剔除 excludeKeys 中的节点，不原地修改原节点的 children
 * @param {Array} data
 * @param {Set} excludeKeys
 * @param {String} rowKey
 * @returns {Array}
 */
export function filterTreeExcludingKeys(data, excludeKeys, rowKey) {
  if (!Array.isArray(data) || !excludeKeys || excludeKeys.size === 0) {
    return data || [];
  }

  const walk = rows => {
    let changed = false;
    const next = [];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (!r || typeof r !== "object") {
        next.push(r);
        continue;
      }
      if (excludeKeys.has(r[rowKey])) {
        changed = true;
        continue;
      }
      const hasChildren = r.children instanceof Array && r.children.length > 0;
      if (hasChildren) {
        const nextChildren = walk(r.children);
        if (nextChildren !== r.children) {
          changed = true;
          next.push(Object.assign({}, r, { children: nextChildren }));
          continue;
        }
      }
      next.push(r);
    }
    return changed ? next : rows;
  };

  return walk(data);
}

/**
 * EditableTable 的单一事实源 Store：
 * - 统一承载工作数据、受控写时拷贝草稿、增删改会话标记与细粒度版本信号；
 * - 消除 state.flatData / nextData / insertedData / changedRows / deletedData 多副本同步问题；
 * - 通过 dataControled 区分写入策略：
 *   1. dataControled = false（内置编辑工作副本 / editAll / editorNoBorder / 无 editTools）：
 *      原地更新当前工作行 + 版本号 signal 精准重渲染，同时保护 shouldClone 模式的原始 props.data
 *      并 100% 兼容非克隆模式下外部 row.xxx = yyy 及直读 dataSource；
 *   2. dataControled = true（严格受控模式）：
 *      写时按行浅拷贝（Copy-on-Write）进 drafts，绝不原地修改原始 props.data。
 */
export default class EditStore {
  constructor(rowKey = "id") {
    this.rowKey = rowKey;
    this.data = [];
    this.drafts = new Map();
    this.changedKeys = new Set();
    this.insertedKeys = new Set();
    this.deletedRows = new Map();

    // 单槽派生缓存：按 data 引用缓存平铺列表与 key -> row 映射
    this._flatCache = {
      dataRef: null,
      rowKey: null,
      list: [],
      map: new Map()
    };

    // 行级版本 signal：{ [rowKey]: ver } —— 编辑输入 / modifyData / 受控回滚时仅重渲受影响行，
    // 既保证同行跨列条件编辑器(如 editor 中根据 row.type 切换组件)与只读计算列实时联动，
    // 又保证其余数万行完全不重渲染
    this.rowVersionSignal = createSignal({});
  }

  _ensureFlatCache() {
    if (
      this._flatCache.dataRef !== this.data ||
      this._flatCache.rowKey !== this.rowKey
    ) {
      const list = treeToFlatten(this.data || []).list;
      const map = new Map();
      const rk = this.rowKey;
      for (let i = 0; i < list.length; i++) {
        const r = list[i];
        if (r && typeof r === "object" && r[rk] != null) {
          map.set(r[rk], r);
        }
      }
      this._flatCache = {
        dataRef: this.data,
        rowKey: rk,
        list,
        map
      };
    }
    return this._flatCache;
  }

  /**
   * 同步工作数据基线。
   * 当 clearStaleDrafts = true（例如外部 props.data 推送更新）时，
   * 若某行的基线引用已变化或已被移除，自动清理该行的旧草稿，防止旧草稿覆盖外部新值。
   */
  syncData(data, rowKey, { clearStaleDrafts = false, notify = false } = {}) {
    const nextRowKey = rowKey || this.rowKey;
    const rowKeyChanged = nextRowKey !== this.rowKey;
    this.rowKey = nextRowKey;
    const nextData = Array.isArray(data) ? data : [];
    if (rowKeyChanged) {
      this.drafts.clear();
      this.changedKeys.clear();
      this.insertedKeys.clear();
      this.deletedRows.clear();
      this.data = nextData;
      return;
    }
    if (clearStaleDrafts && this.drafts.size > 0 && nextData !== this.data) {
      const prevMap = this._ensureFlatCache().map;
      this.data = nextData;
      const nextMap = this._ensureFlatCache().map;
      const staleKeys = [];
      this.drafts.forEach((_, k) => {
        const nextRow = nextMap.get(k);
        if (!nextRow || nextRow !== prevMap.get(k)) {
          staleKeys.push(k);
        }
      });
      if (staleKeys.length > 0) {
        staleKeys.forEach(k => {
          this.drafts.delete(k);
          this.changedKeys.delete(k);
        });
        if (notify) {
          this._bumpRowVersions(staleKeys);
        }
      }
      return;
    }
    this.data = nextData;
  }

  /**
   * 统一读取入口：获取指定行/行key的当前有效行对象。
   * - dataControled 下存在草稿时返回草稿行；
   * - 否则返回当前工作行对象本身（保持引用身份，兼容外部 row.xxx = yyy）。
   */
  getEffectiveRow(rowOrKey) {
    if (rowOrKey === null || rowOrKey === undefined) return rowOrKey;
    const isObj = typeof rowOrKey === "object";
    const key = isObj ? rowOrKey[this.rowKey] : rowOrKey;
    if (key === null || key === undefined) {
      return isObj ? rowOrKey : null;
    }
    if (this.drafts.has(key)) {
      return this.drafts.get(key);
    }
    const current = this._ensureFlatCache().map.get(key);
    if (current) {
      return current;
    }
    return isObj ? rowOrKey : null;
  }

  /**
   * 获取当前所有平铺有效行（供 validateAll / validateData / findData 使用）。
   * 无受控草稿时直接命中单槽缓存，零额外分配。
   */
  getFlatRows() {
    const { list } = this._ensureFlatCache();
    if (this.drafts.size === 0) {
      return list;
    }
    const rk = this.rowKey;
    return list.map(r => {
      if (!r || typeof r !== "object") return r;
      return this.drafts.get(r[rk]) || r;
    });
  }

  _bumpRowVersions(keys) {
    if (!keys || keys.length === 0) return;
    const prev = this.rowVersionSignal.get();
    const next = Object.assign({}, prev);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      next[k] = (next[k] || 0) + 1;
    }
    this.rowVersionSignal.set(next);
  }

  /**
   * 统一写入入口（支持单行 { [field]: value } 与批量行数组两种协议）：
   * - dataControled = true：写时按行浅拷贝到 drafts，绝不改动 props.data 原对象；
   * - dataControled = false：原地写入当前工作行，零对象分配并保持行引用一致；
   * - 仅对受影响行 bump rowVersionSignal，同行跨列条件渲染/计算列实时联动，其余行零重渲染。
   */
  writeValues(values, row, { dataControled = false } = {}) {
    const rk = this.rowKey;
    const { map } = this._ensureFlatCache();
    const entries = [];

    if (Array.isArray(values)) {
      for (let i = 0; i < values.length; i++) {
        const item = values[i];
        if (item && typeof item === "object" && item[rk] != null) {
          entries.push({ key: item[rk], patch: item, fallbackRow: item });
        }
      }
    } else if (values && typeof values === "object" && row && typeof row === "object") {
      const key = row[rk];
      if (key != null) {
        entries.push({ key, patch: values, fallbackRow: row });
      }
    }

    const modifiedMap = new Map();
    const rowBumpSet = new Set();

    for (let i = 0; i < entries.length; i++) {
      const { key, patch, fallbackRow } = entries[i];
      const baseRow = map.get(key) || fallbackRow;
      if (!baseRow) continue;

      let targetRow;
      if (dataControled) {
        let draft = this.drafts.get(key);
        if (!draft) {
          draft = Object.assign({}, baseRow);
          this.drafts.set(key, draft);
        }
        targetRow = draft;
      } else {
        targetRow = baseRow;
      }

      const patchKeys = Object.keys(patch);
      for (let j = 0; j < patchKeys.length; j++) {
        const f = patchKeys[j];
        if (f !== rk) {
          targetRow[f] = patch[f];
        }
      }

      rowBumpSet.add(key);
      this.changedKeys.add(key);
      modifiedMap.set(key, targetRow);
    }

    this._bumpRowVersions(Array.from(rowBumpSet));
    return Array.from(modifiedMap.values());
  }

  /** 记录新增行（同步更新 data 与 insertedKeys） */
  recordInserted(rows, newData, { replace = false } = {}) {
    if (replace) {
      this.insertedKeys.clear();
    }
    this.syncData(newData, this.rowKey);
    const rk = this.rowKey;
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (r && typeof r === "object" && r[rk] != null) {
        this.insertedKeys.add(r[rk]);
      }
    }
  }

  /** 记录删除行（若删除的是本次会话新增的行，直接从会话集合移除，不计入 deletedRows） */
  recordDeleted(deletedRowsList, newData) {
    const rk = this.rowKey;
    for (let i = 0; i < deletedRowsList.length; i++) {
      const r = deletedRowsList[i];
      if (!r || typeof r !== "object") continue;
      const k = r[rk];
      if (this.insertedKeys.has(k)) {
        this.insertedKeys.delete(k);
        this.changedKeys.delete(k);
        this.drafts.delete(k);
      } else {
        this.deletedRows.set(k, this.drafts.get(k) || r);
        this.changedKeys.delete(k);
        this.drafts.delete(k);
      }
    }
    this.syncData(newData, this.rowKey);
  }

  /** 获取本次会话中仍存在的新增行（合并最新草稿） */
  getInsertedRows() {
    const { map } = this._ensureFlatCache();
    const res = [];
    this.insertedKeys.forEach(k => {
      if (!this.deletedRows.has(k) && map.has(k)) {
        res.push(this.getEffectiveRow(k));
      }
    });
    return res;
  }

  /** 获取本次会话的删除行（已自动排除新增后即删除的行） */
  getDeletedRows() {
    return Array.from(this.deletedRows.values());
  }

  /**
   * 获取已修改的数据行（供 validate() / getAllData().changedData 使用）：
   * 排除已删除行，以及 ignoreEmptyRow 为 true 时的空新增行。
   */
  getChangedRows({ ignoreEmptyRow = true, isEmptyRow = null } = {}) {
    const { map } = this._ensureFlatCache();
    const res = [];
    this.changedKeys.forEach(k => {
      if (this.deletedRows.has(k) || !map.has(k)) return;
      const row = this.getEffectiveRow(k);
      if (
        ignoreEmptyRow &&
        this.insertedKeys.has(k) &&
        typeof isEmptyRow === "function" &&
        isEmptyRow(row)
      ) {
        return;
      }
      res.push(row);
    });
    return res;
  }

  /**
   * 从单一事实源派生完整的变更集与最终数据树：
   * - 不产生副作用（不提前清空 drafts、不触发 setState），可安全在校验前/后任意调用。
   */
  getModifiedData({
    ignoreEmptyRow = true,
    addAsChanged = false,
    isEmptyRow = null,
    dataControled = false
  } = {}) {
    const rk = this.rowKey;
    const { map } = this._ensureFlatCache();

    const emptyInsertedKeys = new Set();
    const inserted = [];

    this.insertedKeys.forEach(k => {
      if (this.deletedRows.has(k) || !map.has(k)) return;
      const row = this.getEffectiveRow(k);
      const isEmpty =
        ignoreEmptyRow && typeof isEmptyRow === "function" && isEmptyRow(row);
      if (isEmpty) {
        emptyInsertedKeys.add(k);
        return;
      }
      if (addAsChanged === true || this.changedKeys.has(k)) {
        inserted.push(row);
      }
    });

    const changed = [];
    this.changedKeys.forEach(k => {
      if (
        this.insertedKeys.has(k) ||
        this.deletedRows.has(k) ||
        !map.has(k)
      ) {
        return;
      }
      changed.push(this.getEffectiveRow(k));
    });

    const deleted = this.getDeletedRows();

    let nextData = this.data;
    if (dataControled && this.drafts.size > 0) {
      nextData = replaceRowsInData(nextData, this.drafts, rk);
    }
    if (emptyInsertedKeys.size > 0) {
      nextData = filterTreeExcludingKeys(nextData, emptyInsertedKeys, rk);
    }

    return {
      data: nextData.slice(),
      inserted,
      changed,
      deleted
    };
  }

  /**
   * 提交本次编辑会话：
   * - 返回最新数组引用（顶层浅拷贝，促使 Table._getDataCache 刷新汇总/合并格，但不深拷贝行）；
   * - 受控模式下若未传入 finalData，按 drafts 不可变合成新树；
   * - 清空会话标记与版本 map。
   */
  commit({ dataControled = false, finalData = null } = {}) {
    let savedData = finalData;
    if (!savedData) {
      savedData =
        dataControled && this.drafts.size > 0
          ? replaceRowsInData(this.data, this.drafts, this.rowKey)
          : this.data;
    }
    savedData = Array.isArray(savedData) ? savedData.slice() : [];

    this.drafts.clear();
    this.changedKeys.clear();
    this.insertedKeys.clear();
    this.deletedRows.clear();
    this.rowVersionSignal.set({});
    this.data = savedData;
    return savedData;
  }

  /**
   * 回滚/重置本次编辑会话：
   * - 清空 drafts 与会话标记；
   * - 重置或 bump rowVersionSignal，确保受控态未换引用时视图立刻恢复原值。
   */
  rollback(restoredData) {
    const hadDrafts = this.drafts.size > 0;
    const prevDraftKeys = hadDrafts ? Array.from(this.drafts.keys()) : [];

    this.drafts.clear();
    this.changedKeys.clear();
    this.insertedKeys.clear();
    this.deletedRows.clear();
    if (hadDrafts) {
      // 受控态回滚时 props.data 引用未变，bump 被草稿覆盖过的行版本确保显示层立即还原
      this._bumpRowVersions(prevDraftKeys);
    } else {
      this.rowVersionSignal.set({});
    }
    if (Array.isArray(restoredData)) {
      this.data = restoredData;
    }
    return this.data;
  }

  /** 仅清空会话变更记录（如 setRows 等外部重置） */
  clearSession() {
    this.drafts.clear();
    this.changedKeys.clear();
    this.insertedKeys.clear();
    this.deletedRows.clear();
    this.rowVersionSignal.set({});
  }
}
