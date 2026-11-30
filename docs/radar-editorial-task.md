# 开放问题雷达：自动来源核对

## 目标与范围

维护公开 GitHub 仓库 `ffxrqyzby954-create/economics-langlands` 的开放问题雷达。
页面为 `https://ffxrqyzby954-create.github.io/economics-langlands/#radar`。
保持现有三空间导航和其他研究模块。只更新与问题雷达有关的数据；不修改用户的数学研究主稿或未经请求的其他项目。

GitHub Actions 的 `update-radar.yml` 批量发现 NBER、SSRN 文献，并对可用摘要做明确未来研究语句的规则检测。本任务补充需要阅读上下文的来源核对和中文概括，而不是重复把所有论文标题当成未解决问题。

## 每次运行

1. 获取仓库 main 的最新源提交及 `data/problem-radar.json`、`data/radar-curated.json`。先检查同步来源的成功与失败状态。不要覆盖既有编辑更新。
2. 从尚未核对的 NBER/SSRN 经济学、金融学、计量经济学论文中选择最多 20 篇，优先新近论文和已有明确候选语句的条目。可结合来源官网的公开搜索补充相关论文。
3. 使用公开原始来源或作者已公开的版本，核对作者明确提出的 open question、future work、unresolved、limitation 或后续研究义务。保留具体页码、段落或章节定位。
4. 不能把文章在当时提出并已回答的问题标成未解。无法判断的材料保留在发现论文队列，不新增“开放问题”。旧文的开放陈述必须标明其历史版本，当前是否仍未解决需要后续文献核对。
5. 每个来源仅保留至多 25 个英文词的直接证据摘段，不储存/重分发论文全文、完整摘要、图表或逐字证明。不绕过登录、付费墙、403 或其他访问控制；无法公开获取时记录事实并跳过。
6. 以自己的中文概括新增条目的 `statement` / `title`，记录原论文标题、作者、年份、DOI/来源链接、证据版本、定位、领域和匹配工具。状态使用 `author_open_statement`。只有直接读到公开原始来源或作者版本时，才将 `reviewStatus` 设为 `source_checked`；只有搜索索引摘段则仍为 `needs_review`。来源核对不能表示人类同行评审、当前世界未解或证明完成。`reviewNote` 明确写 AI 辅助来源核对及其范围。父论文书目信息使用现有 `parent` 结构，所有条目保留 `currentOpenStatus: not_reviewed`。
7. DOI/父论文/问题 ID 去重。缺失 DOI 时保留空值，用规范来源 URL 生成不同论文的 ID，不能把空 DOI 当共同 ID。已收录论文原则上只保存一条短原文证据，新增不同问题须共同服从同一来源的总引用字数上限。对确认属于“本文已回答”的自动误判，在 `excludedQuestions` 记录问题 `id`、`reason`、`reviewedAt`、`reviewedBy`、`evidenceUrl`，保留父论文，以便后续同步持续排除该问题。
8. 相同题名、同一作者集合、相同问题摘句但不同 DOI 的记录，应先核对是否重复方向；确认可合并展示时，将重复问题记入 `excludedQuestions`，设置 `kind: duplicate_record`、`duplicateOf: 保留的问题ID`，并保留其 `evidenceUrl` 和父论文。重复问题不算开放状态误判。将新证据写入 `data/radar-curated.json`，再按 `scripts/update_radar.py --merge-curated-only` 合并到公开雷达。保留旧来源失败记录与 lastSuccessfulAt，不能把“合并”时间伪装成“源抓取”时间。
9. 运行雷达 Python 测试、目录校验和构建。对确实有新内容或错误修正的数据做小范围提交，推送 main。提交只需包含较小的 `data/radar-curated.json`（以及确实需要的来源说明），无需经连接器传输整个生成快照。此文件的更新会触发 `update-radar.yml`，由 GitHub 自动合并、提交完整 `data/problem-radar.json` 并发布。必须检查对应同步和 Pages 发布成功，不能仅凭编辑文件提交成功就宣称网站已更新。没有实质更新时不制造空提交。
10. 无须逐次请求用户批准例行数据更新。遇到授权失效或发布受阻时保留工作并准确说明；不要生成“已经更新”的消息。

## 提交与沟通

公开数据留在现有仓库，不复制到另一个网站。提交仅包含本次数据变化和必要的准确状态记录。保留作者署名、前人贡献以及 AI 披露。

自动化运行完成后，简短报告新核对的问题数量和来源；没有新条目或需要用户处理的故障时不发送无意义的状态消息。没有证据时明确为没有新增，而不是声称文献已被穷尽。
