import { artifacts, content, domains, stats, stages } from '../data';
import { stageNumber, taskNumber } from '../mainline/plan';

/** The landing page: what this is, and where everything lives. */
export function Overview() {
  const summary =
    (content.meta.summary as string | undefined) ??
    '软件生命周期内的一切，都由严谨的结构化制品来定义和驱动。';

  return (
    <div className="page">
      <section className="hero">
        <h1>结构化制品体系</h1>
        <p className="lead">{summary}</p>
        <div className="stat-row">
          <Stat value={stats.artifacts} label="种制品" />
          <Stat value={stats.edges} label="条关系" />
          <Stat value={stats.relations} label="种关系类型" />
          <Stat value={stats.stages} label="个阶段" />
          <Stat value={stats.tasks} label="个任务" />
          <Stat value={stats.connections} label="条连接" />
          <Stat value={stats.fields} label="个字段" />
        </div>
        <div className="hero-actions">
          <a className="button primary" href="#/graph">
            打开体系图
          </a>
          <a className="button" href="#/domains">
            查看域关系
          </a>
          <a className="button" href="#/mainline">
            查看开发主线
          </a>
          <a className="button" href="#/artifacts">
            浏览全部制品
          </a>
        </div>
      </section>

      <section className="section">
        <h2>域模型</h2>
        <p className="muted">
          制品按关注点划分为 {domains.length} 个域。域是横向的切分，主线是纵向的推进——两者正交。
          每个域都有一份说明文档，讲它为什么这样切、边界在哪。
        </p>
        <div className="domain-grid">
          {domains.map((domain) => {
            const count = artifacts.filter((artifact) => artifact.domain === domain.key).length;
            return (
              <article key={domain.key} className="domain-card" style={{ ['--domain' as string]: domain.color }}>
                <h3>
                  <span className="swatch" style={{ background: domain.color }} />
                  <a href={`#/doc/${domain.doc}`}>{domain.label}</a>
                  <span className="count">{count}</span>
                </h3>
                <p>{domain.question}</p>
              </article>
            );
          })}
        </div>
        <p className="muted small">
          域与域之间的关系见<a href="#/domains">域关系图</a>——每条边都是制品级的关系边按两端所属的域聚合出来的。
        </p>
      </section>

      <section className="section">
        <h2>制品总览</h2>
        <p className="muted">
          {artifacts.length} 种制品，每一种都有一份说明文档——文档讲它的来龙去脉，
          结构写在 <code>design/schema/</code> 的 YAML 里，图和清单都是从它们生成的。
        </p>
        <table className="grid">
          <thead>
            <tr>
              <th>制品</th>
              <th>ID 前缀</th>
              <th>域</th>
              <th>用途</th>
            </tr>
          </thead>
          <tbody>
            {artifacts.map((artifact) => (
              <tr key={artifact.id}>
                <td>
                  <a href={`#/artifact/${artifact.id}`}>{artifact.name}</a>
                </td>
                <td className="mono">{artifact.prefix}</td>
                <td>
                  <span className="dot-label">
                    <span
                      className="swatch"
                      style={{ background: domains.find((d) => d.key === artifact.domain)?.color }}
                    />
                    {artifact.domainLabel}
                  </span>
                </td>
                <td>{artifact.purpose}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="section">
        <h2>共享值类型</h2>
        <p className="muted">
          这几个类型没有 ID，不会独立存在于图里——它们只是“某个字段的形状”，
          被节点与边直接引用。声明在 <code>design/schema/system.yaml</code>。
        </p>
        <div className="enum-grid">
          {content.types.map((type) => (
            <article key={type.name} className="enum-card">
              <h3 className="mono">{type.name}</h3>
              <p className="muted small">{type.desc}</p>
              <table className="grid compact">
                <thead>
                  <tr>
                    <th>字段</th>
                    <th>类型</th>
                  </tr>
                </thead>
                <tbody>
                  {type.fields.map((field) => (
                    <tr key={field.name}>
                      <td className="mono name">{field.name}</td>
                      <td className="mono">{field.type}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </article>
          ))}
        </div>
      </section>

      <section className="section">
        <h2>开发主线</h2>
        <p className="muted">
          域是“关注点”的横向切分，主线是“工作顺序”的纵向推进。主线分
          <strong>阶段 + 任务</strong>两级：阶段是一大块工作，任务是阶段里一个可交付的步骤；
          任务之间的连线是制品之间真实存在的关系边——所以主线不是一条直线，而是一张网。
        </p>
        <ol className="stage-summary">
          {stages.map((stage) => (
            <li key={stage.id} className={stage.lateral ? 'lateral' : undefined}>
              <span className="step">{stageNumber(stage.id) ?? '横切'}</span>
              <div className="stage-summary-body">
                <div className="stage-summary-head">
                  <strong>{stage.label}</strong>
                  <span className="muted">{stage.question}</span>
                </div>
                <ul className="task-summary">
                  {stage.tasks.map((task) => (
                    <li key={task.id}>
                      <span className="step">{taskNumber(task.id) ?? '横'}</span>
                      <a href="#/mainline">{task.label}</a>
                      <span className="muted small">{task.question}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
        </ol>
        <p className="muted small">
          主线不是配置文件，而是一段前端代码：
          <code>src/mainline/plan.ts</code> 描述阶段与任务，<code>src/mainline/Mainline.tsx</code> 把它画出来。
          完整阶段、任务与连接见<a href="#/mainline">开发主线</a>。
        </p>
      </section>

      <section className="section">
        <h2>设计原则</h2>
        <ol className="principles">
          <li>
            <strong>两个描述性字段</strong>——每个制品最多包含 <code>name</code>（短标题）和
            <code>description</code>（一句话说明）两个自由文本字段。
          </li>
          <li>
            <strong>其余字段皆结构化</strong>——所有非描述性字段必须可枚举、可验证或可计算。
          </li>
          <li>
            <strong>ID 即引用</strong>——制品之间通过 typed ID 互相引用，形成可追溯的知识图谱。
          </li>
          <li>
            <strong>单向熵减</strong>——信息从非结构化的 Draft 逐层转化为严格结构化的制品，不允许反向退化。
          </li>
        </ol>
        <p className="muted small">
          更完整的说明见 <a href="#/doc/concepts">制品体系概览</a> 与{' '}
          <a href="#/doc/vision">为什么是结构化制品</a>。
        </p>
      </section>
    </div>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="stat">
      <b>{value}</b>
      <span>{label}</span>
    </div>
  );
}
