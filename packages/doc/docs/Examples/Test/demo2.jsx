import React from 'react';
import Table from 'tablex';
import { Layout, Tabs, Button, Switch } from 'antd';

const { Header, Content } = Layout;
const { TabPane } = Tabs;

function createFromData(count = 30) {
  const types = ['资产类', '负债类', '权益类', '成本类', '损益类'];
  return Array.from({ length: count }, (_, idx) => {
    const num = idx + 1;
    return {
      form_template_acct_id: `acct-${num}`,
      acct_code: `100${num}`,
      acct_name: `模板科目 ${num}`,
      acct_type: types[idx % types.length],
      dc_direction: idx % 2 === 0 ? '借' : '贷',
      aux_items: idx % 3 === 0 ? '部门 / 项目' : '往来单位',
      remark: `表单模板科目说明 ${num}`,
    };
  });
}

function createSubData(count = 20) {
  const fieldTypes = ['文本', '数值', '下拉选择', '日期'];
  return Array.from({ length: count }, (_, idx) => {
    const num = idx + 1;
    return {
      form_template_required_acct_id: `req-${num}`,
      required_code: `REQ_${String(num).padStart(3, '0')}`,
      required_name: `必录科目配置 ${num}`,
      field_type: fieldTypes[idx % fieldTypes.length],
      is_required: idx % 3 !== 0,
      default_val: idx % 2 === 0 ? `默认值-${num}` : '-',
    };
  });
}

function createVchData(count = 40) {
  const prefixes = ['记', '收', '付', '转'];
  return Array.from({ length: count }, (_, idx) => {
    const num = idx + 1;
    return {
      form_template_vch_sort_id: `vch-${num}`,
      vch_sort_code: `VCH_${String(num).padStart(3, '0')}`,
      vch_sort_name: `凭证分类 ${num}`,
      vch_prefix: prefixes[idx % prefixes.length],
      sort_order: num,
      is_enabled: idx % 4 !== 0,
      create_user: `用户${(idx % 5) + 1}`,
      description: `凭证分类排序规则说明 ${num}`,
    };
  });
}

class Demo extends React.Component {
  columns = [
    {
      title: '科目编码',
      dataIndex: 'acct_code',
      width: 140,
    },
    {
      title: '科目名称',
      dataIndex: 'acct_name',
      width: 220,
    },
    {
      title: '科目类别',
      dataIndex: 'acct_type',
      width: 120,
      align: 'center',
    },
    {
      title: '借贷方向',
      dataIndex: 'dc_direction',
      width: 100,
      align: 'center',
    },
    {
      title: '辅助核算',
      dataIndex: 'aux_items',
      width: 180,
    },
    {
      title: '备注',
      dataIndex: 'remark',
      width: 240,
    },
  ];

  columnsRequire = [
    {
      title: '必录项编码',
      dataIndex: 'required_code',
      width: 150,
    },
    {
      title: '必录项名称',
      dataIndex: 'required_name',
      width: 200,
    },
    {
      title: '字段类型',
      dataIndex: 'field_type',
      width: 120,
      align: 'center',
    },
    {
      title: '是否必填',
      dataIndex: 'is_required',
      width: 100,
      align: 'center',
      render: (val) => (val ? '是' : '否'),
    },
    {
      title: '默认值',
      dataIndex: 'default_val',
      width: 160,
    },
  ];

  vchColumns = [
    {
      title: '凭证类别码',
      dataIndex: 'vch_sort_code',
      width: 130,
    },
    {
      title: '凭证字名称',
      dataIndex: 'vch_sort_name',
      width: 180,
    },
    {
      title: '凭证前缀',
      dataIndex: 'vch_prefix',
      width: 110,
      align: 'center',
    },
    {
      title: '排序号',
      dataIndex: 'sort_order',
      width: 90,
      align: 'right',
    },
    {
      title: '启用状态',
      dataIndex: 'is_enabled',
      width: 100,
      align: 'center',
      render: (val) => (val ? '启用' : '停用'),
    },
    {
      title: '创建人',
      dataIndex: 'create_user',
      width: 120,
    },
    {
      title: '说明',
      dataIndex: 'description',
      width: 260,
    },
  ];

  asyncTimer = null;

  constructor(props) {
    super(props);
    this.state = {
      tabKey: 1,
      fromData: createFromData(30),
      subData: createSubData(20),
      vchData: createVchData(40),
      asyncLoad: false,
    };
  }

  componentWillUnmount() {
    if (this.asyncTimer) {
      clearTimeout(this.asyncTimer);
      this.asyncTimer = null;
    }
  }

  handleTabChange = (activeKey) => {
    const nextTabKey = Number(activeKey);
    if (this.asyncTimer) {
      clearTimeout(this.asyncTimer);
      this.asyncTimer = null;
    }

    if (!this.state.asyncLoad) {
      this.setState({ tabKey: nextTabKey });
      return;
    }

    // 模拟异步加载：先清空对应数据（触发 dataSource fallback [{ a: 1 }]），再延迟回填
    const fieldMap = {
      1: { key: 'fromData', factory: () => createFromData(30) },
      2: { key: 'subData', factory: () => createSubData(20) },
      3: { key: 'vchData', factory: () => createVchData(40) },
    };
    const target = fieldMap[nextTabKey];
    if (!target) {
      this.setState({ tabKey: nextTabKey });
      return;
    }

    this.setState({ tabKey: nextTabKey, [target.key]: null }, () => {
      this.asyncTimer = setTimeout(() => {
        this.setState({ [target.key]: target.factory() });
      }, 300);
    });
  };

  handleClearAllData = () => {
    this.setState({
      fromData: null,
      subData: null,
      vchData: null,
    });
  };

  handleResetAllData = () => {
    this.setState({
      fromData: createFromData(30),
      subData: createSubData(20),
      vchData: createVchData(40),
    });
  };

  render() {
    const { tabKey, fromData, subData, vchData, asyncLoad } = this.state;
console.log('render:',subData);
    return (
      <Layout style={{ height: '100%' }}>
        <Header
          style={{
            background: '#fff',
            padding: '0 16px',
            height: 'auto',
            lineHeight: 'normal',
            borderBottom: '1px solid #e8e8e8',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexShrink: 0,
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <Tabs
            activeKey={String(tabKey)}
            onChange={this.handleTabChange}
            tabBarStyle={{ marginBottom: 0, borderBottom: 'none' }}
          >
            <TabPane tab="Tab 1 - 模板科目 (fromData)" key="1" />
            <TabPane tab="Tab 2 - 必录科目 (subData)" key="2" />
            <TabPane tab="Tab 3 - 凭证分类 (vchData)" key="3" />
          </Tabs>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0' }}>
            <span style={{ fontSize: 12 }}>切换时模拟异步(先 fallback):</span>
            <Switch
              size="small"
              checked={asyncLoad}
              onChange={(checked) => this.setState({ asyncLoad: checked })}
            />
            <Button size="small" onClick={this.handleClearAllData}>
              置空数据
            </Button>
            <Button size="small" onClick={this.handleResetAllData}>
              恢复数据
            </Button>
            <Button size="small" onClick={() => this.setState({ tabKey: 0 })}>
              切为 null
            </Button>
          </div>
        </Header>
        <Content style={{ flex: 1, minHeight: 0, overflow: 'hidden', background: '#fff' }}>
          {
            tabKey == 1 ? <Table
              style={{ height: '100%' }}
              columns={this.columns}
              dataSource={fromData || [{ a: 1 }]}
              rowKey="form_template_acct_id"
            /> : tabKey == 2 ? <Table
              style={{ height: '100%' }}
              columns={this.columnsRequire}
              dataSource={subData || [{ a: 1 }]}
              rowKey="form_template_required_acct_id"
            /> : tabKey == 3 ? <Table
              style={{ height: '100%' }}
              columns={this.vchColumns}
              dataSource={vchData || [{ a: 1 }]}
              rowKey="form_template_vch_sort_id"
            /> : null
          }
        </Content>
      </Layout>
    );
  }
}

export default Demo;
