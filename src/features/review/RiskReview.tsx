import {useState, type ReactNode} from 'react';
import type {CoverageGap, Finding, Flow, Manifest} from './types';

const checkNames: Record<string,string> = {logic:'逻辑',performance:'性能',readability:'可读性与简化',necessity:'必要性',reuse:'复用',comments:'关键注释',regression:'回归'};
const levels = ['未评估', '低', '中', '高'];
const rank = (f: Finding) => f.status === 'confirmed' && f.severity ? Number(f.severity[1]) : 4;

export function RiskReview({manifest, renderFlow, open, openGap}: {
 manifest: Manifest; renderFlow: (flow: Flow) => ReactNode; open: (finding: Finding) => void; openGap:(gap:CoverageGap)=>void;
}) {
 const [sort, setSort] = useState('original');
 const [filter, setFilter] = useState('all');
 const findings = manifest.findings || [];
 const severityCounts = [0,1,2,3].map(i => findings.filter(f => rank(f) === i).length);
 const gapsByFile = new Map<string, NonNullable<Manifest['coverageGaps']>>();
 for (const gap of manifest.coverageGaps || []) {
  const rows = gapsByFile.get(gap.fileId) || [];
  rows.push(gap);
  gapsByFile.set(gap.fileId, rows);
 }
 const rows = manifest.flows.map(flow => {
  const ids = new Set(flow.chains.flatMap(c => c.nodeIds));
  const linked = findings.filter(f => ids.has(f.nodeId));
  const changed = [...ids].map(id => manifest.nodes[id]).filter(n => n && !n.relatedOnly);
  const risks = changed.map(n => n.annotations.map(a => levels.indexOf(a.risk || '')));
  const risk = Math.max(0, ...risks.flat());
  const unknown = !risks.length || risks.some(values => !values.length || values.some(v => v <= 0));
  const unchecked = Object.keys(checkNames).some(key => {
   const check = flow.reviewChecks?.[key];
   return !check?.evidence?.trim() || !['checked','na'].includes(check.status);
  });
  const incomplete = flow.status !== '完整' || flow.coverageGaps?.length !== 0 || unchecked;
  const low = !incomplete && manifest.coverageGaps?.length === 0 && !manifest.unknowns.length && flow.status === '完整' && risk === 1 && !unknown && !linked.length && manifest.findings !== undefined &&
    changed.every(n => n.located && n.annotations.every(a => a.risk_detail?.trim()));
  const best = Math.min(4, ...linked.map(rank));
  return {flow, risk, unknown, low, incomplete, unchecked, best, linked, count: linked.filter(f => rank(f) === best && best < 4).length};
 });
 if (sort === 'risk') rows.sort((a,b) => b.risk-a.risk);

 const affectsDecision = (f: Finding) => f.status === 'pending' && !!f.decisionImpact?.trim() && !!f.nextStep?.trim();
 const matches = (f: Finding, value: string) => value === 'pending' ? affectsDecision(f) :
   value === f.status || (f.status === 'confirmed' && f.severity === value);
 const matchesFlow = (row: typeof rows[number], value: string) =>
   value === 'all' || (value === 'high' && row.risk === 3) ||
   (value === 'pending' && row.unknown) || row.linked.some(f => matches(f, value));
 const filters = [
   ['all', '全部'], ['high', '高风险'], ['confirmed', '已确认问题'],
   ...[0,1,2,3].map(i => ['P'+i, 'P'+i]),
   ['pending', '待核对及未评估'], ['suggestion', '改进建议'],
 ];
 const visible = rows.filter(row => matchesFlow(row, filter));
 if (sort === 'issues') {
  const score = (r: typeof rows[number]) => {
   const ranks = r.linked.filter(f => filter === 'all' || filter === 'high' || matches(f, filter)).map(rank);
   const best = Math.min(4, ...ranks);
   return {best, count:ranks.filter(n => n === best && n < 4).length};
  };
  visible.sort((a,b) => {const x=score(a), y=score(b); return x.best-y.best || y.count-x.count;});
 }
 const list = findings.filter(f => filter === 'all' || matches(f, filter) ||
   (filter === 'high' && visible.some(r => r.linked.includes(f)))).sort((a,b) => rank(a)-rank(b));
 function gapButton(g: CoverageGap) {
  const file = manifest.files[g.fileId];
  const reason = g.reason.includes('变更行') ? '变更行缺少说明' :
    g.reason.includes('未归入') || (g.reason.includes('缺少已定位') && !file?.nodeIds.length) ? '文件未归入功能' :
    g.reason.includes('缺少已定位') ? '该范围没有可靠的源码定位' : g.reason;
  return <button onClick={()=>openGap(g)} disabled={!file}>{reason}{g.side ? ' · '+(g.side==='old'?'改前':'改后'):''}{g.line ? ' L'+g.line:''} · 查看差异 ↗</button>;
 }
 function row(r: typeof rows[number]) {
  return <div key={r.flow.id}><small><span className={`rr-risk-badge rr-risk-level-${r.risk}`}>{r.risk ? levels[r.risk] + '风险' : '未评估'}</span>{r.best < 4 ? ' · P' + r.best : ''}</small>{renderFlow(r.flow)}</div>;
 }
 return <>
  <section className="rr-risk-review" aria-label="风险总览">
   <strong>风险总览</strong>
   <p>{manifest.findings === undefined ? '未采集问题清单' : severityCounts.some(Boolean) ? severityCounts.map((count,i) => `P${i}（${count}）`).join(' · ') : '已确认问题 0 项'}</p>
   <p>高风险功能 {rows.filter(r => r.risk === 3).length} · 含未评估 {rows.filter(r => r.unknown).length}</p>
   <p>待核对 {findings.filter(affectsDecision).length} 项</p>
   <label>功能排序 <select value={sort} onChange={e => setSort(e.target.value)}><option value="original">报告顺序</option><option value="risk">风险优先</option><option value="issues">问题优先</option></select></label>
   <label>筛选功能 <select value={filter} onChange={e => setFilter(e.target.value)}>
    {filters.map(([value,label]) => {
      const count = rows.filter(row => matchesFlow(row, value)).length;
      return <option key={value} value={value} disabled={count === 0 && value !== 'all'}>{label}（{count}）</option>;
    })}
   </select></label>
   {list.filter(f => f.status !== 'pending' || affectsDecision(f)).map(f => <article key={f.id} className={rank(f) < 2 ? 'rr-risk-urgent' : ''}>
    <button onClick={() => open(f)}>{f.status === 'confirmed' ? f.severity : f.status === 'pending' ? '待核对' : '建议'} · {f.title} ↗</button>
    <small>{f.trigger} → {f.impact}</small><details><summary>证据</summary>{f.evidence}</details>
   </article>)}

  </section>
  <details className="rr-evidence"><summary>报告详情</summary>
   <p>{manifest.coverageGaps ? '未关联说明 ' + gapsByFile.size + ' 个文件 · ' + manifest.coverageGaps.length + ' 条记录' : '未采集变更覆盖证据'}</p>
   {!!manifest.coverageGaps?.length && <details><summary>查看未关联的变更</summary><p>这些是 Git 差异中未关联到报告说明的记录。按文件查阅，优先核对业务逻辑和对外契约变化。</p>{[...gapsByFile].map(([id,gaps])=><details key={id}><summary>{manifest.files[id]?.project}/{manifest.files[id]?.path} · {gaps.length} 条</summary>{gaps.map((g,i)=><p key={i}>{gapButton(g)}</p>)}</details>)}</details>}
   {rows.filter(r => r.incomplete).map(({flow}) => <details key={flow.id}>
    <summary>{flow.title} · 核查记录与链路范围</summary>
    <p>链路覆盖 {flow.status}</p>
    {Object.entries(checkNames).map(([key,label]) => {
     const check = flow.reviewChecks?.[key];
     return <p key={key}>{label} · {check?.status === 'checked' ? '已核查' : check?.status === 'na' ? '不适用' : '未核查'} {check?.evidence}</p>;
    })}
    {flow.coverageGaps?.map((g,i) => <p key={i}>{manifest.files[g.fileId]?.path} {gapButton(g)}</p>)}
   </details>)}
   {findings.filter(f => f.status === 'pending' && !affectsDecision(f)).map(f =>
    <p key={f.id}><button onClick={() => open(f)}>{f.title} · 查看源码 ↗</button> {f.impact}</p>)}
   {manifest.unknowns.map((u,i) => <p key={i}>{u.what} · {u.reason} · {u.how}</p>)}
   {manifest.verifyPlan.map((v,i) => <p key={i}>{v.target} · {v.strategy} · {v.how}</p>)}
  </details>
  {visible.filter(r => !r.low || filter !== 'all').map(row)}
  {filter === 'all' && visible.some(r => r.low) && <details><summary>有依据的低风险功能（{visible.filter(r => r.low).length}）</summary>{visible.filter(r => r.low).map(r => <div key={r.flow.id}>{row(r)}{[...new Set(r.flow.chains.flatMap(c => c.nodeIds).flatMap(id => manifest.nodes[id]?.annotations.map(a => a.risk_detail) || []).filter(Boolean))].map(reason => <p key={reason}>{reason}</p>)}</div>)}</details>}
 </>;
}
