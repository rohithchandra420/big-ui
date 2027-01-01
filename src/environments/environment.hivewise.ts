// Production (hivewise.in) build: `ng build --configuration=production,hivewise`.
// Same as environment.ts except the API address. Must stay a full copy: the
// hivewise configuration swaps BOTH environment.ts and environment.development.ts
// for this file, so importing either of them here would import this file itself.
// environment.hivewise.spec.ts fails if the version drifts from environment.ts.
export const environment = {
    // The API's own subdomain of the UI's domain, so the login cookie is same-site.
    URL: 'https://api.hivewise.in',
    // Bump together with environment.ts and environment.development.ts.
    version: '1.101.0',
    // The public participant page (separate app, built into live/).
    publicPageUrl: '/live/'
};
