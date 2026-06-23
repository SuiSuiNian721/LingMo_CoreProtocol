# PyMotion — Python 动画实验室 B1

一个浏览器端算法可视化原型：输入受限 Python，执行器记录真实 Trace，页面同步展示代码行、变量、调用栈和数组动画。可选 BYOK AI 只负责选择视觉布局，不能修改执行事实。

## 本地运行

```powershell
npm install
npm run dev -- --host 127.0.0.1
```

打开终端显示的本地地址。首次运行会从 jsDelivr 加载固定版本的 Pyodide 0.27.7，因此需要网络连接。

## 验证

```powershell
npm test -- --run
python -m unittest src/runtime/test_runner.py src/runtime/test_security.py -v
npm run build
```

若系统中没有 `python`，可使用 Codex 工作区附带的 Python：

```powershell
& 'C:\Users\33409\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe' -m unittest src/runtime/test_runner.py src/runtime/test_security.py -v
```

## B1 支持范围

- 数值、布尔值、字符串、`None`
- 列表、元组、受限字典
- 赋值、下标、算术、布尔和单次比较
- `if`、`for`、`while`、`break`、`continue`
- 普通函数、局部变量、返回值和受限递归
- `range`、`len`、`enumerate`、`min`、`max`、`sum`、`abs`、基础类型转换和 `print`
- 列表 `append`、`pop`

拒绝所有导入、文件、网络、线程、进程、异步、反射、双下划线访问、动态执行和未列入白名单的属性或函数。

## 配额

| 资源 | B1 上限 |
|---|---:|
| 源码长度 | 12,000 字符 |
| AST 节点 | 2,000 |
| Trace 事件 | 5,000 |
| 标准输出 | 4,000 字符 |
| 用户调用深度 | 40 |
| 单个容器 | 200 项 |
| 浏览器执行时间 | 1,500 ms |

超时后主线程会终止整个 Worker，并为下次运行创建干净环境。

## BYOK 与隐私

AI 功能默认关闭，基础执行和动画不依赖 AI。

- API Key 只保存在设置组件的内存状态；关闭设置或刷新页面后清除。
- Key 不写入 LocalStorage、SessionStorage、URL、日志或本站服务器。
- 请求由浏览器直接发送至用户填写的端点；端点必须支持浏览器 CORS。
- 每次更换端点后，发送前都会显示准确目标域名，并要求用户确认。
- 确认后会把 Python 源码和最多 200 个压缩 Trace 步骤发送给该服务。
- AI 响应必须通过封闭的 SceneSpec Schema；HTML、脚本、CSS、URL 和未知组件都会被拒绝。

用户仍需信任当前网页代码：页面脚本在请求时必然能够读取 Key。不要在不可信部署站点输入生产密钥。

## 威胁模型与限制

B1 **不是可以安全运行任意敌对 Python 的沙箱**。

- AST 策略与受限内建减少攻击面，但不能证明 Pyodide 或浏览器没有未知漏洞。
- 浏览器不能为单个 Worker 设置精确内存上限；静态规模检查和容器配额只能降低风险。
- 不能运行第三方库、文件、网络、系统 API、类、生成器、装饰器、异步或并发代码。
- 模型可能选择不理想的视觉布局；失败时系统会退回确定性默认动画。
- 通用 Trace 能保证“事实正确”，不能保证所有代码都有最符合语义的专属动画。
- Pyodide 从 CDN 加载，离线环境需要将依赖改为自托管。

原则始终是：**执行器决定事实，AI 决定表达。**
