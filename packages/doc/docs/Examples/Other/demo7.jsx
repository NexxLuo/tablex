import React from 'react';
import Table from 'tablex';

class Demo extends React.Component {
  generateData(columns, count = 20, prefix = 'Row') {
    return new Array(count).fill(0).map((row, rowIndex) => {
      return columns.reduce(
        (rowData, column, columnIndex) => {
          rowData[column.dataIndex] =
            prefix + ' ' + rowIndex + ' - Col ' + columnIndex
          return rowData
        },
        {
          id: prefix + rowIndex,
          parentId: null,
        },
      )
    })
  }
  constructor(props) {
    super(props)
    const columns = [
      {
        dataIndex: 'column-1',
        key: 'column-1',
        title: 'number',
        render: (value, row, index) => {
          if (row.children) {
            let obj = {
              children: 'grouped-' + value,
              props: {
                colSpan: 4,
              },
            }

            return obj
          }

          return value
        },
      },
      {
        dataIndex: 'id',
        title: 'nick-1',
        key: 'column-21',
        align: 'center',
        width: 100,
      },
      {
        dataIndex: 'column-31',
        key: 'column-31',
        title: 'nick-2',
        width: 150,
        align: 'center',
      },

      {
        dataIndex: 'age',
        key: 'column-4',
        title: 'age',
        align: 'right',
      },
    ]

    let data = this.generateData(columns, 20)

    data.forEach(d => {
      d.children = this.generateData(columns, 5, 'children-' + d.id)
    })

    this.state = {
      data: data,
      columns: columns,
    }
  }
  render() {
    let { columns, data } = this.state
    let {
      indentSize = 20,
      expandOnRowClick = false,
      orderNumber = true,
      selectMode = 'multiple',
    } = this.props
    return (
      <div style={{ height: '100%' }}><Table
        rowKey="id"
        columns={columns}
        data={data}
        selectMode={selectMode}
        indentSize={indentSize}
        expandOnRowClick={expandOnRowClick}
        onSelectChange={this.props.onSelectChange}
        onExpand={this.props.onExpand}
        onExpandedRowsChange={this.props.onExpandedRowsChange}
        orderNumber={
          orderNumber
            ? {
                render: function(value, row, index, extra) {
                  let { orders = [] } = extra
                  return orders.join('-')
                },
              }
            : false
        }
      /></div>
    )
  }
}

export default Demo;
