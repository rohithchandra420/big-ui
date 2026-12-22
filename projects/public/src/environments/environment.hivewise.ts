// Production (hivewise.in) build: `ng build big-public --configuration=production,hivewise`.
// Same as environment.ts except the API address. Must stay a full copy: the
// hivewise configuration swaps BOTH environment.ts and environment.development.ts
// for this file, so importing either of them here would import this file itself.
// environment.hivewise.spec.ts fails if the version drifts from environment.ts.
export const environment = {
    // Same API as the staff app; the public app only calls its /public/* routes
    // and never sends the login cookie.
    URL: 'https://api.hivewise.in',
    // Bump together with environment.ts.
    version: '1.45.1'
};
