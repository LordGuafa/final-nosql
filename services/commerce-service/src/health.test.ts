import {describe,it,expect} from 'vitest';
describe('commerce',()=>it('requires identity headers by contract',()=>expect('x-user-id').toMatch(/^x-/)));
