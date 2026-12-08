import React from 'react';
import Table from 'tablex';

class Demo extends React.Component {
  generateData(columns, count = 20, prefix = 'Row') {
    return new Array(count).fill(0).map((row, rowIndex) => {
      return columns.reduce(
        (rowData, column, columnIndex) => {
          if (column.dataIndex !== 'id') {
            rowData[column.dataIndex] = Math.floor(Math.random() * 100 + 1);
          } else {
            rowData[column.dataIndex] =
              prefix + ' ' + rowIndex + ' - Col ' + columnIndex;
          }

          return rowData;
        },
        {
          id: prefix + rowIndex,
          parentId: null,
        },
      );
    });
  }

  constructor(props) {
    super(props);

    const columns = [
      {
        dataIndex: 'id',
        title: 'id',
        key: 'id',
        width: 150,
        align: 'center',
      },
      {
        dataIndex: 'column-1',
        key: 'column-1',
        title: 'column-1',
        width: 100,
      },

      {
        dataIndex: 'column-2',
        key: 'column-2',
        title: 'column-2',
        width: 150,
        align: 'center',
      },

      {
        dataIndex: 'column-3',
        key: 'column-3',
        title: 'column-3',
        align: 'right',
      },
      {
        dataIndex: 'column-4',
        key: 'column-4',
        title: 'column-4',
        width: 100,
        align: 'center',
      },
    ];

    let data = this.generateData(columns, 20);

    this.state = {
      data: data,
      columns: columns,
    };
  }

  render() {
    let { columns, data } = this.state;
    let {
      rowHeight = 40,
      loading = false,
      bordered = true,
      striped = true,
      hoverable = true,
      sortable = true,
      virtual = true,
    } = this.props;

    return (
      <div style={{ height: '100%' }}>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            height:"100%",
            width: '100%',
          }}
        >
          <div style={{ height: '100%' }}>
            <Table
              rowKey="id"
              columns={columns}
     
              data={data}
              rowHeight={rowHeight}
              loading={loading}
              bordered={bordered}
              striped={striped}
              hoverable={hoverable}
              sortable={sortable}
              virtual={virtual}
              onSort={this.props.onSort}
              onColumnConfigChange={this.props.onColumnConfigChange}
              tableId="memorize_table"
              columnDropMenu={true}
              settable={true}
            />
          </div>
        </div>
      </div>
    );
  }
}

export default Demo;
