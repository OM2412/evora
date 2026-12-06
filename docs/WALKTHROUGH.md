# EVORA engineering walkthrough

## 1. What exists and what it establishes

Reviewed base: Shreyaniranjan/evora at `e73ea1fc71f479ca4fd6b6fe0391f379434c9ba6`.
The repository is a fork of OM2412/evora. Git history is not a complete record of
offline collaboration; contributions must be documented truthfully, not inferred
from the account that hosts a fork.

The existing React application bundles 16 candidate sites and eight example
charger records. Four manually supplied 0–100 factors are weighted and ranked.
A greedy pass enforces spacing **between newly selected sites only**. The UI's
700 ms delay is a simulated loading state, not measured computation time.
There is no Java API, database, validated demand model, or executed test suite in
the reviewed base. Some layers draw circles whose radii are visual encodings,
not validated service areas. Charger coordinates and operator names lack
verification dates and source citations.

## 2. Decision contract before implementation

**Question:** Given candidate factors, user priorities, a station limit and a
minimum separation, which candidate subset has the largest cardinality up to the
limit, and then the greatest total weighted suitability?

For site i, score s_i = sum(w_f * factor_if), with nonnegative weights normalized
to sum to one. Select binary x_i with sum(x_i) <= k. If great-circle distance
d(i,j) < minimum spacing, x_i + x_j <= 1. Optimize lexicographically:
first sum(x_i), then sum(s_i*x_i). Equal solutions use sorted site IDs as a stable
tie break. Report actual count and a shortfall if k cannot be reached.

This is **not** a maximal covering location model. Coverage requires independent
demand points and service distances; a candidate's “charging gap score” does not
measure the percentage of people served. No revenue, CO2, demand forecast,
network travel time or confidence interval will be fabricated from these scores.

## 3. Architecture and boundaries

```mermaid
flowchart TD
  A["React planning workspace"] --> B["Validated Java REST API"]
  B --> C["Versioned dataset repository"]
  B --> D["Scenario analysis service"]
  D --> E["Scoring and exact selection"]
  D --> F["Greedy baseline and sensitivity"]
  C --> G["Demo data and SHA-256 identity"]
  D --> H["Reproducible JSON report"]
  H --> A
```

Use a modular monolith: HTTP/validation, immutable domain records, dataset loading,
analysis engine, and UI/reporting. Keep mathematical logic separate from Spring
to test it on small counterexamples. No queue, Redis or microservice is needed
for a bounded 16-site dataset. Avoid adding infrastructure without a measured need.

## 4. Implementation sequence

1. Extract existing candidate data without changing its values; label it
   demonstration data and retain provenance and source revision.
2. Add Java 21/Spring Boot endpoints for dataset metadata and scenario analysis.
3. Implement exact subset selection for bounded small datasets, with an explicit
   solver-size limit. Compare with the original greedy approach.
4. Return normalized weights, unrounded scores and per-factor contributions;
   display rounding must never determine ranking or the optimization result.
5. Add eight one-at-a-time weight perturbations (each factor ±10%, normalized).
   Return selection frequencies and overlap. These are deterministic robustness
   scenarios, **not probabilities** or statistical confidence estimates.
6. Connect the React map to the API through an explicit backend mode. Keep static
   demo mode clearly labeled. Backend failure must show an error, never silently
   return invented “successful” results.
7. Add report export, algorithm/constraint disclosure and visible data limitations.
8. Test invalid input, ties, zero weights, infeasible station counts, distances,
   permutation invariance, exact-vs-greedy counterexamples and HTTP contracts.

## 5. How to verify the result

For tiny fixtures enumerate every feasible subset independently in tests and
compare the solver's lexicographic objective. Verify spacing directly from
returned coordinates, and verify each contribution sums to the raw score.
Test zero/negative/nonfinite inputs and unknown fields at the HTTP boundary.
Build and lint the frontend, run Java tests and a real HTTP smoke test.
Record actual commands and outcomes; a source review is not a runtime test.

## 6. Research path after the engineering foundation

Obtain licensed, dated, attributable demand points, verified charger locations,
grid/parcel feasibility and a road-network distance matrix. Preserve raw inputs
separately from derived features. Record the scoring rationale with domain input.
Then compare a maximal-coverage or capacitated facility-location model with
baselines, perform ablations and hold out geography/time where appropriate.
An exact answer to a simplified objective is not evidence of field validity.

Useful primary references:

- Spring Boot system/build requirements:
  https://docs.spring.io/spring-boot/3.5/system-requirements.html
- PySAL/spopt MCLP definition and reproducible synthetic example:
  https://pysal.org/spopt/stable/notebooks/mclp.html

## 7. Deployment gate

Local development comes first. Public deployment needs TLS/reverse proxy,
request-size and request-rate limits, CPU/concurrency limits, dependency scanning,
observability and backup policies if persistence is introduced. Persisted accounts,
uploaded documents and private datasets would additionally require authentication,
authorization and retention controls. Do not claim these future controls exist.
No live deployment or main-branch replacement is implied by this walkthrough.
