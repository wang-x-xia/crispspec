# 需求域 — 意图与交付

## 目标

需求域是整个体系的**入口**——它是唯一直接面对人的域。
人类给出的一段模糊文本进入这里，被逐层转化为可以交付、可以验收的东西：
原始输入被原样保存为 [Draft](../requirement/draft.md)，
读成精确的 [Requirement](../requirement/requirement.md)，
再在交互层面拆成若干个 [User Story](../requirement/user-story.md)；
沿途出现的每一个说法都在 [Business Concept](../requirement/business-concept.md) 里定名。

这个域回答的是"**用户要什么**"，以及"**怎么拆成可交付的单元**"。
它不回答"怎么做"——那是下游域的事。

## 边界

需求域只管三件事：

- **存住原始输入**——一个字都不改。加工从解析 Draft 那一步才开始。
- **把话说准**——需求里的每个词都能在业务概念里查到唯一定义。
- **拆成可操作的步骤**——拆的是交互层面的行为切片，不是实现上的函数。

它**不管**数据长什么样（契约域）、状态怎么变（行为域）、
由哪个模块开发（组织单元）、怎么证明做对了（验证域）。
需求域只负责把意图说清楚，然后交给下游。

## 域内制品

- [Draft](../requirement/draft.md)——唯一的非结构化入口，原样保存，不解释、不补全。
- [Requirement](../requirement/requirement.md)——解析后的精确需求，由业务概念描述，向下拆成用户故事。
- [User Story](../requirement/user-story.md)——需求在交互层面拆出的可操作步骤，每一步一个。
- [Business Concept](../requirement/business-concept.md)——项目的字典，给每个被提及的概念一个唯一定义。

需求不区分概念扮演什么语义角色：执行者、条件、动作、结果这些位置，
由业务概念自己的映射决定。需求只负责说"这句话涉及这些概念"。

怎么把一份自然语言读成精确的需求，见
[自然语言结构化](../requirement/natural-language-structuring.md)——它是这一步的方法论。

## 与其它域的关系

需求域是唯一**向上**接人的域，其余各域都只接它的产物。
往下看，它把可交付的单元交给组织单元（每个用户故事恰好指派给一个模块），
再由契约域与行为域的制品实现；
它的验收标准落在验证域的验收测试上；
它提到的执行主体落在访问控制域的角色上。

> 域与域之间的完整关系见[域关系图](#/domains)。

## 相关

- [`schema/nodes/requirement.yaml`](../../schema/nodes/requirement.yaml)——本域的节点定义。
