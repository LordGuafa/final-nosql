import {describe,it,expect} from 'vitest'; import {registerSchema} from './index';
describe('contracts',()=>it('valida registro',()=>expect(registerSchema.safeParse({email:'bad',password:'x',name:'a'}).success).toBe(false)));
