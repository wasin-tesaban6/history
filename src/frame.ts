import type { Map as MapLibreMap } from "maplibre-gl";

const BAND = 22;

/** กรอบระวางแผนที่: ขีดบอกพิกัดรอบขอบและกากบาทที่จุดตัดเส้นกริด */
export function drawFrame(canvas: HTMLCanvasElement, map: MapLibreMap, on: boolean): void {
  if (canvas.hidden !== !on) canvas.hidden = !on;
  if (!on) return;
  const box = map.getContainer().getBoundingClientRect();
  const [w, h] = [box.width, box.height];
  const ratio = Math.min(devicePixelRatio, 2);
  if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
  }
  const g = canvas.getContext("2d")!;
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  g.clearRect(0, 0, w, h);

  const nw = map.unproject([0, 0]);
  const se = map.unproject([w, h]);
  const minutes = [60, 30, 20, 10, 5, 2, 1, 0.5].find((m) => ((se.lng - nw.lng) * 60) / m >= Math.max(3, w / 260)) ?? 0.5;
  const step = minutes / 60;
  const xs: [number, number][] = [];
  const ys: [number, number][] = [];
  for (let v = Math.ceil(nw.lng / step) * step; v < se.lng; v += step) xs.push([v, map.project([v, nw.lat]).x]);
  for (let v = Math.ceil(se.lat / step) * step; v < nw.lat; v += step) ys.push([v, map.project([nw.lng, v]).y]);

  g.strokeStyle = "rgba(23,33,31,.45)";
  g.lineWidth = 1;
  g.beginPath();
  for (const [, x] of xs)
    for (const [, y] of ys) {
      g.moveTo(x - 5, y);
      g.lineTo(x + 5, y);
      g.moveTo(x, y - 5);
      g.lineTo(x, y + 5);
    }
  g.stroke();

  g.fillStyle = "#f4f6f1";
  g.fillRect(0, 0, w, BAND);
  g.fillRect(w - BAND, 0, BAND, h);
  g.strokeStyle = "#17211f";
  g.beginPath();
  g.moveTo(0, BAND - 0.5);
  g.lineTo(w - BAND + 0.5, BAND - 0.5);
  g.lineTo(w - BAND + 0.5, h);
  g.stroke();

  g.fillStyle = "#17211f";
  g.font = "12px Sarabun, sans-serif";
  g.textBaseline = "middle";
  const text = (v: number) => {
    const total = Math.round(v * 3600);
    const s = total % 60;
    return `${Math.floor(total / 3600)}°${String(Math.floor((total % 3600) / 60)).padStart(2, "0")}′${s ? `${String(s).padStart(2, "0")}″` : ""}`;
  };
  g.beginPath();
  for (const [v, x] of xs) {
    if (x > w - 60) continue;
    g.moveTo(x, BAND);
    g.lineTo(x, BAND - 6);
    g.textAlign = "left";
    g.fillText(text(v), x + 4, BAND / 2);
  }
  for (const [v, y] of ys) {
    if (y < BAND + 40) continue;
    g.moveTo(w - BAND, y);
    g.lineTo(w - BAND + 6, y);
    g.save();
    g.translate(w - BAND / 2, y - 4);
    g.rotate(-Math.PI / 2);
    g.fillText(text(v), 0, 0);
    g.restore();
  }
  g.stroke();
}
