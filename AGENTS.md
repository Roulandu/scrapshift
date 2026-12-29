# SCRAPSHIFT 项目指令

开始前阅读 [文档导航](00-项目文档/00-文档导航.md)、[模块边界](00-项目文档/02-架构设计/02-模块边界与依赖规则.md) 与 [门禁表](00-项目文档/06-测试与质量/03-质量门禁与例外规则.md)。以治理清单为准，旧版本报告只说明当时的验证范围。

- 保留用户修改。业务按事实源修复，先查公开入口、反向依赖与共享状态。禁止跨模块访问未公开文件或让核心直接依赖 DOM。
- 使用 Node 24、npm ci 和锁定的 Chromium。npm run check 快检，npm run check:impact 检查暂存影响。改清单后执行 npm run docs:sync。不得编辑生成表来通过检查。
- 每个独立需求使用中文 CHG 记录。行为和缺陷先有可复现红证据，再按同一断言转绿。关键行为事前确认，按真实候选交接。禁止伪造报告、跳过失败测试、放宽预期或代签。
- 暂存所有交付输入后执行 npm run check:record，暂存本次 evidence，再执行 npm run check:staged。共享 hooks 通过 npm run hooks:install 安装。中文提交正文包含原因、修改范围、主要修改、验证、防回归和变更记录。
- 只走工作分支、Actions 和通过检查的快进提交，不用 PR。npm run check:ci 运行候选检查，npm run check:full 扩展发布回归，npm run check:delivery 核实主线。未授权不部署、推送、重写历史或改变远端保护。
