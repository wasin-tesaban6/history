import * as maplibregl from "maplibre-gl";
import type { ExpressionSpecification, StyleSpecification } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import mlcontour from "maplibre-contour";
import { registry } from "./data/registry";
import { saenWall, sites } from "./data/sites";

maplibregl.setWorkerUrl(workerUrl);

const DEM = "https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png";
export const PROVINCE: [[number, number], [number, number]] = [
  [99.258, 19.0],
  [100.578, 20.465],
];

const relief = (stops: [number, string][]): ExpressionSpecification => ["interpolate", ["linear"], ["elevation"], ...stops.flat()] as unknown as ExpressionSpecification;

/** ไล่สีแบบแผนที่ภูมิประเทศ: ที่ราบเขียวอ่อน ภูเขาน้ำตาล */
const SHEET = relief([[250, "#e9efe0"], [380, "#e3ebd6"], [480, "#d3dfbd"], [700, "#c8d2a4"], [1000, "#d3c491"], [1400, "#c3a16f"], [1900, "#a97f58"]]);
/** สีพื้นดินในอดีตเมื่อดูแบบ 3 มิติ */
const LAND = relief([[250, "#7d8f55"], [380, "#74894d"], [480, "#5f7a41"], [800, "#4a6938"], [1300, "#405f36"], [1900, "#5c6d49"]]);

/** จุดของสถานที่ที่มีโมเดล ใช้กันไม่ให้อาคารจากแผนที่ซ้อนกับโมเดล */
const modelled = { type: "MultiPoint" as const, coordinates: sites.filter((s) => s.states.some((x) => x.model)).map((s) => [s.lon, s.lat]) };

/** กำแพงเป็นแถบกว้าง 3 เมตรสำหรับยกเป็นสามมิติ เว้นช่วงที่มีโมเดลประตู */
function wallPolygons() {
  const mx = 1 / (111320 * Math.cos((20.27 * Math.PI) / 180));
  const my = 1 / 110600;
  const gate = sites.find((s) => s.id === "city-wall")!;
  const parts: [number, number][][] = [];
  const gap = 61 * mx;
  const [a, b, c, d] = saenWall as [[number, number], [number, number], [number, number], [number, number]];
  const lines: [[number, number], [number, number]][] = [
    [a, [gate.lon + gap, a[1]]],
    [[gate.lon - gap, a[1]], b],
    [b, c],
    [c, d],
  ];
  for (const [p, q] of lines) {
    const horizontal = p[1] === q[1];
    const [w, h] = horizontal ? [0, 1.6 * my] : [1.6 * mx, 0];
    parts.push([
      [p[0] - w, p[1] - h],
      [q[0] - w, q[1] - h],
      [q[0] + w, q[1] + h],
      [p[0] + w, p[1] + h],
      [p[0] - w, p[1] - h],
    ]);
  }
  return parts;
}

/** คูเมืองกว้าง 14 เมตร อยู่นอกแนวกำแพง 8 เมตร */
function moatPolygon(): [number, number][] {
  const mx = 1 / (111320 * Math.cos((20.27 * Math.PI) / 180));
  const my = 1 / 110600;
  const [a, b, c, d] = saenWall as [[number, number], [number, number], [number, number], [number, number]];
  const side = (o: number): [number, number][] => [[a[0], a[1] + o * my], [b[0] - o * mx, b[1] + o * my], [c[0] - o * mx, c[1] - o * my], [d[0], d[1] - o * my]];
  const outer = side(22);
  return [...side(8), ...outer.reverse(), side(8)[0]!];
}

function registryPoints(year: number) {
  const at = new Map<string, { lon: number; lat: number; items: string[] }>();
  for (const [code, name, district, lat, lon, date, y] of registry) {
    if (y > year) continue;
    const key = `${lat},${lon}`;
    const g = at.get(key) ?? { lon, lat, items: [] };
    g.items.push(JSON.stringify({ code, name, district, date }));
    at.set(key, g);
  }
  return {
    type: "FeatureCollection" as const,
    features: [...at.values()].map((g) => ({
      type: "Feature" as const,
      properties: { count: g.items.length, items: `[${g.items.join(",")}]` },
      geometry: { type: "Point" as const, coordinates: [g.lon, g.lat] },
    })),
  };
}

function style(contours: string | null): StyleSpecification {
  const fade = { duration: 900 };
  return {
    version: 8,
    projection: { type: "mercator" },
    sources: {
      dem: { type: "raster-dem", tiles: [DEM], encoding: "terrarium", tileSize: 256, maxzoom: 14, attribution: '<a href="https://registry.opendata.aws/terrain-tiles/">Terrain Tiles</a>' },
      shade: { type: "raster-dem", tiles: [DEM], encoding: "terrarium", tileSize: 256, maxzoom: 14 },
      osm: { type: "vector", url: "https://tiles.openfreemap.org/planet" },
      sat: {
        type: "raster",
        tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"],
        tileSize: 256,
        maxzoom: 18,
        attribution: "ภาพดาวเทียม: Esri, Vantor, Earthstar Geographics และชุมชนผู้ใช้ GIS",
      },
      districts: { type: "geojson", data: "/geo/districts.json", attribution: '<a href="https://github.com/chingchai/OpenGISData-Thailand">OpenGISData-Thailand</a> CC BY 4.0' },
      province: { type: "geojson", data: "/geo/province.json" },
      wall: { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: saenWall } } },
      wall3d: { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "MultiPolygon", coordinates: wallPolygons().map((r) => [r]) } } },
      moat: { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [moatPolygon()] } } },
      around: { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[[98.9, 18.7], [100.95, 18.7], [100.95, 20.8], [98.9, 20.8], [98.9, 18.7]]] } } },
      registry: { type: "geojson", data: registryPoints(0) },
      ...(contours ? { contours: { type: "vector" as const, tiles: [contours], maxzoom: 14 } } : {}),
    },
    layers: [
      { id: "paper", type: "background", paint: { "background-color": "#dfe6da" } },
      { id: "relief", type: "color-relief", source: "shade", paint: { "color-relief-color": SHEET } },
      { id: "land", type: "color-relief", source: "shade", layout: { visibility: "none" }, paint: { "color-relief-color": LAND } },
      { id: "wood", type: "fill", source: "osm", "source-layer": "landcover", filter: ["==", ["get", "class"], "wood"], paint: { "fill-color": "#9fbf86", "fill-opacity": 0.35 } },
      { id: "town", type: "fill", source: "osm", "source-layer": "landuse", filter: ["==", ["get", "class"], "residential"], paint: { "fill-color": "#d9b9a2", "fill-opacity": 0.45 } },
      { id: "shade", type: "hillshade", source: "shade", paint: { "hillshade-shadow-color": "#3a4a3c", "hillshade-highlight-color": "#ffffff", "hillshade-accent-color": "#5b6b50", "hillshade-exaggeration": 0.42 } },
      ...(contours
        ? [
            {
              id: "contour",
              type: "line" as const,
              source: "contours",
              "source-layer": "contours",
              paint: {
                "line-color": "#a4673c",
                "line-opacity": ["match", ["get", "level"], 1, 0.6, 0.28] as unknown as ExpressionSpecification,
                "line-width": ["match", ["get", "level"], 1, 0.9, 0.5] as unknown as ExpressionSpecification,
              },
            },
          ]
        : []),
      { id: "water", type: "fill", source: "osm", "source-layer": "water", paint: { "fill-color": "#7db4d2" } },
      { id: "stream", type: "line", source: "osm", "source-layer": "waterway", paint: { "line-color": "#5f9fc4", "line-width": ["interpolate", ["linear"], ["zoom"], 8, ["match", ["get", "class"], "river", 1.2, 0.3], 14, ["match", ["get", "class"], "river", 4, 1.2]] } },
      { id: "moat", type: "fill", source: "moat", minzoom: 13, paint: { "fill-color": "#7db4d2" } },
      { id: "ground", type: "fill", source: "around", layout: { visibility: "none" }, minzoom: 12.5, paint: { "fill-pattern": "ground", "fill-opacity": ["interpolate", ["linear"], ["zoom"], 12.5, 0, 15, 1] } },
      { id: "sat", type: "raster", source: "sat", layout: { visibility: "none" }, paint: { "raster-opacity": 0, "raster-opacity-transition": fade } },
      {
        id: "road-case",
        type: "line",
        source: "osm",
        "source-layer": "transportation",
        filter: ["match", ["get", "class"], ["motorway", "trunk", "primary", "secondary", "tertiary"], true, false],
        paint: { "line-color": "#6e3a2a", "line-width": ["interpolate", ["linear"], ["zoom"], 8, 1.2, 14, 5, 18, 14], "line-opacity": 0.7 },
      },
      {
        id: "road",
        type: "line",
        source: "osm",
        "source-layer": "transportation",
        filter: ["match", ["get", "class"], ["motorway", "trunk", "primary", "secondary", "tertiary"], true, false],
        paint: { "line-color": ["match", ["get", "class"], ["motorway", "trunk", "primary"], "#e0694e", "#f2d9a0"], "line-width": ["interpolate", ["linear"], ["zoom"], 8, 0.7, 14, 3.4, 18, 11] },
      },
      { id: "street", type: "line", source: "osm", "source-layer": "transportation", minzoom: 12.5, filter: ["match", ["get", "class"], ["minor", "service"], true, false], paint: { "line-color": "#ffffff", "line-width": ["interpolate", ["linear"], ["zoom"], 13, 0.6, 18, 7] } },
      { id: "outside", type: "fill", source: "province", filter: ["==", ["geometry-type"], "Polygon"], paint: { "fill-color": "#eef1ea", "fill-opacity": 0.72 } },
      { id: "district", type: "line", source: "districts", paint: { "line-color": "#17211f", "line-width": 0.8, "line-dasharray": [6, 2, 1, 2], "line-opacity": 0.55 } },
      { id: "border", type: "line", source: "province", filter: ["==", ["geometry-type"], "LineString"], paint: { "line-color": "#17211f", "line-width": 1.6 } },
      { id: "wall", type: "line", source: "wall", minzoom: 11.5, paint: { "line-color": "#8c2f1d", "line-width": ["interpolate", ["linear"], ["zoom"], 12, 1.6, 16, 4], "line-dasharray": [3, 1.2] } },
      { id: "wall3d", type: "fill-extrusion", source: "wall3d", minzoom: 13, layout: { visibility: "none" }, paint: { "fill-extrusion-color": "#8d5a43", "fill-extrusion-height": 4.8, "fill-extrusion-vertical-gradient": true } },
      {
        id: "building",
        type: "fill-extrusion",
        source: "osm",
        "source-layer": "building",
        minzoom: 14.5,
        layout: { visibility: "none" },
        filter: [">", ["distance", modelled], 45],
        paint: { "fill-extrusion-color": "#d8d5cb", "fill-extrusion-height": ["coalesce", ["get", "render_height"], 5], "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0], "fill-extrusion-opacity": 0.92 },
      },
      {
        id: "registry",
        type: "circle",
        source: "registry",
        paint: { "circle-radius": ["interpolate", ["linear"], ["get", "count"], 1, 4.5, 12, 10], "circle-color": "#f4f6f1", "circle-stroke-color": "#17211f", "circle-stroke-width": 1.4, "circle-pitch-alignment": "viewport" },
      },
    ],
  };
}

export function createMap(container: HTMLElement, camera: { center: maplibregl.LngLat; zoom: number }): maplibregl.Map {
  let contours: string | null = null;
  try {
    const source = new mlcontour.DemSource({ url: DEM, encoding: "terrarium", maxzoom: 13, worker: true, cacheSize: 100, timeoutMs: 15000 });
    source.setupMaplibre(maplibregl as never);
    contours = source.contourProtocolUrl({ thresholds: { 8: [500, 1000], 10: [200, 1000], 12: [50, 250], 13: [20, 100] }, elevationKey: "ele", levelKey: "level", contourLayer: "contours" });
  } catch (error) {
    console.warn("แสดงเส้นชั้นความสูงไม่ได้", error);
  }
  const map = new maplibregl.Map({
    container,
    style: style(contours),
    center: camera.center,
    zoom: camera.zoom,
    minZoom: 6.5,
    maxZoom: 21.5,
    maxPitch: 82,
    dragRotate: false,
    pitchWithRotate: true,
    attributionControl: false,
    canvasContextAttributes: { antialias: true },
    locale: {
      "Map.Title": "แผนที่เชียงราย",
      "AttributionControl.ToggleAttribution": "แสดงที่มาของแผนที่",
      "ScaleControl.Meters": "ม.",
      "ScaleControl.Kilometers": "กม.",
    },
  });
  map.setMissingStyleImageResolver(async (id) => {
    if (id !== "ground") return;
    const image = await map.loadImage("/models/tex/ground.webp");
    if (!map.hasImage(id)) map.addImage(id, image.data);
  });
  map.touchZoomRotate.disableRotation();
  map.touchPitch.disable();
  map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");
  map.addControl(new maplibregl.ScaleControl({ maxWidth: 120 }), "bottom-right");
  return map;
}

export interface View {
  three: boolean;
  /** ปัจจุบัน = แสดงถนน อาคาร และภาพดาวเทียมได้ */
  present: boolean;
  satellite: boolean;
  year: number;
}

let satTimer = 0;

export function applyView(map: maplibregl.Map, view: View): void {
  const show = (id: string, on: boolean) => map.getLayer(id) && map.setLayoutProperty(id, "visibility", on ? "visible" : "none");
  const { three, present, satellite, year } = view;
  const sat = three && present && satellite;
  const past3d = three && !present;
  show("relief", !past3d);
  show("land", past3d);
  for (const id of ["wood", "town", "road", "road-case", "street"]) show(id, present);
  show("contour", !three);
  show("outside", !three);
  show("district", !sat && !past3d);
  show("wall", !three && year >= 1871);
  show("wall3d", three && year >= 1871 && year < 2347);
  show("building", three && present);
  show("border", !past3d);
  map.setPaintProperty("border", "line-color", sat ? "#ffffff" : "#17211f");
  show("moat", !sat && year >= 1871);
  show("ground", past3d);
  map.setPaintProperty("water", "fill-color", past3d ? "#5d8088" : "#7db4d2");
  map.setPaintProperty("moat", "fill-color", past3d ? "#4f7077" : "#7db4d2");
  map.setPaintProperty("stream", "line-color", past3d ? "#5d8088" : "#5f9fc4");
  map.setPaintProperty("building", "fill-extrusion-opacity", sat ? 0.88 : 0.95);
  // ภาพดาวเทียมค่อย ๆ จางเข้าออก แล้วจึงปิดชั้นข้อมูลเมื่อไม่ใช้
  clearTimeout(satTimer);
  if (sat) {
    show("sat", true);
    map.setPaintProperty("sat", "raster-opacity", 1);
  } else {
    map.setPaintProperty("sat", "raster-opacity", 0);
    satTimer = window.setTimeout(() => show("sat", false), 950);
  }
  (map.getSource("registry") as maplibregl.GeoJSONSource).setData(registryPoints(year));
  for (const id of ["road", "road-case", "street"]) map.setPaintProperty(id, "line-opacity", sat ? 0.35 : id === "road-case" ? 0.7 : 1);
}

export function setThree(map: maplibregl.Map, three: boolean): void {
  map.setProjection({ type: three ? "globe" : "mercator" });
  map.setTerrain(three ? { source: "dem", exaggeration: 1 } : null);
  map.setSky(
    three
      ? { "sky-color": "#8fb9d6", "horizon-color": "#dfe7e4", "fog-color": "#d5dfdc", "sky-horizon-blend": 0.6, "horizon-fog-blend": 0.6, "fog-ground-blend": 0.85, "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 1, 9, 0] }
      : ({} as never),
  );
  map.setMinZoom(three ? 1.5 : 6.5);
  if (three) {
    map.dragRotate.enable();
    map.touchZoomRotate.enableRotation();
    map.touchPitch.enable();
  } else {
    map.dragRotate.disable();
    map.touchZoomRotate.disableRotation();
    map.touchPitch.disable();
  }
}
