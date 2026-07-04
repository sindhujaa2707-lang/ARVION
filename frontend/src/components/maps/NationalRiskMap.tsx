"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ComposableMap, Geographies, Geography } from "react-simple-maps";

function riskColor(avgRisk: number) {
  if (avgRisk >= 70) return "#ef4444";
  if (avgRisk >= 40) return "#eab308";
  return "#22c55e";
}

export type StateRisk = { state: string; total_projects: number; delayed_projects: number; avg_risk_score: number };

type GeoFeature = { type: string; properties?: Record<string, string>; geometry?: unknown; rsmKey?: string };
type GeoFeatureCollection = { type: string; features: GeoFeature[] };

const GEO_URL = "https://raw.githubusercontent.com/udit-001/india-maps-data/main/geojson/india.geojson";

function StateCardsFallback({ states, onStateClick }: { states: StateRisk[]; onStateClick?: (state: string) => void }) {
  const router = useRouter();
  return (
    <div className="rounded-xl border border-borderSubtle bg-bgCard p-6 shadow-sm transition-shadow hover:shadow-md">
      <h3 className="card-title">State-wise risk</h3>
      <p className="card-desc mt-1">Green = low, Yellow = medium, Red = high. Click state to filter parks.</p>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {states.map((s) => (
          <button
            type="button"
            key={s.state}
            onClick={() => (onStateClick ? onStateClick(s.state) : router.push(`/dashboard/parks?state=${encodeURIComponent(s.state)}`))}
            className="rounded-lg border border-borderSubtle bg-bgSurface/40 p-4 text-left transition hover:shadow"
            style={{ borderLeftWidth: 4, borderLeftColor: riskColor(s.avg_risk_score) }}
          >
            <p className="font-medium text-textPrimary">{s.state}</p>
            <p className="card-desc">{s.total_projects} projects · {s.delayed_projects} delayed</p>
            <p className="text-sm font-medium text-textPrimary">Risk score: {s.avg_risk_score.toFixed(1)}</p>
          </button>
        ))}
      </div>
    </div>
  );
}

export function NationalRiskMapView({ states }: { states: StateRisk[] }) {
  const router = useRouter();
  const [geo, setGeo] = useState<GeoFeatureCollection | null>(null);
  const [failed, setFailed] = useState(false);
  const stateByKey = Object.fromEntries(
    states.map((s) => [s.state.toLowerCase().trim(), s])
  );

  useEffect(() => {
    fetch(GEO_URL)
      .then((r) => r.json())
      .then((j) => {
        const fc = j as GeoFeatureCollection;
        if (fc?.features && fc.features.length > 1) setGeo(fc);
        else setFailed(true);
      })
      .catch(() => setFailed(true));
  }, []);

  const handleStateClick = (stateName: string) => {
    router.push(`/dashboard/parks?state=${encodeURIComponent(stateName)}`);
  };

  if (failed || !geo) return <StateCardsFallback states={states} onStateClick={handleStateClick} />;

  const getStateName = (f: GeoFeature) => {
    const p = f.properties as Record<string, string> | undefined;
    return p?.name ?? p?.STATE ?? p?.st_nm ?? "";
  };

  return (
    <div className="rounded-xl border border-borderSubtle bg-bgCard p-6 shadow-sm transition-shadow hover:shadow-ds-md">
      <h3 className="section-title">National industrial risk map</h3>
      <p className="body-muted mt-1">Click state to filter parks. Green = low, Yellow = medium, Red = high.</p>
      <div className="mt-4 flex w-full min-h-[520px] items-center justify-center rounded-lg border border-borderSubtle">
        <div className="h-full min-h-[520px] w-full [&_svg]:h-full [&_svg]:w-full [&_svg]:[preserveAspectRatio:xMidYMid_meet]">
          <ComposableMap
            projection="geoMercator"
            projectionConfig={{ center: [82, 22], scale: 900 }}
            width={800}
            height={500}
          >
          <Geographies geography={geo}>
            {({ geographies }: { geographies: GeoFeature[] }) =>
              geographies.map((geoItem) => {
                const name = getStateName(geoItem);
                const key = name.toLowerCase().trim();
                const data = stateByKey[key] ?? stateByKey[name];
                const fill = data ? riskColor(data.avg_risk_score) : "#1F2937";
                const title = data
                  ? `${name} · ${data.total_projects} projects · ${data.delayed_projects} delayed · Risk ${data.avg_risk_score.toFixed(1)} (click to filter parks)`
                  : name;
                return (
                  <Geography
                    key={geoItem.rsmKey}
                    geography={geoItem}
                    fill={fill}
                    stroke="#1F2937"
                    strokeWidth={0.5}
                    style={{
                      default: { outline: "none", cursor: "pointer" },
                      hover: { outline: "none", fill: "#374151", cursor: "pointer" },
                    }}
                    onClick={() => name && handleStateClick(name)}
                  >
                    <title>{title}</title>
                  </Geography>
                );
              })
            }
          </Geographies>
          </ComposableMap>
        </div>
      </div>
    </div>
  );
}
