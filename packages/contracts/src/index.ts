import { z } from 'zod';
export const registerSchema=z.object({email:z.string().email(),password:z.string().min(8),name:z.string().min(2),role:z.enum(['cliente','administrador']).optional()});
export const loginSchema=z.object({email:z.string().email(),password:z.string().min(1)});
export const idSchema=z.string().min(1);
export type Role='cliente'|'administrador';
export type Identity={userId:string; role:Role};
export const identityHeaders=(i:Identity)=>({'x-user-id':i.userId,'x-user-role':i.role});
export type ApiError={error:{code:string;message:string;details?:unknown;requestId?:string}};
export const errorBody=(code:string,message:string,details?:unknown):ApiError=>({error:{code,message,details}});
