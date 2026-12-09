import { AppError } from './AppError.js';
export const fail = (message,status=400,code='VALIDATION_ERROR') => { throw new AppError(message,status,code); };
export function text(value,name,max=200) { if(typeof value!=='string'||!value.trim()||value.length>max) fail(`${name} is required (maximum ${max} characters)`); return value.trim(); }
export function integer(value,name,min=1,max=2147483647) { const n=Number(value);if(!Number.isInteger(n)||n<min||n>max)fail(`Invalid ${name}`);return n; }
export const id = value => integer(value,'ID');
