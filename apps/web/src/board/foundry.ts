// Fondo exterior de las Forjas. Las rejillas y pasarelas del tablero se
// dibujan encima, desde la misma matriz de colisión que usa el servidor.
export function foundry(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  room: number,
  rand: (n: number) => number,
) {
  const rect = (x: number, y: number, w: number, h: number, c: string) => {
    ctx.fillStyle = c;
    ctx.fillRect(Math.floor(x), Math.floor(y), w, h);
  };
  const edge = "#120e1c",
    shadow = "#291727",
    bronze = "#b26137",
    hot = "#ffb530";
  // Lava entre costras de basalto, con ríos escalonados entre las dos orillas.
  for (let y = -190; y < H + 180; y += 3) {
    for (let x = -260; x < W + 260; x += 6) {
      const heat =
        Math.sin(x * 0.041 + Math.sin(y * 0.11)) +
        Math.sin(y * 0.06 + x * 0.02) +
        Math.sin(x * 0.095 - y * 0.055);
      const c =
        heat < -0.9
          ? "#3f1a26"
          : heat < 0
            ? "#932324"
            : heat < 1
              ? "#c7321a"
              : heat < 1.75
                ? "#eb5614"
                : "#f69323";
      rect(x, y, 6, 3, c);
      if (!rand(6))
        rect(x, y, 6 + rand(14), 1, heat > 1 ? "#fff4a1" : "#ff75313a");
    }
  }
  for (const sign of [-1, 1]) {
    ctx.save();
    ctx.translate(sign === 1 ? W : 0, 0);
    ctx.scale(sign, 1);
    for (let x = 53; x < 240; x += 63) {
      // Torres encadenadas con conductos de colada.
      const top = -68 + rand(62);
      rect(x, top, 43, H + 115, edge);
      for (let y = top; y < H + 100; y += 8) {
        rect(x + 1, y + 1, 41, 7, shadow);
        rect(x + 1, y + 1, 3, 7, bronze);
        rect(x + 5, y + 1, 2, 7, "#6f302c");
        rect(x + 8 + rand(18), y + 1, 1, 7, edge);
      }
      for (const y of [top + 16, H - 21]) {
        rect(x - 5, y, 53, 18, edge);
        rect(x - 4, y + 1, 51, 3, bronze);
        rect(x - 4, y + 6, 51, 9, "#583143");
        for (let j = -2; j < 46; j += 8) rect(x + j, y + 8, 3, 3, "#ce7842");
      }
      // Boca del horno, barrotes y rebose.
      const mouth = x + 22;
      for (let i = 0; i < 16; i++) {
        const start = H / 2 - 26 + Math.floor((i * i) / 16);
        for (const side of [-1, 1]) {
          rect(mouth + side * i, start, 1, 46, edge);
          if (i < 13)
            rect(
              mouth + side * i,
              start + 3,
              1,
              38,
              i % 5 === 0 ? edge : "#fa4b1a",
            );
        }
      }
      rect(x + 5, H / 2, 34, 3, edge);
      for (let i = 0; i < 10; i++)
        rect(
          x + 13 + i * 2,
          H / 2 + 12,
          2,
          H + 45,
          i % 2 === 0 ? hot : "#f54b13",
        );
    }
    for (let k = 0; k < 4; k++) {
      const y = (H * k) / 3;
      for (let i = 0; i < 13; i++) {
        const x = 10 + i * 5,
          v = y + Math.sin(i * 0.24) * 12;
        const l = i % 2 ? 7 : 8,
          h = i % 2 ? 4 : 8;
        rect(x, v, l + 1, h, edge);
        rect(x + 1, v + 1, l - 1, h - 2, "#73505a");
        rect(x + 2, v, l - 3, 1, "#bd7c52");
        if (!(i % 2)) rect(x + 2, v + 2, l - 4, h - 4, edge);
      }
    }
    if (room === 1) {
      for (let i = -46; i < H + 52; i += 12) rect(23, i, 24, 5, "#562929");
      for (const x of [25, 40]) {
        rect(x, -46, 5, H + 100, edge);
        rect(x + 1, -46, 2, H + 100, "#a57265");
      }
      for (const y of [18, H - 56]) {
        rect(19, y, 31, 28, edge);
        rect(21, y + 1, 27, 24, "#412339");
        for (let i = 0; i < 20; i++)
          rect(
            21 + rand(22),
            y + 2 + rand(18),
            5,
            4,
            i % 3 === 0 ? hot : "#974732",
          );
        for (const dy of [0, 23]) rect(19, y + dy, 31, 2, bronze);
      }
    } else {
      // Ruedas de fundición y runas del trono.
      for (const y of [H * 0.31, H * 0.68]) {
        for (let i = 0; i < 16; i++) {
          const a = (Math.PI * i) / 8;
          rect(29 + Math.cos(a) * 21, y + Math.sin(a) * 21, 9, 9, edge);
          rect(30 + Math.cos(a) * 21, y + Math.sin(a) * 21, 6, 6, "#915046");
        }
        for (let i = -22; i <= 22; i++) {
          const w = Math.floor(Math.sqrt(22 * 22 - i * i));
          rect(33 - w, y + i + 4, w * 2, 1, Math.abs(i) > 18 ? bronze : edge);
          if (w > 4) rect(37 - w, y + i + 4, w * 2 - 8, 1, shadow);
        }
        for (let j = 0; j < 8; j++) {
          for (let i = 6; i < 17; i++)
            rect(
              32 + Math.cos((Math.PI * j) / 4) * i,
              y + 3 + Math.sin((Math.PI * j) / 4) * i,
              3,
              3,
              room === 3 ? hot : "#85515a",
            );
        }
        rect(29, y, 8, 8, bronze);
        rect(31, y + 2, 4, 4, hot);
      }
    }
    ctx.restore();
  }
}
