import type { EntryEvidence, JourneyEntry } from './types';

const fitLabels = {matches:'符合需求',partial:'部分符合',deviation:'存在偏差',unknown:'证据不足'};
const evidenceLabels = {source:'源码',test:'测试',requirement:'需求',gap:'待验证'};
const testLabels = {passed:'通过',failed:'失败',pending:'待验证'};

export function EntryComparisonView({entries, open}: {
 entries: JourneyEntry[]; open: (evidence: EntryEvidence, origin: HTMLButtonElement) => void;
}) {
 if (!entries.length) return null;
 return <section className="rr-entry-comparison" aria-label="接口行为对比">
  <h3>接口行为对比</h3>
  {entries.map((entry) => {
   const c = entry.comparison;
   return <details key={entry.id}>
    <summary><b>{entry.title}</b> <code>{entry.entry}</code> · {c ? fitLabels[c.fit] : '未采集行为对比'}
     {c && <small> · {c.evidence.some(e=>e.status==='failed') ? '验证失败' : c.evidence.some(e=>e.status==='pending'||e.kind==='gap') ? '有待验证项' : c.evidence.some(e=>e.status==='passed') ? '已有通过记录' : '未记录运行验证'}</small>}
     {c?.summary && <span className="rr-entry-summary">{c.summary}</span>}
    </summary>
    {c && <>
     <div className="rr-beforeafter"><p><b>改前</b><br/>{c.before}</p><p><b>改后</b><br/>{c.after}</p></div>
     <div><b>需保留的旧行为</b>{c.preserve.length ? <ul>{c.preserve.map((item,i)=><li key={i}>{item}</li>)}</ul> : <p>本入口无需要保留的旧行为</p>}</div>
     <p><b>需求</b> {c.requirement}</p>
     <p><b>{fitLabels[c.fit]}</b> {c.assessment}</p>
     <details><summary>源码与验证依据（{c.evidence.length}）</summary><ul>{c.evidence.map((e,i)=><li key={i}>
       <b>{evidenceLabels[e.kind]}{e.status && ' · '+testLabels[e.status]}</b> {e.nodeId ? <button onClick={event=>open(e,event.currentTarget)}>{e.label} · {e.side === 'old'?'改前':'改后'} L{e.line} ↗</button> : e.label}
       <p>{e.detail}</p>
     </li>)}</ul></details>
    </>}
   </details>;
  })}
 </section>;
}
