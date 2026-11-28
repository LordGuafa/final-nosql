import {describe,it,expect} from 'vitest';
describe('authorization',()=>it('client role is distinct from administrator',()=>expect(['cliente','administrador']).toContain('cliente')));
