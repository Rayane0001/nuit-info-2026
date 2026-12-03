# Energy and carbon (estimates)

GreenSkill **measures** time, CPU and memory. Energy and CO₂e are **estimates** derived from
those measurements with published factors. They are never called "measured" unless RAPL
counters were actually read (`--rapl`, Linux `/sys/class/powercap/intel-rapl*`, whole package,
whole machine, usually root-only); otherwise the RAPL field says "unavailable".

## Model (single vCPU, per run, from medians)
```
util    = clamp(cpuMs / wallMs, 0, 1)
power_W = 0.74 + util × (3.5 − 0.74)          # W per vCPU
E_kWh   = power_W × wallSeconds / 3.6e6
CO2e_g  = E_kWh × grid intensity
```
The JSON also gives `per1MRuns` = the same estimate × 1,000,000, labelled **scaled estimate**:
per-run savings are tiny (micro-grams); scaling shows the order of magnitude for a hot path,
not a forecast.

## Factors (`scripts/energy-factors.json`, retrieved 2026-12-03)
| Factor | Value | Source |
|---|---|---|
| vCPU power min/max | 0.74 / 3.5 W | Cloud Carbon Footprint, AWS fallback constants — https://raw.githubusercontent.com/cloud-carbon-footprint/cloud-carbon-footprint/trunk/packages/aws/src/domain/AwsFootprintEstimationConstants.ts (method: https://www.cloudcarbonfootprint.org/docs/methodology/) |
| Grid `fr` (default) | 51.9 gCO2e/kWh | ADEME Base Empreinte, « Électricité – 2024 – mix moyen », life-cycle — https://data.ademe.fr/data-fair/api/v1/datasets/base-carboner/lines |
| Grid `world` (`--region world`) | 445 gCO2/kWh | IEA Electricity 2025, 2024 direct generation emissions — https://www.iea.org/reports/electricity-2025/emissions |

The two grid factors have different scopes (life-cycle CO₂e vs direct CO₂); the unit is kept
in the output. Override with `--watts-per-core W` (fixed power) and `--gco2-per-kwh G`; outputs
are then labelled "user-supplied". A factor without a source makes the estimate "unavailable".

## Limits
- Ignores memory, disk, network, idle/embodied power (cf. GSF SCI `((E×I)+M)/R`; we compute E×I only).
- Network-bound gains (fewer round trips) are mostly on other machines and are not estimated.
- Laptop CPUs differ from cloud vCPUs; use the figures for comparison, not as absolute truth.
