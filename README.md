# EVORA — EV Charging Site Decision Studio

A React + Java 21/Spring Boot planning prototype for **explainable, reproducible
candidate-site selection**. Start with the [engineering walkthrough](docs/WALKTHROUGH.md)
and [verification record](docs/VERIFICATION.md).

## What the project does

- Explore the existing 16 illustrative candidate locations in Gwalior on Leaflet.
- Rank sites with four explicit factor weights; inspect each factor contribution.
- Select up to a requested number of stations subject to pairwise minimum spacing.
- Compare an exact small-instance solver with the greedy baseline.
- Evaluate eight ±10% one-factor weight perturbations and inspect selection stability.
- Export the full dataset, dataset SHA-256, request, algorithm version and results
  in a reproducible JSON report.
- Keep backend analysis and browser-only demonstration modes visibly separate.

**Data status: DEMONSTRATION.** Factor values are manually supplied, not measured
traffic, demand, solar resources or investment returns. Existing charger records
are unverified examples. “Charging gap” is an input score, not measured population
coverage. All new results are conditional on the supplied inputs and objective.

The published older frontend preview is https://evora-smoky.vercel.app/ .
**The Java upgrade on this branch is not deployed to that URL.**

## Run locally

Requirements: Java **21 JDK**, Maven 3.6.3+, Node 24 and npm.

```bash
npm ci
mvn -B -ntp -f backend/pom.xml verify
java -jar backend/target/evora-api-0.1.0.jar
```

In a second terminal:

```bash
npm run dev
```

Open `http://localhost:5173/decision-map`, wait for the dataset, then click
**Run Site Analysis**. Vite proxies `/api` to `127.0.0.1:8080`.
The API binds to loopback by default. To bind intentionally in a container,
set `EVORA_BIND_ADDRESS=0.0.0.0`. Do not expose a local development server publicly.

The optional Maven profile `-Pjre-compiler` uses the Eclipse compiler when running
in a Java-21 runtime environment without `javac`; a normal JDK build is preferred
for development and CI. The same tests run in either mode.

## Architecture

```mermaid
flowchart TD
  UI["React + Leaflet"] --> API["Spring REST and input validation"]
  API --> DATA["Immutable versioned dataset"]
  API --> ENGINE["Pure Java analysis engine"]
  ENGINE --> EXACT["Exact spacing-constrained selection"]
  ENGINE --> ROBUST["Greedy baseline and sensitivity"]
  API --> EXPORT["Self-contained JSON report"]
```

A modular monolith keeps mathematics testable and avoids unnecessary distributed
infrastructure. There is no database, user-account system, upload pipeline or
server-side scenario history yet. Scenario reports are downloaded locally.

## API

`GET /api/v1/dataset` returns dataset values and provenance.

`POST /api/v1/analysis` accepts:

```json
{
  "datasetId": "gwalior-demo-v1",
  "stationCount": 5,
  "minimumSpacingKm": 2,
  "profile": "balanced",
  "sensitivity": true
}
```

Profiles: `balanced`, `demand`, `renewable`, `coverage`, `custom`. For `custom`,
include `customWeights` with exactly `demand`, `accessibility`, `chargingGap`,
`renewable`, each finite in [0,100], and at least one positive. The API normalizes
these weights. Supplying custom weights with a preset is rejected.

Unknown fields, malformed JSON, wrong types and invalid numerical ranges return
HTTP 400; request bodies over 16 KiB return 413. The API does not allow cross-origin
browser access by default. Use a same-origin proxy, or implement a deliberately
restricted CORS policy if a separate frontend origin is required.

`GET /actuator/health` returns service health without internal detail.
See [an actual local example report](docs/example-report.json).

## Mathematical contract

Weighted suitability is the sum of normalized weight × factor score. Ranking uses
unrounded scores, with site ID as the tie break. The exact solver maximizes
**selected count up to k, then total suitability**, subject to pairwise great-circle
separation. Equal solutions use sorted site IDs. Numerical calculations use Java
`double`; no statistical certainty is implied by extra decimal places.

The solver enumerates feasible subsets with a cardinality pruning rule. It is
bounded to at most **20 candidates** and station targets from 1–20. That bound is
intentional; it is not a claim of city-scale scalability. The current dataset has
16 sites. For larger instances, use an appropriate mixed-integer solver with
recorded solver status, time limit and optimality bound.

This is not MCLP, demand forecasting or a capacitated charging-network optimizer.
Distances are spherical great-circle estimates (radius 6371.0088 km), not road
travel distances. Existing chargers, grid capacity, land availability, capacity,
budgets and installation costs are **not** constraints in this version.

The current balanced 5-site/2-km example has **equal total suitability** for exact
and greedy methods, with different tied site sets. This dataset does not establish
that exact selection always improves utility; adversarial test fixtures establish
cases where greedy loses count or total score.

## Verification

```bash
mvn -B -ntp -f backend/pom.xml verify
npm test
npm run lint
npm run build
npx playwright install chromium
npm run test:e2e
```

The browser tests start the API and Vite automatically. To use a locally installed
compatible Chromium, set `EVORA_CHROMIUM_PATH` to its executable path. Tests cover a
real Java response, report download, intentional service failure, invalid custom
weights, and mobile overflow. They do not validate tile-service uptime or real-world
geographic input accuracy. See the verification record for checks actually executed.

## Deployment scaffold

`docker compose up --build` serves a same-origin UI/API at `http://localhost:8088`.
Dockerfiles and Nginx configuration have been built and smoke-tested in CI.
Nginx bounds analysis request rates and all request bodies; API compute and container memory are bounded. Public
hosting additionally needs TLS, monitoring, dependency review and operational
validation. Pin container image digests for a controlled release. Do not call this
production ready solely because it has Dockerfiles.

## Research extension

Next acquire dated, licensed demand points, verified charger records, network
travel distances and grid/parcel constraints. Then add coverage/capacity models,
compare against baselines and evaluate geographic and temporal generalization.
See the walkthrough for evidence requirements and primary technical references.

## Project attribution

This repository is a fork of [OM2412/evora](https://github.com/OM2412/evora).
The reviewed original commits were authored by OM2412; the academic report supplied
for review names Shreya Niranjan. Git metadata alone does not establish all offline
individual contributions. Document each collaborator's actual role. This Java
upgrade was prepared with AI assistance and must not be presented as independently
implemented or understood by a contributor who has not reviewed it.
