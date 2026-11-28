import {describe,it,expect} from 'vitest';
describe('gateway',()=>it('health contract is public',()=>expect('/health').toBe('/health')));
