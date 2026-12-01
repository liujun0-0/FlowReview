import type { EntryEvidence, JourneyEntry } from './types';

export const behaviorAnchor = (entryId: string, index: number) => `rr-behavior-${entryId}-${index}`;

const fitLabels = {matches:'符合需求',partial:'部分符合',deviation:'存在偏差',unknown:'证据不足'};
function runtimeStatus(evidence: EntryEvidence[]) {
  const tests = evidence.filter(e => e.kind === 'test');
  if (tests.some(e => e.status === 'failed')) return '有失败记录';
  if (tests.some(e => e.status === 'pending') || evidence.some(e => e.kind === 'gap'))
    return tests.some(e => e.status === 'passed') ? '部分已通过，仍有待验证项' : '待验证';
  return tests.some(e => e.status === 'passed') ? '已有通过记录' : '未记录';
}
const evidenceLabels = {source:'源码',test:'测试',requirement:'需求',gap:'待验证'};
const testLabels = {passed:'通过',failed:'失败',pending:'待验证'};

export function EntryComparisonView({entries, open}: {
 entries: JourneyEntry[]; open: (evidence: EntryEvidence, origin: HTMLButtonElement) => void;
}) {
 function evidenceList(items: EntryEvidence[]) {
  return <ul>{items.map((e,i)=><li key={i}>
   <b>{evidenceLabels[e.kind]}{e.status && ' · '+testLabels[e.status]}</b>{' '}
   {e.nodeId ? <button onClick={event=>open(e,event.currentTarget)}>{e.label} · {e.side === 'old'?'改前':'改后'} L{e.line} ↗</button> : e.label}
   <p>{e.detail}</p>
  </li>)}</ul>;
 }
 if (!entries.length) return null;
 return <section className="rr-entry-comparison" aria-label="接口行为对比">
  <h3>接口行为对比</h3>
  {entries.map((entry) => {
   const c = entry.comparison;
   return <details key={entry.id}>
    <summary><b>{entry.title}</b> <code>{entry.entry}</code> · {c ? '需求符合度：'+fitLabels[c.fit] : '未采集行为对比'}
     {c && <small> · 运行验证：{runtimeStatus(c.evidence)}</small>}
     {c?.summary && <span className="rr-entry-summary">{c.summary}</span>}
    </summary>
    {c && <>
     <p><b>需求</b> {c.requirement}</p>
     <p><b>核对依据</b> {c.assessment}</p>
     {(c.behaviors || [{title:'接口行为',before:c.before,after:c.after,preserve:c.preserve,evidenceIndices:c.evidence.map((_,i)=>i)}]).map((b,i)=><section className="rr-behavior" key={i}>
      <h4 id={behaviorAnchor(entry.id, i)} tabIndex={-1}>{b.title}</h4>
      <div className="rr-beforeafter"><p><b>改前</b><br/>{b.before}</p><p><b>改后</b><br/>{b.after}</p></div>
      {!!b.preserve.length && <div><b>需保留</b><ul>{b.preserve.map((item,i)=><li key={i}>{item}</li>)}</ul></div>}
      <details><summary>源码与验证依据（{b.evidenceIndices.length}）</summary>{evidenceList(b.evidenceIndices.map(index=>c.evidence[index]).filter(Boolean))}</details>
     </section>)}
    </>}
   </details>;
  })}
 </section>;
}
