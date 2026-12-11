import React from 'react';
import Table from 'tablex';
import { Button, Input, InputNumber, Select } from 'antd';

const { Option } = Select;

function createDemoData(count = 60) {
  const departments = ['研发部', '产品部', '设计部', '测试部', '运维部'];
  const list = [];

  for (let i = 0; i < count; i++) {
    const row = {
      id: `row-${i}`,
      name: `项目任务 ${i}`,
      dept: departments[i % departments.length],
      owner: `负责人 ${(i % 12) + 1}`,
      progress: `${((i * 17) % 100)}%`,
      remark: `第 ${i} 行数据（rowKey: row-${i}）`,
    };

    if (i % 5 === 0) {
      row.children = [
        {
          id: `row-${i}-child-1`,
          name: `子任务 ${i}-1`,
          dept: row.dept,
          owner: `成员 A`,
          progress: '60%',
          remark: `row-${i} 的第 1 个子级`,
          children: [
            {
              id: `row-${i}-child-1-sub-1`,
              name: `孙任务 ${i}-1-1`,
              dept: row.dept,
              owner: `成员 A1`,
              progress: '100%',
              remark: `row-${i} 的二级子级`,
            },
          ],
        },
        {
          id: `row-${i}-child-2`,
          name: `子任务 ${i}-2`,
          dept: row.dept,
          owner: `成员 B`,
          progress: '30%',
          remark: `row-${i} 的第 2 个子级`,
        },
      ];
    }

    list.push(row);
  }

  return list;
}

class Demo extends React.Component {
  actions = {};

  constructor(props) {
    super(props);

    const columns = [
      {
        dataIndex: 'id',
        key: 'id',
        title: 'rowKey (id)',
        width: 190,
        fixed: 'left',
      },
      {
        dataIndex: 'name',
        key: 'name',
        title: '名称',
        width: 180,
      },
      {
        dataIndex: 'dept',
        key: 'dept',
        title: '部门',
        width: 120,
        align: 'center',
      },
      {
        dataIndex: 'owner',
        key: 'owner',
        title: '负责人',
        width: 120,
        align: 'center',
      },
      {
        dataIndex: 'progress',
        key: 'progress',
        title: '进度',
        width: 100,
        align: 'right',
      },
      {
        dataIndex: 'remark',
        key: 'remark',
        title: '说明',
        width: 260,
      },
    ];

    this.state = {
      columns,
      data: createDemoData(60),
      targetRowKey: 'row-30',
      targetIndex: 25,
      align: props.align || 'center',
      keyword: '任务 35',
      statusText: '点击上方按钮体验 actions 提供的 API 方法',
    };
  }

  componentDidUpdate(prevProps) {
    if (prevProps.align !== this.props.align && this.props.align) {
      this.setState({ align: this.props.align });
    }
  }

  handleScrollToRow = () => {
    const { targetRowKey, align } = this.state;
    if (!targetRowKey) return;
    this.actions.scrollToRow && this.actions.scrollToRow(targetRowKey.trim(), align);
    this.setState({
      statusText: `已调用 actions.scrollToRow("${targetRowKey.trim()}", "${align}")`,
    });
  };

  handleScrollToItem = () => {
    const { targetIndex, align } = this.state;
    const index = Number.isFinite(targetIndex) ? targetIndex : 0;
    this.actions.scrollToItem && this.actions.scrollToItem(index, align);
    this.setState({
      statusText: `已调用 actions.scrollToItem(${index}, "${align}")`,
    });
  };

  handleFindData = () => {
    const { keyword } = this.state;
    const q = (keyword || '').trim();
    if (!q || !this.actions.findData) return;
    const res = this.actions.findData(
      (d) =>
        (d.name && d.name.includes(q)) ||
        (d.id && d.id.includes(q)) ||
        (d.dept && d.dept.includes(q)),
    );
    const count = res && Array.isArray(res.matches) ? res.matches.length : 0;
    this.setState({
      statusText: `已调用 actions.findData("${q}")，匹配 ${count} 条`,
    });
  };

  handleClearFound = () => {
    this.actions.clearFoundData && this.actions.clearFoundData();
    this.setState({
      statusText: '已调用 actions.clearFoundData()，清除查找高亮',
    });
  };

  handleFilterData = () => {
    const { keyword } = this.state;
    const q = (keyword || '').trim();
    if (!this.actions.filterData) return;
    const res = this.actions.filterData((d) =>
      !q
        ? true
        : (d.name && d.name.includes(q)) ||
          (d.id && d.id.includes(q)) ||
          (d.dept && d.dept.includes(q)),
    );
    this.setState({
      statusText: `已调用 actions.filterData("${q}")，筛选结果根级 ${res ? res.length : 0} 条`,
    });
  };

  handleResetFilter = () => {
    if (!this.actions.filterData) return;
    const res = this.actions.filterData(() => true);
    this.setState({
      statusText: `已重置筛选，恢复 ${res ? res.length : 0} 条根级数据`,
    });
  };

  handleExpandAll = () => {
    this.actions.expandAll && this.actions.expandAll();
    this.setState({ statusText: '已调用 actions.expandAll()' });
  };

  handleCollapseAll = () => {
    this.actions.collapseAll && this.actions.collapseAll();
    this.setState({ statusText: '已调用 actions.collapseAll()' });
  };

  handleExpandToLevel1 = () => {
    this.actions.expandTo && this.actions.expandTo(0);
    this.setState({ statusText: '已调用 actions.expandTo(0)（展开第 1 层节点）' });
  };

  handleSelectAll = () => {
    this.actions.selectAll && this.actions.selectAll();
    this.setState({ statusText: '已调用 actions.selectAll()' });
  };

  handleUnSelectAll = () => {
    this.actions.unSelectAll && this.actions.unSelectAll();
    this.setState({ statusText: '已调用 actions.unSelectAll()' });
  };

  handleGetData = () => {
    if (!this.actions.getAllData) return;
    const { data, currData } = this.actions.getAllData();
    this.setState({
      statusText: `actions.getAllData() -> 源数据 ${data.length} 条，当前视图 ${currData.length} 条`,
    });
  };

  render() {
    const { columns, data, targetRowKey, targetIndex, align, keyword, statusText } = this.state;
    const {
      selectMode = 'multiple',
      orderNumber = true,
      onSelectChange,
      onExpandedRowsChange,
      onExpand,
    } = this.props;

    const groupStyle = {
      display: 'flex',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 8,
      marginBottom: 8,
    };

    const labelStyle = {
      fontSize: 12,
      color: '#595959',
      fontWeight: 500,
    };

    return (
      <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
        <div
          style={{
            padding: '10px 12px 4px',
            marginBottom: 8,
            background: '#fafafa',
            border: '1px solid #e8e8e8',
            borderRadius: 4,
            flexShrink: 0,
          }}
        >
          <div style={groupStyle}>
            <span style={labelStyle}>滚动定位：</span>
            <Select
              size="small"
              value={align}
              style={{ width: 105 }}
              onChange={(val) => this.setState({ align: val })}
            >
              <Option value="auto">align: auto</Option>
              <Option value="start">align: start</Option>
              <Option value="center">align: center</Option>
              <Option value="end">align: end</Option>
            </Select>
            <Input
              size="small"
              style={{ width: 145 }}
              value={targetRowKey}
              placeholder="输入 rowKey"
              onChange={(e) => this.setState({ targetRowKey: e.target.value })}
              onPressEnter={this.handleScrollToRow}
            />
            <Button size="small" type="primary" onClick={this.handleScrollToRow}>
              scrollToRow
            </Button>
            <InputNumber
              size="small"
              min={0}
              max={200}
              style={{ width: 78 }}
              value={targetIndex}
              onChange={(val) => this.setState({ targetIndex: val })}
            />
            <Button size="small" onClick={this.handleScrollToItem}>
              scrollToItem
            </Button>
          </div>

          <div style={groupStyle}>
            <span style={labelStyle}>查找/筛选：</span>
            <Input
              size="small"
              style={{ width: 150 }}
              value={keyword}
              placeholder="输入名称/ID/部门"
              onChange={(e) => this.setState({ keyword: e.target.value })}
              onPressEnter={this.handleFindData}
            />
            <Button size="small" onClick={this.handleFindData}>
              findData
            </Button>
            <Button size="small" onClick={this.handleClearFound}>
              clearFoundData
            </Button>
            <Button size="small" onClick={this.handleFilterData}>
              filterData
            </Button>
            <Button size="small" onClick={this.handleResetFilter}>
              重置筛选
            </Button>
          </div>

          <div style={groupStyle}>
            <span style={labelStyle}>树形/选择/数据：</span>
            <Button size="small" onClick={this.handleExpandAll}>
              expandAll
            </Button>
            <Button size="small" onClick={this.handleExpandToLevel1}>
              expandTo(0)
            </Button>
            <Button size="small" onClick={this.handleCollapseAll}>
              collapseAll
            </Button>
            <Button size="small" onClick={this.handleSelectAll}>
              selectAll
            </Button>
            <Button size="small" onClick={this.handleUnSelectAll}>
              unSelectAll
            </Button>
            <Button size="small" onClick={this.handleGetData}>
              getAllData
            </Button>
            <span style={{ marginLeft: 'auto', fontSize: 12, color: '#1890ff' }}>
              {statusText}
            </span>
          </div>
        </div>

        <div style={{ flex: 1, minHeight: 0 }}>
          <Table
            rowKey="id"
            actions={this.actions}
            columns={columns}
            data={data}
            selectMode={selectMode}
            orderNumber={orderNumber}
            onSelectChange={onSelectChange}
            onExpandedRowsChange={onExpandedRowsChange}
            onExpand={onExpand}
          />
        </div>
      </div>
    );
  }
}

export default Demo;
