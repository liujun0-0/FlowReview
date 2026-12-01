export interface Annotation {
 risk?: string;
  id?: string; readerNodeId?: string; line: number; side?: 'old' | 'new'; type?: string; tier?: string; func?: string;
  process?: string; endpoint?: {method: string; path: string; evidence?: string}; branches?: string[]; why?: string; behavior?: string; role?: string; verdict?: string; assessmentReason?: string;
  risk_detail?: string; evidence?: string; counterfactual?: string; confidence?: string;
  verify?: string; verifyStatus?: string; verifyResult?: string; verifyEvidence?: string;
}
export interface SymbolInfo { id: string; name: string; owner: string; kind: string; start: number; end: number; nameLine: number; signature: string; pairKey: string }
export interface SourceVersion { text: string; status: string; hash: string }
export interface Sources { old: SourceVersion; new: SourceVersion }
export interface SourceFile {
  id: string; project: string; path: string; changed: boolean; nodeIds: string[]; changeInfo?: string;
  statuses: { old: string; new: string }; hashes: { old: string; new: string };
  indexes: Record<'old' | 'new', { symbols: SymbolInfo[]; references: { name: string; line: number; column: number }[]; error: string | null }>;
}
export interface ReaderNode {
  id: string; fileId: string; title: string; signature?: string; side: 'old' | 'new';
  range: [number, number]; oldRange: [number, number] | null; newRange: [number, number] | null;
  changeStatus?: 'added' | 'deleted' | 'modified' | 'unchanged' | 'unknown'; endpoint?: {method:string;path:string;evidence?:string}; rangeKind: string; located: boolean; relatedOnly: boolean; annotations: Annotation[];
}
export interface Chain { id: string; name: string; sideEffect: string; nodeIds: string[]; links?: { from: string; to: string; label?: string; confidence?: string; evidence?: string }[] }
export interface CoverageGap {fileId:string; reason:string; side?: string; line?:number}
export interface FlowReviewFocus {
 what:string; why:string;
 target:{entryId:string; behaviorIndex:number} | {findingId:string};
}
export interface Flow { reviewFocus?: FlowReviewFocus; reviewChecks?: Record<string,{status:string;evidence:string}>; coverageGaps?: CoverageGap[]; id: string; title: string; requirement: string; before: string; after: string; status: string; chains: Chain[]; journey?: BusinessJourney }
export interface Finding {
 nextStep?:string;
 decisionImpact?:string;
 id:string; title:string; trigger:string; impact:string; evidence:string;
 status:'confirmed'|'pending'|'suggestion'; severity?:'P0'|'P1'|'P2'|'P3';
 nodeId:string; side:'old'|'new'; line:number;
}
export interface Manifest {
 reviewSummary?: { what: string; how: string; focus?: string; focusFlowId?: string; skippable: string };
 findings?:Finding[];
 coverageGaps?: CoverageGap[];
  version: number; id: string; title: string; createdAt: string; reportHash: string;
  repositories: { project: string; path: string; mode: string; base: string; head: string | null; fingerprint: string }[];
  warnings: string[]; flows: Flow[]; nodes: Record<string, ReaderNode>; files: Record<string, SourceFile>;
  unknowns: { what: string; reason: string; how: string }[]; verifyPlan: { strategy: string; target: string; how: string; why: string }[];
}
export interface Mark { read?: boolean; question?: boolean; note?: string }
export interface ReadingState { revision?: number; marks: Record<string, Mark>; position?: { flow?: string; node?: string }; updatedAt?: string }

export interface BusinessStep {
 id:string;title:string;project:string;layer:string;phase?:string;kind?:'start'|'process'|'decision'|'storage'|'external'|'end'|'failure';purpose:string;input:string;output:string;process:string;
 branches:string[];tables:string[];downstreams:string[];implementationIds:string[];evidence:string[];
 change:{status:'unchanged'|'modified'|'added'|'deleted'|'unknown';kind?:'behavior'|'implementation';before:string;after:string;reason:string;impact:string[]};
}
export interface BoundaryExample {title:string;content:string;language?:string;evidence:string;description?:string}
export interface EntryEvidence {
 kind:'source'|'test'|'requirement'|'gap'; label:string; detail:string;
 status?:'passed'|'failed'|'pending'; nodeId?:string; side?:'old'|'new'; line?:number;
}
export interface EntryComparison {
 behaviors?: {title:string;before:string;after:string;preserve:string[];evidenceIndices:number[]}[];
 summary?:string; before:string; after:string; preserve:string[]; requirement:string;
 fit:'matches'|'partial'|'deviation'|'unknown'; assessment:string; evidence:EntryEvidence[];
}
export interface JourneyEntry {comparison?:EntryComparison;id:string;title:string;implementationId:string;entry:string;actor?:string;input?:string;purpose?:string;outcome?:string;evidence:string;requestExamples?:BoundaryExample[];responseExamples?:BoundaryExample[];exampleGaps?:{request?:string;response?:string};inferred?:boolean}
export interface BusinessJourney {entries?:JourneyEntry[];source:{actor:string;entry:string;input:string;purpose:string;outcome:string;requestExamples?:BoundaryExample[];responseExamples?:BoundaryExample[];exampleGaps?:{request?:string;response?:string}};coverage:{status:string;boundaries:string[]};steps:BusinessStep[];links:{from:string;to:string;label:string;kind?:string;confidence?:string;evidence:string}[]}
