const STATUSES = new Set(['unchanged','modified','added','deleted','unknown']);
export function resolveBusinessFlow(journey, anchors) {
  if (!journey) return undefined;
  if (!journey.source || !Array.isArray(journey.steps) || !Array.isArray(journey.links)) throw new Error('业务流程需包含 source、steps、links');
  const validateExamples=source=>{if(source.exampleGaps!==undefined&&(!source.exampleGaps||typeof source.exampleGaps!=='object'||Array.isArray(source.exampleGaps)||Object.values(source.exampleGaps).some(v=>typeof v!=='string'||!v.trim())))throw new Error('示例缺失原因必须为非空文本');for(const key of ['requestExamples','responseExamples']) {
    const examples=source[key];
    if(examples!==undefined&&(!Array.isArray(examples)||examples.some(example=>!example||typeof example.title!=='string'||!example.title.trim()||typeof example.content!=='string'||!example.content.trim()||typeof example.evidence!=='string'||!example.evidence.trim()||example.language!==undefined&&typeof example.language!=='string'||example.description!==undefined&&typeof example.description!=='string')))throw new Error(`入口/结果示例不完整或缺少依据：${key}`);
  }};
  validateExamples(journey.source);
  const entryIds=new Set();
  if(journey.entries!==undefined&&!Array.isArray(journey.entries))throw new Error('journey.entries 必须为数组');
  const entries=journey.entries?.map(entry=>{
    if(!entry||['id','title','entry','implementationId','evidence'].some(key=>typeof entry[key]!=='string'||!entry[key].trim())||entryIds.has(entry.id))throw new Error('接口入口不完整或 id 重复');
    if(['actor','input','purpose','outcome'].some(key=>entry[key]!==undefined&&typeof entry[key]!=='string'))throw new Error('接口入口说明必须为字符串');
    entryIds.add(entry.id);
    if(!anchors.has(entry.implementationId))throw new Error(`接口入口引用未知实现：${entry.implementationId}`);
    validateExamples(entry);
    const comparison = entry.comparison;
    if (comparison !== undefined) {
      const filled = value => typeof value === 'string' && value.trim();
      if (!comparison || !['before','after','requirement','assessment'].every(k => filled(comparison[k])) ||
          (comparison.summary !== undefined && !filled(comparison.summary)) || !['matches','partial','deviation','unknown'].includes(comparison.fit) ||
          !Array.isArray(comparison.preserve) || !comparison.preserve.every(filled) ||
          !Array.isArray(comparison.evidence) || !comparison.evidence.length)
        throw new Error('入口行为对比字段不完整：' + entry.id);
      if (comparison.behaviors !== undefined && (!Array.isArray(comparison.behaviors) || !comparison.behaviors.length ||
          comparison.behaviors.some(b => !b || !['title','before','after'].every(k=>filled(b[k])) ||
            !Array.isArray(b.preserve) || !b.preserve.every(filled) ||
            !Array.isArray(b.evidenceIndices) || !b.evidenceIndices.length ||
            new Set(b.evidenceIndices).size !== b.evidenceIndices.length ||
            b.evidenceIndices.some(i=>!Number.isSafeInteger(i) || i<0 || i>=comparison.evidence.length))))
        throw new Error('行为对比缺少说明或证据引用无效：' + entry.id);
      const evidence = comparison.evidence.map(item => {
        if (!item || !filled(item.label) || !filled(item.detail) ||
            !['source','test','requirement','gap'].includes(item.kind)) throw new Error('入口证据无效：' + entry.id);
        if (item.kind === 'test' && !['passed','failed','pending'].includes(item.status)) throw new Error('测试证据缺结果：' + entry.id);
        if (item.kind !== 'source' && item.hopId === undefined) return item;
        if (!anchors.get(item.hopId) || !['old','new'].includes(item.side) || !Number.isSafeInteger(item.line) || item.line < 1)
          throw new Error('入口证据源码位置无效：' + entry.id);
        const {hopId, ...rest} = item;
        return {...rest, nodeId: anchors.get(hopId)};
      });
      if (comparison.fit === 'matches' && !evidence.some(e => e.kind === 'source' || e.kind === 'test' && e.status === 'passed'))
        throw new Error('符合需求的判断缺实现或测试证据：' + entry.id);
      return {...entry, implementationId: anchors.get(entry.implementationId), comparison: {...comparison, evidence}};
    }
    return {...entry,implementationId:anchors.get(entry.implementationId)};
  });
  const ids = new Set();
  const steps = journey.steps.map(step => {
    if (!step.id || ids.has(step.id) || !step.title || !step.project || !step.layer || !Array.isArray(step.implementationIds) || !STATUSES.has(step.change?.status)) throw new Error(`业务步骤不完整或重复：${step.id}`);
    ids.add(step.id);
    if (step.change.status !== 'unchanged' && step.change.status !== 'unknown' && (!step.change.before || !step.change.after || !step.change.reason)) throw new Error(`变化步骤缺少前后行为或理由：${step.id}`);
    const implementationIds = step.implementationIds.map(id => {if(!anchors.has(id))throw new Error(`业务步骤引用未知实现：${id}`);return anchors.get(id);});
    return {...step,implementationIds:[...new Set(implementationIds)]};
  });
  for(const edge of journey.links)if(!ids.has(edge.from)||!ids.has(edge.to))throw new Error(`业务流程边引用未知步骤：${edge.from} → ${edge.to}`);
  return {...journey,...(entries?{entries}:{}),steps};
}

export function buildBusinessGraph(journey,nodes,files,include=()=>true) {
  const modules=journey.steps.flatMap(step=>{
    const refs=step.implementationIds.filter(id=>nodes[id]&&files[nodes[id].fileId]&&include(id));
    if(step.implementationIds.length&&!refs.length)return [];
    const primary=nodes[refs[0]],file=primary&&files[primary.fileId];
    return [{id:step.id,business:true,fileId:file?.id||'',project:step.project,group:`${step.phase||'业务流程'} · ${step.project}`,path:file?.path||'',title:step.title,status:step.change.status,nodeIds:refs,owner:refs.map(id=>`${files[nodes[id].fileId].path.split('/').at(-1)}.${nodes[id].title}`).join(' / '),endpoint:primary?.endpoint,role:step.purpose,process:step.process||step.output,change:step.change.status==='unchanged'?'':step.change.after,layer:step.layer,kind:step.kind,step}];
  });
  const ids=new Set(modules.map(n=>n.id));
  return {modules,edges:journey.links.filter(e=>ids.has(e.from)&&ids.has(e.to)).map(e=>({...e,confirmed:e.confidence==='确定'&&!!e.evidence}))};
}
