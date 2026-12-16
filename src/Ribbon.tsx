import { useEffect, useRef } from "react";

// A pleated sheet drawn as thousands of strands along a shared spline.
export function Ribbon() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const ctx = el.getContext("2d")!;
    const draw = () => {
      const w = (el.width = Math.round(
        el.clientWidth * Math.min(2, devicePixelRatio),
      ));
      const h = (el.height = Math.round(
        el.clientHeight * Math.min(2, devicePixelRatio),
      ));
      if (!w || !h) return;
      ctx.scale(w / 960, h / 600);
      const bands = [
        ["#100e42", "#53236c", "#d129a2", "#9a65fe", "#bdbbff"],
        ["#fc4c02", "#ff4d0a", "#fa1487", "#ef2cc1", "#bdbbff"],
        ["#ffba83", "#ff5725", "#ff1c69", "#b336cc", "#7162dc"],
      ];
      for (let i = 0; i <= 1500; i++) {
        const t = i / 1500,
          f = Math.sin(Math.PI * t),
          v = Math.cos(t * 3.14159);
        const shades = bands[t < 0.25 ? 0 : t < 0.78 ? 1 : 2];
        const g = ctx.createLinearGradient(90, 550, 900, 125);
        const bright =
          0.8 + 0.24 * Math.sin(t * 11 + 1) + 0.04 * Math.sin(t * 60);
        shades.forEach((c, k) => {
          const n = parseInt(c.slice(1), 16);
          const color = [n >> 16, (n >> 8) & 255, n & 255].map((x) =>
            Math.min(255, Math.round(x * bright)),
          );
          g.addColorStop(k / 4, "rgb(" + color.join(",") + ")");
        });
        ctx.beginPath();
        ctx.moveTo(-50 + 260 * t, 700);
        ctx.bezierCurveTo(
          190 + 180 * t,
          440 - 350 * t,
          280 + 220 * t,
          660 - 620 * t,
          510 + 100 * t,
          280 + 95 * v,
        );
        ctx.bezierCurveTo(
          655 + 100 * t,
          50 + 390 * t - 180 * f,
          735 + 120 * t,
          -80 + 770 * t,
          1080,
          145 + 40 * t,
        );
        ctx.lineWidth = 1.65;
        ctx.strokeStyle = g;
        ctx.stroke();
        if (i % 9 === 0 || i % 19 === 0) {
          ctx.lineWidth = 0.52;
          ctx.strokeStyle =
            i % 9 === 0 ? "rgba(255,238,255,.45)" : "rgba(25,0,48,.36)";
          ctx.stroke();
        }
      }
      // Fine even texture avoids banding on large screens.
      let seed = 198;
      const im = ctx.getImageData(0, 0, w, h);
      for (let i = 0; i < im.data.length; i += 4) {
        if (im.data[i + 3] === 0) continue;
        seed = (seed * 16807) % 2147483647;
        const n = (seed / 2147483647) * 23 - 11;
        for (let k = 0; k < 3; k++) im.data[i + k] += n;
      }
      ctx.putImageData(im, 0, 0);
    };
    const observer = new ResizeObserver(draw);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return <canvas aria-hidden="true" className="ribbon" ref={ref} />;
}
