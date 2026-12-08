import { Button } from 'antd';
import 'antd/dist/antd.css';
import React from 'react';
import { DraggableTable } from 'tablex';

export default class Demo extends React.Component<any, any> {
  tableRef: any = null;
  generateData(columns: any, count = 20, prefix = 'Row') {
    return new Array(count).fill(0).map((row, rowIndex) => {
      return columns.reduce(
        (rowData: any, column: any, columnIndex: any) => {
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

  constructor(props: any) {
    super(props);

    const columns = [
      {
        dataIndex: 'id',
        title: 'id',
        key: 'id',
        width: 150,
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

  onDragBegin(...args: any[]) {
    if (this.props.onDragBegin) {
      return this.props.onDragBegin(...args);
    }
  }

  onDragEnd(...args: any[]) {
    if (this.props.onDragEnd) {
      return this.props.onDragEnd(...args);
    }
  }

  onDrop(...args: any[]) {
    if (this.props.onDrop) {
      return this.props.onDrop(...args);
    }
  }

  onDragComplete(result: any) {
    if (this.props.onDragComplete) {
      this.props.onDragComplete(result);
    }
  }

  scrollToItem() {
    let { scrollTargetIndex = 15 } = this.props;
    if (this.tableRef) {
      this.tableRef.scrollToItem(scrollTargetIndex);
    }
    if (this.props.onScrollToItem) {
      this.props.onScrollToItem(scrollTargetIndex);
    }
  }

  render() {
    let { columns, data } = this.state;
    let { allowDragLevel = true, useDragHandle = false } = this.props;

    return (
      <div style={{ height: '100%' }}>
        <DraggableTable
          rowKey="id"
          columns={columns}
          data={data}
          allowDragLevel={allowDragLevel}
          useDragHandle={useDragHandle}
          onDragBegin={this.onDragBegin.bind(this)}
          onDragEnd={this.onDragEnd.bind(this)}
          onDrop={this.onDrop.bind(this)}
          onDragComplete={this.onDragComplete.bind(this)}
          tableRef={(ins) => {
            this.tableRef = ins;
          }}
          header={() => {
            return (
              <Button onClick={this.scrollToItem.bind(this)}>scroll to</Button>
            );
          }}
        />
      </div>
    );
  }
}
