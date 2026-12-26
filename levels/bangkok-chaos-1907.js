FeedSqueek.level({
  id: "bangkok-chaos-1907",
  name: "Bangkok chaos",
  cue: "Clear the night market",
  start: 18,
  speed: 1.2,
  weapon: { name: "Twin noodle popper", reload: 0.5, auto: false, pellets: 2, spread: 18, radius: 1.5, recoil: 0.4, sound: "shot", reticle: "ring", tint: "#ff5fb0" },
  paint: function (c, r, k) {
    const G = k.G, H = k.H, proj = k.proj, ceilY = k.ceilY, sc = k.sc, poly = k.poly, lerp = k.lerp, TAU = k.TAU, ZMAX = k.ZMAX;
    const xL = G.cx - G.hw * G.sFar, xR = G.cx + G.hw * G.sFar, yT = G.yCF, yB = G.yFF, wh = yB - yT, ww = xR - xL;
    const NEON = ["255,70,170", "70,220,255", "255,200,50", "110,255,130", "255,110,50"];
    let g;

    /* back wall: hazy night sky, towers, a golden temple spire and the skytrain */
    g = c.createLinearGradient(0, yT, 0, yB); g.addColorStop(0, "#1a1038"); g.addColorStop(0.55, "#5a2450"); g.addColorStop(1, "#b0562e"); c.fillStyle = g; c.fillRect(xL, yT, ww, wh);
    c.save(); c.beginPath(); c.rect(xL, yT, ww, wh); c.clip();
    for (let i = 0; i < 11; i++) {
      const w = ww * (0.06 + r() * 0.05), x = xL + i * ww / 11 + r() * ww * 0.02, h = wh * (0.3 + r() * 0.38), y = yB - wh * 0.22 - h;
      if (i > 3 && i < 7) continue;
      c.fillStyle = ["#140f26", "#1a1430", "#100c1e"][i % 3]; c.fillRect(x, y, w, h + wh * 0.1);
      const cols = 4, rowsN = Math.floor(h / (wh * 0.045));
      for (let a = 0; a < cols; a++) for (let b = 0; b < rowsN; b++) {
        if (r() < 0.45) continue;
        c.fillStyle = ["rgba(255,220,130,.75)", "rgba(140,220,255,.6)", "rgba(255,170,90,.65)"][(a + b + i) % 3];
        c.fillRect(x + w * (0.12 + a * 0.2), y + wh * 0.02 + b * wh * 0.045, w * 0.12, wh * 0.02);
      }
      c.fillStyle = "#ff3b3b"; c.fillRect(x + w * 0.48, y - wh * 0.03, w * 0.04, wh * 0.03);
      k.addLight(x + w * 0.5, y - wh * 0.035, Math.max(1.5, w * 0.04), i);
    }
    /* the temple spire: stacked golden tiers with a tall finial */
    {
      const tw = ww * 0.2, tb = yB - wh * 0.22, tiers = 6;
      G.glows.push({ x: G.cx, y: tb - wh * 0.3, r: ww * 0.22, col: "255,200,90", a: 0.22 });
      for (let j = 0; j < tiers; j++) {
        const f0 = 1 - j / tiers, f1 = 1 - (j + 0.8) / tiers, y0 = tb - j * wh * 0.085, y1 = y0 - wh * 0.085;
        g = c.createLinearGradient(G.cx - tw * f0 / 2, 0, G.cx + tw * f0 / 2, 0); g.addColorStop(0, "#8a5a12"); g.addColorStop(0.5, "#ffd768"); g.addColorStop(1, "#7a4c0e");
        c.fillStyle = g; poly(c, [[G.cx - tw * f0 / 2, y0], [G.cx + tw * f0 / 2, y0], [G.cx + tw * f1 / 2, y1], [G.cx - tw * f1 / 2, y1]]); c.fill();
        c.fillStyle = "#c22a2a"; c.fillRect(G.cx - tw * f0 * 0.54, y0 - wh * 0.012, tw * f0 * 1.08, wh * 0.012);
        c.fillStyle = "#ffe9a0";
        poly(c, [[G.cx - tw * f0 * 0.54, y0 - wh * 0.012], [G.cx - tw * f0 * 0.62, y0 - wh * 0.04], [G.cx - tw * f0 * 0.48, y0 - wh * 0.012]]); c.fill();
        poly(c, [[G.cx + tw * f0 * 0.54, y0 - wh * 0.012], [G.cx + tw * f0 * 0.62, y0 - wh * 0.04], [G.cx + tw * f0 * 0.48, y0 - wh * 0.012]]); c.fill();
      }
      c.fillStyle = "#ffd768"; poly(c, [[G.cx - tw * 0.03, tb - tiers * wh * 0.085 + wh * 0.02], [G.cx + tw * 0.03, tb - tiers * wh * 0.085 + wh * 0.02], [G.cx, yT + wh * 0.05]]); c.fill();
      k.addLight(G.cx, yT + wh * 0.05, Math.max(1.5, ww * 0.006), 2);
    }
    /* the skytrain on its concrete track */
    {
      const ty = yT + wh * 0.5, th = wh * 0.035;
      for (let i = 0; i < 5; i++) { if (i === 2) continue; c.fillStyle = "#3c3846"; c.fillRect(xL + ww * (0.08 + i * 0.21), ty, ww * 0.025, yB - ty); }
      c.fillStyle = "#55505f"; c.fillRect(xL, ty, ww, th);
      c.fillStyle = "#2c2836"; c.fillRect(xL, ty + th, ww, th * 0.3);
      const cx0 = xL + ww * 0.52, cl = ww * 0.42, chh = wh * 0.07;
      c.fillStyle = "#e9edf2"; c.fillRect(cx0, ty - chh, cl, chh);
      c.fillStyle = "#2a52c8"; c.fillRect(cx0, ty - chh * 0.3, cl, chh * 0.12);
      c.fillStyle = "#d8322c"; c.fillRect(cx0, ty - chh * 0.16, cl, chh * 0.08);
      for (let i = 0; i < 9; i++) { c.fillStyle = "rgba(255,236,170,.9)"; c.fillRect(cx0 + cl * (0.03 + i * 0.108), ty - chh * 0.85, cl * 0.075, chh * 0.42); }
      G.glows.push({ x: cx0 + cl / 2, y: ty - chh / 2, r: cl * 0.5, col: "255,236,170", a: 0.12 });
    }
    /* neon signs */
    {
      const sy = yT + wh * 0.08, sw = ww * 0.2, sh = wh * 0.13;
      const signs = ["TUK TUK", "PAD THAI"];
      for (let i = 0; i < 2; i++) {
        const x = i ? xR - ww * 0.04 - sw : xL + ww * 0.04, hue = NEON[i];
        c.fillStyle = "#0c0816"; c.fillRect(x, sy, sw, sh);
        c.strokeStyle = `rgba(${hue},.95)`; c.lineWidth = 2; c.strokeRect(x + 3, sy + 3, sw - 6, sh - 6);
        c.save(); c.font = `700 ${sh * 0.42}px sans-serif`; c.textAlign = "center"; c.textBaseline = "middle";
        c.shadowColor = `rgb(${hue})`; c.shadowBlur = 10; c.fillStyle = `rgb(${hue})`; c.fillText(signs[i], x + sw / 2, sy + sh / 2, sw * 0.86); c.restore();
        G.glows.push({ x: x + sw / 2, y: sy + sh / 2, r: sw * 0.8, col: hue, a: 0.2, fl: i === 1 });
      }
    }
    /* street level: food carts under umbrellas, with tuk-tuks squeezed between them */
    const gy = yB, uh = wh * 0.2;
    for (let i = 0; i < 6; i++) {
      const w = ww * 0.13, x = xL + ww * 0.02 + i * ww * 0.165, hue = NEON[i % 5];
      if (i % 2 === 0) {
        c.fillStyle = "#6a6a72"; c.fillRect(x + w * 0.48, gy - uh, w * 0.03, uh);
        for (let s = 0; s < 6; s++) {
          c.fillStyle = s % 2 ? "#f4f0e6" : ["#e0312c", "#2a8f5a", "#2a52c8"][(i / 2) % 3];
          poly(c, [[x + w * 0.5, gy - uh * 1.12], [x + w * s / 6, gy - uh * 0.8], [x + w * (s + 1) / 6, gy - uh * 0.8]]); c.fill();
        }
        g = c.createLinearGradient(0, gy - uh * 0.45, 0, gy); g.addColorStop(0, "#c9ccd2"); g.addColorStop(1, "#70747e"); c.fillStyle = g; c.fillRect(x + w * 0.1, gy - uh * 0.45, w * 0.8, uh * 0.36);
        c.fillStyle = "#20202a"; c.beginPath(); c.arc(x + w * 0.25, gy - uh * 0.07, uh * 0.07, 0, TAU); c.arc(x + w * 0.75, gy - uh * 0.07, uh * 0.07, 0, TAU); c.fill();
        c.fillStyle = "rgba(255,244,200,.95)"; c.fillRect(x + w * 0.14, gy - uh * 0.72, w * 0.72, uh * 0.05);
        c.fillStyle = "#3a3a44"; c.beginPath(); c.ellipse(x + w * 0.35, gy - uh * 0.47, w * 0.14, uh * 0.05, 0, 0, TAU); c.fill();
        for (let s = 0; s < 4; s++) { c.strokeStyle = "#c98a3a"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x + w * (0.58 + s * 0.07), gy - uh * 0.46); c.lineTo(x + w * (0.58 + s * 0.07), gy - uh * 0.6); c.stroke(); }
        c.strokeStyle = "rgba(255,255,255,.18)"; c.lineWidth = 2;
        c.beginPath(); c.moveTo(x + w * 0.35, gy - uh * 0.5); c.quadraticCurveTo(x + w * 0.25, gy - uh * 0.62, x + w * 0.38, gy - uh * 0.74); c.stroke();
        G.glows.push({ x: x + w / 2, y: gy - uh * 0.6, r: w * 0.7, col: "255,230,160", a: 0.22, fl: i === 2 });
      } else {
        /* a tuk-tuk, side on */
        const th = uh * 0.62, by = gy - uh * 0.1;
        c.fillStyle = ["#1f6fd6", "#e0312c", "#1c9a55"][(i - 1) / 2];
        poly(c, [[x + w * 0.05, by], [x + w * 0.05, by - th * 0.5], [x + w * 0.62, by - th * 0.5], [x + w * 0.95, by - th * 0.28], [x + w * 0.98, by]]); c.fill();
        c.fillStyle = "#f2c230"; poly(c, [[x, by - th * 1.05], [x + w * 0.7, by - th * 1.05], [x + w * 0.76, by - th * 0.93], [x, by - th * 0.93]]); c.fill();
        c.strokeStyle = "#d9dce2"; c.lineWidth = 1.5;
        for (const f of [0.07, 0.36, 0.66]) { c.beginPath(); c.moveTo(x + w * f, by - th * 0.5); c.lineTo(x + w * f, by - th * 0.93); c.stroke(); }
        c.fillStyle = "#15151c"; c.beginPath(); c.arc(x + w * 0.2, by, th * 0.17, 0, TAU); c.arc(x + w * 0.84, by, th * 0.17, 0, TAU); c.fill();
        c.fillStyle = "#fff3b8"; c.beginPath(); c.arc(x + w * 0.96, by - th * 0.24, th * 0.06, 0, TAU); c.fill();
        c.fillStyle = `rgba(${hue},.9)`; c.fillRect(x + w * 0.04, by - th * 0.92, w * 0.66, th * 0.05);
        G.glows.push({ x: x + w * 0.96, y: by - th * 0.24, r: w * 0.3, col: "255,240,180", a: 0.3 });
        k.addLight(x + w * 0.1, by - th * 0.99, Math.max(1.5, th * 0.05), i);
      }
    }
    /* tangled power lines across the sky */
    c.lineWidth = 1;
    for (let i = 0; i < 14; i++) {
      const y0 = yT + wh * (0.3 + r() * 0.12), y1 = yT + wh * (0.3 + r() * 0.12), sag = wh * (0.02 + r() * 0.07);
      c.strokeStyle = "rgba(8,6,14,.85)"; c.beginPath(); c.moveTo(xL, y0); c.quadraticCurveTo(G.cx + (r() - 0.5) * ww * 0.5, (y0 + y1) / 2 + sag, xR, y1); c.stroke();
    }
    c.restore();

    /* side walls: shophouses with shutters, awnings, hanging signs and more cables */
    for (const sgn of [-1, 1]) {
      const xn = G.cx + sgn * G.hw, xf = G.cx + sgn * G.hw * G.sFar;
      poly(c, [[xn, G.yCN], [xf, yT], [xf, yB], [xn, G.yFN]]);
      g = c.createLinearGradient(xn, 0, xf, 0); g.addColorStop(0, "#1c1626"); g.addColorStop(1, "#3a2a3c"); c.fillStyle = g; c.fill();
      for (let j = 0; j < 4; j++) {
        const z0 = 0.12 + j * 0.3, z1 = z0 + 0.22, a = G.cx + sgn * G.hw * sc(z0), b = G.cx + sgn * G.hw * sc(z1);
        const t0 = ceilY(z0), f0 = proj(0, z0).y, t1 = ceilY(z1), f1 = proj(0, z1).y, hue = NEON[(j + (sgn > 0 ? 2 : 0)) % 5];
        /* roller shutter */
        poly(c, [[a, lerp(t0, f0, 0.52)], [b, lerp(t1, f1, 0.52)], [b, f1], [a, f0]]); c.fillStyle = ["#4a5560", "#5c4a3a", "#3f5a52", "#5a4a5c"][j]; c.fill();
        c.strokeStyle = "rgba(0,0,0,.3)"; c.lineWidth = 1;
        for (let s = 1; s < 8; s++) { const t = 0.52 + s * 0.06; c.beginPath(); c.moveTo(a, lerp(t0, f0, t)); c.lineTo(b, lerp(t1, f1, t)); c.stroke(); }
        /* striped awning */
        poly(c, [[a, lerp(t0, f0, 0.44)], [b, lerp(t1, f1, 0.44)], [b, lerp(t1, f1, 0.52)], [a, lerp(t0, f0, 0.52)]]); c.fillStyle = ["#d8322c", "#f2c230", "#2a8f5a", "#2a52c8"][j]; c.fill();
        /* glowing sign board */
        poly(c, [[a, lerp(t0, f0, 0.2)], [b, lerp(t1, f1, 0.2)], [b, lerp(t1, f1, 0.38)], [a, lerp(t0, f0, 0.38)]]); c.fillStyle = "#0c0816"; c.fill();
        c.strokeStyle = `rgba(${hue},.9)`; c.lineWidth = 2; c.stroke();
        c.fillStyle = `rgba(${hue},.75)`;
        for (let s = 0; s < 4; s++) {
          const u0 = 0.14 + s * 0.2, u1 = u0 + 0.12, xa = lerp(a, b, u0), xb = lerp(a, b, u1);
          poly(c, [[xa, lerp(lerp(t0, t1, u0), lerp(f0, f1, u0), 0.25)], [xb, lerp(lerp(t0, t1, u1), lerp(f0, f1, u1), 0.25)], [xb, lerp(lerp(t0, t1, u1), lerp(f0, f1, u1), 0.33)], [xa, lerp(lerp(t0, t1, u0), lerp(f0, f1, u0), 0.33)]]); c.fill();
        }
        G.glows.push({ x: (a + b) / 2, y: lerp((t0 + t1) / 2, (f0 + f1) / 2, 0.29), r: Math.abs(a - b) * 1.1 + 12, col: hue, a: 0.16, fl: j === 1 && sgn < 0 });
      }
      c.strokeStyle = "rgba(6,4,10,.9)"; c.lineWidth = 1.2;
      for (let i = 0; i < 6; i++) {
        const t = 0.06 + i * 0.022;
        c.beginPath(); c.moveTo(xn, lerp(G.yCN, G.yFN, t)); c.quadraticCurveTo((xn + xf) / 2, lerp((G.yCN + yT) / 2, (G.yFN + yB) / 2, t + 0.05 + r() * 0.05), xf, lerp(yT, yB, t + r() * 0.04)); c.stroke();
      }
    }

    /* ceiling: a patchwork of market tarps, with a string of lanterns along each edge */
    poly(c, [[G.cx - G.hw, G.yCN], [G.cx + G.hw, G.yCN], [xR, yT], [xL, yT]]);
    g = c.createLinearGradient(0, G.yCN, 0, yT); g.addColorStop(0, "#161a2a"); g.addColorStop(1, "#232842"); c.fillStyle = g; c.fill();
    {
      const zs = [0, 0.3, 0.6, 0.9, ZMAX];
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
        const z0 = zs[j], z1 = zs[j + 1], s0 = sc(z0), s1 = sc(z1), u0 = -1 + i * 0.5, u1 = u0 + 0.5;
        poly(c, [[G.cx + u0 * G.hw * s0, ceilY(z0)], [G.cx + u1 * G.hw * s0, ceilY(z0)], [G.cx + u1 * G.hw * s1, ceilY(z1)], [G.cx + u0 * G.hw * s1, ceilY(z1)]]);
        c.fillStyle = ["rgba(40,70,130,.5)", "rgba(30,40,70,.5)", "rgba(30,90,80,.4)"][(i + j * 2) % 3]; c.fill();
        c.strokeStyle = "rgba(0,0,0,.45)"; c.lineWidth = 1.5; c.stroke();
      }
      for (const sgn of [-1, 1]) for (let i = 0; i < 9; i++) {
        const z = 0.08 + i * (ZMAX - 0.12) / 8, s = sc(z), x = G.cx + sgn * G.hw * s * 0.9, y = ceilY(z) + G.hw * s * 0.05, rr = Math.max(2, G.hw * s * 0.022);
        c.strokeStyle = "rgba(0,0,0,.6)"; c.lineWidth = 1; c.beginPath(); c.moveTo(x, ceilY(z)); c.lineTo(x, y); c.stroke();
        c.fillStyle = ["#ff5a3c", "#ffc93c", "#ff6fb5"][i % 3]; c.beginPath(); c.ellipse(x, y + rr, rr * 0.8, rr, 0, 0, TAU); c.fill();
        k.addLight(x, y + rr, rr * 0.7, i);
      }
    }

    /* floor: wet asphalt with worn lane paint and soft neon reflections */
    const floor = [[xL, yB], [xR, yB], [G.cx + G.hw, G.yFN], [G.cx - G.hw, G.yFN]];
    poly(c, floor); g = c.createLinearGradient(0, yB, 0, H); g.addColorStop(0, "#1d1c26"); g.addColorStop(1, "#33323e"); c.fillStyle = g; c.fill();
    c.save(); poly(c, floor); c.clip();
    for (let i = 0; i < 6; i++) {
      const x = xL + ww * (0.085 + i * 0.165);
      g = c.createLinearGradient(0, yB, 0, yB + wh * 0.45); g.addColorStop(0, `rgba(${i % 2 ? NEON[i % 5] : "255,230,160"},.16)`); g.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = g; c.fillRect(x - ww * 0.03, yB, ww * 0.06, wh * 0.45);
    }
    for (let i = 0; i < 180; i++) {
      const p = proj(r() * 2 - 1, r() * ZMAX), s = p.s * (2 + r() * 5);
      c.fillStyle = i % 2 ? "rgba(255,255,255,.035)" : "rgba(0,0,0,.14)"; c.fillRect(p.x, p.y, s, s * 0.4);
    }
    c.fillStyle = "rgba(242,194,48,.3)";
    for (const u of [-0.34, 0.34]) for (let z = 0.05; z < ZMAX - 0.12; z += 0.24) {
      const a = proj(u - 0.015, z), b = proj(u + 0.015, z), d = proj(u + 0.015, z + 0.12), e = proj(u - 0.015, z + 0.12);
      poly(c, [[a.x, a.y], [b.x, b.y], [d.x, d.y], [e.x, e.y]]); c.fill();
    }
    c.strokeStyle = "rgba(190,220,255,.1)"; c.lineWidth = 1;
    for (let i = 0; i < 14; i++) {
      const p = proj(r() * 2 - 1, r() * ZMAX), rx = G.hw * p.s * (0.03 + r() * 0.07);
      c.beginPath(); c.ellipse(p.x, p.y, rx, rx * k.squash(p.s), 0, 0, TAU); c.stroke();
    }
    g = c.createLinearGradient(0, yB, 0, yB + wh * 0.2); g.addColorStop(0, "rgba(0,0,0,.5)"); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(0, yB, k.W, wh * 0.2);
    c.restore();

    /* the leaking pipe: a rusty water main over the market, dripping from its coupling */
    {
      const z = k.DRIP.z, s = sc(z), pr = G.hw * 0.03 * s, cy0 = ceilY(z), y = cy0 + pr * 2.2, dx = proj(k.DRIP.x, z).x;
      for (const fx of [-0.8, -0.2, 0.4, 0.85]) { const x = G.cx + fx * G.hw * s; c.fillStyle = "#101018"; c.fillRect(x - pr * 0.12, cy0 - 2, pr * 0.24, y - cy0); }
      k.pipeH(c, G.cx - G.hw * s, G.cx + G.hw * s, y, pr, k.IRON);
      k.pipeH(c, dx - pr * 0.7, dx + pr * 0.7, y, pr * 1.35, k.RUST);
      G.dripX = dx; G.dripY = y + pr * 1.36; G.pr = pr;
    }
  },
});
