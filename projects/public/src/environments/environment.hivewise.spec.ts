import { environment as uat } from './environment';
import { environment as hivewise } from './environment.hivewise';

describe('public environment.hivewise (Production build)', () => {
    it('calls the Production API over https', () => {
        expect(hivewise.URL).toBe('https://api.hivewise.in');
    });

    it('differs from the UAT environment only in the API address', () => {
        expect({ ...hivewise, URL: uat.URL }).toEqual(uat);
    });

    it('never points at the UAT API', () => {
        expect(hivewise.URL).not.toContain('rchomeproject');
    });
});
