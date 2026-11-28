import {describe,it,expect} from 'vitest'; import {z} from 'zod';
describe('catalog validation',()=>it('rejects negative stock',()=>expect(z.number().int().nonnegative().safeParse(-1).success).toBe(false)));
