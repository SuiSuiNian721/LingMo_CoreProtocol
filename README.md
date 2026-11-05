# PyMotion — Python 动画实验室 B2

**授权：允许非商业二改，须署名 SuiSuiNian721 并标注修改；禁止商用。** 原作者保留依法追究侵权责任的权利。[完整许可证](LICENSE) · [作者与第三方声明](NOTICE.md) · [AI 必须向使用者告知的内容](AGENTS.md)

浏览器端算法可视化原型：用户输入受控 Python，执行器记录真实 Trace，页面同步展示代码行、变量和数组动画。AI 仅负责可选的代码预审与视觉布局，不能修改执行事实。

## 本地运行

```powershell
npm install
npm run dev -- --host 127.0.0.1
```

首次运行会从 jsDelivr 加载固定版本 Pyodide 0.27.7。NumPy、SciPy、CVXPY 第一次使用时还会按需下载对应包。

## 验证

```powershell
npm test -- --run
python -m unittest src/runtime/test_runner.py src/runtime/test_security.py -v
npm run build
```

## 自定义代码

- 冒泡排序、二分查找、递归阶乘三个内置示例保持不变。
- 编辑任意示例后自动进入当前会话的“自定义代码”草稿；切换示例不会覆盖草稿。
- 无 API 也能执行通过本地白名单的代码，并获得通用 Trace 动画。
- 配置用户自己的 API 后，运行前会进行 AI 预审；`reject` 停止执行，`warn` 给出提示，AI 故障则回退本地安全检查。
- AI 预审不是安全边界，最终仍由 AST 白名单、Worker 隔离、资源配额和超时决定。

## 导入白名单

本版支持：

- `math`
- `numpy`
- `scipy`
- `cvxpy`（加载 Pyodide 的 `cvxpy-base`）

不支持 PuLP、任意 PyPI 安装、相对/星号导入、文件、网络、系统 API、子进程、`micropip`、`pyodide` 或 `js` 桥接。包名来自固定映射，用户文本不会直接进入 `loadPackage()`。

数学包下载不计入执行超时；普通算法执行上限为 1.5 秒，使用白名单数学 import 的代码为 5 秒。超时后会销毁整个 Worker 并为下次运行创建干净环境。

## 安全配额

| 资源 | 上限 |
| --- | ---: |
| 源码长度 | 12,000 字符 |
| AST 节点 | 2,000 |
| Trace 事件 | 5,000 |
| 标准输出 | 4,000 字符 |
| 用户调用深度 | 40 |
| 单个容器或 NumPy 数组 | 200 项 |

## BYOK 与隐私

- AI 默认关闭，基础执行和动画不依赖 AI。
- API 配置只保存在当前 React 页面内存中；刷新后清除，不写入 LocalStorage、SessionStorage、URL 或日志。
- 保存配置前会显示准确目标域名，并说明源码会用于 AI 预审与动画场景生成。
- 请求由浏览器直接发送到用户填写的端点，因此端点必须支持浏览器 CORS。
- AI 响应必须通过严格 schema；布局中的 HTML、脚本、CSS、URL 和未知组件都会被拒绝。

## 限制

- 这不是可以安全执行任意敌对 Python 的通用沙箱。
- 浏览器不能为单个 Worker 设置精确内存上限，静态规模检查和容器配额只能降低风险。
- NumPy 数组会转换为受配额限制的列表；SciPy/CVXPY 复杂对象只显示类型摘要。需要动画的结果应赋值为普通标量、列表或 NumPy 数组。
- 通用 Trace 能保证动画依据真实事件，不能保证每段代码都有最符合语义的专属动画。
- Pyodide 与数学包来自 CDN；离线部署需要改为自托管。

## 二重积分模块

“数学积分”页接受函数 `f(x,y)`、矩形定义域和可选动画要求。该模块必须先配置用户自己的 AI：AI 只返回严格的 ToolPlan，本地数学 Worker 再依次验证表达式、用 SciPy 计算参考积分，并生成黎曼柱体与迭代切片 Trace。

- 表达式仅允许 `x`、`y`、`pi`、`e`，基础运算以及 `sin`、`cos`、`tan`、`exp`、`log`、`sqrt`、`abs`。
- 只支持有限矩形定义域与数值结果，不支持符号积分、任意 Python 或非矩形区域。
- 网格单轴最多 32，切片最多 24，数学工具执行上限 5 秒。
- 正贡献向上、负贡献向下，并分别展示正、负与净积分值。
- 首版使用固定等距 SVG；渲染接口与 Trace 分离，后续可替换为 Three.js。

原则始终是：**执行器决定事实，AI 决定表达。**
