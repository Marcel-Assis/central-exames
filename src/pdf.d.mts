import type {Row,State} from './domain.mjs';
export type PdfDocument={blob:Blob;name:string};
export function samplePdf(reference?:string,version?:number):PdfDocument;
export function preparePdf(file:Blob):Promise<PdfDocument>;
export function reportFilename(row:Row):string;
export function currentReport(state:State,id:string,tutorId:string):PdfDocument|null;
