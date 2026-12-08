import React, { forwardRef } from "react";
import PropTypes from "prop-types";
import Table from "./Table";
import "./styles.css";
import {
  formatColumns,
  addClass,
  removeClass,
  delegate,
  isNumber,
  getParentElement
} from "./utils";
import { withResizeDetector } from "react-resize-detector";
import RowsProvider from "./RowsProvider";
import ResizeObserver from 'resize-observer-polyfill';

if (!window.ResizeObserver) {
  window.ResizeObserver = ResizeObserver;
}

const HEADER_HEIGHT = 40;

class BaseDataGrid extends React.Component {
  headRef = React.createRef();
  leftRef = React.createRef();
  rightRef = React.createRef();
  middleRef = React.createRef();
  containerRef = React.createRef();
  rightWrapperRef = React.createRef();
  headInstance = null;
  mainScrollerIns = null;

  constructor(props) {
    super(props);
    this.state = {
      prevProps: null,
      data: [],
      formattedColumns: {},
      rowKey: "",
      hoverable: true,
      scrollbarX: 0,
      scrollbarY: 0,
      needResetScrollbar: false,
      measuredRowsHeight: null
    };
  }

  static getDerivedStateFromProps(nextProps, prevState) {
    if (prevState.prevProps !== nextProps) {
      let { data, columns, rowKey, hoverable } = nextProps;

      let prependColumns = nextProps.prependColumns;

      //perfCache开启且列/前置列引用未变化时，复用上次分列结果，
      //保持left/middle/right身份稳定，使下游itemData(memoize-one)与行级memo可以命中
      let formattedColumns;
      if (
        nextProps.perfCache === true &&
        prevState.sourceColumns === columns &&
        prevState.sourcePrependColumns === prependColumns
      ) {
        formattedColumns = prevState.formattedColumns;
      } else {
        formattedColumns = formatColumns(columns, prependColumns || []);
      }

      let nextState = {
        rowKey,
        data,
        formattedColumns,
        hoverable,
        prevProps: nextProps,
        sourceColumns: columns,
        sourcePrependColumns: prependColumns
      };

      if (nextProps.height) {
        nextState.tableHeight = nextProps.height;
      }
      if (nextProps.width) {
        nextState.tableWidth = nextProps.width;
      }

      if (
        prevState.tableHeight !== nextProps.height ||
        prevState.tableWidth !== nextProps.width ||
        data.length !== prevState.data.length
      ) {
        nextState.needResetScrollbar = true;
      }
      nextState.needResetScrollbar = true;

      if (
        (nextProps.autoHeight !== true || nextProps.autoRowHeight !== true) &&
        prevState.measuredRowsHeight !== null
      ) {
        nextState.measuredRowsHeight = null;
      }

      return nextState;
    }
    return null;
  }

  shouldComponentUpdate(nextProps, nextState) {
    if (!nextProps.height) {
      return false;
    }
    return true;
  }

  // 三栏垂直滚动同步已由 RowsProvider 宿主接管：
  // 主栏滚动事件内命令式写入侧栏 scrollTop(侧栏无滚动监听器，无回声)，
  // 取代旧版三栏互写 scrollTop + scrollUpdateWasRequested 防回声机制

  setFrozenStyle = () => {
    let headEl = this.headRef.current;

    if (!headEl) {
      return;
    }

    let scrollLeft = headEl.scrollLeft;

    let headScrollWidth = headEl.scrollWidth;
    let headOffsetWidth = headEl.offsetWidth;

    let containerEl = this.containerRef.current;

    if (containerEl) {
      let cls = "tablex-frozen-scrolled";
      let leftEl = containerEl.getElementsByClassName("tablex-frozen-left")[0];
      let rightEl = containerEl.getElementsByClassName(
        "tablex-frozen-right"
      )[0];
      if (leftEl) {
        if (scrollLeft > 0) {
          leftEl.classList.add(cls);
        } else {
          leftEl.classList.remove(cls);
        }
      }

      if (rightEl) {
        if (scrollLeft + headOffsetWidth + 1 < headScrollWidth) {
          rightEl.classList.add(cls);
        } else {
          rightEl.classList.remove(cls);
        }
      }
    }
  };

  onDataListScroll = e => {
    let headEl = this.headRef.current;

    if (!headEl) {
      return;
    }
    let scrollLeft = e.target.scrollLeft;
    this.headRef.current.scrollLeft = scrollLeft;

    this.middleRef.current && this.middleRef.current.extraScrollTo(scrollLeft);

    this.setFrozenStyle();
  };

  resetScrollbarSize = () => {
    let ms = this.mainScrollerIns;
    if (ms) {
      let { scrollbarX, scrollbarY } = this.state;
      let X = ms.offsetHeight - ms.clientHeight;
      let Y = ms.offsetWidth - ms.clientWidth;
      if (scrollbarX !== X || scrollbarY !== Y) {
        this.setState({
          scrollbarX: X,
          scrollbarY: Y,
          needResetScrollbar: false
        });
      }
    }
  };

  outerRef = ins => {
    if (ins) {
      //此样式可解决固定列滚动时的延迟、以及快速滚动时导致的渲染延迟问题
      if (this.props.scrollOptimize === false) {
        ins.style.removeProperty("will-change");
      }
    }
  };

  mainInit = ins => {
    this.outerRef(ins);
    this.mainScrollerIns = ins;
    this.resetScrollbarSize();
    this.headInstance = ins;
    if (ins) {
      if (this.props.showHeader !== false) {
        ins.removeEventListener("scroll", this.onDataListScroll);
        ins.addEventListener("scroll", this.onDataListScroll);
      }
    }
    if (typeof this.props.scrollRef === "function") {
      this.props.scrollRef(ins);
    }
  };

  changeRowHoverClass = (e, target) => {
    let hoverCls = "tablex-table-row--hovered";

    let containerEl = this.containerRef.current;

    let rowIndex = -1;

    if (target) {
      rowIndex = target.dataset.rowindex;
    }

    let rows = [];

    rows = containerEl.getElementsByClassName("tablex-table-row-" + rowIndex);

    let rowp = getParentElement(target, ".tablex-container");

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];

      let p = getParentElement(r, ".tablex-container");

      if (p === rowp) {
        if (e.type === "mouseout") {
          removeClass(r, hoverCls);
        } else if (e.type === "mouseover") {
          addClass(r, hoverCls);
        }
      }
    }
  };

  bindHoverClass = () => {
    let containerEl = this.containerRef.current;

    if (containerEl) {
      delegate(
        containerEl,
        ".tablex-table-row",
        "mouseenter",
        this.changeRowHoverClass
      );

      delegate(
        containerEl,
        ".tablex-table-row",
        "mouseleave",
        this.changeRowHoverClass
      );
    }
  };

  actions = {
    resetAfterIndex: this.resetAfterIndex.bind(this),
    scrollToRow: this.scrollToRow.bind(this),
    scrollTo: this.scrollTo.bind(this)
  };

  componentDidMount() {
    if (typeof this.props.innerRef === "function") {
      this.props.innerRef(this);
    }
    if (this.state.hoverable) {
      this.bindHoverClass();
    }
    this.setFrozenStyle();

    let o = this.props.actions;

    if (o && typeof o === "object") {
      let actions = this.actions;
      for (const k in actions) {
        o[k] = actions[k];
      }
    }
  }

  componentDidUpdate() {
    if (this.state.needResetScrollbar === true) {
      this.resetScrollbarSize();
    }
    let fn = this.props.onComponentDidUpdate;
    if (typeof fn === "function") {
      fn(this);
    }
  }

  resetAfterIndex(index, shouldForceUpdate) {
    this.middleRef.current &&
      this.middleRef.current.resetAfterIndex(index, shouldForceUpdate);
    this.leftRef.current &&
      this.leftRef.current.resetAfterIndex(index, shouldForceUpdate);
    this.rightRef.current &&
      this.rightRef.current.resetAfterIndex(index, shouldForceUpdate);
  }

  scrollToItem(index, align) {
    this.leftRef.current && this.leftRef.current.scrollToItem(index, align);
    this.middleRef.current && this.middleRef.current.scrollToItem(index, align);
    this.rightRef.current && this.rightRef.current.scrollToItem(index, align);
  }

  scrollToRow(key, align) {
    this.leftRef.current && this.leftRef.current.scrollToRow(key, align);
    this.middleRef.current && this.middleRef.current.scrollToRow(key, align);
    this.rightRef.current && this.rightRef.current.scrollToRow(key, align);
  }

  scrollTo(scrollOffsetY) {
    this.leftRef.current && this.leftRef.current.scrollTo(scrollOffsetY);
    this.middleRef.current && this.middleRef.current.scrollTo(scrollOffsetY);
    this.rightRef.current && this.rightRef.current.scrollTo(scrollOffsetY);
  }

  rowRender = params => {
    let fn = this.props.rowRender;

    if (typeof fn === "function") {
      return fn(params);
    }
  };

  getFrozenHeight = () => {
    let h = 0;
    let { frozenRender = {} } = this.props;
    let top = frozenRender.top;
    let bottom = frozenRender.bottom;
    let rh = frozenRender.rowHeight;
    if (typeof rh === "number") {
      if (top instanceof Array) {
        h = h + top.length * rh;
      }
      if (bottom instanceof Array) {
        h = h + bottom.length * rh;
      }
    }
    return h;
  };

  onAutoTotalSizeChange = totalRowsHeight => {
    if (this.state.measuredRowsHeight !== totalRowsHeight) {
      this.setState({ measuredRowsHeight: totalRowsHeight });
    }
  };

  getTableHeight = () => {
    let {
      rowHeight,
      autoHeight,
      autoRowHeight,
      maxHeight,
      minHeight,
      showHeader,
      headerRowHeight
    } = this.props;

    let {
      data,
      formattedColumns,
      scrollbarX,
      tableHeight: height,
      measuredRowsHeight
    } = this.state;
    let maxDepth = formattedColumns.maxDepth;

    //表头高度
    let headerHeight = 0;
    let headerHeights = [];

    if (showHeader === true) {
      for (let i = 0; i < maxDepth + 1; i++) {
        let h = HEADER_HEIGHT;

        if (headerRowHeight instanceof Array) {
          if (isNumber(headerRowHeight[i])) {
            h = headerRowHeight[i];
          }
        } else if (isNumber(headerRowHeight)) {
          h = headerRowHeight;
        }

        headerHeights.push(h);
        headerHeight = headerHeight + h;
      }
    }

    let tableHeight = height;
    let tableBodyMinHeight = 100;
    let isAutoHeightCapped = false;

    if (autoHeight === true || !tableHeight) {
      let totalRowsHeight = 0;
      if (
        autoHeight === true &&
        autoRowHeight === true &&
        typeof measuredRowsHeight === "number" &&
        measuredRowsHeight > 0
      ) {
        totalRowsHeight = measuredRowsHeight;
      } else if (typeof rowHeight === "function") {
        for (let i = 0; i < data.length; i++) {
          let h = rowHeight(data[i], i);
          totalRowsHeight += typeof h === "number" ? h : 40;
        }
        if (totalRowsHeight === 0) {
          totalRowsHeight = tableBodyMinHeight;
        }
      } else {
        let rh = typeof rowHeight === "number" ? rowHeight : 40;
        totalRowsHeight = data.length * rh || tableBodyMinHeight;
      }
      tableHeight = totalRowsHeight + headerHeight + scrollbarX + 2;
      if (autoHeight === true) {
        tableHeight = tableHeight + this.getFrozenHeight();
      }
    }

    if (tableHeight < minHeight) {
      tableHeight = minHeight;
    }

    if (tableHeight > maxHeight) {
      tableHeight = maxHeight;
      if (autoHeight === true) {
        isAutoHeightCapped = true;
      }
    }

    return { tableHeight, headerHeights, headerHeight, isAutoHeightCapped };
  };

  // 汇总冻结行占位高度(与 Table.getPlaceholders 保持一致)，
  // 供共享 virtualizer 计算占位项尺寸与 itemCount
  getPlaceholders = () => {
    let { frozenRender = {} } = this.props;

    let {
      top: frozenTopData = [],
      bottom: frozenBottomData = [],
      rowHeight: frozenRowHeight = 40
    } = frozenRender;

    let placeholders = {
      top: 0,
      bottom: 0
    };

    if (frozenTopData.length > 0) {
      placeholders.top = frozenTopData.length * frozenRowHeight;
    }

    if (frozenBottomData.length > 0) {
      placeholders.bottom = frozenBottomData.length * frozenRowHeight;
    }

    return placeholders;
  };

  render() {
    let { className, overlayRenderer, bordered, autoHeight } = this.props;

    let props = this.props;

    let { data, rowKey, scrollbarX, scrollbarY, formattedColumns } = this.state;

    let { middle, left, leftWidth, right, rightWidth, maxDepth } =
      formattedColumns;

    let hasLeft = left.length > 0;
    let hasRight = right.length > 0;

    let { tableHeight, headerHeight, headerHeights, isAutoHeightCapped } =
      this.getTableHeight();
    let autoHeightNoScroll = autoHeight === true && !isAutoHeightCapped;

    let headStyle = {};

    headStyle.marginRight = scrollbarY;

    let rightStyles = {
      width: rightWidth,
      overflow: "hidden"
    };

    if (scrollbarY >= 0) {
      rightStyles.marginLeft = -scrollbarY;
    }

    let frozens = {};
    if (hasLeft) {
      frozens.left = leftWidth;
    }
    if (hasRight) {
      frozens.right = rightWidth;
    }

    let attrs = {
      ...props,
      outerRef: this.outerRef,
      innerStyle: {},
      data,
      rowKey,
      scrollbarX,
      scrollbarY,
      columnsDepth: maxDepth,
      headerHeight,
      headerRowHeight: headerHeights,
      autoHeightNoScroll,
      allColumns: [...left, ...middle, ...right]
    };

    if (props.autoRowHeight === true) {
      attrs.autoItemSize = true;
    }

    let overlay = null;
    if (typeof overlayRenderer === "function") {
      overlay = overlayRenderer({ headerHeight });
    }

    let cls = ["tablex-container"];
    if (className) {
      cls.push(className);
    }

    if (bordered === true) {
      cls.push("tablex-bordered");
    }

    if (props.autoRowHeight === true) {
      cls.push("tablex-autowrap");
    }

    cls = cls.join(" ");

    let sideTableScrollbarX = null;
    if (scrollbarX === 0) {
      sideTableScrollbarX = 0;
    } else {
      //autoHeight为true且存在汇总行时，不应设置冻结列X滚动条，否则会导致无法对齐
      if (autoHeight !== true) {
        sideTableScrollbarX = scrollbarX;
      }
    }

    let sideTableHeight = tableHeight - scrollbarX;

    // 主栏(中栏)行视口高度：与 Table.renderBody 对中栏的计算一致
    // (containerHeight - headerHeight - 2)
    let bodyViewportHeight = tableHeight - headerHeight - 2;

    let content = (
      <React.Fragment>
        {overlay}
        {hasLeft ? (
          <div
            className="tablex-frozen-left"
            style={{
              width: leftWidth,
              overflow: "hidden"
            }}
          >
            <div
              className="tablex-frozen-left-scroll"
              style={{
                width: leftWidth + scrollbarY + 10,
                height: "100%"
              }}
            >
              <Table
                {...attrs}
                headStyle={{ width: leftWidth }}
                containerHeight={sideTableHeight}
                scrollbarX={sideTableScrollbarX}
                columns={left}
                style={{ overflowX: "hidden" }}
                innerStyle={{ width: leftWidth }}
                ref={this.leftRef}
                rowRender={params =>
                  this.rowRender({
                    ...params,
                    frozen: "left",
                    frozens: frozens
                  })
                }
              />
            </div>
          </div>
        ) : null}
        <div className="tablex-main" style={{ overflow: "hidden" }}>
          <Table
            {...attrs}
            containerHeight={tableHeight}
            columns={middle}
            ref={this.middleRef}
            primary={true}
            outerRef={this.mainInit}
            headRef={this.headRef}
            headStyle={headStyle}
            rowRender={params =>
              this.rowRender({
                ...params,
                frozen: "none",
                frozens: frozens
              })
            }
          />
        </div>

        {hasRight ? (
          <div
            className="tablex-frozen-right"
            ref={this.rightWrapperRef}
            style={rightStyles}
          >
            <Table
              {...attrs}
              containerHeight={sideTableHeight}
              scrollbarX={sideTableScrollbarX}
              headStyle={{ width: rightWidth }}
              columns={right}
              style={{ overflowX: "hidden" }}
              ref={this.rightRef}
              rowRender={params =>
                this.rowRender({
                  ...params,
                  frozen: "right",
                  frozens: frozens
                })
              }
            />
          </div>
        ) : null}
      </React.Fragment>
    );

    // 虚拟模式：三栏共享单一 virtualizer(官方多 pane 模式)，
    // 动态行高(autoRowHeight)由共享 ResizeObserver 跨栏聚合测量，
    // 不再离屏全量预测量(CalcRowHeightTable 已删除)
    return (
      <div className={cls} ref={this.containerRef}>
        {props.virtual === false ? (
          content
        ) : (
          <RowsProvider
            data={data}
            rowKey={rowKey}
            rowHeight={props.rowHeight}
            placeholders={this.getPlaceholders()}
            viewportHeight={bodyViewportHeight}
            overscanCount={props.overscanCount}
            autoRowHeight={props.autoRowHeight === true}
            autoHeight={autoHeight === true}
            hasMaxHeight={typeof props.maxHeight === "number" && props.maxHeight > 0}
            autoHeightNoScroll={autoHeightNoScroll}
            onTotalSizeChange={this.onAutoTotalSizeChange}
          >
            {content}
          </RowsProvider>
        )}
      </div>
    );
  }
}

const AutoSizeAble = ({ height, width, targetRef, ...props }, ref) => {
  if (height === undefined || height === null) {
    if (props.renderInTimeWhenNotDetectHeight !== true) {
      height = 100;
    }
    if (props.autoHeight === true) {
    } else {
      return <div></div>;
    }
  }

  let innerStyle = {}
  if (height > 0 && props.autoHeight !== true) {
    innerStyle.height = height
  }

  if (props.autoRowHeight === true && height === 0 && width === 0) {
    return <div></div>;
  }

  return (
    <div style={{ height: "100%", width: "100%" }} ref={targetRef}>
      <div style={innerStyle}>
        <BaseDataGrid
          {...props}
          height={height}
          width={width}
          ref={ref}
        />
      </div>
    </div>
  );
}

const AutoSizerTable = withResizeDetector(forwardRef(AutoSizeAble));

BaseDataGrid.defaultProps = {
  columns: [],
  prependColumns: [],
  data: [],
  frozenRender: {
    rowHeight: 40,
    rowKey: "",
    top: [],
    bottom: []
  },
  rowHeight: 40,
  headerRowHeight: 40,
  rowKey: "key",
  showHeader: true,
  hoverable: true,
  bordered: true,
  virtual: true,
  autoHeight: false,
  renderInTimeWhenDetectHeight: false,
  scrollOptimize: false
};

BaseDataGrid.propTypes = {
  /** 是否启用滚动优化，利用will-change */
  scrollOptimize: PropTypes.bool,

  /** 是否自动高度，为true时表格的高度将会随行数而变化 */
  autoHeight: PropTypes.bool,

  /** 在还未监测到高度时是否依然即时渲染表格，为true时可能会造成表格高度闪动 */
  renderInTimeWhenNotDetectHeight: PropTypes.bool,

  /** 表格区域最小高度 */
  minHeight: PropTypes.number,

  /** 表格区域最大高度 */
  maxHeight: PropTypes.number,

  /** 是否显示表头 */
  showHeader: PropTypes.bool,

  /** 是否显示边框 */
  bordered: PropTypes.bool,

  /** 鼠标hover样式 */
  hoverable: PropTypes.bool,

  /** 是否启用虚拟加载 */
  virtual: PropTypes.bool,

  /** 行高 */
  rowHeight: PropTypes.oneOfType([PropTypes.number, PropTypes.func]),

  /** 表头行高 */
  headerRowHeight: PropTypes.oneOfType([
    PropTypes.arrayOf(PropTypes.number),
    PropTypes.number
  ]),

  /** 自定义行样式 */
  rowClassName: PropTypes.func,

  /**
   * 表格列
   *
   */
  columns: PropTypes.arrayOf(
    PropTypes.shape({
      title: PropTypes.oneOfType([
        PropTypes.string,
        PropTypes.func,
        PropTypes.element
      ]),
      width: PropTypes.number,
      key: PropTypes.string.isRequired,
      dataIndex: PropTypes.string,
      align: PropTypes.oneOf(["left", "right", "center"]),
      halign: PropTypes.oneOf(["left", "right", "center"]),
      minWidth: PropTypes.number,
      fixed: PropTypes.oneOf([false, "left", "right"]),
      resizable: PropTypes.bool,
      render: PropTypes.func,
      colSpan: PropTypes.number,
      rowSpan: PropTypes.number,
      onHeaderCell: PropTypes.func
    })
  ),

  /** 额外前置添加的列 */
  prependColumns: PropTypes.array,

  /**
   * 表格数据
   */
  data: PropTypes.array.isRequired,

  /** 固定行数据渲染 */
  frozenRender: PropTypes.shape({
    rowHeight: PropTypes.number,
    rowKey: PropTypes.string.isRequired,
    top: PropTypes.array,
    bottom: PropTypes.array,
    rowRender: PropTypes.func,
    cellRender: PropTypes.func,
    onRow: PropTypes.func,
    onCell: PropTypes.func
  }),

  /** 数据行主键字段
   */
  rowKey: PropTypes.string.isRequired,

  /**
   * 覆盖table元素，如：components:{row:func}
   */
  components: PropTypes.object,

  /** 获取数据滚动区域ref */
  scrollRef: PropTypes.func,

  /** 自定义行内渲染 */
  rowRender: PropTypes.func,

  /** 自定义行属性，可处理行事件 */
  onRow: PropTypes.func,

  /** 自定义行组件属性 */
  onRowComponent: PropTypes.func,

  /** 自定义列属性，可处理列事件 */
  onCell: PropTypes.func,

  /** 自定义列内容元素属性 */
  onCellContent: PropTypes.func,

  /** 列宽拖动完成事件，(width, columnKey) */
  onColumnResizeStop: PropTypes.func,

  /** 获取table ref */
  innerRef: PropTypes.func,

  /** 获取 list ref */
  listRef: PropTypes.func,

  /** actions注册 */
  actions: PropTypes.object,

  /** componentDidUpdate事件 */
  onComponentDidUpdate: PropTypes.func
};

export default AutoSizerTable;
