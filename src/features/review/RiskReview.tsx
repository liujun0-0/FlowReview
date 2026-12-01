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
  return {flow, risk, unknown, low, incomplete, best, linked, count: linked.filter(f => rank(f) === best && best < 4).length};
 });
 if (sort === 'risk') rows.sort((a,b) => b.risk-a.risk);

 const matches = (f: Finding) => filter === f.status || (f.status === 'confirmed' && f.severity === filter);
 const visible = rows.filter(r => filter === 'all' || (filter === 'high' && r.risk === 3) ||
   (filter === 'pending' && (r.unknown || r.incomplete)) || r.linked.some(matches));
 if (sort === 'issues') {
  const score = (r: typeof rows[number]) => {
   const ranks = r.linked.filter(f => filter === 'all' || filter === 'high' || matches(f)).map(rank);
   const best = Math.min(4, ...ranks);
   return {best, count:ranks.filter(n => n === best && n < 4).length};
  };
  visible.sort((a,b) => {const x=score(a), y=score(b); return x.best-y.best || y.count-x.count;});
 }
 const list = findings.filter(f => filter === 'all' || matches(f) ||
   (filter === 'high' && visible.some(r => r.linked.includes(f)))).sort((a,b) => rank(a)-rank(b));
 function gapButton(g: CoverageGap) {
  const file = manifest.files[g.fileId];
  const reason = g.reason.includes('变更行') ? '变更行缺少说明' :
    g.reason.includes('未归入') || (g.reason.includes('缺少已定位') && !file?.nodeIds.length) ? '文件未归入功能' :
    g.reason.includes('缺少已定位') ? '该范围没有可靠的源码定位' : g.reason;
  return <button onClick={()=>openGap(g)} disabled={!file}>{reason}{g.side ? ' · '+(g.side==='old'?'改前':'改后'):''}{g.line ? ' L'+g.line:''} · 查看差异 ↗</button>;
 }
 function row(r: typeof rows[number]) {
  return <div key={r.flow.id}><small>{r.risk ? levels[r.risk] + '风险' : '未评估'}{r.risk && r.unknown ? ' · 部分未评估' : ''}{r.best < 4 ? ' · P' + r.best : ''}{r.incomplete && ' · 核查或覆盖待补'}</small>{renderFlow(r.flow)}
   <details><summary>核查和覆盖</summary>{Object.entries(checkNames).map(([key,label]) => {
     const check = r.flow.reviewChecks?.[key];
     return <p key={key}>{label} · {check?.status === 'checked' ? '已核查' : check?.status === 'na' ? '不适用' : '未核查'} {check?.evidence}</p>;
   })}{r.flow.coverageGaps?.map((g,i) => <p key={i}>{manifest.files[g.fileId]?.path} {gapButton(g)}</p>)}</details></div>;
 }
 return <>
  <section className="rr-risk-review" aria-label="风险总览">
   <strong>风险总览</strong>
   <p>{manifest.coverageGaps ? '覆盖待补 ' + gapsByFile.size + ' 个文件 · ' + manifest.coverageGaps.length + ' 条记录' : '未采集变更覆盖证据'}</p>
   {!!manifest.coverageGaps?.length && <details><summary>查看覆盖缺口</summary>{[...gapsByFile].map(([id,gaps])=><details key={id}><summary>{manifest.files[id]?.project}/{manifest.files[id]?.path} · {gaps.length} 条</summary>{gaps.map((g,i)=><p key={i}>{gapButton(g)}</p>)}</details>)}</details>}
   <p>{manifest.findings === undefined ? '未采集问题清单' : [0,1,2,3].map(i => 'P'+i+' '+findings.filter(f => rank(f) === i).length).join(' · ')}</p>
   <p>高风险功能 {rows.filter(r => r.risk === 3).length} · 含未评估 {rows.filter(r => r.unknown).length} · 待核对 {findings.filter(f => f.status === 'pending').length + manifest.unknowns.length}</p>
   <label>功能排序 <select value={sort} onChange={e => setSort(e.target.value)}><option value="original">报告顺序</option><option value="risk">风险优先</option><option value="issues">问题优先</option></select></label>
   <label>筛选 <select value={filter} onChange={e => setFilter(e.target.value)}><option value="all">全部</option><option value="high">高风险</option><option value="confirmed">已确认问题</option>{[0,1,2,3].map(i => <option key={i}>P{i}</option>)}<option value="pending">待核对及未评估</option><option value="suggestion">改进建议</option></select></label>
   {list.map(f => <article key={f.id} className={rank(f) < 2 ? 'rr-risk-urgent' : ''}>
    <button onClick={() => open(f)}>{f.status === 'confirmed' ? f.severity : f.status === 'pending' ? '待核对' : '建议'} · {f.title} ↗</button>
    <small>{f.trigger} → {f.impact}</small><details><summary>证据</summary>{f.evidence}</details>
   </article>)}
   {(filter === 'all' || filter === 'pending') && manifest.unknowns.map((u,i) => <p key={i}>待核对 · {u.what} · {u.reason}</p>)}
  </section>
  {visible.filter(r => !r.low || filter !== 'all').map(row)}
  {filter === 'all' && visible.some(r => r.low) && <details><summary>有依据的低风险功能（{visible.filter(r => r.low).length}）</summary>{visible.filter(r => r.low).map(r => <div key={r.flow.id}>{row(r)}{[...new Set(r.flow.chains.flatMap(c => c.nodeIds).flatMap(id => manifest.nodes[id]?.annotations.map(a => a.risk_detail) || []).filter(Boolean))].map(reason => <p key={reason}>{reason}</p>)}</div>)}</details>}
 </>;
}
