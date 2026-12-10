import type {State} from './domain.mjs';
export interface ExamRepository {load(today:string):State;save(next:State):void;reset(today:string):State}
export function createDemoRepository():ExamRepository;
