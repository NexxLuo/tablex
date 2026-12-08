import React from 'react';
import Table from 'tablex';

class Demo extends React.Component {
    generateData(columns, count = 20, prefix = 'Row') {
      return new Array(count).fill(0).map((row, rowIndex) => {
        return columns.reduce(
          (rowData, column, columnIndex) => {
            if (column.dataIndex !== 'id') {
              rowData[column.dataIndex] = Math.floor(Math.random() * 100 + 1)
            } else {
              rowData[column.dataIndex] =
                prefix + ' ' + rowIndex + ' - Col ' + columnIndex
            }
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
          dataIndex: 'id',
          title: 'id',
          key: 'id',
          width: 150,
          align: 'center',
          onHeaderCell: function() {
            console.log('onHeadCell')
            return {
              style: {
                backgroundColor: '#eaeaea',
              },
              onClick: () => {
                alert('clicked the header cell id')
              },
            }
          },
        },
        {
          key: 'column-group-1',
          title: 'column group',
          onHeaderCell: function() {
            return {
              style: {
                backgroundColor: '#eaeaea',
              },
              onClick: () => {
                alert('clicked the header cell column-group-1')
              },
            }
          },
          children: [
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
              width: 100,
              children: [
                {
                  dataIndex: 'column-3',
                  key: 'column-3',
                  title: 'column-3',
                  width: 100,
                },
                {
                  dataIndex: 'column-4',
                  key: 'column-4',
                  title: 'column-4',
                  width: 100,
                  onHeaderCell: function() {
                    return {
                      style: {
                        backgroundColor: '#eaeaea',
                      },
                      onClick: () => {
                        alert('clicked the header cell column-4')
                      },
                    }
                  },
                },
              ],
            },
          ],
        },

        {
          dataIndex: 'column-5',
          key: 'column-5',
          title: 'column-5',
          width: 100,
          align: 'center',
        },
        {
          dataIndex: 'column-6',
          key: 'column-6',
          title: 'column-6',
          align: 'center',
        },
      ]

      let data = this.generateData(columns, 20)

      this.state = {
        data: data,
        columns: columns,
      }
    }
    handleHeaderCellClick = (key) => {
      if (this.props.onHeaderCellClick) {
        this.props.onHeaderCellClick(key)
      } else {
        alert('clicked the header cell ' + key)
      }
    }
    render() {
      let { columns, data } = this.state
      let {
        orderNumber = true,
        bordered = true,
        showHeader = true,
        headerBgColor = '#eaeaea',
      } = this.props
      const enhanceHeaderCell = (col) => {
        let next = { ...col }
        if (col.key === 'id' || col.key === 'column-group-1' || col.key === 'column-4') {
          next.onHeaderCell = () => ({
            style: {
              backgroundColor: headerBgColor,
            },
            onClick: () => {
              this.handleHeaderCellClick(col.key)
            },
          })
        }
        if (col.children) {
          next.children = col.children.map(enhanceHeaderCell)
        }
        return next
      }
      let renderedColumns = columns.map(enhanceHeaderCell)
      return (
        <div style={{ height: '100%' }}><Table
          rowKey="id"
          columns={renderedColumns}
          data={data}
          orderNumber={orderNumber}
          bordered={bordered}
          showHeader={showHeader}
        /></div>
      )
    }
  }

export default Demo;
