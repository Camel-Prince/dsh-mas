# dsh-mas

**给 DeepSeek Harness 的一支小而持久的软件团队，并以 GitHub 作为审计记录。**

`dsh-mas` 是一个独立的 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（DSH）插件。你先与一名**军师**（Strategist）商定阶段 brief；军师启动阶段时，DSH 会先向你展示完整的 `mas_super_start` 命令和 brief，只有你明确批准，才会为这个阶段创建唯一一名 **Super**。Super 把 brief 拆成 GitHub Issue，为每个任务确认唯一负责人，并协调拥有独立上下文的长期岗位 **Worker** 在分支和工作树中开发。没有参与实现的会话先独立评审；Super 只在评审过的提交 SHA 上合并；最后由你验收结果。

> **状态：** 早期公开预览版 v0.2.2，已用 DSH `0.3.0-rc.3` 验证。1.0 之前接口和存储结构仍可能变化。
>
> **许可：** [MITNC-1.1](LICENSE) 下的源码可用（source-available）许可，**不是 OSI 开源**，也不是标准 MIT。请读[许可说明](#许可)。

## 为什么不是单个智能体或普通 workflow？

单个智能体要在一个不断增长的上下文里规划、实现、记住所有接口，还要评审自己的产出。小改动可以这样做；长任务里它会丢失上下文，也会把评审变成自我评价。

普通 workflow 适合步骤已知且固定的工作。`dsh-mas` 面向任务拆分和接口会演化的工作：Worker 保有各自长期上下文，可以直接联系相关同伴；Super 决定任务归属、评审和合并；GitHub 保存可核对的证据。它是一套协作协议和 DSH 预设，不是后台请求路由器、调度器或全自动编排服务。

## 四种模式

| 预设 ID | 界面名称 | 由谁启动 | 职责 |
| --- | --- | --- | --- |
| `mas-strategist` | **MAS Strategist（军师）** | 你在一个普通 DSH 会话中启动 | 与你讨论 brief，创建、列出并联系阶段的 Super。可只读查文件、搜索和使用 web。不直接写源码或运行 shell，也不管理 Worker、不做正式评审或合并。 |
| `mas-super` | **MAS Super** | `mas_super_start`，在你批准后 | 该军师在某阶段唯一的协调者。拆分或接受就绪任务，为每个任务确认唯一负责人，创建/替换/退休 Worker，安排独立评审，读取 GitHub 证据，并在评审过的 SHA 上合并。没有直接的 shell 或源码写入工具。 |
| `mas-worker` | **MAS Worker** | 由 Super 创建为普通顶层会话 | 承担已确认的任务，在仓库中实现和验证，在独立分支/工作树中工作，提交 PR，并与 Super 和登记过的同队成员沟通。拥有正常开发工具集。 |
| `mas-helper` | **MAS Helper** | 由军师、Super 或 Worker 创建为原生子智能体 | 做检索、检查或局部分析等有边界的小任务。有开发工具，但没有团队名册和团队消息身份，不能认领任务，也不能做正式评审。不是团队成员。 |

**面向用户的只有一扇窗口。** 你停留在军师会话即可；军师负责启动 Super。Super 再创建 Worker，相应会话出现在 DSH 中，但你不必切换模式或替它们传话。军师是用户与团队之间的边界。Super 和 Worker 是正式团队角色；Helper 是会话内部的子智能体，**不是**团队成员。

### 工具与权限速览

| 能力 | 军师 | Super | Worker | Helper |
| --- | --- | --- | --- | --- |
| 只读文件检索与 web 研究 | 有 | 只读/只检索 | 有 | 有，限任务内 |
| 编辑文件、运行 shell、运行开发任务 | — | — | 有 | 有，限任务内 |
| 原生 helper 子智能体 | 有 | 有 | 有 | 仅在创建者授权时继续委派 |
| `mas_team_list` / `mas_message` | — | 有 | 有 | — |
| Worker 生命周期工具（`mas_worker_*`） | — | 有 | — | — |
| Super 生命周期工具（`mas_super_start/list/message`） | 有 | — | — | — |
| 角色专用的 `mas_github_*` 工具 | — | 有 | 在终端中用普通 `git` / `gh` | — |
| 向军师报告（`mas_advisor_message`） | 接收 | 有，发给自己的军师 | — | — |
| 默认权限 | 会话默认 | 会话默认 | Super 创建或替换时为 **`danger-full-access`** | 继承调用者 |

<sub>*由 `mas_worker_create` / `mas_worker_replace` 创建或替换的 Worker 会得到 DSH 的 `danger-full-access` 权限预设（界面中的 Full Access）：完整文件访问，并免除逐操作审批提示。见[安全边界](#安全边界)。*</sub>

## 角色与交付生命周期

**阶段**（stage）是一份经授权的完整工作，由 brief 描述，并以阶段 Issue 跟踪。**任务**（task）是阶段中范围就绪的一部分。关键不变量是：每个任务至多一名已确认负责人，实现者不能担任正式评审者。

```text
                     一扇普通用户窗口
用户  <──────────────────────────>  MAS Strategist（军师）
                                          │
                            批准 mas_super_start
                                          ▼
                          MAS Super（每个阶段唯一）
                           │                     ▲
                 创建/确认 │                     │ 简短证据指针
                           ▼                     │
                           MAS Worker(s)  <── 已登记团队消息
                                │
              分支 + 工作树 │ 附证据的 PR
                                ▼
                          独立评审者
                                │
                      Super 在评审过的 SHA 合并
                                │
                          用户验收结果
```

GitHub 是这个生命周期的持久记录，而不是聊天记录：

```mermaid
flowchart LR
  I["GitHub Issue<br/>范围与验收"] --> C["Worker 认领<br/>Super 确认唯一负责人"]
  C --> B["任务分支<br/>与工作树"]
  B --> P["Pull request<br/>最新完整 SHA 与证据"]
  P --> R["独立评审<br/>未参与实现者记录 SHA"]
  R --> M["Super 在<br/>评审过的 SHA 合并"]
  M --> A["用户验收<br/>通过军师转达"]
```

1. **Issue。** Super 建任务 Issue，写清目标、范围、依赖和验收。新的大需求由 Super 指定首位负责人并启动。
2. **认领与 Super 唯一确认。** Worker 对就绪任务表达认领。认领只是意图；在 Super 于该 Issue 留下唯一负责人确认之前，认领者不拥有任务，也不开始写入。Super 也可以直接指派。
3. **分支与工作树。** 负责人从已核实的基线开始，使用独立分支和工作树，不混入其他未完成任务。
4. **Pull request。** Worker 提交 PR，附实现说明、最新完整提交 SHA、可复现检查和未决风险。消息只给证据指针，不重抄报告。
5. **独立评审。** 另一条未参与实现的会话阅读实际 diff、调用者、测试和验收条件；记录所审完整 SHA、通过或阻塞的结论，以及阻塞依据。
6. **在评审过的 SHA 合并。** Super 核对最新提交、独立评审、必要检查、冲突和目标分支。`mas_github_merge_pr` 必须收到完整的 40 位已审 `head_sha`，并把它传给 `gh pr merge --match-head-commit`。
7. **用户验收。** 合并成功、检查全绿不等于用户验收。Super 通过 `mas_advisor_message` 向军师报告交付证据，军师再转达给你。只有实际验收的范围才关闭。

完整规则——任务拆分、反馈与唤醒、上下文边界、评审、成本意识和权威记录——见 [MAS 协作协议 v1.1](docs/PROTOCOL.md)。填写模板见[阶段 brief](docs/templates/stage-brief.md)、[长期岗位说明](docs/templates/role-charter.md)和[任务交付](docs/templates/task-delivery.md)；项目级集成摘录见 [examples/project-AGENTS.md](examples/project-AGENTS.md)。

## 安装

### 要求

- **DSH `0.3.0-rc.3`** 的 Web/Desktop Web profile。服务静态注入 `storageDomain`、`sessionController`、`workspaceRegistry`、`workingDirectory`、`agentPresets`、`agents` 和 `permissionPresets`；`mas_super_start` 还需要 `userQuestions` 提供者来取得批准，没有可回答通道时会失败，不创建 Super。
- 能运行 DSH 的 Node.js 运行时。**本次预览实际验证：** Node `v22.22.0`、npm `11.11.1`、pnpm `12.29.0`、macOS `13.2.1`。DSH `0.3.0-rc.3` 自身 manifest 声明 `node: ^24.22.3 || >=26.13.1`；新安装请使用 DSH 支持的 Node，不要把 Node 22 当作支持基线。
- 已登录且有权访问工作仓库的 GitHub CLI（`gh`）。可用 `gh auth status` 自行检查。

### 安装自己 `npm pack` 的产物

本次预览尚未验证 npm registry 发布，也没有 release `.tgz` 资产。请从本仓库自行打包；不要假定 `dsh plugin add dsh-mas` 能从 registry 解析。

```sh
git clone https://github.com/Camel-Prince/dsh-mas.git
cd dsh-mas
npm pack
# 在当前目录生成 dsh-mas-0.2.2.tgz
dsh plugin --profile web add ./dsh-mas-0.2.2.tgz
```

如果你使用之后构建或发布的 tarball，把实际路径和文件名传给同一条命令；不要假定 registry 名称可用。

DSH 的插件命令会把参数转给当前 profile 的包管理器，并安装声明的 `zod` 依赖。宿主 `@deepseek-ai/*` 包是 peer 依赖，由 DSH 提供，没有打进本包。

**安装后重启提供该 profile 的 DSH Web/Desktop 进程。** 然后新开一个会话，选择 **MAS Strategist**（军师角色，预设 ID `mas-strategist`）。正常流程不要手动新建 Super：军师会创建配置正确的那个。

### 启动一个阶段

1. 在军师会话里说明目标、范围、验收方式、约束和你授权的范围，请它把讨论整理成阶段 brief。可参考[阶段 brief 模板](docs/templates/stage-brief.md)中的字段。
2. brief 定稿后，明确要求启动阶段。军师会调用 `mas_super_start`。在创建任何东西前，DSH 会先显示一道批准问答，包含完整命令——`stage`、`name` 和完整 `prompt`。核对后选择 **Approve and start**。选择 **Not now**、关闭问答，或当前没有可回答的用户问答通道，都不会创建 Super，也不会发送 brief。
3. 批准后，Super 收到 brief，创建阶段 Issue、任务 Issue 和所需 Worker。你可以向军师要 GitHub 链接，也可以在仓库 checkout 中自己查看：

```sh
gh issue list --state open --limit 20
gh issue view <issue-number> --comments
gh pr view <pr-number> --json url,headRefOid,reviewDecision,reviews,statusCheckRollup
```

你可以通过军师跟踪进展。Issue、认领/确认、PR、评审 SHA、检查和合并证据都在 GitHub；请以这些记录核对，不要只看聊天。

实际做过的检查与范围见[独立包验证说明](docs/VERIFICATION.md)。

## 兼容性与状态

- **成熟度：** 早期公开预览版 `0.2.2`。本次预览中预设 ID 保持稳定；1.0 前工具说明、组合和存储仍可能变化。
- **本次提取实际验证：** DSH `0.3.0-rc.3`、Node `v22.22.0`、npm `11.11.1`、pnpm `12.29.0`、`gh 2.90.0`、macOS `13.2.1`。隔离测试用临时 `DSH_HOME`、临时 Git 仓库，并把 tarball 安装到一次性 profile 后启动 DSH。测试用本地 mock 模型，不调用付费模型。
- **这里没有验证：** Windows、Linux、`0.3.0-rc.3` 以外的 DSH 版本、公共 npm registry 安装、跨机器协作、后台 GitHub 轮询和自动 Super 接管。不要仅凭本次预览假定这些能力可用。
- **背景：** 该协作协议曾用于一次大型运行时重构；那段历史不在此仓库中，本包是干净的公开实现。

## 安全边界

在把 GitHub 仓库交给本插件前，请先读这些边界。

- **Worker 默认拥有完整访问权限。** `mas_worker_create` 和 `mas_worker_replace` 会把新 Worker 设为 DSH 的 `danger-full-access` 权限预设（Full Access）：完整文件访问，免除逐操作审批提示。Worker 派生的 Helper 继承此范围。Super 的权限不会随之改变。只在你信任的仓库和任务指令中使用，只授予你真正想要的权限。这不是沙箱。
- **直接工具的限制不是沙箱。** 军师和 Super 没有 shell/源码写入，指的是它们自己的直接工具。两者都可以创建带有开发工具的 Helper；Helper 按创建者指令工作，结果由创建者负责。协议禁止军师/Super 亲自实现代码，这是行为规则，不是强制隔离边界。
- **GitHub 操作沿用宿主账号。** Super 的 GitHub 工具调用宿主 `gh` CLI 及其现有登录。插件不保存 GitHub token。这些操作拥有宿主 `gh` 账号实际的仓库权限和审计身份。共用 GitHub 账号**不是**会话身份：同一登录下的两个会话只能靠 DSH 的本地角色检查区分，GitHub 无法区分。
- **没有后台 GitHub 监听。** `dsh-mas` 不轮询 GitHub，也不因外部事件自动醒来。会话由 DSH 消息或前一项工作完成唤醒。新的 Issue 或评审评论本身不会启动休眠会话；需要时通过已配置的 DSH 机制显式唤醒。
- **单主机、单 profile。** 名册、Super 和消息路由数据保存在当前 DSH profile 的存储域 `dsh_mas_roster` 和 `dsh_mas_supers` 中。不跨机器转移，不自动替换 Super，也不从其他包的命名空间迁移。归档的 Session 不再是有效路由。
- **阶段唯一性是本地且按会话限定的。** `mas_super_start` 按 `(军师 Session, stage)` 登记一名 Super，不是全局锁：另一个军师 Session 使用同一个 stage 字符串仍可创建第二名 Super。一个阶段请保持一名军师，这是流程默认假设。
- **角色检查由宿主执行，不构成 GitHub 权限边界。** 即使直接调用工具，插件也会再次核对调用者当前预设和成员身份。这不会改变宿主账号或终端本身能做什么。不要依赖它隔离共用同一账号的不可信人员。
- **GitHub 合并保护是显式的。** 合并工具只接受完整的 40 位 head SHA，将其作为 `--match-head-commit` 传入，并记录所选合并方式。独立评审和用户验收是流程控制；工具无法证明评审者确实独立。
- **不会自动启动。** `mas_super_start` 必须先展示完整命令并等待明确批准。没有用户问答通道时它会失败，不创建 Super。

敏感问题请按 [SECURITY.md](SECURITY.md) 私下报告，不要发在公开 Issue 中。

## 卸载与回滚

在装有同一 DSH 和同一 profile 的 shell 中运行：

```sh
dsh plugin --profile web remove dsh-mas
```

然后重启 DSH 进程。卸载不会删除已有 DSH Session 历史，也不会删除该 profile 的本地存储域。需要时请先备份 profile，不要手工修改运行中的存储。回滚时，用上面的安装命令装回某个已知可用的较早 tarball 并重启。本预览不保证不同版本间的存储结构或预设兼容性。

## 许可

`dsh-mas` 依据 [MIT + No Capture License 1.1（MITNC-1.1）](LICENSE) 以**源码可用**方式提供，**不是 OSI 开源**。它向非 Excluded Party 授予广泛的 MIT 式权利：使用、复制、修改、合并、发布、分发、再许可和销售。它另加基于行为定义的 **No Capture** 排除，并对特定模型提供者保留文本与数据挖掘权利；这里的 “NC” **不是** Creative Commons NonCommercial。商业使用和 fork 对排除范围之外的所有人允许。定义、安全港和终止条件以完整 [LICENSE](LICENSE) 为准；本段只是概述，不构成法律意见。

`zod` 与 DSH peer 包的第三方声明及必需的 MIT 许可文本见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 和 [`licenses/`](licenses)。DSH 宿主包由 DSH 提供，本包未捆绑它们。

## 项目文档

- [MAS 协作协议 v1.1](docs/PROTOCOL.md)——协作规则
- [阶段 brief 模板](docs/templates/stage-brief.md)、[长期岗位说明模板](docs/templates/role-charter.md)、[任务交付模板](docs/templates/task-delivery.md)
- [项目集成示例](examples/project-AGENTS.md)——可复制的 `AGENTS.md` 摘录
- [验证说明](docs/VERIFICATION.md)——实际检查与边界
- [变更记录](CHANGELOG.md)、[参与贡献](CONTRIBUTING.md)、[安全政策](SECURITY.md)

[English README](README.md)
