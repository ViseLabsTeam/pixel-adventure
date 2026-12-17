import { type Ink, clamp, ease, cos, sin, PI } from "./moon-pixels";

export type MoonKind = "specter" | "guardian" | "siren" | "willow" | "selene";
export const moonImpactMs = 720;
export function moonEffects(
  ink: Ink,
  kind: MoonKind,
  ms: number,
  x: number,
  y: number,
  hit: boolean,
  phase: number,
) {
  const { dot, line, layer, star } = ink;
  const a = Math.atan2(y, x),
    c = cos(a),
    s = sin(a);
  const color = {
    specter: "m",
    guardian: "u",
    siren: "j",
    willow: "g",
    selene: ["m", "j", "h"][phase - 1],
  }[kind];
  const cast = ease((ms - 100) / 330) * (1 - ease((ms - 440) / 110));
  const travel = clamp((ms - 440) / (moonImpactMs - 440)),
    decay = clamp((ms - moonImpactMs) / 335);
  const tail = 1 - ease(decay * 2);
  const X = c * 12,
    Y = -8 + s * 10;
  function arc(
    cx: number,
    cy: number,
    r: number,
    start: number,
    angle: number,
    col: string,
    size = 1,
    squash = 1,
  ) {
    const n = Math.ceil(Math.abs(angle * r) * 1.2);
    for (let i = 0; i <= n; i++) {
      const t = start + (angle * i) / Math.max(1, n);
      dot(cx + cos(t) * r, cy + sin(t) * r * squash, col, size, size);
    }
  }
  function moon(cx: number, cy: number, r: number) {
    for (let i = 0; i < 3; i++)
      arc(
        cx,
        cy,
        r - i,
        0.22 * PI,
        1.56 * PI,
        i === 0 ? "h" : i === 1 ? color : "w",
      );
    star(cx + 1, cy, color, 2);
  }
  if (cast > 0)
    layer(
      X,
      Y,
      () => {
        for (let i = 0; i < 9; i++) {
          const t = ms * 0.011 + i * 2.4,
            r = 4 + (1 - cast) * 10 + (i % 4);
          dot(cos(t) * r, sin(t) * r, color, 1 + (i % 2), 1 + (i % 2));
        }
        star(0, 0, color, 1 + Math.round(cast * 4));
      },
      1,
      cast,
    );
  if (!travel) return;
  if (tail > 0)
    layer(
      0,
      0,
      () => {
        if (kind === "specter") {
          for (let i = -1; i <= 1; i++) {
            const offset = i * 5;
            for (let j = 0; j < 24; j++) {
              const t = travel - j * 0.023;
              if (t < 0) break;
              const l = offset + sin(t * PI) * 8;
              dot(
                c * (12 + 23 * t) - s * l,
                s * (12 + 23 * t) + c * l,
                j < 6 ? "w" : j < 16 ? "m" : "t",
                2,
                2,
              );
            }
          }
        } else if (kind === "guardian") {
          const d = 12 + 23 * ease(travel);
          for (let i = 0; i < 3; i++)
            arc(
              c * (d - 11 - i),
              s * (d - 11 - i),
              11,
              a - 1.28,
              2.56,
              i === 0 ? "w" : i === 1 ? "m" : "a",
              2,
            );
          for (let i = -1; i <= 1; i++)
            star(c * d - s * i * 6, s * d + c * i * 6, "u", 2);
        } else if (kind === "willow") {
          const n = Math.ceil(Math.hypot(x, y));
          for (let i = 0; i <= n * travel; i++) {
            const t = i / n;
            for (const side of [-1, 1]) {
              const bend = side * sin(t * PI) * (4 + sin(i * 0.39) * 3);
              const px = c * i - s * bend,
                py = s * i + c * bend + 9 * (1 - t);
              dot(px - 1, py - 1, "k", 4, 4);
              dot(px, py, "c", 2, 2);
              dot(px, py, "h");
              if (i % 9 === 3) {
                line(px, py, px - s * side * 4, py + c * side * 4, "r", 2);
                dot(px - s * side * 5, py + c * side * 5, "j", 2, 2);
              }
            }
          }
        } else {
          for (let i = 0; i < 14; i++) {
            const t = travel - i * 0.035;
            if (t < 0) break;
            const px = X + (x - X) * t,
              py = Y + (y - Y) * t;
            if (kind === "siren") {
              if (i % 5 === 0) {
                arc(
                  px - c * 8,
                  py - s * 8,
                  8 + t * 5,
                  a - 1.45,
                  2.9,
                  i ? "m" : "w",
                );
                arc(
                  px - c * 9,
                  py - s * 9,
                  8 + t * 5,
                  a - 1.45,
                  2.9,
                  i ? "a" : "j",
                );
              }
              dot(px, py + sin(ms * 0.023 + i) * 4, "u");
            } else if (i === 0) moon(px, py, 7);
            else {
              dot(
                px + sin(i + ms * 0.02) * 3,
                py + cos(i + ms * 0.02) * 3,
                i % 3 ? color : "l",
                2,
                2,
              );
            }
          }
        }
      },
      1,
      tail,
    );
  if (!hit || ms < moonImpactMs || decay >= 1) return;
  const r = kind === "selene" ? 37 : 14;
  layer(
    x,
    y,
    () => {
      const p = ease(decay),
        radius = 4 + p * r;
      for (let i = 0; i < 12; i++) {
        const angle = (i * PI) / 6 + decay * 0.43;
        const d = radius * (i % 2 ? 0.75 : 1);
        const px = cos(angle) * d,
          py = sin(angle) * d;
        if (kind === "siren" && i === 0) {
          const f = decay * 0.8;
          arc(-x * f, -y * f, 4 + decay * 8, a + 1.7, 2.9, "u");
        } else if (kind === "willow" && i % 2 === 0) {
          line(px, py, px * 0.6, py * 0.6 - 6, "r", 3);
          line(px, py, px * 0.6, py * 0.6 - 6, "g");
          dot(px * 0.6, py * 0.6 - 7, "j", 2, 2);
        } else if (kind === "guardian") {
          line(px, py, px + cos(angle) * 4, py + sin(angle) * 4, "a", 3);
          line(px, py, px + cos(angle) * 4, py + sin(angle) * 4, "w");
        }
        star(px, py, color, 1 + (i % 3));
      }
      if (kind === "selene") {
        arc(0, 0, radius, 0, 2 * PI, color);
        arc(0, 0, radius - 2, 0, 2 * PI, "l");
        for (let i = 0; i < 6; i++)
          moon(
            cos((i * PI) / 3 + p) * radius,
            sin((i * PI) / 3 + p) * radius,
            4,
          );
      } else if (kind === "siren") {
        arc(0, 0, 15 * (1 - p), 0, 2 * PI, color);
      }
      layer(
        0,
        0,
        () => {
          const n = 6 + Math.round(7 * decay);
          line(-n, 0, n, 0, color, 3);
          line(0, -n, 0, n, color, 3);
          star(0, 0, "w", n + 2);
          dot(-2, -2, "w", 5, 5);
        },
        1,
        1 - ease(decay * 2.4),
      );
    },
    1,
    1 - ease((decay - 0.32) / 0.68),
  );
}
