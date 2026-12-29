# dsh-mas

**一场对话，一支团队，成果有据可查。**

`dsh-mas` 是 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（DSH）的一个插件，适合一次对话装不下的工作：你只需要和军师——唯一需要你对话的助手——把计划谈妥。你点头之后，会有一位督导接管——把工作拆开，请来 Worker（各管一块、各自记住自己那部分工作的 AI 专家），并让没写这份代码的人先检查，然后才合并。关键的决定、改动、评审和合并都记在你的 GitHub 仓库里，从第一句话到最后验收，主动权都在你手里。

> **早期公开预览。** dsh-mas v0.2.2，已用 DSH `0.3.0-rc.3` 验证。[源码可用](LICENSE)，[不是 OSI 开源](#许可)。

<picture>
  <source media="(prefers-color-scheme: dark) and (max-width: 1100px)" srcset="https://raw.githubusercontent.com/Camel-Prince/dsh-mas/main/docs/assets/hero-zh-dark-mobile.svg">
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Camel-Prince/dsh-mas/main/docs/assets/hero-zh-dark.svg">
  <source media="(max-width: 1100px)" srcset="https://raw.githubusercontent.com/Camel-Prince/dsh-mas/main/docs/assets/hero-zh-light-mobile.svg">
  <img src="https://raw.githubusercontent.com/Camel-Prince/dsh-mas/main/docs/assets/hero-zh-light.svg" alt="一个阶段的流程。你和军师在同一场对话里双向商量。你先看到完整计划，再批准开工。之后军师才启动一名督导；督导统筹工作，请来各有分工、各自记住自己那部分工作的 Worker。Worker 把改动交评审，由没写这份改动的人独立检查。GitHub 留下 Issue、Pull request，以及合并已审确切版本的记录。结果经军师回到你这里，最后由你验收。" width="100%">
</picture>

*你只需要一个入口。后面是军师、一名督导（DSH 中显示为 MAS Super）、各位 Worker，以及没写这份改动的评审者。GitHub 留下记录。*

## 为什么用它

- **只跟一个助手对接。** 你始终在同一场对话里和军师商量。它把你的目标整理成一份清楚的简报，安排后面的交接，而且只有你点头才会真正开工。
- **有独立评审替你检查。** 每位 Worker 都保有自己的工作记忆，不必把整件事塞进一个脑袋。没写这份改动的人会对照简报独立检查，然后才会合并。
- **记录随时可查。** 商定的范围、负责人、代码改动、评审和合并都留在 GitHub 的 Issue 与 Pull request 中。当初约定了什么、审了什么、最后交付了什么，一眼能核对。

## 一个阶段怎么走

**阶段**（stage）是你授权的一轮完整工作，比如“给报表页加上离线导出”。开始前，你和军师先写一份简短的**阶段简报**：要做什么、边界在哪、怎样算验收通过。

1. **只和军师把事情说清楚。** 你把事情讲给军师——它是你的规划者，也是唯一需要对接的人。军师帮你把目标、边界和验收方式整理成简报。你不用切换角色，也不用替谁传话。
2. **你明确批准开工。** 你说可以开始后，DSH 会先给你看完整简报，以及启动督导的确切命令。只有你选择 **Approve and start** 才会创建任何东西。选择 **Not now**、关掉提示，或者当前没有可回答的人，什么都不会创建，简报也不会发出去。
3. **团队成形。** 军师为这个阶段启动一名督导（DSH 中显示为 MAS Super）。督导把工作拆成任务，为每项任务确认唯一一位 Worker 负责人，再请来 Worker：各管一块、各自记住自己那部分工作的专家。
4. **干完活，再换一双眼睛。** Worker 提交 Pull request（一份待合入的改动）。没写这份改动的人对照简报独立检查，并记下自己审的到底是哪个版本。督导合并的必须是这个已审版本，不能换成后来才有的新改动。
5. **GitHub 留下证据。** Issue 记录范围和负责人，Pull request 记录改动、检查与评审，合并记录指向确切的已审版本。
6. **你来验收。** 结果经军师回到你这里。满意后，告诉军师你验收通过。自动检查全绿、Pull request 已合并，都不等于验收通过——只有你说了算。

## 谁在做什么

- **军师（Strategist）**——你的规划者，也是唯一对接人。它和你一起打磨简报，在你批准后启动阶段，并在你和团队之间转达问题、进展和验收决定。它不亲自改代码。
- **督导**（Supervisor，DSH 中显示为 MAS Super）——负责一个阶段。它决定怎么拆分工作、确认每项任务只有一位 Worker 负责人、安排独立评审，并合并审过的版本。它不亲自改代码。
- **Worker**——各管一块、各自保有上下文的专家，也就是各自记着自己那部分工作的人。他们认领任务，在单独的仓库副本里修改和检查，再提交 Pull request；可以就工作彼此沟通，但任务归属、范围和验收仍由督导确认。
- **评审者（Reviewer）**——没写这份改动的另一条会话，由督导确认。它会读改动和简报，针对自己读到的确切版本给出通过或阻塞的结论。
- **帮手（Helper）**——角色需要时可以请来做点小活的临时助手。帮手不是团队成员，不能认领任务，也不能担任正式评审。

## 开始使用

需要 DSH `0.3.0-rc.3`（Web 或桌面 Web 版）、DSH 支持的 Node.js 运行时，以及能访问目标仓库的 GitHub CLI 登录——用 `gh auth status` 检查。

本次预览尚未发布到 npm，请从源码自行打包：

```sh
gh repo clone \
  Camel-Prince/dsh-mas
cd dsh-mas
npm pack
dsh plugin --profile web \
  add ./dsh-mas-0.2.2.tgz
```

重启提供这个 profile 的 DSH 应用。开一个新会话，选择 **MAS Strategist**（军师，预设 ID `mas-strategist`）。不用自己启动督导——军师会在你批准之后做这件事。

### 第一次启动阶段

1. 用平常的话告诉军师你想要什么、哪些事不能碰、怎样算做成了。请它把讨论整理成阶段简报。
2. 请它启动。DSH 会展示完整简报和确切命令，然后请你选择 **Approve and start**。选择 **Not now** 就此打住，不会创建或发送任何东西。
3. 留在同一场对话里跟进进展、回答问题。想自己核对时，就打开军师给你的 GitHub 链接：Issue、Pull request、独立评审和合并记录都在那里。

以后要移除，运行下面的命令并重启 DSH。会话历史和本地存储会保留，回滚办法见[参考文档](docs/REFERENCE.md)。

```sh
dsh plugin --profile web \
  remove dsh-mas
```

## 用之前要心里有数

- **Worker 默认拥有完整权限。** 由督导创建的 Worker 使用 DSH 的 **Full Access**（`danger-full-access`）设置：可以读写文件、执行命令，而且不会每一步都问你。只在信任的仓库和任务说明里使用，只授权你真正愿意给的范围。它不是沙箱。
- **GitHub 操作用的是你的账号。** 督导的 GitHub 工具会调用本机已安装的 `gh` CLI 和你现有的登录。插件不保存 GitHub token；这些操作带的仓库权限和审计身份，就是你这个账号原本拥有的。共用同一个 GitHub 账号，并不等于每条对话都有独立身份。
- **数据在本机，也不会后台监听。** 状态保存在当前 DSH profile 的本机存储中。插件不会轮询 GitHub，也不会自动唤醒休眠会话——要靠 DSH 消息显式唤醒；没有跨机器交接，也不会自动替换督导。
- **协作规则不是沙箱。** 军师和督导没有直接改代码的工具，但可以请有开发工具的帮手来做。独立评审靠流程安排并留下记录，并没有密码学上的证明。批准这一关有实际约束：没有可回答的确认通道，就不会创建督导。

完整的权限与安全边界、兼容性说明见[参考文档](docs/REFERENCE.md)；安全问题请按 [SECURITY.md](SECURITY.md) 私下报告。

## 许可

`dsh-mas` 以 [MIT + No Capture License 1.1](LICENSE) 提供，属于**源码可用**，**不是 OSI 开源**。简而言之：它授予使用、修改和售卖本作品的广泛许可，同时带有基于行为的“不得捕获”排除，并对某些模型提供者保留文本与数据挖掘权利；这里的“NC”**不是**指非商业用途。定义与终止条款以完整 [LICENSE](LICENSE) 为准，本段只是概述，不构成法律意见。第三方声明与 MIT 许可文本见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 和 [`licenses/`](licenses)。

## 更多文档

- [参考文档](docs/REFERENCE.md)——预设、工具与权限、兼容性、安装细节、安全边界、回滚
- [协作协议](docs/PROTOCOL.md) · [阶段简报模板](docs/templates/stage-brief.md) · [岗位说明模板](docs/templates/role-charter.md) · [任务交付模板](docs/templates/task-delivery.md)
- [项目集成示例](examples/project-AGENTS.md) · [验证说明](docs/VERIFICATION.md) · [变更记录](CHANGELOG.md) · [参与贡献](CONTRIBUTING.md) · [安全政策](SECURITY.md)
- [English README](README.md)
