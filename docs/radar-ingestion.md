# 开放问题雷达：来源、提取与更新规则

雷达分开保存两类对象：**发现的论文**与**作者明确提出、仍需核对的研究方向**。
论文进入目录，并不意味着其中有尚未解决的问题。作者曾在一篇文章中留下一个
问题，也不证明这个问题今天仍未被其他文献解决。

## 官方来源与实际接入方式

| 来源 | 接入方式 | 可以确认的内容 |
| --- | --- | --- |
| NBER | 官方 [Working Papers RSS](https://www.nber.org/rss/new.xml) | 论文标题、作者和 RSS 提供的摘要；RSS 未提供的日期或 DOI 不推造 |
| NBER 初次回填 | 官方 [bibliographic XML](https://www.nber.org/wwpinfo/googleXML_w.xml) | 近期论文的书目信息和公开摘要；按年份与数量保留一个有限子集 |
| NBER 独立元数据备选 | Crossref 官方 [10.3386 前缀 API](https://api.crossref.org/prefixes/10.3386/works) | NBER 注册的论文书目；没有摘要时只建立论文目录，不生成问题 |
| SSRN | Crossref 官方 [10.2139 前缀 API](https://api.crossref.org/prefixes/10.2139/works) | SSRN 在 Crossref 登记的元数据；部分记录包含摘要 |

NBER 的[图书馆说明](https://www.nber.org/subscribe/information-libraries)介绍其
公共书目接口。[每周更新的元数据说明](https://www.nber.org/research/data/nber-working-papers-and-chapters-metadata)
还链接 CSV、TSV 等目录；本次检查该数据目录返回 HTTP 403，因此没有采集该目录，
也没有采用镜像、代理、登录绕过或变换请求身份。另一个已公开列出的
bibliographic XML 接口虽在可用性检查中返回 200，实际初次批量抓取遇到
503/504，因此没有声称已经成功导入其中的摘要。初次快照实际采用独立公开的
Crossref NBER 注册元数据；原生来源失败记录继续保留，状态标为 `partial`，
模式标为 `metadata_fallback`。NBER 原生 RSS 成功时，日常更新继续优先采用它。

本版本没有验证到一个可供所有访问者稳定使用的 SSRN 原生 RSS 或全文 API。
因此其状态明确写成 `metadata_fallback`；不会把 Crossref 的结果称为 SSRN 原生
订阅。Crossref 的[官方检索文档](https://www.crossref.org/documentation/retrieve-metadata/rest-api/tips-for-using-the-crossref-rest-api/)
说明前缀接口、检索参数、游标分页、日期过滤与请求节制。

SSRN 的学科范围远大于经济学。脚本先分批检索 economics、finance、mechanism
design、causal inference、labor economics、monetary policy，再检查标题、摘要
及可用主题字段中的公开关键词规则。匹配词保存在 `matchedKeywords`；金融、
宏观、微观、劳动发展与计量方法采用不同领域标签。这是可解释的候选筛选，
不是文章经济学贡献的模型评价。只命中计量方法的条目标为方法候选。

## 什么才进入问题列表

自动提取仅检查 RSS/Crossref/官方书目服务提供的公开摘要，不下载论文 PDF 或
付费全文。以下明确措辞可以产生一个**待复核的作者研究方向候选**：

- “remains an open question” 一类仍然开放的陈述。
- 明确将一项任务留给 future research 或 future work。
- `unresolved`，但须排除文章随后宣称已经解决的情形。

同句的 “we resolve / solve / address / answer”，以及下一句对该问题的解决
声明，会使候选被排除。对单独 `unresolved` 的检测更保守：摘要出现解决声明
时不据此生成问题。仍可能有误检或漏检，所以自动结果始终为
`reviewStatus: needs_review`。作者问题表述的引用来源、定位和检测规则单独保存。

脚本不编造问题的精确数学结论，不根据论文标题猜测开放问题，也不把“未来研究”
短语包装成已经证实的重大未解难题。没有可用摘要的论文只进入元数据目录。

## 引文与版权边界

公开快照不包含完整摘要、PDF 文本或原始响应。每篇来源论文最多保留一个连续
短摘段，总计不超过 **25 个英文词**；连字符两侧按不同词计算。一个来源对应多条
问题时，其他条目通过 `evidenceRef` 指向同一条证据，不重复保存摘段。

完整元数据、原作者和原始链接照常保留。自动生成的中文说明仅解释待复核状态，
不代替原文命题。引用论文时仍应引用原作者；目录不是全文再分发服务。

## 数据结构

`data/problem-radar.json` 包含：

- `papers`：`classification: discovered_paper`，来源、作者、日期、领域、关键词、
  `abstractAvailable`、首次发现与最后一次实际观察时间。
- `questions`：`status: author_open_statement`，父论文 ID、作者措辞的短引文与定位、
  自动提取/编辑整理来源、复核状态、工具标签和适用边界。
- `sourceStatuses`：每个来源本次的真实模式、HTTP/解析问题、取回数、经济相关保留数、
  摘要可用数，以及本来源最后一次成功时间。
- `sourceFailures`：最近最多 50 条失败记录。
- `exclusions`：有原因、核对时间和证据链接的持久排除记录；排除问题并不删除父论文。
- `updatedAt`：快照生成时间；`lastSuccessfulAt`：至少一个官方来源实际成功读取的时间。
- `counts`：分别计数论文、作者问题表述、自动候选、经编辑整理的问题和仅有元数据的论文。

`data/radar-sources.json` 记录端点、文档和默认请求规则。

## 保留编辑整理内容

独立的 `data/radar-curated.json` 可保存 `{ "questions": [...], "excludedQuestions": [...] }`。
它由编辑或经过来源检查的独立任务维护，自动元数据采集不会修改这个文件。

每个问题可带一个 `parent` 对象，包含 `title`、`authors`、`year`、`sourceUrl`、
`sourceId`、`sourceName`，以及已经确认的 `doi` 或 `id`。合并时若父论文尚不存在，
脚本会补上书目记录；没有已知 DOI 时根据原始来源 URL 生成稳定 ID，不猜 DOI。

已有人工复核字段优先保留。`source_checked` 仅说明来源经过检查；除非确有人工
审核记录，不应据此宣称经过人类同行评审。原始状态不因为自动任务看到同一篇
论文而被提升或降级。

默认复核状态是 `needs_review`。`excludedQuestions` 中的对象可包含 `id`、
`reason`、`reviewedAt`、`reviewedBy`、`evidenceUrl`。合并时按问题 ID 持久排除，
即使日后的自动检索再次抽取同一候选也不会放回问题库。父论文和排除审计记录
继续保留；不能简单删除自动候选后期待下一次更新不再出现。

仅合并编辑内容、保持来源刷新状态不变：

```sh
python3 scripts/update_radar.py --merge-curated-only
# --sources none 具有相同效果。
```

这个模式不请求网络，也不改变 `sourceStatuses`、`sourceFailures` 或
`lastSuccessfulAt`。它只合并编辑内容、补充父论文并刷新快照与计数。

## 运行与自动发布

### 首次检出的压缩快照恢复

仓库包含 `data/bootstrap/problem-radar.json.gz` 与 `manifest.json`，作为首次
发布的完整快照包。gzip 的时间戳固定为零；manifest 记录原 JSON 的 SHA-256、
解压前后字节数、快照时间和初始计数。压缩不改变任何论文、问题或来源状态。

首次源代码检出可能尚无 `data/problem-radar.json`。运行以下命令会先验证包大小、
解压后的 SHA-256 与长度，再恢复完全相同的 JSON；解压输出设有 30 MB 硬上限。
已有 canonical JSON 时，准备步骤直接保留它，不用初始包覆盖后续更新。

```sh
npm run prepare:radar
```

`npm test` 和 `npm run build` 会通过 `pretest` / `prebuild` 自动执行这一步。
雷达更新工作流也会在 Python 测试和联网更新之前显式准备快照，因此首次连接器
提交只包含较小的 gzip 包时，GitHub Actions 仍能恢复完整初始目录、增量更新、
提交 `data/problem-radar.json` 并发布。以后由正常的 JSON 快照持续更新。

### 常规更新

常规刷新：

```sh
python3 scripts/update_radar.py --sources nber,ssrn --max-papers 600 --timeout 180
```

可选的初次近期回填：

```sh
python3 scripts/update_radar.py --max-papers 600 --nber-backfill 250 --backfill-years 3 --timeout 240
```

Crossref 初次元数据索引会自动使用有限分页。需要扩大 SSRN 首次检索范围时可
显式关闭增量日期窗，仍然遵守本轮数量、间隔、响应大小与总时间上限：

```sh
python3 scripts/update_radar.py --sources ssrn --max-papers 2000 --backfill --timeout 300
```

日常任务不使用 `--backfill`，而是从上次成功时间前三天开始检索登记更新。

`--max-papers` 限制每个来源本轮检查的元数据数；它不是历史目录的删除上限。
RSS 与可选回填可能重叠，合并会按 DOI/原始 URL 去重。回填 XML 请求有 128 MB
硬上限，普通 API 响应有 8 MB 上限，本地 JSON 输入有 30 MB 上限。

离线检查不发请求、不修改快照：

```sh
python3 scripts/update_radar.py --no-network-self-test
python3 -m unittest discover -s tests -p 'test_radar.py' -v
```

工作流 `update-radar.yml` 每天 **08:17 韩国时间**运行（UTC `17 23 * * *`），
并支持手动运行。GitHub 可能延迟启动；页面展示的是实际刷新时间。管道脚本、
来源注册表或此工作流合入 main 时，也会运行一次，以验证真正的无人值守更新。

每次请求间隔至少 5 秒，单次 socket 等待最多 15 秒，整轮另设总时间预算。
读取 robots.txt 并尊重其限制。HTTP 401/403/429 不重试绕过；来源失败保留旧记录，
失败本身在状态区可见。接口缺失摘要不会触发对受限论文页面的额外抓取。

工作流仅将 `data/problem-radar.json` 加入自动数据提交，其他代码不会由采集器修改。
数据提交采用 GitHub 提供的仓库令牌，因此不会再次触发普通 push 部署。为保证
网页真实更新，同一个工作流显式执行检查、构建、上传 Pages artifact 和部署。
它与现有 `pages.yml` 共用 `github-pages` 并发组，避免两个发布流程同时执行。

网络内容始终作为 XML/JSON/文本数据处理，不执行远端代码。自动数据提交只在
main 的定时、手动或指定管道改动触发中发生；没有 `pull_request_target` 路径。
