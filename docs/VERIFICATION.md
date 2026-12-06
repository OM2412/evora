# EVORA verification record

Prepared 7 December 2026 (Asia/Kolkata). Scope: the Java analytics upgrade branch,
not the previously deployed Vercel preview.

## Checks actually executed locally

| Check | Result |
|---|---|
| Java compilation with Java 21 runtime / Eclipse compiler profile | Passed |
| `mvn -Pjre-compiler -f backend/pom.xml verify` | 12 tests, 0 failures, 0 errors |
| Independent exhaustive oracle | 100 seeded 8-site fixtures inside the Java tests |
| Java API boundary tests | Valid response, missing/invalid fields, malformed/unknown fields, wrong types, 16 KiB limit, methods/media types |
| `npm test` | 4 tests passed |
| `npm run lint` | Passed |
| `npm run build` | Passed |
| Real packaged-JAR HTTP request | Health UP; dataset and analysis endpoints returned real results |
| Browser end-to-end suite | Authored, but local browser launch blocked by environment process/socket restrictions; **not passed locally** |
| Docker / Nginx deployment | Scaffold only; Docker runtime unavailable here; **not executed** |
| Public deployment | Not performed |
| Real-world input validation | Not established; supplied data remains DEMONSTRATION |

The build environment initially lacked a JDK compiler. The optional Eclipse
compiler profile compiled the same Java-21 source and ran the tests. The normal
JDK build and browser suite are configured in `.github/workflows/verify.yml`;
CI results must be inspected separately, not inferred from the presence of YAML.

Initial remote CI run: https://github.com/OM2412/evora/actions/runs/47688434791
Normal JDK-21 Maven verify, Node tests, lint and Vite build all passed. Three browser
tests passed (real Java analysis/report export, API failure and custom weights).
The fourth caught mobile horizontal overflow. Responsive summary/header fixes are
included; rerun results must be checked before closing this acceptance gate.

## Recorded HTTP example

The complete actual response is `docs/example-report.json`.

- Dataset ID: `gwalior-demo-v1`
- Dataset SHA-256: `1d5ef2f8533b3e704aaf376418b101a12fe6c4345ab268c0e517ccb8ad7645c6`
- Scenario: balanced weights, target 5 stations, 2 km minimum separation
- Exact selection: SITE-02, SITE-04, SITE-05, SITE-09, SITE-12
- Greedy selection: SITE-02, SITE-04, SITE-05, SITE-09, SITE-15
- Both totals: 422.95 suitability points; mean 84.59/100
- Exact-set minimum pair separation: 2.008795935646306 km
- Eight deterministic weight variants returned

These are conditional mathematical outputs for demonstration inputs. They do not
establish actual charging demand, financial benefit, installation feasibility,
forecast accuracy or research novelty. No production performance benchmark has
been performed. The different selected sets are tied under the stated objective;
minimum pair distance is reported, but is not a third optimization objective.

## Remaining acceptance gates

1. Execute the browser suite in a supported Chromium environment and visually
   inspect desktop/mobile layout, errors and report export.
2. Execute the normal JDK build and Docker configuration.
3. Acquire independently attributable input data before making real-world claims.
4. Review the exact objective with a domain supervisor before expanding to
   coverage, capacity, grid constraints or investment decisions.
5. Verify actual collaborator contributions and understand the implementation
   before using it in a CV, interview or academic submission.
