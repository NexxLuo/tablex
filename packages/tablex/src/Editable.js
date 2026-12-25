import React, { Fragment } from "react";
import ReactDom from "react-dom";
import PropTypes from "prop-types";
import cloneDeep from "lodash/cloneDeep";
import merge from "lodash/merge";
import Table from "./Table";
import { createSignal, useSelector } from "react-base-datagrid/lib/signal";
import EditStore from "./editStore";
import Editor from "./components/Editor";
import Validator from "./components/Validator";
import {
  treeToFlatten,
  treeToList,
  treeFilter,
  getTreeFromFlatData,
  cloneData,
  insertData,
  deleteData,
  distinctData,
  cloneColumnsShallow,
  rowsRefEqual,
  computeColumnsFingerprint,
  computePlainObjectFingerprint
} from "./utils";

import { message, Button, Popconfirm, Menu, Dropdown, Icon } from "./widgets";

import orderBy from "lodash/orderBy";
import "./styles.css";

//缺省空对象常量(保持引用稳定，避免缺省值的新对象击穿身份门控)
const EMPTY_OBJECT = {};

//列树中是否存在editingVisible配置
//(存在时编辑态切换会改变列集合，isEditing需参与formatColumns缓存key)
function columnsHaveEditingVisible(columns) {
  for (let i = 0; i < columns.length; i++) {
    let d = columns[i];
    if (d && typeof d === "object") {
      if ("editingVisible" in d) {
        return true;
      }
      if (
        d.children instanceof Array &&
        columnsHaveEditingVisible(d.children)
      ) {
        return true;
      }
    }
  }
  return false;
}

/**
 * 判断进入表格时是否应对 props.data 做隔离拷贝(保护原始数据源不被编辑污染)：
 * - 内置工具栏编辑(editTools 非空，且非 editAll / editorNoBorder / dataControled)：true；
 * - dataControled=true：false（受控模式通过 EditStore 写时按行浅拷贝隔离，不做全表深拷贝）；
 * - editAll / editorNoBorder / 无 editTools 且非 dataControled：false（共享行引用，兼容外部 row.xxx=yyy 直改与直读 dataSource）。
 */
function shouldClonePropsData(props) {
  if (props.editable !== true) return false;
  const editTools = props.editTools || [];
  if (!(editTools instanceof Array) || editTools.length === 0) {
    return false;
  }
  if (
    props.editAll === true ||
    props.editorNoBorder === true ||
    props.dataControled === true
  ) {
    return false;
  }
  return true;
}

/**
 * 编辑器单元格：订阅 EditStore 的本行版本号(rowVersionSignal[rowKey])。
 * 输入 → setEditValue → EditStore.writeValues → rowVersionSignal.set →
 * 仅本行重渲(不经过整表 setState 与其余行重算)，同时保证同行内依赖其他字段的条件编辑器
 * (如根据 row.type 切换 Select/Input)与只读计算列实时联动。
 * 非受控态直接透传真实工作行引用(兼容 editor 内 row.xxx=yyy)；
 * 受控态(dataControled)透传写时拷贝草稿行(绝不污染原始 props.data)。
 */
function EditorCell({ grid, value, row, index, column }) {
  const rowKeyField = grid.state.rowKey;
  const key = row[rowKeyField];
  // 订阅本行版本号(兜底保证即使下游 datagrid 未升级 rowVersionSignal，同行所有编辑器仍能联动重渲)
  useSelector(grid.editStore.rowVersionSignal, versions => versions[key] || 0);

  const effectiveRow = grid.editStore.getEffectiveRow(row) || row;
  const currentValue =
    column.dataIndex != null &&
    effectiveRow &&
    column.dataIndex in effectiveRow
      ? effectiveRow[column.dataIndex]
      : value;

  let { valid, msg } = grid.getValidate(effectiveRow, column.dataIndex) || {};

  const rendered = column.editor(
    currentValue,
    effectiveRow,
    index,
    values => {
      grid.setEditValue(values, effectiveRow, index);
    },
    ins => {},
    {
      columnDataIndex: column.dataIndex,
      columnKey: column.key,
      validate: grid.validate
    }
  );

  let ed = rendered;

  // editor 返回 {children, props} 对象格式时取 children
  // (props 通道如 rowSpan 在编辑器场景不支持——编辑态行高由编辑器内容决定)
  if (rendered instanceof Object && !React.isValidElement(rendered)) {
    ed = rendered.children;
  }

  if (!ed) {
    return null;
  }

  return (
    <Editor
      valid={valid}
      message={msg}
      onClick={grid.onClick}
      rowKey={key}
      columnKey={column.dataIndex}
      onKeyUp={grid.onKeyUp}
      ref={ins => {
        grid.setEditorIns(row, column, ins);
      }}
    >
      {ed}
    </Editor>
  );
}

/**
 * 表格
 */
class EditableTable extends React.Component {
  constructor(props) {
    super(props);

    this.editStore = new EditStore(props.rowKey);
    this._syncedPropsDataVersion = 0;

    this.state = {
      rowKey: props.rowKey,
      prevProps: {},
      rawColumns: [],
      columns: [],
      columnList: [],
      data: [],
      sourceData: [],
      rawData: [],
      _propsDataVersion: 0,
      isEditAll: false,
      isAdding: false,
      isAddingRange: false,
      isEditing: false,
      isAppend: false,
      editKeys: [],
      editSaveLoading: false,
      deleteLoading: false,
      dataControled: false,
      readOnly: false,
      selectedRowKeys: [],
      selectedRows: [],
      expandedRowKeys: [],
      focusedRowKeys: [],
      focusedRowIndex: -1,
      columnOptions: {}
    };
  }

  // 向后兼容历史内部字段读取（统一代理到 EditStore 单一事实源，消除多副本漂移）
  get changedRows() {
    return this.editStore.getChangedRows({ ignoreEmptyRow: false });
  }
  set changedRows(val) {
    if (Array.isArray(val) && val.length === 0) {
      this.editStore.changedKeys.clear();
    }
  }

  get insertedData() {
    return this.editStore.getInsertedRows();
  }
  set insertedData(val) {
    if (Array.isArray(val) && val.length === 0) {
      this.editStore.insertedKeys.clear();
    }
  }

  get deletedData() {
    return this.editStore.getDeletedRows();
  }
  set deletedData(val) {
    if (Array.isArray(val) && val.length === 0) {
      this.editStore.deletedRows.clear();
    }
  }

  get nextData() {
    return this.editStore.data;
  }
  set nextData(val) {
    if (Array.isArray(val) && val.length > 0) {
      this.editStore.syncData(val, this.state.rowKey);
    }
  }

  rowsAttribute = [];

  isEditing = () => {
    return this.state.isEditing;
  };

  // 编辑态 signal：行组件订阅后编辑态切换直达重渲(不经过memo/引用缓存)，
  // 取代此前"__editing key后缀强制重挂载"的机制
  editStateSignal = createSignal({ editKeys: [], editAll: false });

  // 校验版本 signal({ [rowKey]: version })：校验结果(setRowAttr的validation)变化时
  // bump 本行版本，订阅行重渲后经 getValidate 实时读取新校验结果
  validationSignal = createSignal({});

  // 焦点行 signal：行焦点高亮(focusedRowKeys)与选中高亮同构，
  // 经订阅直达重渲而非引用传播(键盘导航高频场景)
  focusedRowKeysSignal = createSignal([]);

  /**
   * 仅当 gDSFP 因外部 props.data 变化推进了 _propsDataVersion 时，
   * 将新的基线数据同步给 EditStore，避免内部未提交的 setState 反冲覆盖最新工作数据。
   */
  syncStoreFromState() {
    if (this._syncedPropsDataVersion !== this.state._propsDataVersion) {
      this._syncedPropsDataVersion = this.state._propsDataVersion;
      this.editStore.syncData(this.state.data, this.state.rowKey, {
        clearStaleDrafts: this.state.dataControled === true
      });
    } else if (this.editStore.rowKey !== this.state.rowKey) {
      this.editStore.syncData(this.state.data, this.state.rowKey);
    }
  }

  /**
   * 模式 1（shouldClone=true）连续二次编辑隔离：
   * 首次保存后 data === sourceData，仅在再次进入编辑态时按需深拷贝一次，
   * 保证二次编辑（含外部 row.xxx=yyy 直改）点取消仍可 100% 回滚。
   */
  ensureEditableWorkingCopy = () => {
    if (
      shouldClonePropsData(this.props) &&
      this.editStore.data === this.state.sourceData
    ) {
      const cloned = cloneData(this.editStore.data);
      this.editStore.syncData(cloned, this.state.rowKey);
      return cloned;
    }
    return null;
  };

  /**
   * 编辑器输入：统一委托 EditStore.writeValues 写入（按 dataControled 分流原地更新/写时拷贝），
   * 仅通过 rowVersionSignal 精准重渲受影响行，不触发整表 setState。
   */
  setEditValue = (values, row, index) => {
    this.syncStoreFromState();
    const modifiedData = this.editStore.writeValues(values, row, {
      dataControled: this.state.dataControled === true
    });

    // validateTrigger=onChange 即时校验（setRowAttr 内已 bump validationSignal 精准刷新该行）
    if (this.props.validateTrigger === "onChange" && modifiedData.length > 0) {
      this.validateRows(modifiedData);
    }
  };

  // signal 兜底同步：didMount 必须同步(受控editKeys/editAll的初次设置发生在
  // mount的gDSFP，且React对相同element重渲会bail out无更新周期)，
  // didUpdate 覆盖所有内部 setState 路径(beginEdit/endEdit/editAll等)
  syncEditSignals() {
    // 焦点行兜底同步(与编辑态同模式)
    if (this.focusedRowKeysSignal.get() !== this.state.focusedRowKeys) {
      this.focusedRowKeysSignal.set(this.state.focusedRowKeys || []);
    }

    const prev = this.editStateSignal.get();
    const next = {
      editKeys: this.state.editKeys || [],
      editAll: this.state.isEditAll === true
    };
    // 编辑态退出(受控editAll/editKeys切换不经过endEdit)：
    // 若受控态还有草稿或非受控态有未刷新缓存的修改，落盘并清空会话
    const wasEditing =
      prev.editKeys.length > 0 || prev.editAll === true;
    const isEditing = next.editKeys.length > 0 || next.editAll === true;
    if (wasEditing && !isEditing) {
      if (this.editStore.drafts.size > 0 || this.editStore.changedKeys.size > 0) {
        const savedData = this.editStore.commit({
          dataControled: this.state.dataControled === true
        });
        this.setState({ data: savedData });
      }
    }
    if (prev.editKeys !== next.editKeys || prev.editAll !== next.editAll) {
      this.editStateSignal.set(next);
    }
  }

  static getDerivedStateFromProps(nextProps, prevState) {
    if (prevState.prevProps !== nextProps) {
      let rawColumnOptions = nextProps.columnOptions;
      let columnOptions = rawColumnOptions || EMPTY_OBJECT;

      let nextState = {
        prevProps: nextProps,
        rowKey: nextProps.rowKey,
        dataControled: nextProps.dataControled || false,
        readOnly: nextProps.readOnly,
        rawColumns: nextProps.columns || [],
        isAppend: nextProps.isAppend,
        columnOptions: columnOptions
      };

      //处理编辑状态受控

      if ("editKeys" in nextProps || "editAll" in nextProps) {
        let nextIsEditing = false;
        let nextEditKeys = nextProps.editKeys || [];
        let nextIsEditAll = !!nextProps.editAll;

        if (nextIsEditAll === true || nextEditKeys.length > 0) {
          nextIsEditing = true;
        }

        nextState.editKeys = nextEditKeys;
        nextState.isEditAll = nextIsEditAll;
        nextState.isEditing = nextIsEditing;
        nextState.isControledEdit = true;
      }
      //

      if ("expandedRowKeys" in nextProps) {
        nextState.expandedRowKeys = nextProps.expandedRowKeys;
      }

      if ("selectedRowKeys" in nextProps) {
        nextState.selectedRowKeys = nextProps.selectedRowKeys;
      }

      //perfCache显式开启时，列与columnOptions引用、内容指纹均未变化则跳过整树cloneDeep+treeFilter。
      //指纹兜底保证"原地修改列配置但未更换引用"仍会被检测到，行为与旧版一致；
      //默认及perfCache={false}时每次全量重算，即旧版行为
      let perfCache = nextProps.perfCache === true;

      let columnsChanged =
        !perfCache ||
        prevState.sourceColumns !== nextProps.columns ||
        prevState.sourceColumnOptions !== rawColumnOptions;

      if (!columnsChanged) {
        columnsChanged =
          prevState.columnsFingerprint !==
            computeColumnsFingerprint(nextProps.columns) ||
          prevState.columnOptionsFingerprint !==
            computePlainObjectFingerprint(columnOptions);
      }

      if (columnsChanged) {
        let columnList = [];

        //给列key设置缺省值
        let columns = treeFilter(
          cloneDeep(nextProps.columns || []),
          (d, i, { depth, treeIndex }) => {
            if (!d.key) {
              d.key = d.dataIndex || depth + "-" + i + "-" + treeIndex;
            }

            //控制编辑器可见权限
            let visible = true;
            let options = columnOptions[d.key] || {};
            if (options.visible === false) {
              visible = false;
            }
            //

            if (visible === true) {
              columnList.push(d);
              return true;
            }
            return false;
          }
        );
        //

        nextState.columns = columns;
        nextState.columnList = columnList;
        nextState.sourceColumns = nextProps.columns;
        nextState.sourceColumnOptions = rawColumnOptions;
        if (perfCache) {
          nextState.columnsFingerprint = computeColumnsFingerprint(
            nextProps.columns
          );
          nextState.columnOptionsFingerprint = computePlainObjectFingerprint(
            columnOptions
          );
        }
      }

      let data = nextProps.data || nextProps.dataSource || [];
      let _data = data;

      let shouldClone = shouldClonePropsData(nextProps);

      if (shouldClone) {
        _data = cloneData(data);
      }

      //非受控模式(dataControled !== true)：仅外部 data 引用变化时同步，
      //避免父组件无关状态重渲时覆盖内部 filterData / addRows / insertData 等结果；
      //受控模式(dataControled === true)：perfCache关闭时每次重渲同步，
      //perfCache开启时按数组与逐行引用比较跳过重复同步
      let dataChanged;
      if (nextState.dataControled === true) {
        dataChanged = !perfCache || prevState.rawData !== data;
        if (!dataChanged) {
          dataChanged = !rowsRefEqual(prevState.rawRows, data);
        }
      } else {
        dataChanged = prevState.rawData !== data;
      }

      if (dataChanged) {
        let nextData = _data;
        if (
          perfCache &&
          _data === data &&
          prevState.rawData === data
        ) {
          //数组引用未变但行集合变了(替换/增删行)：生成新数组引用使下游正确失效
          nextData = data.slice();
        }
        nextState.rawData = data;
        nextState.rawRows = data;
        nextState.data = nextData;
        nextState._propsDataVersion = (prevState._propsDataVersion || 0) + 1;
        // 延迟快照：直接引用原始数据(reset 回滚或二次编辑时才 cloneData 一次)，
        // 消除旧版每次数据变化的全量 JSON 深拷贝(5万行数百ms)。
        nextState.sourceData = data;
      }

      return nextState;
    }

    return null;
  }

  innerTable = null;

  innerTableRef = ins => {
    this.innerTable = ins;
    if (typeof this.props.innerRef === "function") {
      this.props.innerRef(ins);
    }
  };

  getDataList = () => {
    let arr = [];
    if (this.innerTable) {
      arr = this.innerTable.state.data;
    }
    return arr;
  };

  resetAfterIndex(index, shouldForceUpdate) {
    if (this.innerTable) {
      this.innerTable.resetAfterIndex(index, shouldForceUpdate);
    }
  }

  scrollToItem(index, align) {
    if (this.innerTable) {
      this.innerTable.scrollToItem(index, align);
    }

    if (index < 0) {
      this.setState({ focusedRowKeys: [], focusedRowIndex: -1 });
    }
  }

  /** align: auto、smart、center、end、start */
  scrollToRow(key, align) {
    if (this.innerTable) {
      this.innerTable.scrollToRow(key, align);
    }
  }

  updateComponent = () => {
    this.forceUpdate();
  };

  delayTimer = null;
  delayUpdate = fn => {
    let delay = 300;

    if (typeof this.props.validateDelay === "number") {
      delay = this.props.validateDelay;
    }

    if (this.delayTimer) {
      clearTimeout(this.delayTimer);
    }

    if (typeof fn === "function") {
      this.delayTimer = setTimeout(() => {
        fn();
        this.updateComponent();
      }, delay);
    } else {
      this.delayTimer = setTimeout(this.updateComponent, delay);
    }
  };

  isMouseFocus = false;

  editChange = (data = {}, row) => {
    this.setEditValue(data, row);
  };

  setRowAttr = (row, attr = {}) => {
    let rowKey = this.props.rowKey;
    let key = row[rowKey];

    // 校验状态写入时 bump 本行版本，驱动订阅行重渲以显示校验结果
    if (attr && attr.validation) {
      const versions = this.validationSignal.get();
      this.validationSignal.set(
        Object.assign({}, versions, { [key]: (versions[key] || 0) + 1 })
      );
    }

    let attrs = this.rowsAttribute || [];

    let i = attrs.findIndex(d => d["rowKey"] === key);

    if (i > -1) {
      let fRow = attrs[i];

      if (typeof fRow.attribute === "undefined") {
        fRow.attribute = attr;
      } else {
        fRow.attribute = merge({}, fRow.attribute, attr);
      }
    } else {
      let newAttr = Object.assign({}, { rowKey: key });
      newAttr.attribute = attr;
      attrs.push(newAttr);
    }

    this.rowsAttribute = attrs;
  };

  getRowAttr = row => {
    let rowKey = this.props.rowKey;
    let key = row[rowKey];

    let attrs = this.rowsAttribute || [];
    let attr = {};

    let i = attrs.findIndex(d => d["rowKey"] === key);
    if (i > -1) {
      attr = attrs[i] || {};
    }

    return Object.assign({}, attr.attribute || {});
  };

  getValidate = (row, key) => {
    let attr = this.getRowAttr(row);
    let r = (attr["validation"] || {})[key] || {};

    return r;
  };

  clearValidate = row => {
    let { columnList: columns } = this.state;
    let validation = {};
    for (let i = 0; i < columns.length; i++) {
      const c = columns[i];
      const ck = c.key;
      validation[ck] = {
        valid: true,
        msg: ""
      };
    }
    this.setRowAttr(row, {
      validation
    });
  };

  clearValidation = quiet => {
    this.rowsAttribute = [];
    this.validationSignal.set({});
    if (quiet !== true) {
      this.forceUpdate();
    }
  };

  //进行异步验证的promise
  validatorAsync = [];

  validateRow = rawRow => {
    this.syncStoreFromState();
    // 统一经 EditStore 还原当前有效行：即使外部（如行操作列按钮）传入旧 record 引用，
    // 也能按 rowKey 校验到最新编辑/草稿值
    let row = this.editStore.getEffectiveRow(rawRow) || rawRow;
    let { columnList: columns, columnOptions } = this.state;

    let bl = true;

    let validation = {};

    if (
      this.props.ignoreEmptyRow === true &&
      this.editType === "add" &&
      this.isEmptyRow(row)
    ) {
      this.clearValidate(row);
      return true;
    }

    let validateNoEditting = this.props.validateNoEditting;

    for (let i = 0; i < columns.length; i++) {
      const c = columns[i];
      const ck = c.key;

      let enabledValidate = false;
      let hasEditor = typeof c.editor === "function";
      let hasValidator = typeof c.validator === "function";

      if (validateNoEditting === true) {
        enabledValidate = hasValidator;
      } else {
        enabledValidate = hasValidator && hasEditor;
      }

      //根据编辑器配置进行前置必填验证
      let options = columnOptions[ck] || {};
      if (options.required === true) {
        let rv = row[ck];
        if (rv === undefined || rv === null || rv === "") {
          validation[ck] = {
            valid: false,
            msg: this.props.intl["editorRequiredError"]
          };

          this.setRowAttr(row, {
            validation
          });
          return false;
        }
      }
      //

      if (enabledValidate) {
        var v = c.validator(row[ck], row) || { valid: true, message: "" };

        if (v && v.constructor.name === "Promise") {
          this.validatorAsync.push(
            new Promise((resolve, reject) => {
              v.then(d => {
                resolve({ validation: d, row, columnKey: ck });
              });

              v.catch(e => {
                reject(e);
              });
            })
          );
        } else {
          validation[ck] = {
            valid: v.valid,
            msg:
              v.message === null
                ? ""
                : v.message || this.props.intl["editorInputError"]
          };

          if (!v.valid) bl = false;

          this.setRowAttr(row, {
            validation
          });
        }
      }
    }

    return bl;
  };

  validateRows = (rows = []) => {
    for (let i = 0; i < rows.length; i++) {
      this.validateRow(rows[i]);
    }
  };

  //异步验证数据行
  validateAsync = rows => {
    let arr = rows || [];

    return new Promise((resolve, reject) => {
      let bl = true;

      for (let i = 0; i < arr.length; i++) {
        const r = arr[i];
        let temp = this.validateRow(r);
        if (temp === false) {
          bl = false;
        }
      }

      if (this.validatorAsync.length > 0) {
        Promise.all(this.validatorAsync).then(datas => {
          datas.forEach(d => {
            let v = d.validation;

            if (v.valid === false) {
              bl = false;
            }

            let validation = {};

            validation[d.columnKey] = {
              valid: v.valid,
              msg: v.valid ? "" : v.message
            };

            this.setRowAttr(d.row, {
              validation
            });
          });

          this.validatorAsync = [];
          this.updateComponent();

          resolve(bl);
        });
      } else {
        if (arr.length > 0) {
          this.updateComponent();
        }

        resolve(bl);
      }
    });
  };

  call_onValidate = v => {
    let fn = this.props.onValidate;
    if (typeof fn === "function") {
      fn(v);
    }
  };

  //验证改变的数据行
  validate = async () => {
    let bl = true;
    let arr = this.getChangedRows();
    bl = await this.validateAsync(arr);
    this.call_onValidate(bl);
    return bl;
  };

  //判断行的列值是否都为空
  isEmptyRow = row => {
    let { columnList: columns, rowKey } = this.state;

    let bl = true;

    for (let i = 0; i < columns.length; i++) {
      const c = columns[i];
      const ck = c.dataIndex;
      let hasEditor = typeof c.editor === "function";

      if (hasEditor) {
        if (ck !== rowKey) {
          let v = row[ck];
          if (v || v === 0) {
            bl = false;
            break;
          }
        }
      }
    }

    return bl;
  };

  /** 过滤无效的选中行key
   * isReset 是否重置新增数据的选中状态,重置、取消编辑状态时，需要把所有新增的数据行的选中状态清除；否则只清除忽略的新增行
   */
  filterSelectedRowKeys = (isReset = false) => {
    let { selectedRowKeys, selectedRows, rowKey } = this.state;

    let arr = this.insertedData.slice();

    let filterDataMap = {};
    if (isReset === true) {
      for (let i = 0; i < arr.length; i++) {
        const r = arr[i];
        filterDataMap[r[rowKey]] = true;
      }
    } else {
      filterDataMap = this.filterEmptyData(arr).emptyDataMap;
    }

    let nextKeys = [];
    let nextRows = [];

    for (let i = 0; i < selectedRowKeys.length; i++) {
      const k = selectedRowKeys[i];
      if (filterDataMap[k] !== true) {
        nextKeys.push(k);
      }
    }

    for (let i = 0; i < selectedRows.length; i++) {
      const r = selectedRows[i];
      const k = r[rowKey];
      if (filterDataMap[k] !== true) {
        nextRows.push(r);
      }
    }

    return {
      keys: nextKeys,
      rows: nextRows
    };
  };

  //过滤空数据行
  filterEmptyData = (arr = []) => {
    let data = [];
    let dataMap = {};

    let notEmptyData = [];
    let notEmptyDataMap = {};
    let emptyData = [];
    let emptyDataMap = {};

    let { rowKey } = this.state;
    let ignoreEmptyRow = this.props.ignoreEmptyRow;

    for (let i = 0; i < arr.length; i++) {
      const row = arr[i];
      data.push(row);
      dataMap[row[rowKey]] = true;
      if (ignoreEmptyRow && this.isEmptyRow(row)) {
        emptyData.push(row);
        emptyDataMap[row[rowKey]] = true;
      } else {
        notEmptyData.push(row);
        notEmptyDataMap[row[rowKey]] = row;
      }
    }

    return {
      data,
      dataMap,
      notEmptyData,
      notEmptyDataMap,
      emptyData,
      emptyDataMap
    };
  };

  //验证当前编辑状态中的数据行
  validateAll = async () => {
    this.syncStoreFromState();
    let bl = true;
    let { editKeys, isEditAll } = this.state;
    let { rowKey, validateNoEditting } = this.props;

    let allData = this.editStore.getFlatRows();

    let arr = [];

    if (validateNoEditting === true || isEditAll === true) {
      arr = allData;
    } else if (editKeys.length > 0) {
      arr = allData.filter(d => {
        return editKeys.indexOf(d[rowKey]) > -1;
      });
    }

    bl = await this.validateAsync(arr);
    this.call_onValidate(bl);

    return bl;
  };

  //验证当前所有数据，包括非编辑状态的数据
  validateData = async () => {
    this.syncStoreFromState();
    let bl = true;
    let arr = this.editStore.getFlatRows();

    bl = await this.validateAsync(arr);
    this.call_onValidate(bl);

    let a = this.rowsAttribute;

    return bl;
  };

  editorInstance = [];
  setEditorIns = (row, column, ins) => {
    if (ins === null) {
      return;
    }

    let rowKey = row[this.props.rowKey];
    let columnKey = column.key;

    let editorInstance = [].concat(this.editorInstance);

    let ed = this.editorInstance.find(
      d => d.rowKey === rowKey && d.columnKey === columnKey
    );

    if (ed) {
      ed.editorInstance = ins;
    } else {
      editorInstance.push({
        columnKey: columnKey,
        rowKey: rowKey,
        editorInstance: ins
      });
    }

    this.editorInstance = editorInstance;
  };

  getEditorIns = (rowKey, columnKey) => {
    let ed = this.editorInstance.find(
      d => d.rowKey === rowKey && d.columnKey === columnKey
    );

    if (ed) {
      return ed.editorInstance;
    }
    return null;
  };

  renderEditor = (value, row, index, column) => {
    // 订阅组件：编辑值(覆盖层)变化仅重渲本单元格，输入不触发数据路径全量重算
    return (
      <EditorCell
        grid={this}
        value={value}
        row={row}
        index={index}
        column={column}
      />
    );
  };

  renderValidator = (value, row, index, columnKey, fn) => {
    let { valid, msg } = this.getValidate(row, columnKey) || {};

    let rendered = value;

    if (typeof fn === "function") {
      rendered = fn(value, row, index);
    }

    return (
      <Validator
        valid={valid}
        message={msg}
        className="tablex-row-cell-validator"
      >
        {rendered}
      </Validator>
    );
  };

  getAutoRowSpanStore = () => {
    let data = this.state.data;
    let spanColumns = this.props.autoRowSpanColumns;

    let store = {};

    if (spanColumns instanceof Array && spanColumns.length > 0) {
      // 元素语义解析：按列定义(key/dataIndex 均可匹配)——store 键取列 key、
      // 行值取列 dataIndex；未匹配到列定义时退化为旧版裸 dataIndex 行为。
      // (旧版将元素同时当取值字段与列 key 使用，key≠dataIndex 的列静默失效)
      let columnMap = {};
      treeToFlatten(this.state.columns || []).leafs.forEach(d => {
        if (d.key !== undefined && !(d.key in columnMap)) {
          columnMap[d.key] = d;
        }
        if (d.dataIndex !== undefined && !(d.dataIndex in columnMap)) {
          columnMap[d.dataIndex] = d;
        }
      });

      let resolved = {};
      spanColumns.forEach(item => {
        let col = columnMap[item];
        resolved[item] = col
          ? {
              storeKey: col.key,
              valueField: col.dataIndex != null ? col.dataIndex : col.key
            }
          : { storeKey: item, valueField: item };
      });

      // 相邻等值 run-length：计数累加在 run 首行，被覆盖行无条目。
      // 每列跟踪当前 run 起点，单趟线性扫描(旧实现为逐行向后回溯，最坏 O(n²))
      let runStarts = {};
      for (let j = 0; j < spanColumns.length; j++) {
        runStarts[spanColumns[j]] = 0;
      }

      for (let i = 0; i < data.length; i++) {
        const row = data[i];
        const prev = data[i - 1];

        for (let j = 0; j < spanColumns.length; j++) {
          const item = spanColumns[j];
          const { storeKey, valueField } = resolved[item];

          if (prev && prev[valueField] === row[valueField]) {
            // 延续 run：计数累加在 run 首行
            const s = runStarts[item];
            store[s][storeKey] = store[s][storeKey] + 1;
          } else {
            // 新 run：首行计数为 1
            runStarts[item] = i;
            if (store[i]) {
              store[i][storeKey] = 1;
            } else {
              store[i] = {
                [storeKey]: 1
              };
            }
          }
        }
      }
    }

    return store;
  }

  formatColumns = () => {
    let { columns, isEditing, columnOptions } = this.state;

    //列树中是否存在editingVisible配置(存在时编辑态切换会改变列集合，需参与缓存key)。
    //perfCache关闭时保持旧版行为(无条件treeFilter)，不计算
    let perfCache = this.props.perfCache === true;
    let hasEditingVisible = perfCache
      ? columnsHaveEditingVisible(columns)
      : true;

    //结果缓存：所有影响列结构/渲染行为的输入引用未变化时直接复用，
    //避免每次渲染都重建整棵列树(原实现含两次cloneDeep，是编辑态切换的主要性能开销之一)。
    //注意：editKeys/isEditAll不参与缓存key，render包装闭包内实时读取state，
    //编辑态切换时列对象身份保持稳定，配合行key后缀仅重挂载编辑行，其余行命中行级memo
    let cache = this._formatColumnsCache;
    let autoRowSpanColumns = this.props.autoRowSpanColumns;
    let rowKey = this.props.rowKey;
    //rowSpanStore仅依赖autoRowSpanColumns与data；未配置autoRowSpan时data变化不影响列
    //(数据变化时保持列身份稳定，下游itemData的columns引用与行级memo才能按行引用跳过未变行)
    let hasAutoRowSpan =
      autoRowSpanColumns instanceof Array && autoRowSpanColumns.length > 0;
    if (
      perfCache &&
      cache &&
      cache.columns === columns &&
      (!hasEditingVisible || cache.isEditing === isEditing) &&
      cache.columnOptions === columnOptions &&
      //autoRowSpanColumns为空配置(空数组/未传)时rowSpanStore恒为空对象，与列和数据无关，
      //跳过引用比较(上游可能每渲染传入新的空数组引用)
      (hasAutoRowSpan ? cache.autoRowSpanColumns === autoRowSpanColumns : true) &&
      (!hasAutoRowSpan || cache.data === this.state.data) &&
      cache.rowKey === rowKey
    ) {
      return cache.result;
    }

    let rowSpanStore = this.getAutoRowSpanStore();

    //perfCache开启时浅拷贝列节点代替cloneDeep：render包装只改写节点自身属性，
    //children数组递归重建，其余属性(render/editor等函数与配置对象)按引用共享；
    //关闭时保持旧版cloneDeep，行为逐字节一致
    let columnArr = perfCache
      ? cloneColumnsShallow(columns)
      : cloneDeep(columns);

    let arr = columnArr;

    if (isEditing === true && hasEditingVisible) {
      arr = treeFilter(columnArr, d => {
        if (d.editingVisible === true) {
          d.hidden = false;
        }
        return d.editingVisible !== false;
      });
    }

    let cols = treeToFlatten(arr).leafs;

    cols.forEach(d => {
      let hasEditor = typeof d.editor === "function";

      //控制编辑器权限
      let options = columnOptions[d.key] || {};
      if (options.disabled === true) {
        hasEditor = false;
      }
      //

      let renderFn = d.render;

      // 供 actions.getColumns() 等外部展示/导出场景使用：
      // 跳过编辑器(<EditorCell>)与校验器(<Validator>) JSX 包装，直接返回具体展示值
      d.__displayRender = (value, row, index, extra) => {
        const effectiveRow = this.editStore.getEffectiveRow(row) || row;
        const effectiveValue =
          effectiveRow !== row &&
          d.dataIndex != null &&
          effectiveRow &&
          d.dataIndex in effectiveRow
            ? effectiveRow[d.dataIndex]
            : value;

        let el = effectiveValue;
        if (typeof renderFn === "function") {
          el = renderFn(effectiveValue, effectiveRow, index, extra);
        }

        if (rowSpanStore[index]) {
          let columnRowSpan = rowSpanStore[index][d.key];
          if (typeof columnRowSpan === "number") {
            return {
              props: { rowSpan: columnRowSpan },
              children: el
            };
          }
        }

        return el;
      };

      d.render = (value, row, index, extra) => {
        //实时读取编辑状态，避免闭包捕获过期引用
        let _editKeys = this.state.editKeys || [];
        let _isEditAll = this.state.isEditAll === true;

        let columnIsEditing = false;
        if (_isEditAll) {
          columnIsEditing = true;
        } else {
          columnIsEditing = _editKeys.findIndex(k => k === row[rowKey]) > -1;
        }

        //如果为分组行父级，不创建编辑器
        if (columnIsEditing && hasEditor && !row.__isGroupedHeadRow) {
          return this.renderEditor(value, row, index, d);
        } else {
          const effectiveRow = this.editStore.getEffectiveRow(row) || row;
          const effectiveValue =
            d.dataIndex != null && effectiveRow && d.dataIndex in effectiveRow
              ? effectiveRow[d.dataIndex]
              : value;

          let el = effectiveValue;
          let rowAttr = this.getValidate(effectiveRow, d.key);
          if (typeof rowAttr.valid === "boolean") {
            el = this.renderValidator(
              effectiveValue,
              effectiveRow,
              index,
              d.key,
              renderFn
            );
          } else {
            if (typeof renderFn === "function") {
              el = renderFn(effectiveValue, effectiveRow, index, extra);
            }
          }

          if (rowSpanStore[index]) {
            let columnRowSpan = rowSpanStore[index][d.key];
            if (typeof columnRowSpan === "number") {
              return {
                props: { rowSpan: columnRowSpan },
                children: el
              }
            }
          }

          return el;
        }
      };
    });

    arr = orderBy(arr, ["order"], ["asc"]);

    //perfCache关闭时保持旧版行为：返回前再整树cloneDeep；
    //开启时arr节点均为一次性浅拷贝副本，可直接返回
    if (!perfCache) {
      return cloneDeep(arr);
    }

    let result = arr;

    this._formatColumnsCache = {
      columns,
      isEditing,
      columnOptions,
      autoRowSpanColumns,
      data: this.state.data,
      rowKey,
      result
    };

    return result;
  };

  editAll = () => {
    this.syncStoreFromState();
    const cloned = this.ensureEditableWorkingCopy();
    const nextState = { isEditAll: true, isEditing: true, editKeys: [] };
    if (cloned) {
      nextState.data = cloned;
    }
    this.setState(nextState);
  };

  endEdit = (callback, finalData = null, propsDataVersion = null) => {
    this.syncStoreFromState();
    let arr = this.editStore.getChangedRows({ ignoreEmptyRow: false });

    let { keys, rows } = this.filterSelectedRowKeys();

    // 若保存回调(onEditSave/onComplete)期间父组件已推送新的 props.data/dataSource，
    // 则以已同步到 editStore 的最新数据为准，避免用保存前快照 finalData 覆盖父组件新数据
    const hasFreshPropsData =
      propsDataVersion !== null &&
      this.state._propsDataVersion !== propsDataVersion;

    // 提交编辑会话：返回顶层浅拷贝数组以刷新 Table 汇总/合并缓存，不深拷贝行对象
    let savedData = this.editStore.commit({
      dataControled: this.state.dataControled === true,
      finalData: hasFreshPropsData ? this.editStore.data : finalData
    });

    this.rowsAttribute = [];
    this.editType = "";

    // 清空校验版本 map：行删除/编辑会话结束后条目不再增长(防长会话内存累积)
    this.validationSignal.set({});

    let nextState = {
      editSaveLoading: false,
      isEditAll: false,
      isAdding: false,
      isAddingRange: false,
      isEditing: false,
      editKeys: [],
      data: savedData,
      sourceData: savedData
    };

    nextState.selectedRowKeys = keys;
    nextState.selectedRows = rows;

    if (typeof callback === "function") {
      this.setState(nextState, () => {
        callback(arr, savedData, this.editType);
      });
    } else {
      this.setState(nextState);
    }
  };

  commitEdit = callback => {
    this.syncStoreFromState();
    let savedData = this.editStore.commit({
      dataControled: this.state.dataControled === true
    });

    this.rowsAttribute = [];
    this.editType = "";
    this.validationSignal.set({});

    let nextState = {
      data: savedData,
      sourceData: savedData
    };

    if (typeof callback === "function") {
      this.setState(nextState, () => {
        callback(savedData);
      });
    } else {
      this.setState(nextState);
    }
  };

  reset = callback => {
    this.syncStoreFromState();
    this.validationSignal.set({});

    let nextState = {
      editSaveLoading: false,
      isEditAll: false,
      isAdding: false,
      isAddingRange: false,
      isEditing: false,
      editKeys: []
    };

    let { sourceData, editKeys, rowKey, dataControled } = this.state;

    let { keys, rows } = this.filterSelectedRowKeys(true);
    nextState.selectedRowKeys = keys;
    nextState.selectedRows = rows;

    // 受控态原始 sourceData 未被改动，直接回滚清空 drafts；非受控态按 shouldClone 克隆恢复
    let data =
      dataControled === true
        ? sourceData
        : shouldClonePropsData(this.props)
          ? cloneData(sourceData)
          : sourceData;
    this.editStore.rollback(data);
    nextState.data = data;

    this.editType = "";
    this.rowsAttribute = [];

    let prevEditKeys = [...editKeys];

    this.setState(nextState, () => {
      if (typeof callback === "function") {
        let prevEditRows = this.getRowsByKeys(prevEditKeys, sourceData, rowKey);
        callback(prevEditKeys, prevEditRows, sourceData);
      }
    });
  };

  //取消编辑
  cancelEdit = callback => {
    if (typeof this.props.onCancel === "function") {
      this.props.onCancel(this.state.sourceData);
    }
    this.reset(callback);
  };

  editRows = (keys, callback, e) => {
    this.syncStoreFromState();
    this.editType = "edit";

    if (typeof this.props.onEditRowChange === "function") {
      this.props.onEditRowChange(keys, e);
    }
    const cloned = this.ensureEditableWorkingCopy();
    const nextState = { isEditAll: false, editKeys: keys, isEditing: true };
    if (cloned) {
      nextState.data = cloned;
    }
    this.setState(nextState, () => {
      if (typeof callback === "function") {
        callback();
      }
    });
  };

  getChangedRows = () => {
    this.syncStoreFromState();
    return this.editStore.getChangedRows({
      ignoreEmptyRow: this.props.ignoreEmptyRow,
      isEmptyRow: this.isEmptyRow
    });
  };

  getInsertedData = () => {
    this.syncStoreFromState();
    return this.editStore.getInsertedRows();
  };

  getRows = () => {
    this.syncStoreFromState();
    return this.editStore.data;
  };

  addRow = (r = {}, editting = true) => {
    this.addRows([r], editting);
  };

  addRows = (arr = [], editting = true) => {
    this.syncStoreFromState();
    let rowKey = this.props.rowKey;
    let { editKeys, isAppend } = this.state;
    let data = this.editStore.data;

    if (isAppend === false) {
      editting = true;
    }

    let rowKeys = [];
    let newEditKeys = [];
    let newAddedData = [];

    this.editType = "add";

    let rows = [];

    let rowTemplate = {};

    arr.forEach((d, i) => {
      let k = d[rowKey];

      if (!k) {
        k = d[rowKey] = "__id_" + i + "_" + new Date().getTime();
      }
      let row = Object.assign({}, rowTemplate, d);

      rows.push(row);
      rowKeys.push(k);
    });

    newAddedData = [].concat(rows);

    let newData = distinctData(data.slice().concat(newAddedData), rowKey);
    this.editStore.recordInserted(newAddedData, newData, { replace: true });

    //feat：只addRows传递树形数据
    newEditKeys = editKeys.slice();
    treeFilter(newAddedData, d => {
      newEditKeys.push(d[rowKey]);
      return true;
    });

    let nextState = {
      isAddingRange: true,
      data: newData
    };

    if (editting === true) {
      nextState.isEditing = true;
      nextState.editKeys = newEditKeys;
    }

    this.setState(nextState, () => {
      if (editting === true) {
        this.scrollToRow(rowKeys[0], "start");
      }
    });
  };

  setRows = (arr = []) => {
    this.editStore.clearSession();
    this.editStore.syncData(arr, this.state.rowKey);
    this.setState({
      data: arr,
      editKeys: [],
      isEditAll: false
    });
  };

  focusInput = editor => {
    if (!editor) {
      return;
    }

    let el = ReactDom.findDOMNode(editor);

    if (el) {
      //如果自定义李编辑焦点控件，则优先其focus
      let editorEL = el.getElementsByClassName("table-editor-focusable")[0];
      if (editorEL) {
        editorEL.focus();
        return;
      }
      //
      let selectEl = el.getElementsByClassName("ant-select-enabled")[0];

      if (selectEl) {
        selectEl.click();
        return;
      }

      let inputEl = el.getElementsByTagName("input")[0];

      if (inputEl) {
        inputEl.focus();
        return;
      }

      let buttonEL = el.getElementsByTagName("button")[0];

      if (buttonEL) {
        buttonEL.focus();
        return;
      }
    }
  };

  getNextEditor = (keyCode, rowKey, columnKey) => {
    let nextEditor = null;

    let key = this.props.rowKey;

    let { columns } = this.state;
    let dataList = this.getDataList();

    let rows = [].concat(dataList);

    let arr = treeToFlatten(columns).leafs;

    if (keyCode === 38) {
      //top

      let currIndex = rows.findIndex(d => d[key] === rowKey);
      let nextRow = rows[currIndex - 1];

      if (nextRow) {
        nextEditor = this.getEditorIns(nextRow[key], columnKey);
      }
    }

    if (keyCode === 40) {
      //bottom

      let currIndex = rows.findIndex(d => d[key] === rowKey);
      let nextRow = rows[currIndex + 1];

      if (nextRow) {
        nextEditor = this.getEditorIns(nextRow[key], columnKey);
      }
    }

    if (keyCode === 37) {
      //left

      let currColumnIndex = arr.findIndex(d => d["dataIndex"] === columnKey);
      let nextColumn = arr[currColumnIndex - 1];

      if (nextColumn) {
        nextEditor = this.getEditorIns(rowKey, nextColumn["dataIndex"]);
      }
    }

    if (keyCode === 39 || keyCode === 13) {
      //right

      let currColumnIndex = arr.findIndex(d => d["dataIndex"] === columnKey);
      let nextColumn = arr[currColumnIndex + 1];

      if (nextColumn) {
        nextEditor = this.getEditorIns(rowKey, nextColumn["dataIndex"]);
      }
    }

    return nextEditor;
  };

  getNextRow = (keyCode, rowKey) => {
    let key = this.props.rowKey;

    let dataList = this.getDataList();

    let rows = [].concat(dataList);
    let nextRow = null;

    if (keyCode === 38) {
      //top
      let currIndex = rows.findIndex(d => d[key] === rowKey);
      nextRow = rows[currIndex - 1];
    }

    if (keyCode === 40) {
      //bottom
      let currIndex = rows.findIndex(d => d[key] === rowKey);
      nextRow = rows[currIndex + 1];
    }

    return nextRow;
  };

  focusNextEditor = (keyCode, rowKey, columnKey) => {
    let nextRow = this.getNextRow(keyCode, rowKey, columnKey);
    if (nextRow) {
      let nextRowKey = nextRow[this.state.rowKey];
      this.editRows([nextRowKey], () => {
        let nextEditor = this.getNextEditor(keyCode, rowKey, columnKey);
        this.focusInput(nextEditor);
      });
    } else {
      let nextEditor = this.getNextEditor(keyCode, rowKey, columnKey);
      this.focusInput(nextEditor);
    }
  };
  onKeyUp = (e, rowKey, columnKey) => {
    if (this.props.keyboardNavigation !== true) {
      return;
    }

    if (this.props.singleRowEdit === true) {
      this.focusNextEditor(e.keyCode, rowKey, columnKey);
      return;
    }

    let nextEditor = this.getNextEditor(e.keyCode, rowKey, columnKey);

    let currEditor = this.getEditorIns(rowKey, columnKey);

    if (currEditor) {
      //ly 2018年11月6日 11点12分
      //当当前编辑器为下拉类型时，如 datePicker comobobox 。获取展开状态，展开时禁用表格列的快捷键切换
      if (typeof currEditor.getRealOpenState === "function") {
        let bl = currEditor.getRealOpenState();

        if (e.keyCode === 13) {
          this.focusInput(nextEditor);
          return false;
        }

        if (bl === true) {
          return false;
        }
      }
    }

    this.focusInput(nextEditor);
  };

  onClick = e => {
    this.isMouseFocus = true;
    if (this.props.editorClickBubble === false) {
      e.stopPropagation();
    }
  };

  getModifiedData = () => {
    this.syncStoreFromState();
    return this.editStore.getModifiedData({
      ignoreEmptyRow: this.props.ignoreEmptyRow,
      addAsChanged: this.props.addAsChanged,
      isEmptyRow: this.isEmptyRow,
      dataControled: this.state.dataControled === true
    });
  };

  completeEdit = async callBack => {
    let { showValidateMessage } = this.props;

    // 从单一事实源无副作用派生变更集（不提前清空草稿或触发多余 setState）
    let changedState = this.getModifiedData();

    let hasModifyedData =
      changedState.changed.length > 0 ||
      changedState.inserted.length > 0 ||
      changedState.deleted.length > 0;

    if (hasModifyedData === false) {
      this.cancelEdit();
      return false;
    }

    let bl = await this.validateAll();

    if (bl === false) {
      showValidateMessage && message.error(this.props.intl["validateError"]);
      return false;
    }

    let fn = this.props.onComplete;
    const propsDataVersionBeforeSave = this.state._propsDataVersion;

    if (typeof fn === "function") {
      fn(changedState);
    } else if (typeof this.props.onEditSave === "function") {
      let changedRows = changedState.changed;
      if (this.editType === "add") {
        changedRows = changedRows.concat(changedState.inserted);
      } else if (this.editType === "delete") {
        changedRows = changedState.deleted;
      }
      this.props.onEditSave(changedRows, changedState.data, this.editType);
    }

    this.endEdit(callBack, changedState.data, propsDataVersionBeforeSave);
    return bl;
  };

  editSave = async callBack => {
    let editType = this.editType;

    //是否由外部控制编辑状态
    if (this.state.isControledEdit === true) {
      if (!editType) {
        editType = "edit";
      }
    }
    //

    //确定按钮保存前置事件
    if (typeof this.props.onBeforeSave === "function") {
      let res = this.props.onBeforeSave();
      if (res === false) {
        return;
      }
    }

    if (typeof this.props.onBeforeSaveAsync === "function") {
      this.setState({ editSaveLoading: true });
      let res = await this.props.onBeforeSaveAsync();
      if (res === false) {
        this.setState({ editSaveLoading: false });
        return;
      }
      this.setState({ editSaveLoading: false });
    }
    //

    if (!editType) {
      console.error(this.props.intl["noEditTypeError"]);
      return;
    }

    // 先基于单一事实源校验（不提前清空草稿或触发整表 setState）
    let bl = true;

    //有可能编辑的同时又进行了删除操作,故此处editType为删除时依然进行验证
    if (editType) {
      if (this.props.alwaysValidate === true) {
        bl = await this.validateAll();
      } else {
        bl = await this.validate();
      }

      if (bl === false) {
        if (this.props.showValidateMessage) {
          message.error(this.props.intl["validateError"]);
        }
        return;
      }
    }

    // 校验通过后再派生变更集与新数据
    let { inserted, deleted, changed, data: newRows } = this.getModifiedData();

    let changedRows = changed;
    if (editType === "add") {
      changedRows = changed.concat(inserted);
    } else if (editType === "delete") {
      changedRows = deleted;
    }

    //当alwaysSave为true时，点击保存按钮，不论是否存在改变行始终都进行保存操作
    if (this.props.alwaysSave === true) {
    } else {
      if (changedRows.length <= 0) {
        this.cancelEdit();
        return;
      }
    }

    let onEditSave = this.props.onEditSave;

    if (typeof onEditSave === "function") {
      const propsDataVersionBeforeSave = this.state._propsDataVersion;
      this.setState({ editSaveLoading: true });

      let fn = onEditSave(changedRows, newRows, this.editType);

      if (fn) {
        //如果返回的是一个promise对象，则只有当调用resolve时，才触发编辑完成事件
        if (fn.constructor && fn.constructor.name === "Promise") {
          fn.then(
            () => {
              this.endEdit(callBack, newRows, propsDataVersionBeforeSave);
            },
            e => {
              if (e) {
                console.error(e);
              }
              this.setState({ editSaveLoading: false });
            }
          );
        } else {
          this.setState({ editSaveLoading: false }, () => {
            this.endEdit(callBack, newRows, propsDataVersionBeforeSave);
          });
        }
      } else {
        this.endEdit(callBack, newRows, propsDataVersionBeforeSave);
      }
    } else {
      this.endEdit(callBack, newRows);
    }
  };

  /**
   * "edit"：编辑 ； "add"：新增 "delete"： 删除
   */
  editType = "";

  //quiet : 是否静默执行，为true时不执行事件
  edit = (quiet = false) => {
    let arr = this.state.data || [];

    let bl = true;

    if (!quiet && typeof this.props.onBeforeEdit === "function") {
      bl = this.props.onBeforeEdit(arr);
    }

    if (arr.length === 0) {
      message.error(this.props.intl["noEditableData"]);
      return false;
    }

    if (bl === false) {
      return false;
    }

    this.editType = "edit";

    this.editAll();

    if (!quiet && typeof this.props.onEdit === "function") {
      this.props.onEdit();
    }
  };

  deleteRowsState = (rowKeys = []) => {
    let { selectedRowKeys, editKeys } = this.state;

    //删除的行key
    let keysMap = {};

    for (let i = 0; i < rowKeys.length; i++) {
      keysMap[rowKeys[i]] = true;
    }

    //删除选中状态
    let nextSelectedRowKeys = [];

    for (let i = 0; i < selectedRowKeys.length; i++) {
      let k = selectedRowKeys[i];
      if (keysMap[k] !== true) {
        nextSelectedRowKeys.push(k);
      }
    }

    //删除编辑状态
    let nextEditKeys = [];

    for (let i = 0; i < editKeys.length; i++) {
      let k = editKeys[i];
      if (keysMap[k] !== true) {
        nextEditKeys.push(k);
      }
    }

    return {
      selectedRowKeys: nextSelectedRowKeys,
      editKeys: nextEditKeys
    };
  };

  delete = () => {
    this.syncStoreFromState();
    let {
      rowKey,
      selectedRowKeys = [],
      selectedRows = [],
      isEditing
    } = this.state;
    let data = this.editStore.data;

    let bl = true;

    if (typeof this.props.onBeforeDelete === "function") {
      bl = this.props.onBeforeDelete(selectedRowKeys, selectedRows);
    }

    if (bl === false) {
      return false;
    }

    if (selectedRowKeys.length <= 0) {
      message.warn(this.props.intl["needSelectToDelete"]);
    } else {
      this.editType = "delete";

      let { newData, deletedRows, deletedRowKeys } = deleteData(
        data,
        selectedRowKeys,
        rowKey
      );

      this.editStore.recordDeleted(deletedRows, newData);

      let { editKeys: nextEditKeys } = this.deleteRowsState(deletedRowKeys);

      let nextState = {
        deleteLoading: false,
        selectedRowKeys: [],
        selectedRows: [],
        editKeys: nextEditKeys,
        data: newData
      };

      let onEditSave = this.props.onEditSave;

      //don`t call onEditSave when table is Editing ,oterwise can`t rollback deleted data
      if (isEditing !== true && typeof onEditSave === "function") {
        const propsDataVersionBeforeDelete = this.state._propsDataVersion;
        const applyDeleteState = () => {
          if (this.state._propsDataVersion !== propsDataVersionBeforeDelete) {
            this.syncStoreFromState();
            const { data: _ignoredData, ...restState } = nextState;
            this.setState(restState);
          } else {
            this.setState(nextState);
          }
        };

        this.setState({ deleteLoading: true });

        let fn = onEditSave(deletedRows, newData, this.editType);

        if (fn) {
          if (fn.constructor && fn.constructor.name === "Promise") {
            fn.then(
              () => {
                applyDeleteState();
              },
              e => {
                if (e) {
                  console.error(e);
                }
                this.setState({ deleteLoading: false });
              }
            );
          } else {
            applyDeleteState();
          }
        } else {
          applyDeleteState();
        }
      } else {
        this.setState(nextState);
      }

      if (typeof this.props.onDelete === "function") {
        this.props.onDelete(deletedRowKeys, deletedRows);
      }
    }
  };

  //silent : 是否静默执行，为true时不执行事件
  addRange = (rowCount, quiet = false) => {
    this.syncStoreFromState();
    let { rowTemplate, rowKey, defaultAddCount } = this.props;

    let bl = true;

    if (!quiet && typeof this.props.onBeforeAdd === "function") {
      bl = this.props.onBeforeAdd();
    }

    if (bl === false) {
      return false;
    }

    this.editType = "add";

    let addCount = rowCount || defaultAddCount;

    let { editKeys } = this.state;
    let data = this.editStore.data;

    let newRows = [];
    let keys = editKeys.slice();

    for (let i = 0; i < addCount; i++) {
      let row = {};

      if (typeof rowTemplate === "function") {
        row = rowTemplate(i);
        if (!row[rowKey]) {
          row[rowKey] = "__id_" + i + "_" + new Date().getTime();
        }
      } else {
        row[rowKey] = "__id_" + i + "_" + new Date().getTime();
      }

      keys.push(row[rowKey]);
      newRows.push(row);
    }

    if (this.props.singleRowEdit === true) {
      keys = [keys[0]];
    }

    let newData = distinctData(data.slice().concat(newRows), rowKey);
    this.editStore.recordInserted(newRows, newData);
    let insertedData = this.editStore.getInsertedRows();

    this.setState(
      {
        data: newData,
        editKeys: keys,
        isEditing: true,
        isAdding: false,
        isAddingRange: true
      },
      () => {
        this.scrollToRow(keys[0], "start");

        if (!quiet && typeof this.props.onAdd === "function") {
          this.props.onAdd(insertedData, newData, "add");
        }
      }
    );
  };

  editToolsWrapper = (el, o) => {
    let config = this.props.editToolsConfig || {};

    let wrapper = config.wrapper;
    if (typeof wrapper === "function") {
      return wrapper(el, o, this.api);
    } else {
      return el;
    }
  };
  editTools = () => {
    let tools = this.props.editTools || [];
    let config = this.props.editToolsConfig || {};

    if (tools.length <= 0) {
      return null;
    }

    /** 按钮额外属性 */
    let buttonProps = config.props || {};
    /** 按钮hoc */
    let wrapper = this.editToolsWrapper;

    let buttons = [];

    let { isEditing } = this.state;

    let itemStyle = config.itemStyle || {};

    let okText = config.okText || this.props.intl["editOkButton"];
    let okIcon = config.okIcon || "";
    okIcon = okIcon ? <Icon type={okIcon} /> : null;
    let cancelText = config.cancelText || this.props.intl["editCancelButton"];
    let cancelIcon = config.cancelIcon || "";
    cancelIcon = cancelIcon ? <Icon type={cancelIcon} /> : null;

    let addText = config.addText || this.props.intl["addButton"];
    let addIcon = config.addIcon || "";
    addIcon = addIcon ? <Icon type={addIcon} /> : null;

    let editText = config.editText || this.props.intl["editButton"];
    let editIcon = config.editIcon || "";
    editIcon = editIcon ? <Icon type={editIcon} /> : null;

    let deleteText = config.deleteText || this.props.intl["deleteButton"];
    let deleteIcon = config.deleteIcon || "";
    deleteIcon = deleteIcon ? <Icon type={deleteIcon} /> : null;

    if (this.props.singleRowEdit !== true && isEditing) {
      buttons.push(
        <Button
          key={"_btnOk"}
          loading={this.state.editSaveLoading}
          style={{ ...itemStyle }}
          {...buttonProps["ok"]}
          onClick={this.editSave}
          className="table-tools-item"
        >
          {okIcon}
          {okText}
        </Button>
      );
      buttons.push(
        <Button
          key={"_btnCancel"}
          style={itemStyle}
          {...buttonProps["cancel"]}
          onClick={this.cancelEdit}
          className="table-tools-item"
        >
          {cancelIcon}
          {cancelText}
        </Button>
      );
    }

    let rangeUnitText = this.props.intl["addRangeRowText"];

    let edittingToolsShowType = 0;
    let hiddenToolsWhenEditting = [];

    if (isEditing) {
      edittingToolsShowType = this.props.edittingToolsShowType || 0;
      if (this.props.hiddenToolsWhenEditting instanceof Array) {
        hiddenToolsWhenEditting = this.props.hiddenToolsWhenEditting;
      }
    } else {
      edittingToolsShowType = 3;
    }

    let showTypes = {
      "0": [], //不显示任何按钮
      "1": [1], //只显示内置的编辑按钮
      "2": [2], //只显示自定义按钮
      "3": [1, 2] //显示所有按钮
    }[edittingToolsShowType];

    tools.forEach((d, i) => {
      let styles = { ...itemStyle };

      const menu = (
        <Menu onClick={e => this.addRange(e.item.props.value)}>
          <Menu.Item key="1" value={5}>
            5 {rangeUnitText}
          </Menu.Item>
          <Menu.Item key="2" value={10}>
            10 {rangeUnitText}
          </Menu.Item>
        </Menu>
      );

      if (showTypes.indexOf(1) > -1) {
        if (d === "addSingle" && hiddenToolsWhenEditting.indexOf("add") === -1) {
          buttons.push(
            wrapper(
              <Button
                key={d + "_1"}
                style={styles}
                {...buttonProps[d]}
                className="table-tools-item table-tools-addSingle"
                onClick={() => this.addRange(1)}
              >
                {addIcon}
                {addText}
              </Button>,
              d,
              addText
            )
          );
        }

        if (d === "add" && hiddenToolsWhenEditting.indexOf("add") === -1) {
          buttons.push(
            wrapper(
              <Dropdown key={d + "_1"} overlay={menu} {...buttonProps[d]}>
                <Button
                  style={styles}
                  {...buttonProps[d]}
                  onClick={() => this.addRange()}
                  className="table-tools-item table-tools-add"
                >
                  {addIcon} {addText}
                  <Icon type="down" />
                </Button>
              </Dropdown>,
              d,
              addText
            )
          );
        }

        if (this.props.singleRowEdit !== true && !isEditing && d === "edit") {
          buttons.push(
            wrapper(
              <Button
                key={d + "_1"}
                style={styles}
                {...buttonProps[d]}
                className="table-tools-item table-tools-edit"
                onClick={() => this.edit()}
              >
                {editIcon}
                {editText}
              </Button>,
              d,
              editText
            )
          );
        }

        if (d === "delete" && hiddenToolsWhenEditting.indexOf("delete") === -1) {
          let { selectedRowKeys = [], data = [] } = this.state;
          let hasSelectedRows = selectedRowKeys.length > 0;
          let hasData = data.length > 0;

          buttons.push(
            wrapper(
              <Popconfirm
                key={d}
                title={this.props.intl["deleteConfirmTitle"]}
                okText={this.props.intl["deleteConfirmOk"]}
                cancelText={this.props.intl["deleteConfirmCancel"]}
                onConfirm={this.delete}
                disabled={!hasSelectedRows}
              >
                <Button
                  style={styles}
                  loading={this.state.deleteLoading}
                  {...buttonProps[d]}
                  onClick={e => {
                    e.stopPropagation();
                    if (!hasSelectedRows) {
                      if (hasData) {
                        message.warn(this.props.intl["noSelectToDelete"]);
                      } else {
                        message.warn(this.props.intl["noDeletableData"]);
                      }
                    }
                  }}
                  className="table-tools-item table-tools-delete"
                >
                  {deleteIcon}
                  {deleteText}
                </Button>
              </Popconfirm>,
              d,
              deleteText
            )
          );
        }
      }
      if (showTypes.indexOf(2) > -1) {
        if (typeof d === "function") {
          buttons.push(
            wrapper(
              <span
                style={styles}
                className="table-tools-item"
                key={"_fnTools_" + i}
              >
                {d(this.api)}
              </span>,
              d
            )
          );
        }

        if (typeof d === "object" && d !== null) {
          let toolIcon = d.icon;
          toolIcon = toolIcon ? <Icon type={toolIcon} /> : null;
          let toolAttr = d.props || {};
          buttons.push(
            wrapper(
              <Button
                key={"_objTools_" + i}
                onClick={d.handler}
                style={styles}
                {...toolAttr}
                className="table-tools-item"
              >
                {toolIcon}
                {d.text}
              </Button>,
              d,
              d.text
            )
          );
        }
      }
    });

    if (buttons.length === 0) {
      return null;
    }

    return <Fragment>{buttons}</Fragment>;
  };

  getProps = () => {
    let props = this.props || {};
    let newProps = Object.assign({}, props);

    return newProps;
  };

  headerToolsBar = () => {
    let header = null;

    let { editToolsConfig = {} } = this.props;
    let toolBarPosition = editToolsConfig.position || "bottom";

    if (toolBarPosition === "top") {
      header = this.createToolBar("top");
    }

    return header;
  };

  footerToolsBar = () => {
    let { editToolsConfig = {} } = this.props;
    let toolBarPosition = editToolsConfig.position || "bottom";

    let toolBar = null;

    if (toolBarPosition === "bottom") {
      toolBar = this.createToolBar();
    }

    return toolBar;
  };

  onSelectChange = (selectedKeys, selectedRows, triggerKey, extra) => {
    this.setState(
      {
        selectedRowKeys: selectedKeys.slice(),
        selectedRows: selectedRows.slice()
      },
      () => {
        if (typeof this.props.onSelectChange === "function") {
          this.props.onSelectChange(
            selectedKeys,
            selectedRows,
            triggerKey,
            extra
          );
        }
      }
    );
  };

  onExpandedRowsChange = keys => {
    this.setState({
      expandedRowKeys: keys.slice()
    });
    if (typeof this.props.onExpandedRowsChange === "function") {
      this.props.onExpandedRowsChange(keys);
    }
  };

  rowClassName = (row, index) => {
    let { rowKey } = this.state;
    let arr = [];

    if (typeof this.props.rowClassName === "function") {
      let cls = this.props.rowClassName(row, index);
      cls && arr.push(cls);
    }

    // 实时读取 signal：行组件订阅 focusedRowKeysSignal 触发重渲
    let focusedRowKeys = this.focusedRowKeysSignal.get();
    if (focusedRowKeys.indexOf(row[rowKey]) > -1) {
      arr.push("tablex-row-focused");
    }

    return arr.join(" ");
  };

  onRow = (rowData, rowIndex, extra) => {
    let fn = this.props.onRow;
    let rowKey = this.state.rowKey;

    let type = this.props.singleRowEditTrigger || "onDoubleClick";

    let o = {};
    if (typeof fn === "function") {
      o = fn(rowData, rowIndex, extra) || {};
    }

    let resetProps = {};

    if (type === "onClick") {
      resetProps.onClick = e => {
        this.editRows([rowData[rowKey]], null, e);
        if (typeof o.onClick === "function") {
          o.onClick(e);
        }
      };
    } else if (type === "onDoubleClick") {
      resetProps.onDoubleClick = e => {
        this.editRows([rowData[rowKey]], null, e);
        if (typeof o.onDoubleClick === "function") {
          o.onDoubleClick(e);
        }
      };
    }

    return {
      ...o,
      ...resetProps
    };
  };

  createToolBar = pos => {
    let { editable, readOnly, toolBarStyle, extraTools } = this.props;
    let styles = {};
    if (pos === "top") {
      styles.margin = "0 0 5px 0";
    }

    let extras = null;

    if (typeof extraTools === "function") {
      extras = extraTools(this);
    }

    styles = Object.assign(styles, toolBarStyle);

    if (editable === true && readOnly !== true) {
      let tools = this.editTools();

      if (tools !== null) {
        return (
          <div
            style={{
              ...styles
            }}
          >
            {tools}
            {extras}
          </div>
        );
      } else {
        if (extras === null) {
          return null;
        } else {
          return (
            <div
              style={{
                ...styles
              }}
            >
              {extras}
            </div>
          );
        }
      }
    } else {
      if (extras === null) {
        return null;
      } else {
        return (
          <div
            style={{
              ...styles
            }}
          >
            {extras}
          </div>
        );
      }
    }
  };

  shouldHoldPage = () => {
    let bl = false;
    let { isAdding, isAddingRange, isAppend } = this.state;
    if (isAdding === true || isAddingRange === true) {
      if (isAppend === true) {
        bl = true;
      }
    }
    return bl;
  };

  getDataRows = () => {
    let { data, isAdding, isAddingRange, isAppend } = this.state;

    if ((isAdding === true || isAddingRange === true) && isAppend !== true) {
      return this.editStore.getInsertedRows();
    }

    return data;
  };

  getRowsByKeys = (keys, data, keyField) => {
    let keysMap = {};

    let matched = [];

    keys.forEach(k => {
      keysMap[k] = true;
    });

    data.forEach(d => {
      if (keysMap[d[keyField]]) {
        matched.push(d);
      }
    });

    return matched;
  };

  updateRows = callback => {
    let arr = [];

    if (typeof callback === "function") {
      let currData = this.getDataRows();

      arr = callback(currData);

      if (arr.length > 0) {
        this.setState({
          data: this.state.data
        });
      }
    }
  };

  insertData = (
    {
      data = [],
      parentKey = "",
      editing = false,
      prepend = false,
      scrollTo = true,
      startIndex = -1
    },
    callback
  ) => {
    this.syncStoreFromState();
    let { rowKey, editKeys, expandedRowKeys } = this.state;
    let source = this.editStore.data;

    let { newData, insertedRows, insertedRowKeys } = insertData({
      source,
      data,
      prepend,
      parentKey,
      rowKey,
      startIndex
    });

    let nextExpandedRowKeys = expandedRowKeys.slice();

    if (parentKey && expandedRowKeys.indexOf(parentKey) === -1) {
      nextExpandedRowKeys.push(parentKey);
    }

    let nextState = {
      expandedRowKeys: nextExpandedRowKeys,
      data: newData
    };

    this.editStore.recordInserted(insertedRows, newData);

    if (editing === true) {
      nextState.editKeys = editKeys.concat(insertedRowKeys);
      nextState.isEditing = true;
      nextState.isAddingRange = true;
    }

    let res = {
      data: newData,
      inserted: insertedRows,
      insertedKeys: insertedRowKeys
    };

    this.setState(nextState, () => {
      if (scrollTo === true) {
        this.scrollToRow(insertedRowKeys[0], "start");
      }
      if (typeof callback === "function") {
        callback(res);
      }
    });

    return res;
  };

  deleteData = (rowKeys, callback) => {
    this.syncStoreFromState();
    let { rowKey, selectedRowKeys } = this.state;
    let data = this.editStore.data;

    let keys = rowKeys;

    if (typeof rowKeys === "undefined") {
      keys = selectedRowKeys;
    }

    let { newData, deletedRows, deletedRowKeys } = deleteData(
      data,
      keys,
      rowKey
    );

    this.editStore.recordDeleted(deletedRows, newData);

    let {
      selectedRowKeys: nextSelectedRowKeys,
      editKeys: nextEditKeys
    } = this.deleteRowsState(deletedRowKeys);

    let res = {
      deleted: deletedRows,
      deletedKeys: deletedRowKeys,
      data: newData
    };

    this.setState(
      {
        selectedRowKeys: nextSelectedRowKeys,
        editKeys: nextEditKeys,
        data: newData
      },
      () => {
        if (typeof callback === "function") {
          callback(res);
        }
      }
    );

    return res;
  };

  modifyData = (rows = [], silent = false, callback) => {
    this.syncStoreFromState();
    // 统一经 EditStore 写入（按 dataControled 分流原地更新/写时拷贝）+ 行版本信号精准重渲
    const modifiedData = this.editStore.writeValues(rows, null, {
      dataControled: this.state.dataControled === true
    });

    if (silent === false && typeof callback === "function") {
      this.forceUpdate(() => {
        callback(modifiedData);
      });
    } else if (silent === false && this.props.perfCache !== true) {
      // perfCache 关闭时保持兼容外部依赖 forceUpdate 的渲染周期；
      // perfCache 开启时已由 rowVersionSignal 精准重渲，无需全表重渲
      this.forceUpdate();
    }

    return modifiedData;
  };

  filterData = (fn, silent = false, source) => {
    let { rowKey, sourceData: treeData } = this.state;
    let dataSource = treeData;

    if (source instanceof Array) {
      dataSource = source;
    }

    let { list: flatData, treeProps } = treeToList(dataSource, rowKey);

    let matches = [];
    let matchesMap = {};

    let matchedParentKeys = {};
    let matchedParents = [];

    let flatDataMap = {};

    for (let i = 0; i < flatData.length; i++) {
      let d = flatData[i];

      let k = d[rowKey];
      if (fn(d) === true) {
        matches.push(d);
        matchesMap[k] = true;

        let nodeProps = treeProps[k];
        let paths = nodeProps.path || [];

        paths.forEach(p => {
          if (p !== k) {
            matchedParentKeys[p] = true;
          }
        });
      }

      flatDataMap[k] = d;
    }

    Object.keys(matchedParentKeys).forEach(k => {
      if (matchesMap[k] !== true) {
        matchedParents.push(flatDataMap[k]);
      }
    });

    let list = matches.concat(matchedParents);

    let newTreeData = getTreeFromFlatData({
      flatData: list,
      getKey: n => n[rowKey],
      getParentKey: n => {
        let k = n[rowKey];
        return treeProps[k].parentKey;
      },
      rootKey: ""
    });

    if (silent === false) {
      this.editStore.syncData(newTreeData, rowKey);
      this.setState({ data: newTreeData });
    }

    return newTreeData;
  };

  findData = (
    fn,
    { startIndex = 0, startRowKey = "", focused = true, notFoundClear = false, source } = {}
  ) => {
    this.syncStoreFromState();
    let { rowKey, focusedRowIndex } = this.state;

    let data = this.editStore.getFlatRows();

    if (source instanceof Array) {
      data = source;
    }

    let found = null;
    let start = 0;

    if (startRowKey) {
      let i = data.findIndex(d => d[rowKey] === startRowKey);
      if (i > -1) {
        start = i + 1;
      }
    } else {
      if (startIndex > -1) {
        start = startIndex;
      } else if (focusedRowIndex > -1) {
        start = focusedRowIndex + 1;
      }
    }

    for (let i = start, len = data.length; i < len; i++) {
      let d = data[i];
      if (d) {
        let bl = fn(d);
        if (bl === true) {
          found = { row: d, index: i };
          break;
        }
      }
    }

    if (focused === true) {
      if (found && found.index > -1) {
        let fk = found.row[rowKey];
        this.setState(
          { focusedRowKeys: [fk], focusedRowIndex: found.index },
          () => {
            this.scrollToRow(fk, "center");
          }
        );
      } else {
        if (notFoundClear) {
          this.setState(
            { focusedRowKeys: [], focusedRowIndex: -1 },
          );
        }
      }
    }

    return found;
  };

  clearFoundData = () => {
    this.setState(
      { focusedRowKeys: [], focusedRowIndex: -1 },
    );
  }

  api = {
    /** 添加n行数据-同默认按钮动作 */
    addRange: this.addRange.bind(this),
    /** 添加数据行-同默认按钮动作 */
    addRows: this.addRows.bind(this),
    /** 删除选中数据-同默认按钮动作 */
    delete: this.delete.bind(this),
    /** 编辑所有数据-同默认按钮动作 */
    edit: this.edit.bind(this),
    /** 编辑保存-同默认按钮动作 */
    saveEdit: this.editSave.bind(this),

    /** 编辑指定行 */
    editRows: this.editRows.bind(this),
    /** 编辑所有 */
    editAll: this.editAll.bind(this),
    /** 删除数据 */
    deleteData: this.deleteData.bind(this),
    /** 插入数据 */
    insertData: this.insertData.bind(this),
    /** 修改数据 */
    modifyData: this.modifyData.bind(this),
    /** 提交编辑的数据(提交数据并保持编辑状态) */
    commitEdit: this.commitEdit.bind(this),
    /** 完成编辑 */
    completeEdit: this.completeEdit.bind(this),
    /** 取消编辑 */
    cancelEdit: this.cancelEdit.bind(this),
    /** 获取表格所有状态下的数据 */
    getDataState: this.getModifiedData.bind(this),
    /** 查找数据行 */
    findData: this.findData.bind(this),
    /** 清理掉已查找到的数据激活状态 */
    clearFoundData: this.clearFoundData.bind(this),
    /** 筛选数据 */
    filterData: this.filterData.bind(this),

    /** 滚动到指定行 */
    scrollToItem: this.scrollToItem.bind(this),
    scrollToRow: this.scrollToRow.bind(this),

    reset: this.reset.bind(this),
    isEditing: this.isEditing.bind(this),
    validateChanged: this.validate.bind(this),
    validateAll: this.validateAll.bind(this),
    validateData: this.validateData.bind(this),
    clearValidation: this.clearValidation.bind(this),

    getData: () => {
      this.syncStoreFromState();
      return this.editStore.data;
    },
    getAllData: () => {
      this.syncStoreFromState();
      return {
        data: this.editStore.data, //当前表格的源数据
        changedData: this.getChangedRows(), //改变的行数据
        addedData: this.getInsertedData(), //添加的行数据
        currData: this.getDataRows() //当前表格状态显示的数据
      };
    }
  };

  componentDidMount() {
    this.syncStoreFromState();
    let o = this.props.actions;
    if (o && typeof o === "object") {
      let actions = this.api;
      for (const k in actions) {
        o[k] = actions[k];
      }
    }
    this.syncEditSignals();
  }

  componentDidUpdate() {
    this.syncStoreFromState();
    this.syncEditSignals();
  }

  render() {
    this.syncStoreFromState();
    let columns = this.formatColumns();

    let arr = this.getDataRows();

    let props = this.props;

    // 编辑态经 signal 传递(实例属性，引用恒定)：行组件内部订阅，
    // 编辑态切换(受控editKeys/editAll、beginEdit/endEdit)直达重渲，
    // 不再依赖 __editing key后缀重挂载与 itemData 引用失效
    let newProps = {
      data: arr,
      shouldHoldPage: this.shouldHoldPage(),
      columns,
      editStateSignal: this.editStateSignal,
      validationSignal: this.validationSignal,
      rowVersionSignal: this.editStore.rowVersionSignal,
      focusedRowKeysSignal: this.focusedRowKeysSignal,
      onExpandedRowsChange: this.onExpandedRowsChange,
      expandedRowKeys: this.state.expandedRowKeys,
      headerToolsBar: this.headerToolsBar,
      footerToolsBar: this.footerToolsBar,
      innerRef: this.innerTableRef,
      rowClassName: this.rowClassName,
      actions: this.api
    };

    if (props.rowSelection?.compatibleOnSelectChange === false) {
      newProps.rowSelection = {
        ...props.rowSelection,
        onSelectChange: this.onSelectChange,
        selectedRowKeys: this.state.selectedRowKeys,
      }
    } else {
      newProps.onSelectChange = this.onSelectChange
      newProps.selectedRowKeys = this.state.selectedRowKeys
    }

    if (props.singleRowEdit === true && props.editable && !props.readOnly) {
      newProps.onRow = this.onRow;
    }

    if (props.readOnly === true) {
      newProps.selectMode = "none";
    }

    let classNames = [];

    if (props.className) {
      classNames.push(props.className);
    }

    if (props.editorNoBorder === true) {
      classNames.push("tablex-editor-noborder");
    }

    newProps.className = classNames.join(" ");

    return <Table {...props} {...newProps} />;
  }
}

EditableTable.defaultProps = {
  editable: false,
  readOnly: false,
  editTools: ["edit", "add"],
  toolBarStyle: {},
  editToolsConfig: {
    position: "bottom",
    wrapper: null,
    props: {},
    itemStyle: {},
    editText: "",
    editIcon: "",
    addText: "",
    addIcon: "",
    deleteText: "",
    deleteIcon: "",
    okText: "",
    okIcon: "",
    cancelText: "",
    cancelIcon: ""
  },
  edittingToolsShowType: 1,
  defaultAddCount: 1,
  isAppend: false,
  ignoreEmptyRow: true,
  validateTrigger: "onSave",
  validateDelay: 300,
  alwaysValidate: false,
  alwaysSave: false,
  addAsChanged: false,
  validateNoEditting: false,
  dataControled: false,
  perfCache: false,
  editorNoBorder: false,
  keyboardNavigation: true,
  editorClickBubble: false,
  showValidateMessage: true,
  singleRowEdit: false,
  singleRowEditTrigger: "onDoubleClick",
  intl: {
    editorInputError: "输入不正确",
    editorRequiredError: "请输入必填项",
    validateError: "信息录入不正确，请检查",
    noEditTypeError:
      "未检测到编辑状态,如果使用了api.xxx进行编辑，请使用completeEdit、onComplete替代...",
    noEditableData: "没有可编辑的数据",
    needSelectToDelete: "请选择要删除的数据",
    editOkButton: "确定",
    editCancelButton: "取消",
    addButton: "新增",
    editButton: "编辑",
    deleteButton: "删除",
    addRangeRowText: "行",
    deleteConfirmTitle: "确定删除选中的数据吗？",
    deleteConfirmOk: "确定",
    deleteConfirmCancel: "取消",
    noSelectToDelete: "请选择要删除的数据",
    noDeletableData: "没有可删除的数据",

    orderNumberTitle: "序号",
    dataLoading: "数据加载中，请稍候...",
    noDataMsg: "暂无数据",
    totalInfo: "显示 {0}-{1}，共 {2} 条",

    settingTitle: "表格配置",
    settingReset: "重置",
    settingOk: "确定",
    settingCancel: "取消",
    settingWidth: "宽度：",
    settingFixed: "冻结：",
    settingFixedLeft: "左",
    settingFixedNone: "无",
    settingFixedRight: "右",
    settingVisible: "显示",
    settingHidden: "隐藏",

    columnMenuFixed: "列冻结",
    columnMenuFixedLeft: "左侧",
    columnMenuFixedRight: "右侧",
    columnMenuFixedReset: "取消冻结",
    columnMenuVisible: "显示/隐藏",
    columnMenuGroup: "列分组",
    columnMenuGroupAdd: "添加此列",
    columnMenuGroupRemove: "取消此列",
    columnMenuGroupReset: "重置所有"
  }
};

EditableTable.propTypes = {
  intl: PropTypes.object,
  /** 是否只读模式，只读模式下，将无法编辑，且无法触发选择事件 */
  readOnly: PropTypes.bool,
  /** 是否允许编辑 */
  editable: PropTypes.bool,
  /** 是否启用键盘导航 */
  keyboardNavigation: PropTypes.bool,
  /** 编辑器是否允许点击事件冒泡 */
  editorClickBubble: PropTypes.bool,
  /** 工具栏样式 */
  toolBarStyle: PropTypes.object,
  /** 工具栏，工具按钮 ['edit', 'add','delete',{icon:"",text:"",props:{},handler:Function},Function] addSingle:单行新增 */
  editTools: PropTypes.array,
  /** 工具栏，工具按钮属性配置{wrapper:function,props:{}, position: "bottom", itemStyle: {}, editText: "", editIcon: "", addText: "", addIcon: "", deleteText: "", deleteIcon: "", okText: "", okIcon: "", cancelText: "", cancelIcon: "" } */
  editToolsConfig: PropTypes.object,
  /** 额外的工具栏按钮渲染 */
  extraTools: PropTypes.func,
  /** 工具栏，控制编辑状态时显示哪些按钮
   *  0:不显示任何按钮
      1:只显示内置的编辑按钮
      2:只显示自定义按钮
      3:显示所有按钮
   */
  edittingToolsShowType: PropTypes.oneOf([0, 1, 2, 3]),
  /**
   * 使用内置编辑模式时，需要在编辑时隐藏的工具栏按钮，目前支持["add","delete"]
   * 如果使用onEditSave中的editType做了判断逻辑需使用此配置限制按钮，否则可能导致editType不正确
   */
  hiddenToolsWhenEditting: PropTypes.array,
  /** 新增行时，是追加，还是清空当前页数据 */
  isAppend: PropTypes.bool,
  /** 新增行时的默认条数 */
  defaultAddCount: PropTypes.number,
  /** 新增时是否忽略空数据行,当所有editor列的值均为空时,此行则视为空数据行 */
  ignoreEmptyRow: PropTypes.bool,
  /** 是否显示编辑时的input边框 */
  editorNoBorder: PropTypes.bool,

  /** 验证失败时是否显示顶部message */
  showValidateMessage: PropTypes.bool,

  /** 编辑确定事件 (changedRows,newRows,editType)=>void
   * @param {Array} changedRows-改变的数据行
   * @param {Array} newRows-改变后最新的数据
   * @param {string} editType-编辑类型;"edit":编辑;"add":新增;"delete":删除
   */
  onEditSave: PropTypes.func,

  /**
   * 默认确定按钮保存前置事件,返回false取消保存
   */
  onBeforeSave: PropTypes.func,

  /** 验证时机 */
  validateTrigger: PropTypes.oneOf(["onChange", "onBlur", "onSave"]),

  /** 验证延时 */
  validateDelay: PropTypes.number,
  /** 未修改数据时是否依然验证，为true时也会验证新增的数据，和addAsChanged区别是不会根据ignoreEmptyRow进行数据忽略 */
  alwaysValidate: PropTypes.bool,
  /** 处于编辑状态时，点击保存按钮是否始终都进行保存操作，默认情况下如果未修改数据将不会执行onEditSave */
  alwaysSave: PropTypes.bool,
  /** 新增的数据是否添加至已修改数据中，设置为true可使新增数据始终进验证，但依然会根据ignoreEmptyRow进行数据忽略 */
  addAsChanged: PropTypes.bool,
  /** 是否验证无编辑状态的列 */
  validateNoEditting: PropTypes.bool,

  /** 新增按钮前置事件，返回false不进入新增状态 ()=>bool */
  onBeforeAdd: PropTypes.func,

  /** 新增按钮事件 (addedData, newData)=>void
   * @param {Array} addedData-添加的数据行
   * @param {Array} newRows-添加后最新的数据
   */
  onAdd: PropTypes.func,

  /** 新增时的行数据模板，可通过此项设置默认行数据 (rowIndex)=>object
   * @param {numer} rowIndex
   * @returns {object} 行对象
   */
  rowTemplate: PropTypes.func,

  /** 编辑取消事件 */
  onCancel: PropTypes.func,
  /** 编辑按钮前置事件，返回false不进入编辑状态 */
  onBeforeEdit: PropTypes.func,

  /** 编辑按钮事件 */
  onEdit: PropTypes.func,
  /**
   * 删除按钮前置事件,返回false 不可删除
   */
  onBeforeDelete: PropTypes.func,
  /** 删除按钮事件 */
  onDelete: PropTypes.func,

  /** 数据是否完全受控，如若受控，请在onEditSave、onCancel中自行更新数据源 */
  dataControled: PropTypes.bool,
  /** 需要编辑的key */
  editKeys: PropTypes.array,
  /** 是否编辑所有数据,优先级大于editKeys */
  editAll: PropTypes.bool,
  /** 验证事件 */
  onValidate: PropTypes.func,

  /** actions注册 */
  actions: PropTypes.object,

  /** 编辑器属性控制 {[columnKey]:{visible:boolean,disabled:boolean,required:boolean}} */
  columnOptions: PropTypes.object,
  /** 是否单行编辑模式,单行编辑模式时，点击行即可编辑 */
  singleRowEdit: PropTypes.bool,
  /** 单行编辑模式时,进入编辑触发方式，单击还是双击 */
  singleRowEditTrigger: PropTypes.oneOf(["none", "onClick", "onDoubleClick"]),
  onEditRowChange: PropTypes.func,
  /** 是否启用基于引用/内容指纹的性能缓存(跳过数据与列的重复深拷贝)，缺省false；显式传true开启，关闭时保持旧版全量重算行为 */
  perfCache: PropTypes.bool,
  /** 相邻行的列值一致时自动进行合并 */
  autoRowSpanColumns: PropTypes.array
};

export default EditableTable;
