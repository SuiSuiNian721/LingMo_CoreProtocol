export type AlgorithmExample = {
  id: 'bubble' | 'binary' | 'factorial';
  title: string;
  subtitle: string;
  source: string;
};

export type ExampleId = AlgorithmExample['id'];
export type EditorSelectionId = ExampleId | 'custom';

export const examples: AlgorithmExample[] = [
  {
    id: 'bubble',
    title: '冒泡排序',
    subtitle: '比较相邻元素，让较大的值逐步浮向右侧',
    source: `items = [7, 3, 8, 2, 5, 1]

for end in range(len(items) - 1, 0, -1):
    for index in range(end):
        if items[index] > items[index + 1]:
            items[index], items[index + 1] = items[index + 1], items[index]

print(items)`
  },
  {
    id: 'binary',
    title: '二分查找',
    subtitle: '不断收窄左右边界，定位目标值',
    source: `items = [1, 3, 5, 7, 9, 11, 13]
target = 9
left = 0
right = len(items) - 1
found = -1

while left <= right:
    middle = (left + right) // 2
    if items[middle] == target:
        found = middle
        break
    if items[middle] < target:
        left = middle + 1
    else:
        right = middle - 1

print(found)`
  },
  {
    id: 'factorial',
    title: '递归阶乘',
    subtitle: '观察函数调用栈如何展开与收拢',
    source: `def factorial(number):
    if number <= 1:
        return 1
    return number * factorial(number - 1)

result = factorial(5)
print(result)`
  }
];
