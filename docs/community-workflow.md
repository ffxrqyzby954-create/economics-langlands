# 社区命题、工具与形式化协作

## 从可独立贡献的任务开始

科研任务市场将一个洞见分成模型、数学证明、形式化、软件、数据和制度反馈等任务。
在任务卡中核对版本、交付物、依赖和验收标准，再进入对应的 GitHub 议题说明想贡献的部分。
程序员、行业实践者和拥有合适数据的研究者都可以从自己的技能出发。

跨领域迁移可以先从定理迁移工作台生成义务档案，再拆成任务。任务保留源命题、目标问题、
映射、未知或失败的条件，以及贡献者实际完成的范围。浏览器草稿只属于当前浏览器；公开
贡献以提交后的 GitHub 记录和仓库中的审阅记录为准。

详见 [科研任务市场](research-exchange.md) 与 [定理迁移说明](theorem-transfer.md)。

Economics Langlands 的公开研究流程连接原创概括、明确命题、可复用工具、
完整证明、形式核验与实证材料。浏览网站不需要登录；公开提交、投票、认领和
Pull Request 使用贡献者自己的 GitHub 账户。

## 从自然语言到一个可核验对象

1. 在“社区形式化”填写命题、对象与量词、全部假设、结论、来源、证明路线、
   验收条件及贡献披露。自然语言不需要以 Lean 语法表达。
2. 页面生成一个 Markdown 提案和一个明确标为未完成的 Lean 接口草稿。
   输入文字被保留为注释；系统不会声称已经把它翻译成正确的数学定义。
   生成的 `ProposedClaim_DRAFT.lean` 含有 `sorry`，不能当作证明或并入已核验库。
3. “在 GitHub 发布提案”打开一个可编辑的议题草稿。检查并点击 GitHub 的提交
   按钮以后，提案才会公开。本机保存的草稿不会自动成为社区共享内容。
4. 社区在 `[EL:formal]` 议题中审核范围、拆分引理、提供反例或认领任务。
   维护者通过 GitHub assignees 记录认领情况。网站读取最新 100 条公开待办中的
   形式化提案，展示 GitHub `+1` 反应，不生成虚构票数。
5. 证明贡献者在自己的 fork 或电脑完成工作，通过 PR 请求合并。合并的研究
   条目与网站源码经过版本控制，现有 Pages 工作流发布通过检查的版本。

## 三种指标分别记录

| 指标 | 页面如何得到 | 不能据此推断 |
| --- | --- | --- |
| 兴趣票 | GitHub 议题的 `+1` 反应 | 数学真假、原创性或作者水平 |
| 字段完整度 | 八个提案字段是否各至少有八个字符 | 内容正确或证明充分 |
| 形式核验 | 对应提交、工具链、编译结果、明确的公理依赖审计 | 模型假设符合真实世界，或形式命题准确表达自然语言 |

字段完整度的规则是公开的，不被包装成模型评价。任何人可以填写这些字段，
因此完整度只是协作准备度。仅有编译成功也不足以宣称一个自然语言经济学
结论已被证实：还需要核对形式声明、定义、假设与来源。

## 如何贡献计算

当前可用的是志愿者复现与 GitHub PR 检查流程，没有持续运行的分布式计算
调度器。贡献者选择议题、公开说明承担的任务和资源，然后在自己的环境执行。
不得把一个任务卡或工作流配置当成实际已经发生的计算。

核心接口的复现命令（需要仓库固定版本的 Lean/Lake）：

```sh
cd formal
lake build
lake env lean -DwarningAsError=true AxiomAudit.lean
cd ..
python3 formal/check_formal.py --package core
```

Mathlib 适配命题有单独的范围：

```sh
python3 formal/check_formal.py --package mathlib
```

新增的 `community-lean.yml` 在修改 `formal/**` 的 PR 中运行，也允许手动触发。
它使用只读权限、不保留 checkout 凭据、不读取项目 secrets，并设置超时。
它先删除上次提交内的报告，避免把旧记录误当本次编译证据。实际运行结果在
[GitHub Actions](https://github.com/ffxrqyzby954-create/economics-langlands/actions/workflows/community-lean.yml)
可查。外部贡献首次运行可能需要维护者在 GitHub 中按平台规则批准。

现有检查器只审计 `formal/AxiomAudit.lean` 的五个声明和
`formal/mathlib/AxiomAudit.lean` 的三个声明。新增文件不会自动进入核验范围。
新命题必须加入 Lake 构建目标/导入、明确的 `#print axioms` 清单和经过审核的
期望声明数。完整 PR 评审还要检查构建配置、检查器和工作流自身有没有被改变。

检查拒绝 `sorry`、`admit`、未批准的额外公理及 `sorryAx` 依赖。核心范围不
接受额外公理；Mathlib 适配器允许其记录列出的标准公理。一个 PR 的绿色状态
不能自动修改所有条目的核验标签。核验状态更新必须保留精确声明、提交 SHA、
工具链、命令、日志和审核记录。

## 接入外部 GitHub 成果

工具面板预置 Lean 4、Mathlib 4 和 QuantEcon.py 的上游链接。新仓库可填写
`https://github.com/owner/repository`，页面只读公开元数据，并取得默认分支
当前的完整提交号。记录包含原作者仓库、许可证、提交号和读取日期；不在浏览器
执行外部代码、不自动安装包，也不把 GitHub stars 当作质量评分。

要纳入共享工具库，提交 `[EL:tool]` 议题或 PR，写明：

- 精确版本和原许可证。
- 输入对象、适用假设、输出和失效边界。
- 它能够偿付哪个经济学证明义务，以及仍待证明的对应关系。
- 若已执行，提供环境、命令、数据权限和日志。
- 原作者、接口贡献者、计算贡献者和 AI 协助分别署名。

元数据登记不能替代许可证检查。许可证未检测到时，不默认获得复制、修改或
再发布权限。网页只链接上游；采用代码前由维护者审核具体授权与依赖。

## 文献与数据的公开贡献

文献模板要求 DOI 或原始来源和原创概括。可公开访问的 PDF 不自动等于可以
再分发。权限不明确时，只提交元数据、原始链接和自己的工具/命题总结。
不得上传没有公开权限的付费论文全文。

问题与实证模板要求区分已知文献结论、改变的条件和本次研究问题。没有穷尽的
检索证据时，不把一个问题描述成“整个经济学尚未解决”。数据贡献需列出来源、
许可证、样本、变量、估计方法、标准误、复现命令和识别边界。附件可在 GitHub
议题中加入；只有贡献者有权公开的材料才能提交。

## 上游文档

- [GitHub 公开议题 API](https://docs.github.com/en/rest/issues/issues)
- [GitHub reactions API](https://docs.github.com/en/rest/reactions/reactions)
- [Lean Actions 的配置](https://github.com/leanprover/lean-action)
- [Mathlib 4 文档](https://leanprover-community.github.io/mathlib4_docs/)
- [Lean 4 上游](https://github.com/leanprover/lean4)
- [QuantEcon.py 上游](https://github.com/QuantEcon/QuantEcon.py)

本流程的界面、模板及解释由 OpenAI 助手起草。未声称已有独立的人类评审、
志愿者贡献、社区票数或成功的 Lean 编译。

