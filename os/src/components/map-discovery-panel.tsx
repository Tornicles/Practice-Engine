// StrideForge — Prompt 02 Google Maps Platform Discovery, Route Planner & Personal Heatmap
// Strictly uses @vis.gl/react-google-maps + modern non-legacy Places API (New) & Routes API.
// Zero fabricated places, zero legacy PlacesService/DirectionsService/Marker/HeatmapLayer.

import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from "@vis.gl/react-google-maps";
import {
  ArrowLeftRight,
  Bookmark,
  Compass,
  ExternalLink,
  Flame,
  Heart,
  MapPin,
  Navigation,
  Plus,
  Route as RouteIcon,
  Search,
  Shield,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Field, Panel, Select, StatusBadge } from "@/components/engine";
import { Button } from "@/components/ui/button";
import {
  haversineMetersWgs84,
  SPORT_LIST,
  type ActivitySportType,
} from "@/lib/activity-engine";
import {
  buildPersonalHeatmap,
  type FitnessLocationProfile,
  type SavedRouteRecord,
} from "@/lib/sports-intelligence";
import { useForge } from "@/lib/store";
import { cn } from "@/lib/utils";

const DEFAULT_CENTER = { lat: 37.7694, lng: -122.4862 };

interface DiscoveredPlace {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  rating?: number;
  googleMapsURI?: string;
}

function MapPolylineOverlay({
  points,
  color = "#F7B32B",
  weight = 4,
}: {
  points: { lat: number; lng: number }[];
  color?: string;
  weight?: number;
}) {
  const map = useMap();
  const mapsLib = useMapsLibrary("maps");

  useEffect(() => {
    if (!map || !mapsLib || points.length < 2) return;
    const poly = new mapsLib.Polyline({
      path: points,
      geodesic: true,
      strokeColor: color,
      strokeOpacity: 0.92,
      strokeWeight: weight,
      map,
    });
    return () => poly.setMap(null);
  }, [map, mapsLib, points, color, weight]);

  return null;
}

function MapCameraFocus({ target }: { target: { lat: number; lng: number } | null }) {
  const map = useMap();
  useEffect(() => {
    if (!map || !target) return;
    map.panTo(target);
  }, [map, target]);
  return null;
}

function PlacesAndRoutesInner({
  center,
  searchQuery,
  searchNonce,
  routeOrigin,
  routeDestination,
  travelMode,
  routeNonce,
  onPlacesResult,
  onPlacesStatus,
  onRouteComputed,
  onRouteStatus,
}: {
  center: { lat: number; lng: number };
  searchQuery: string;
  searchNonce: number;
  routeOrigin: { lat: number; lng: number } | null;
  routeDestination: { lat: number; lng: number } | null;
  travelMode: "WALKING" | "BICYCLING" | "DRIVING";
  routeNonce: number;
  onPlacesResult: (places: DiscoveredPlace[]) => void;
  onPlacesStatus: (msg: string) => void;
  onRouteComputed: (pts: { lat: number; lng: number }[], distanceKm: number, durationMin: number) => void;
  onRouteStatus: (msg: string) => void;
}) {
  const placesLib = useMapsLibrary("places");
  const routesLib = useMapsLibrary("routes");
  const map = useMap();
  const lastSearchNonce = useRef(0);
  const lastRouteNonce = useRef(0);

  // Modern Places API (New): Place.searchByText
  useEffect(() => {
    if (searchNonce === 0 || searchNonce === lastSearchNonce.current) return;
    lastSearchNonce.current = searchNonce;
    if (!placesLib) {
      onPlacesStatus("Places API (New) library is still loading or unavailable for this API key.");
      return;
    }
    const PlaceCtor = (placesLib as unknown as {
      Place?: {
        searchByText?: (req: Record<string, unknown>) => Promise<{
          places?: Array<{
            id?: string;
            displayName?: string;
            formattedAddress?: string;
            location?: { lat: () => number; lng: () => number };
            rating?: number;
            googleMapsURI?: string;
          }>;
        }>;
      };
    }).Place;

    if (!PlaceCtor?.searchByText) {
      onPlacesStatus("Places API (New) searchByText is not enabled on this Maps JS session.");
      return;
    }

    onPlacesStatus(`Searching Google Places (New) for "${searchQuery}"…`);
    void PlaceCtor.searchByText({
      textQuery: searchQuery,
      fields: ["id", "displayName", "formattedAddress", "location", "rating", "googleMapsURI"],
      locationBias: { center, radius: 5000 },
      maxResultCount: 8,
      language: "en-US",
    })
      .then((res) => {
        const list = (res.places ?? [])
          .filter((p) => p.location)
          .map((p, idx) => ({
            id: p.id ?? `place-${idx}`,
            name: p.displayName ?? "Fitness Location",
            address: p.formattedAddress ?? "Address unavailable",
            lat: p.location!.lat(),
            lng: p.location!.lng(),
            rating: p.rating,
            googleMapsURI: p.googleMapsURI,
          }));
        onPlacesResult(list);
        if (list.length === 0) {
          onPlacesStatus(`No matching places found near map center for "${searchQuery}".`);
        } else {
          onPlacesStatus(`Found ${list.length} real location(s) via Google Places API (New).`);
          if (map && list[0]) map.panTo({ lat: list[0].lat, lng: list[0].lng });
        }
      })
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : "Places request blocked or quota exceeded.";
        onPlacesResult([]);
        onPlacesStatus(`Google Places API (New) unavailable: ${msg}. You can still save personal fitness locations manually.`);
      });
  }, [center, map, onPlacesResult, onPlacesStatus, placesLib, searchNonce, searchQuery]);

  // Modern Routes API: google.maps.routes.Route.computeRoutes
  useEffect(() => {
    if (routeNonce === 0 || routeNonce === lastRouteNonce.current) return;
    lastRouteNonce.current = routeNonce;
    if (!routeOrigin || !routeDestination) return;
    if (!routesLib) {
      onRouteStatus("Routes API library is still loading or not enabled on this API key.");
      return;
    }

    const RoutesAny = routesLib as unknown as {
      Route?: {
        computeRoutes?: (req: Record<string, unknown>) => Promise<{
          routes?: Array<{
            distanceMeters?: number;
            durationMillis?: number;
            path?: Array<{ lat: () => number; lng: () => number }>;
            polyline?: { encodedPolyline?: string };
          }>;
        }>;
        decode?: (encoded: string) => Array<{ lat: () => number; lng: () => number }>;
      };
    };

    if (!RoutesAny.Route?.computeRoutes) {
      onRouteStatus("Routes API computeRoutes is not active in this browser session — use manual waypoint drawing below.");
      return;
    }

    onRouteStatus(`Computing ${travelMode.toLowerCase()} route via Google Routes API…`);
    void RoutesAny.Route.computeRoutes({
      origin: routeOrigin,
      destination: routeDestination,
      travelMode,
      fields: ["path", "distanceMeters", "durationMillis"],
    })
      .then((res) => {
        const first = res.routes?.[0];
        if (!first) {
          onRouteStatus("No route returned between these waypoints.");
          return;
        }
        let pts: { lat: number; lng: number }[] = [];
        if (Array.isArray(first.path) && first.path.length >= 2) {
          pts = first.path.map((p) => ({ lat: p.lat(), lng: p.lng() }));
        } else if (first.polyline?.encodedPolyline && RoutesAny.Route?.decode) {
          pts = RoutesAny.Route.decode(first.polyline.encodedPolyline).map((p) => ({
            lat: p.lat(),
            lng: p.lng(),
          }));
        }
        if (pts.length < 2) {
          pts = [routeOrigin, routeDestination];
        }
        const distKm =
          typeof first.distanceMeters === "number"
            ? Math.round((first.distanceMeters / 1000) * 100) / 100
            : Math.round((haversineMetersWgs84(routeOrigin, routeDestination) / 1000) * 100) / 100;
        const durMin =
          typeof first.durationMillis === "number"
            ? Math.max(1, Math.round(first.durationMillis / 60_000))
            : Math.max(1, Math.round(distKm * 8));
        onRouteComputed(pts, distKm, durMin);
        onRouteStatus(`Route computed via Google Routes API: ${distKm.toFixed(2)} km (~${durMin} min).`);
      })
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : "Routes API call failed.";
        onRouteStatus(`Google Routes API error: ${msg}. You can still draw a manual custom route on the map.`);
      });
  }, [onRouteComputed, onRouteStatus, routeDestination, routeNonce, routeOrigin, routesLib, travelMode]);

  return null;
}

export function MapDiscoveryAndRoutesPanel({
  onLaunchPlannedRoute,
}: {
  onLaunchPlannedRoute?: (route: SavedRouteRecord) => void;
}) {
  const savedRoutes = useForge((s) => s.savedRoutes ?? []);
  const fitnessLocations = useForge((s) => s.fitnessLocations ?? []);
  const equipmentProfiles = useForge((s) => s.equipmentProfiles ?? []);
  const runSessions = useForge((s) => s.runSessions);
  const privacyZones = useForge((s) => s.privacyZones ?? []);
  const saveRoute = useForge((s) => s.saveRoute);
  const updateRoute = useForge((s) => s.updateRoute);
  const deleteRoute = useForge((s) => s.deleteRoute);
  const reverseRoute = useForge((s) => s.reverseRoute);
  const saveFitnessLocation = useForge((s) => s.saveFitnessLocation);
  const deleteFitnessLocation = useForge((s) => s.deleteFitnessLocation);

  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) ?? "";

  const [mode, setMode] = useState<"places" | "planner" | "heatmap">("places");
  const [center, setCenter] = useState(DEFAULT_CENTER);
  const [mapLoadError, setMapLoadError] = useState<string | null>(null);

  // Places Discovery state
  const [query, setQuery] = useState("running track and park");
  const [searchNonce, setSearchNonce] = useState(0);
  const [discoveredPlaces, setDiscoveredPlaces] = useState<DiscoveredPlace[]>([]);
  const [placesStatus, setPlacesStatus] = useState(
    "Tap a fitness category or enter a query to discover real nearby gyms, parks, tracks, trails, or pools via Google Places API (New).",
  );

  // Manual Personal Location form
  const [locName, setLocName] = useState("");
  const [locCategory, setLocCategory] = useState<FitnessLocationProfile["category"]>("commercial_gym");
  const [locEqId, setLocEqId] = useState(equipmentProfiles[0]?.id ?? "eq-home");
  const [locPrivate, setLocPrivate] = useState(true);

  // Route Planner state
  const [plannerWaypoints, setPlannerWaypoints] = useState<{ lat: number; lng: number }[]>([
    { lat: 37.7694, lng: -122.4862 },
    { lat: 37.7728, lng: -122.4688 },
  ]);
  const [computedPath, setComputedPath] = useState<{ lat: number; lng: number }[]>([]);
  const [computedStats, setComputedStats] = useState<{ distanceKm: number; durationMin: number } | null>(null);
  const [travelMode, setTravelMode] = useState<"WALKING" | "BICYCLING" | "DRIVING">("WALKING");
  const [routeNonce, setRouteNonce] = useState(0);
  const [routeStatus, setRouteStatus] = useState(
    "Tap the map to add waypoints, compute a real route via Google Routes API, or save a manual route.",
  );
  const [routeTitle, setRouteTitle] = useState("");
  const [routeSport, setRouteSport] = useState<ActivitySportType>("outdoor_run");
  const [routeCollection, setRouteCollection] = useState<SavedRouteRecord["collection"]>("neighborhood");

  // Heatmap state
  const [heatmapSport, setHeatmapSport] = useState<ActivitySportType | "all">("all");
  const [redactHeatmap, setRedactHeatmap] = useState(true);

  const heatmap = useMemo(
    () =>
      buildPersonalHeatmap({
        sessions: runSessions,
        sportFilter: heatmapSport,
        privacyZones,
        redactPrivacyZones: redactHeatmap,
      }),
    [runSessions, heatmapSport, privacyZones, redactHeatmap],
  );

  const manualDistanceKm = useMemo(() => {
    const pts = computedPath.length >= 2 ? computedPath : plannerWaypoints;
    let m = 0;
    for (let i = 1; i < pts.length; i++) m += haversineMetersWgs84(pts[i - 1], pts[i]);
    return Math.round((m / 1000) * 100) / 100;
  }, [computedPath, plannerWaypoints]);

  const handleSavePlannedRoute = () => {
    const pts = computedPath.length >= 2 ? computedPath : plannerWaypoints;
    if (pts.length < 2) {
      toast.error("Add at least 2 waypoints on the map first.");
      return;
    }
    const name = routeTitle.trim() || `${routeSport.replace(/_/g, " ")} ${manualDistanceKm} km`;
    saveRoute({
      name,
      sportType: routeSport,
      collection: routeCollection,
      distanceKm: computedStats?.distanceKm ?? manualDistanceKm,
      elevationGainM: 0,
      points: pts,
      source: computedPath.length >= 2 ? "planned_routes_api" : "manual_draw",
      favorite: false,
      notes: "Saved from StrideForge Route Planner for offline route-following.",
    });
    setRouteTitle("");
    toast.success(`Saved route "${name}" (${manualDistanceKm} km).`);
  };

  const handleSaveDiscoveredPlace = useCallback(
    (place: DiscoveredPlace) => {
      saveFitnessLocation({
        name: place.name,
        category: /park|trail/i.test(place.name)
          ? "park"
          : /track/i.test(place.name)
            ? "running_track"
            : /pool|swim/i.test(place.name)
              ? "pool"
              : "commercial_gym",
        placeId: place.id,
        address: place.address,
        lat: place.lat,
        lng: place.lng,
        isPrivate: false,
        linkedEquipmentProfileId: locEqId,
      });
      toast.success(`Saved "${place.name}" to your Fitness Locations.`);
    },
    [locEqId, saveFitnessLocation],
  );

  const handleAddManualLocation = () => {
    if (!locName.trim()) {
      toast.error("Enter a location name.");
      return;
    }
    saveFitnessLocation({
      name: locName.trim(),
      category: locCategory,
      lat: center.lat,
      lng: center.lng,
      isPrivate: locPrivate,
      linkedEquipmentProfileId: locEqId,
      notes: locPrivate ? "Private location — excluded from sharing." : "Saved custom training spot.",
    });
    setLocName("");
    toast.success("Fitness location profile saved.");
  };

  const externalMapsDirUrl =
    plannerWaypoints.length >= 2
      ? `https://www.google.com/maps/dir/?api=1&origin=${plannerWaypoints[0].lat},${plannerWaypoints[0].lng}&destination=${plannerWaypoints[plannerWaypoints.length - 1].lat},${plannerWaypoints[plannerWaypoints.length - 1].lng}&travelmode=${travelMode.toLowerCase()}`
      : null;

  return (
    <div className="space-y-4">
      {/* Sub-mode switcher */}
      <div className="engine-card flex flex-wrap items-center justify-between gap-2 p-3">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Map discovery mode">
          {[
            { id: "places", label: "Fitness Places (New)", icon: Search },
            { id: "planner", label: "Route Planner (Routes API)", icon: RouteIcon },
            { id: "heatmap", label: "Personal Heatmap", icon: Flame },
          ].map((item) => {
            const Icon = item.icon;
            const active = mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMode(item.id as typeof mode)}
                className={cn(
                  "inline-flex min-h-[36px] items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors",
                  active
                    ? "border-primary bg-primary/15 text-foreground"
                    : "border-border bg-background text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="size-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
        <StatusBadge status="Google Maps Modern SDK" tone="ok" />
      </div>

      {/* Shared Google Map Viewport */}
      <div className="relative overflow-hidden rounded-lg border border-border bg-[#0d1117]">
        {apiKey && !mapLoadError ? (
          <div className="h-[300px] w-full sm:h-[360px]">
            <APIProvider
              apiKey={apiKey}
              libraries={["marker", "maps", "places", "routes"]}
              language="en"
              region="US"
              onError={() => setMapLoadError("Unable to load Google Maps tiles.")}
            >
              <GoogleMap
                mapId="DEMO_MAP_ID"
                colorScheme="DARK"
                defaultCenter={center}
                defaultZoom={13}
                gestureHandling="greedy"
                disableDefaultUI
                internalUsageAttributionIds={["gmp_mcp_codeassist_v1_aistudio"]}
                onClick={(ev) => {
                  const ll = ev.detail.latLng;
                  if (!ll) return;
                  if (mode === "planner") {
                    setPlannerWaypoints((prev) => [...prev, { lat: ll.lat, lng: ll.lng }]);
                    setComputedPath([]);
                    setComputedStats(null);
                  } else {
                    setCenter({ lat: ll.lat, lng: ll.lng });
                  }
                }}
              >
                <MapCameraFocus target={center} />
                <PlacesAndRoutesInner
                  center={center}
                  searchQuery={query}
                  searchNonce={searchNonce}
                  routeOrigin={plannerWaypoints[0] ?? null}
                  routeDestination={plannerWaypoints[plannerWaypoints.length - 1] ?? null}
                  travelMode={travelMode}
                  routeNonce={routeNonce}
                  onPlacesResult={setDiscoveredPlaces}
                  onPlacesStatus={setPlacesStatus}
                  onRouteComputed={(pts, distanceKm, durationMin) => {
                    setComputedPath(pts);
                    setComputedStats({ distanceKm, durationMin });
                  }}
                  onRouteStatus={setRouteStatus}
                />

                {/* Discovered Places pins */}
                {mode === "places"
                  ? discoveredPlaces.map((p) => (
                      <AdvancedMarker key={p.id} position={{ lat: p.lat, lng: p.lng }} title={p.name}>
                        <Pin background="#F7B32B" borderColor="#5a3b00" glyphColor="#0b0d10" scale={0.9} />
                      </AdvancedMarker>
                    ))
                  : null}

                {/* Saved Fitness Locations */}
                {mode === "places"
                  ? fitnessLocations.map((loc) => (
                      <AdvancedMarker key={loc.id} position={{ lat: loc.lat, lng: loc.lng }} title={loc.name}>
                        <Pin background="#4fd18b" borderColor="#113825" glyphColor="#0b0d10" scale={0.85} />
                      </AdvancedMarker>
                    ))
                  : null}

                {/* Route Planner polyline & waypoints */}
                {mode === "planner" ? (
                  <>
                    <MapPolylineOverlay
                      points={computedPath.length >= 2 ? computedPath : plannerWaypoints}
                      color="#22d3ee"
                      weight={5}
                    />
                    {plannerWaypoints.map((wp, idx) => (
                      <AdvancedMarker key={`${wp.lat}-${wp.lng}-${idx}`} position={wp} title={`Waypoint ${idx + 1}`}>
                        <div className="rounded-full border border-info bg-[#0d1117]/95 px-2 py-0.5 font-mono text-[0.625rem] font-bold text-info shadow">
                          {idx === 0 ? "Start" : idx === plannerWaypoints.length - 1 ? "End" : `W${idx}`}
                        </div>
                      </AdvancedMarker>
                    ))}
                  </>
                ) : null}

                {/* Personal Heatmap cells (privacy-redacted, non-legacy AdvancedMarker circles) */}
                {mode === "heatmap"
                  ? heatmap.cells.slice(0, 140).map((cell) => (
                      <AdvancedMarker key={cell.key} position={{ lat: cell.lat, lng: cell.lng }} title={`${cell.hits} passes`}>
                        <div
                          className="rounded-full border border-primary/50"
                          style={{
                            width: `${10 + Math.round(cell.intensity * 14)}px`,
                            height: `${10 + Math.round(cell.intensity * 14)}px`,
                            backgroundColor: `rgba(247, 179, 43, ${0.22 + cell.intensity * 0.55})`,
                          }}
                        />
                      </AdvancedMarker>
                    ))
                  : null}
              </GoogleMap>
            </APIProvider>
          </div>
        ) : (
          <div className="flex h-[260px] flex-col items-center justify-center gap-2 p-6 text-center">
            <MapPin className="size-6 text-primary" />
            <div className="text-sm font-semibold">Interactive map unavailable</div>
            <p className="max-w-sm text-xs text-muted-foreground">
              {mapLoadError ?? "Configure VITE_GOOGLE_MAPS_API_KEY to enable interactive Google Maps discovery and routing."}
            </p>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-[#0d1117] px-3 py-2 font-mono text-[0.625rem] text-muted-foreground">
          <span>
            {mode === "planner"
              ? `Tap map to drop waypoints · ${plannerWaypoints.length} pts · ${manualDistanceKm.toFixed(2)} km`
              : mode === "heatmap"
                ? `Private Personal Heatmap · ${heatmap.includedActivities} GPS activities · ${heatmap.cells.length} cells`
                : `Center: ${center.lat.toFixed(4)}, ${center.lng.toFixed(4)}`}
          </span>
          <span>Zero legacy APIs · Privacy-first</span>
        </div>
      </div>

      {/* MODE 1: Fitness Places Discovery + Personal Location Profiles */}
      {mode === "places" ? (
        <div className="space-y-4">
          <Panel title="Discover Real Fitness Locations (Google Places API New)">
            <div className="flex flex-wrap gap-1.5 mb-3">
              {[
                "gym fitness center",
                "running track",
                "hiking trailhead",
                "public park",
                "swimming pool",
                "yoga pilates studio",
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setQuery(preset);
                    setSearchNonce((n) => n + 1);
                  }}
                  className="rounded-md border border-border bg-background px-2.5 py-1 text-xs text-muted-foreground hover:border-primary hover:text-foreground"
                >
                  {preset}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                className="engine-select flex-1 min-w-[200px]"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search gyms, running tracks, trails, parks…"
                aria-label="Search fitness places"
              />
              <Button type="button" onClick={() => setSearchNonce((n) => n + 1)}>
                <Search className="mr-1.5 size-3.5" />
                Search Places
              </Button>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{placesStatus}</p>

            {discoveredPlaces.length > 0 ? (
              <div className="mt-3 space-y-2">
                {discoveredPlaces.map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-background/60 p-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-foreground">
                        {p.name}
                        {typeof p.rating === "number" ? (
                          <span className="ml-2 font-mono text-primary">★ {p.rating.toFixed(1)}</span>
                        ) : null}
                      </div>
                      <div className="text-muted-foreground">{p.address}</div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button size="sm" variant="outline" onClick={() => handleSaveDiscoveredPlace(p)}>
                        <Bookmark className="mr-1 size-3" />
                        Save
                      </Button>
                      {p.googleMapsURI ? (
                        <a
                          href={p.googleMapsURI}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex h-8 items-center gap-1 rounded-md border border-border px-2 text-xs text-muted-foreground hover:text-foreground"
                        >
                          <ExternalLink className="size-3" />
                          Maps
                        </a>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </Panel>

          <Panel title={`Personal Fitness Location Profiles (${fitnessLocations.length})`}>
            <div className="grid gap-2.5 sm:grid-cols-4">
              <Field label="Location name">
                <input
                  className="engine-select"
                  value={locName}
                  onChange={(e) => setLocName(e.target.value)}
                  placeholder="e.g. City Track or Home Garage"
                />
              </Field>
              <Field label="Category">
                <Select
                  value={locCategory}
                  onChange={(e) => setLocCategory(e.target.value as FitnessLocationProfile["category"])}
                >
                  <option value="home_gym">Home Gym (Private)</option>
                  <option value="commercial_gym">Commercial Gym</option>
                  <option value="running_track">Running Track</option>
                  <option value="park">Park</option>
                  <option value="trailhead">Trailhead</option>
                  <option value="pool">Swimming Pool</option>
                  <option value="studio">Studio</option>
                </Select>
              </Field>
              <Field label="Linked equipment profile">
                <Select value={locEqId} onChange={(e) => setLocEqId(e.target.value)}>
                  {equipmentProfiles.map((ep) => (
                    <option key={ep.id} value={ep.id}>
                      {ep.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <div className="flex items-end gap-2">
                <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <input type="checkbox" checked={locPrivate} onChange={(e) => setLocPrivate(e.target.checked)} />
                  Private
                </label>
                <Button size="sm" onClick={handleAddManualLocation}>
                  <Plus className="mr-1 size-3.5" />
                  Save
                </Button>
              </div>
            </div>

            <div className="mt-3 space-y-2">
              {fitnessLocations.map((loc) => {
                const eqName =
                  equipmentProfiles.find((ep) => ep.id === loc.linkedEquipmentProfileId)?.name ?? "Default";
                return (
                  <div
                    key={loc.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-background/60 p-2.5 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2 font-semibold">
                        <span>{loc.name}</span>
                        {loc.isPrivate ? (
                          <span className="inline-flex items-center gap-1 rounded border border-ok/40 bg-ok/10 px-1.5 py-0.5 font-mono text-[0.5625rem] uppercase text-ok">
                            <Shield className="size-2.5" /> Private
                          </span>
                        ) : null}
                      </div>
                      <div className="text-muted-foreground">
                        {loc.category.replace(/_/g, " ")} · Equipment: {eqName}
                        {loc.address ? ` · ${loc.address}` : ""}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Delete ${loc.name}`}
                      onClick={() => deleteFitnessLocation(loc.id)}
                    >
                      <Trash2 className="size-3.5 text-destructive" />
                    </Button>
                  </div>
                );
              })}
            </div>
          </Panel>
        </div>
      ) : null}

      {/* MODE 2: Route Planner & Saved Route Collections */}
      {mode === "planner" ? (
        <div className="space-y-4">
          <Panel title="Route Planner (Google Routes API + Manual Waypoints)">
            <p className="mb-3 text-xs text-muted-foreground">
              {routeStatus} Note: Full turn-by-turn voice navigation requires native mobile Navigation SDK; Web/PWA provides route-following visualization, off-route distance alerts, and external Google Maps handoff.
            </p>
            <div className="grid gap-3 sm:grid-cols-4">
              <Field label="Route name">
                <input
                  className="engine-select"
                  value={routeTitle}
                  onChange={(e) => setRouteTitle(e.target.value)}
                  placeholder="e.g. Morning 5K Loop"
                />
              </Field>
              <Field label="Travel mode">
                <Select value={travelMode} onChange={(e) => setTravelMode(e.target.value as typeof travelMode)}>
                  <option value="WALKING">Walking / Running</option>
                  <option value="BICYCLING">Cycling</option>
                  <option value="DRIVING">Trailhead Drive</option>
                </Select>
              </Field>
              <Field label="Sport">
                <Select value={routeSport} onChange={(e) => setRouteSport(e.target.value as ActivitySportType)}>
                  {SPORT_LIST.filter((s) => s.gpsEnabled).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Collection">
                <Select
                  value={routeCollection}
                  onChange={(e) => setRouteCollection(e.target.value as SavedRouteRecord["collection"])}
                >
                  <option value="neighborhood">Neighborhood</option>
                  <option value="favorites">Favorites</option>
                  <option value="trail">Trail</option>
                  <option value="long_run">Long Run</option>
                  <option value="cycling">Cycling</option>
                  <option value="imported">Imported</option>
                </Select>
              </Field>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                onClick={() => {
                  if (plannerWaypoints.length < 2) {
                    toast.error("Tap at least 2 points on the map.");
                    return;
                  }
                  setRouteNonce((n) => n + 1);
                }}
              >
                <Compass className="mr-1.5 size-3.5" />
                Compute via Google Routes
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  if (plannerWaypoints.length < 2) return;
                  setPlannerWaypoints((prev) => [...prev, prev[0]]);
                  toast.info("Closed loop back to start waypoint.");
                }}
              >
                Close Loop
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setPlannerWaypoints([]);
                  setComputedPath([]);
                  setComputedStats(null);
                }}
              >
                Clear Waypoints
              </Button>
              <Button size="sm" variant="outline" onClick={handleSavePlannedRoute}>
                <Bookmark className="mr-1.5 size-3.5" />
                Save Route ({manualDistanceKm.toFixed(2)} km)
              </Button>
              {externalMapsDirUrl ? (
                <a
                  href={externalMapsDirUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-border px-2.5 text-xs text-muted-foreground hover:text-foreground"
                >
                  <ExternalLink className="size-3.5" />
                  Open in Google Maps
                </a>
              ) : null}
            </div>
          </Panel>

          <Panel title={`Saved Route Collections (${savedRoutes.length})`}>
            {savedRoutes.length === 0 ? (
              <p className="text-xs text-muted-foreground">No saved routes yet. Plan one above or import a GPX route.</p>
            ) : (
              <div className="space-y-2">
                {savedRoutes.map((rt) => (
                  <div
                    key={rt.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-background/60 p-3 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2 font-semibold">
                        <span>{rt.name}</span>
                        <span className="rounded border border-border px-1.5 py-0.5 font-mono text-[0.5625rem] uppercase text-muted-foreground">
                          {rt.collection}
                        </span>
                      </div>
                      <div className="mt-0.5 text-muted-foreground">
                        {rt.distanceKm.toFixed(2)} km · +{rt.elevationGainM}m · {rt.points.length} pts ·{" "}
                        {rt.source.replace(/_/g, " ")}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {onLaunchPlannedRoute ? (
                        <Button size="sm" onClick={() => onLaunchPlannedRoute(rt)}>
                          <Navigation className="mr-1 size-3" />
                          Follow on GPS
                        </Button>
                      ) : null}
                      <Button
                        size="sm"
                        variant="outline"
                        aria-label={`Favorite ${rt.name}`}
                        onClick={() => updateRoute(rt.id, { favorite: !rt.favorite })}
                      >
                        <Heart className={cn("size-3.5", rt.favorite && "fill-primary text-primary")} />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        title="Create reversed copy"
                        onClick={() => {
                          reverseRoute(rt.id);
                          toast.success(`Created reversed route from "${rt.name}".`);
                        }}
                      >
                        <ArrowLeftRight className="size-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Delete ${rt.name}`}
                        onClick={() => deleteRoute(rt.id)}
                      >
                        <Trash2 className="size-3.5 text-destructive" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      ) : null}

      {/* MODE 3: Private Personal Geographical Heatmap */}
      {mode === "heatmap" ? (
        <Panel title="Personal Activity Heatmap (Private by Default)">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Filter by sport">
              <Select
                value={heatmapSport}
                onChange={(e) => setHeatmapSport(e.target.value as ActivitySportType | "all")}
              >
                <option value="all">All GPS sports</option>
                {SPORT_LIST.filter((s) => s.gpsEnabled).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="flex items-end">
              <label className="flex items-center gap-2 text-xs text-foreground">
                <input
                  type="checkbox"
                  checked={redactHeatmap}
                  onChange={(e) => setRedactHeatmap(e.target.checked)}
                />
                Redact Privacy Zones ({privacyZones.length} active)
              </label>
            </div>
            <div className="rounded-md border border-border bg-background/60 p-2.5 text-xs">
              <div className="font-mono text-[0.625rem] uppercase text-muted-foreground">Privacy Redaction</div>
              <div className="mt-0.5 font-semibold text-ok">
                {heatmap.redactedPoints} sensitive points excluded
              </div>
            </div>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Your heatmap is aggregated exclusively from your own local GPS history. Privacy zones strip coordinates near Home/Work before rendering or sharing.
          </p>
        </Panel>
      ) : null}
    </div>
  );
}
