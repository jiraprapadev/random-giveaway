// โมจิหิมะ: ตัวละครที่วาดเองในเบราว์เซอร์ 8 สีตัว x 7 ของแต่ง = 56 แบบ
// ใช้ได้ทั้งใน overlay-monsters.html และหน้าแกลเลอรี monsters.html
(function () {
  const OL = "#4A3A5C";
  const BODIES = [
    {
      name: "หิมะ",
      hi: "#FFFFFF",
      mid: "#F7F9FF",
      lo: "#D6E0F3",
      limb: "#F3F6FD",
      cheek: "#FFB3C4",
    },
    {
      name: "สตรอว์เบอร์รี",
      hi: "#FFF1F5",
      mid: "#FFD3E0",
      lo: "#F2A2BB",
      limb: "#FFDCE6",
      cheek: "#FF8FAE",
    },
    {
      name: "ฟ้า",
      hi: "#F0F8FF",
      mid: "#CDE6FF",
      lo: "#93C2EE",
      limb: "#D8EBFF",
      cheek: "#FFB3C4",
    },
    {
      name: "มิ้นต์",
      hi: "#F0FFF9",
      mid: "#C6F3E2",
      lo: "#86D4B8",
      limb: "#D2F6E9",
      cheek: "#FFB3C4",
    },
    {
      name: "บัตเตอร์",
      hi: "#FFFCEB",
      mid: "#FFEDB0",
      lo: "#EECB6C",
      limb: "#FFF1C2",
      cheek: "#FFA9A0",
    },
    {
      name: "ม่วงลาเวนเดอร์",
      hi: "#F8F3FF",
      mid: "#E2D2FF",
      lo: "#B79DEA",
      limb: "#E8DCFF",
      cheek: "#FFADC9",
    },
    {
      name: "พีช",
      hi: "#FFF6F0",
      mid: "#FFD9C4",
      lo: "#F0AC88",
      limb: "#FFE2D2",
      cheek: "#FF9C9C",
    },
    {
      name: "โกโก้",
      hi: "#F7EDE4",
      mid: "#E0C3A6",
      lo: "#B68E6A",
      limb: "#E7CFB8",
      cheek: "#F79A9A",
    },
  ];
  const ACCS = [
    "santa",
    "reindeer",
    "scarf",
    "beanie",
    "elf",
    "earmuffs",
    "bow",
  ];
  const ACC_NAMES = {
    santa: "หมวกซานต้า",
    reindeer: "เขากวางเรนเดียร์",
    scarf: "ผ้าพันคอ",
    beanie: "หมวกไหมพรม",
    elf: "หมวกเอลฟ์",
    earmuffs: "ที่ปิดหู",
    bow: "โบว์ของขวัญ",
  };
  const KNIT = [
    "#5B8DEF",
    "#F2B33D",
    "#E2566E",
    "#3DBE7A",
    "#9B6BE0",
    "#FF8A5B",
    "#4CC3D9",
    "#E86FAE",
  ];
  const FRAMES = { walk: 12, idle: 16, cheer: 10 };
  const FRAME_MS = { walk: 70, idle: 90, cheer: 60 };
  // ต้นคริสต์มาสมีขา 8 แบบ ต่างกันที่สีลูกบอลและหิมะบนกิ่ง
  const TREES = [
    { name: "ลูกบอลแดงทอง", orn: ["#E23B4A", "#FFD66B"], snow: false },
    { name: "ลูกบอลฟ้าเงิน", orn: ["#5B8DEF", "#E6ECF5"], snow: false },
    { name: "ลูกบอลชมพู", orn: ["#FF6FA3", "#FFFFFF"], snow: false },
    { name: "ลูกบอลม่วงทอง", orn: ["#9B6BE0", "#FFD66B"], snow: false },
    {
      name: "สายรุ้ง + หิมะ",
      orn: ["#E23B4A", "#FFD66B", "#5B8DEF", "#FF6FA3"],
      snow: true,
    },
    { name: "ลูกกวาด + หิมะ", orn: ["#E23B4A", "#FFFFFF"], snow: true },
    { name: "สีทอง + หิมะ", orn: ["#F3B33D", "#FFE08A"], snow: true },
    { name: "มิ้นต์ชมพู + หิมะ", orn: ["#7EE0C3", "#FF8FB1"], snow: true },
  ];
  const MOCHI = BODIES.length * ACCS.length;
  const COUNT = MOCHI + TREES.length;

  function variant(i) {
    i = ((i % COUNT) + COUNT) % COUNT;
    if (i >= MOCHI) {
      const t = TREES[i - MOCHI];
      return {
        index: i,
        kind: "tree",
        tree: t,
        name: `ต้นคริสต์มาส ${t.name}`,
      };
    }
    const bi = i % BODIES.length,
      ai = Math.floor(i / BODIES.length);
    return {
      index: i,
      kind: "mochi",
      body: BODIES[bi],
      bi,
      acc: ACCS[ai],
      name: `${BODIES[bi].name} + ${ACC_NAMES[ACCS[ai]]}`,
    };
  }

  // ท่าทางกลางที่ใช้ร่วมกันทั้งโมจิและต้นไม้
  function pose(t, mode) {
    const s = Math.sin(2 * Math.PI * t);
    const p = {
      s,
      bob: 0,
      sq: 1,
      lf: 0,
      rf: 0,
      arm: 0,
      blink: false,
      open: false,
      jump: 0,
      tilt: 0,
    };
    if (mode === "walk")
      Object.assign(p, {
        bob: -Math.abs(s) * 3,
        sq: 1 + 0.05 * Math.cos(4 * Math.PI * t),
        lf: Math.max(0, s) * 6,
        rf: Math.max(0, -s) * 6,
        arm: s * 18,
        tilt: s * 4,
      });
    else if (mode === "idle")
      Object.assign(p, {
        sq: 1 + 0.04 * Math.sin(2 * Math.PI * t),
        arm: Math.sin(2 * Math.PI * t) * 6,
        blink: t > 0.55 && t < 0.66,
      });
    else
      Object.assign(p, {
        jump: -Math.sin(Math.PI * t) * 20,
        sq: t < 0.12 || t > 0.88 ? 0.9 : 1.07,
        arm: 125,
        open: true,
      });
    return p;
  }

  // ต้นคริสต์มาส
  function treeSvg(t, mode, v, px) {
    const T = v.tree,
      P = pose(t, mode),
      ground = 108;
    if (mode === "cheer") P.jump *= 0.55; // ต้นไม้สูงกว่าโมจิ กระโดดต่ำลงไม่ให้ดาวล้นภาพ
    const footY = (lift) => ground - 1 - lift + P.jump * 0.85;
    const LIFT = 9; // ยกตัวต้นขึ้นให้ขายาวขึ้น
    const by = P.bob + P.jump - LIFT;
    const sx = f(1 / Math.sqrt(P.sq)),
      sy = f(P.sq);
    const orn = (x, y, i) =>
      `<circle cx="${x}" cy="${y}" r="3.4" fill="${T.orn[i % T.orn.length]}" stroke="${OL}" stroke-width="1.6"/><circle cx="${x - 1}" cy="${y - 1.1}" r=".9" fill="#fff" opacity=".9"/>`;
    const ey = 79,
      my = 87;
    const eyes = P.blink
      ? `<path d="M50 ${ey} q4.5 4 9 0 M69 ${ey} q4.5 4 9 0" stroke="${OL}" stroke-width="3" fill="none" stroke-linecap="round"/>`
      : [54.5, 73.5]
          .map(
            (x) =>
              `<ellipse cx="${x}" cy="${ey}" rx="4.2" ry="5.2" fill="${OL}"/><circle cx="${x + 1.5}" cy="${ey - 2}" r="1.7" fill="#fff"/><circle cx="${x - 1.2}" cy="${ey + 2.1}" r=".85" fill="#fff"/>`,
          )
          .join("");
    const mouth = P.open
      ? `<path d="M57.5 ${my - 1} q6.5 11 13 0 z" fill="#E2566E" stroke="${OL}" stroke-width="2.4" stroke-linejoin="round"/>`
      : `<path d="M58 ${my - 1} q3 4 6 0 q3 4 6 0" stroke="${OL}" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
    const branch = (side) => {
      const x = side < 0 ? 31 : 97,
        rot = side < 0 ? 15 - P.arm * 0.8 : -15 + P.arm * 0.8;
      const d =
        side < 0 ? "M0 0 L-11 -3 M-6 -1.5 L-9 -8" : "M0 0 L11 -3 M6 -1.5 L9 -8";
      return `<g transform="translate(${x} 84) rotate(${f(rot)})"><path d="${d}" stroke="${OL}" stroke-width="7" stroke-linecap="round" fill="none"/><path d="${d}" stroke="#8B5A3C" stroke-width="3.6" stroke-linecap="round" fill="none"/></g>`;
    };
    const snow = T.snow
      ? `<g fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round">
      <path d="M27 93.5 Q34 98.5 44 94 Q54 99.5 64 95 Q74 99.5 84 94 Q94 98.5 101 93.5"/>
      <path d="M35 68.5 Q41 72.5 50 69 Q57 73.5 64 70 Q71 73.5 78 69 Q87 72.5 93 68.5"/>
      <path d="M43 44.5 Q47 47.5 54 45 Q59 48.5 64 46 Q69 48.5 74 45 Q81 47.5 85 44.5"/></g>
      <path d="M60.5 17.5 Q64 12.5 67.5 17.5 Q66 21 64 20 Q62 21 60.5 17.5 Z" fill="#fff" stroke="${OL}" stroke-width="1.8" stroke-linejoin="round"/>`
      : "";
    const star = `<g transform="translate(64 ${f(10 + (mode === "walk" ? -Math.abs(P.s) * 1.5 : 0))}) rotate(${mode === "cheer" ? f(t * 72) : f(P.s * 6)})">
      <path d="M0 -10 L2.9 -3.6 L9.5 -3.1 L4.5 1.4 L5.9 8 L0 4.6 L-5.9 8 L-4.5 1.4 L-9.5 -3.1 L-2.9 -3.6 Z" fill="#FFD66B" stroke="${OL}" stroke-width="2.4" stroke-linejoin="round"/>
      <circle cx="-2" cy="-3" r="1.4" fill="#fff" opacity=".9"/></g>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-10 -20 148 148" width="${px}" height="${px}">
<defs><linearGradient id="leaf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5FD39A"/><stop offset="1" stop-color="#239361"/></linearGradient></defs>
<ellipse cx="64" cy="114" rx="${f(24 * (1 - Math.min(1, Math.abs(P.jump) / 40) * 0.4))}" ry="4" fill="#000" opacity=".2"/>
<g transform="rotate(${f(P.tilt)} 64 108)">
  ${[
    [55, P.lf],
    [73, P.rf],
  ]
    .map(
      ([
        x,
        l,
      ]) => `<path d="M${x} ${f(94 + by)} L${x} ${f(footY(l) - 3)}" stroke="${OL}" stroke-width="8" stroke-linecap="round"/><path d="M${x} ${f(94 + by)} L${x} ${f(footY(l) - 3)}" stroke="#8B5A3C" stroke-width="4.4" stroke-linecap="round"/>
    <ellipse cx="${x + 1.5}" cy="${f(footY(l))}" rx="7" ry="4.6" fill="#E23B4A" stroke="${OL}" stroke-width="2.8"/><path d="M${x - 4} ${f(footY(l) - 3)} h10" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>`,
    )
    .join("")}
  <g transform="translate(0 ${f(by)}) translate(64 96) scale(${sx} ${sy}) translate(-64 -96)">
    ${branch(-1)}${branch(1)}
    <path d="M24 95 Q34 101 44 96 Q54 102 64 97 Q74 102 84 96 Q94 101 104 95 L72 52 Q64 46 56 52 Z" fill="url(#leaf)" stroke="${OL}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M32 70 Q41 75 50 71 Q57 76 64 72 Q71 76 78 71 Q87 75 96 70 L70 34 Q64 29 58 34 Z" fill="url(#leaf)" stroke="${OL}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M40 46 Q47 50 54 47 Q59 51 64 48 Q69 51 74 47 Q81 50 88 46 L68 16 Q64 12 60 16 Z" fill="url(#leaf)" stroke="${OL}" stroke-width="3" stroke-linejoin="round"/>
    ${snow}
    <path d="M40 64 Q64 54 88 63" stroke="#FFD66B" stroke-width="2.2" fill="none" stroke-dasharray="1 5" stroke-linecap="round"/>
    ${orn(44, 67, 0)}${orn(84, 66, 1)}${orn(64, 60, 2)}${orn(52, 43, 1)}${orn(76, 42, 0)}${orn(33, 92, 1)}${orn(95, 92, 2)}
    <ellipse cx="47" cy="85" rx="4.6" ry="2.8" fill="#FF9FB6" opacity=".9"/><ellipse cx="81" cy="85" rx="4.6" ry="2.8" fill="#FF9FB6" opacity=".9"/>
    ${eyes}${mouth}${star}
  </g>
</g>
</svg>`;
  }

  const f = (n) => Math.round(n * 100) / 100;
  // ของแต่งบนหัว วาดในพิกัดที่ (0,0) = กลางบนหัว
  function topAcc(acc, ctx) {
    const { pom, rx, ry, bi } = ctx;
    switch (acc) {
      case "santa":
        return `<g transform="rotate(-6)">
        <path d="M-23 -2 C-21 -27 8 -37 23 -29 C31 -25 ${f(33 + pom * 0.3)} -17 ${f(37 + pom)} -8 L27 -5 C24 -13 19 -17 13 -17 C2 -15 -12 -8 -17 -2 Z" fill="url(#hat)" stroke="${OL}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M-4 -25 C2 -29 10 -30 15 -28" stroke="#fff" stroke-opacity=".4" stroke-width="2.6" fill="none" stroke-linecap="round"/>
        <circle cx="${f(37 + pom)}" cy="-5" r="6" fill="#fff" stroke="${OL}" stroke-width="3"/>
        <rect x="-27" y="-6" width="54" height="12" rx="6" fill="#fff" stroke="${OL}" stroke-width="3"/>
        <ellipse cx="-17" cy="-6" rx="4.6" ry="2.4" fill="#3DBE7A" stroke="${OL}" stroke-width="1.5" transform="rotate(-30 -17 -6)"/>
        <ellipse cx="-10.5" cy="-7" rx="4.6" ry="2.4" fill="#3DBE7A" stroke="${OL}" stroke-width="1.5" transform="rotate(25 -10.5 -7)"/>
        <circle cx="-13.8" cy="-4.4" r="2.4" fill="#E23B4A" stroke="${OL}" stroke-width="1.3"/></g>`;
      case "elf":
        return `<g transform="rotate(5)">
        <path d="M-22 -1 C-18 -18 -6 -38 8 -44 C18 -48 28 -42 ${f(27 + pom)} -31 C${f(22 + pom * 0.6)} -37 14 -38 9 -33 C3 -26 8 -12 20 -1 Z" fill="url(#elf)" stroke="${OL}" stroke-width="3" stroke-linejoin="round"/>
        <circle cx="${f(27 + pom)}" cy="-29" r="4.4" fill="#FFD66B" stroke="${OL}" stroke-width="2.4"/>
        <path d="M-25 -5 L-19 3 L-13 -5 L-7 3 L-1 -5 L5 3 L11 -5 L17 3 L23 -5 L25 4 L-25 4 Z" fill="#E23B4A" stroke="${OL}" stroke-width="2.6" stroke-linejoin="round"/></g>`;
      case "beanie": {
        const k = KNIT[bi % KNIT.length];
        return `<g transform="rotate(-4)">
        <path d="M-25 3 C-25 -29 25 -29 25 3 Z" fill="${k}" stroke="${OL}" stroke-width="3"/>
        <path d="M-12 -2 L-12 -18 M0 -2 L0 -22 M12 -2 L12 -18" stroke="#fff" stroke-opacity=".35" stroke-width="3" stroke-linecap="round"/>
        <rect x="-27" y="-5" width="54" height="12" rx="6" fill="#fff" stroke="${OL}" stroke-width="3"/>
        <path d="M-20 -1 v4 M-12 -1 v4 M-4 -1 v4 M4 -1 v4 M12 -1 v4 M20 -1 v4" stroke="${k}" stroke-width="2.4" stroke-linecap="round"/>
        <circle cx="${f(pom * 0.5)}" cy="-25" r="7.5" fill="#fff" stroke="${OL}" stroke-width="3"/></g>`;
      }
      case "bow":
        return `<g transform="translate(10 -2) rotate(${f(8 + pom * 0.6)})">
        <path d="M2 2 L-5 14 M2 2 L9 14" stroke="${OL}" stroke-width="7" stroke-linecap="round"/>
        <path d="M2 2 L-5 14 M2 2 L9 14" stroke="#E23B4A" stroke-width="4" stroke-linecap="round"/>
        <ellipse cx="-8" cy="-5" rx="10" ry="6.5" fill="#E23B4A" stroke="${OL}" stroke-width="3" transform="rotate(-22 -8 -5)"/>
        <ellipse cx="12" cy="-5" rx="10" ry="6.5" fill="#E23B4A" stroke="${OL}" stroke-width="3" transform="rotate(22 12 -5)"/>
        <circle cx="2" cy="-2" r="5" fill="#FFD66B" stroke="${OL}" stroke-width="2.6"/></g>`;
      case "earmuffs": {
        const x = f(rx - 2),
          y = f(ry * 0.78);
        return `
        <path d="M${-x} ${y} C${-x} -14 ${x} -14 ${x} ${y}" stroke="${OL}" stroke-width="7.5" fill="none" stroke-linecap="round"/>
        <path d="M${-x} ${y} C${-x} -14 ${x} -14 ${x} ${y}" stroke="#FF8FB1" stroke-width="4" fill="none" stroke-linecap="round"/>
        <circle cx="${-x}" cy="${y}" r="9" fill="#fff" stroke="${OL}" stroke-width="3"/><circle cx="${-x}" cy="${y}" r="4.5" fill="#FFB3C9"/>
        <circle cx="${x}" cy="${y}" r="9" fill="#fff" stroke="${OL}" stroke-width="3"/><circle cx="${x}" cy="${y}" r="4.5" fill="#FFB3C9"/>`;
      }
      default:
        return "";
    }
  }
  // เขากวาง วาดหลังตัวให้โคนจมอยู่ในหัว
  function antlers() {
    const one = `M-12 6 C-14 -6 -18 -14 -24 -24 M-19 -14 C-26 -13 -30 -17 -33 -22 M-16 -7 C-12 -13 -12 -19 -9 -24`;
    const pair = (
      stroke,
      w,
    ) => `<path d="${one}" stroke="${stroke}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="${one}" stroke="${stroke}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round" transform="scale(-1 1)"/>`;
    return pair(OL, 8) + pair("#B9825A", 4.6);
  }
  function scarf(cy, ry, rx, s) {
    const y = cy + ry * 0.5,
      x1 = 64 - rx * 0.9,
      x2 = 64 + rx * 0.9;
    return `<path d="M${f(x1)} ${f(y - 4)} Q64 ${f(y + 7)} ${f(x2)} ${f(y - 4)} L${f(x2)} ${f(y + 5)} Q64 ${f(y + 16)} ${f(x1)} ${f(y + 5)} Z" fill="#E23B4A" stroke="${OL}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M${f(x1 + 9)} ${f(y + 1)} l0 8 M${f(64 - 4)} ${f(y + 4)} l0 8 M${f(x2 - 13)} ${f(y + 1)} l0 8" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".85"/>
      <g transform="rotate(${f(-8 + s * 10)} ${f(64 + rx * 0.45)} ${f(y + 6)})">
        <rect x="${f(64 + rx * 0.45 - 5)}" y="${f(y + 4)}" width="10" height="17" rx="3" fill="#E23B4A" stroke="${OL}" stroke-width="3"/>
        <path d="M${f(64 + rx * 0.45 - 3)} ${f(y + 21)} v3 M${f(64 + rx * 0.45)} ${f(y + 21)} v3 M${f(64 + rx * 0.45 + 3)} ${f(y + 21)} v3" stroke="${OL}" stroke-width="2" stroke-linecap="round"/>
        <rect x="${f(64 + rx * 0.45 - 5)}" y="${f(y + 12)}" width="10" height="4" fill="#3DBE7A"/></g>`;
  }

  // หนึ่งเฟรม: t = 0..1 ในหนึ่งรอบ, mode = walk | idle | cheer
  function svg(t, mode, v, px = 192) {
    if (v.kind === "tree") return treeSvg(t, mode, v, px);
    const B = v.body,
      acc = v.acc;
    const s = Math.sin(2 * Math.PI * t);
    let bob = 0,
      sq = 1,
      lf = 0,
      rf = 0,
      arm = 0,
      blink = false,
      open = false,
      jump = 0,
      tilt = 0;
    if (mode === "walk") {
      bob = -Math.abs(s) * 3;
      sq = 1 + 0.05 * Math.cos(4 * Math.PI * t);
      lf = Math.max(0, s) * 6;
      rf = Math.max(0, -s) * 6;
      arm = s * 18;
      tilt = s * 4;
    } else if (mode === "idle") {
      sq = 1 + 0.04 * Math.sin(2 * Math.PI * t);
      arm = Math.sin(2 * Math.PI * t) * 6;
      blink = t > 0.55 && t < 0.66;
    } else {
      jump = -Math.sin(Math.PI * t) * 20;
      sq = t < 0.12 || t > 0.88 ? 0.9 : 1.07;
      arm = 125;
      open = true;
    }
    const rx = 33 / Math.sqrt(sq),
      ry = 29 * sq,
      ground = 108;
    const cy = ground - ry + bob + jump;
    const pom =
      mode === "walk"
        ? -s * 8
        : mode === "idle"
          ? Math.sin(2 * Math.PI * t) * 3
          : -10;
    const sh = 1 - Math.min(1, Math.abs(jump) / 40) * 0.4;
    const ey = cy + 2,
      my = cy + 10,
      band = cy - ry + 7;
    const footY = (lift) => ground - 1 - lift + jump * 0.85;
    const eyes = blink
      ? `<path d="M49 ${f(ey)} q4.5 4 9 0 M70 ${f(ey)} q4.5 4 9 0" stroke="${OL}" stroke-width="3" fill="none" stroke-linecap="round"/>`
      : [53.5, 74.5]
          .map(
            (x) =>
              `<ellipse cx="${x}" cy="${f(ey)}" rx="4.4" ry="5.4" fill="${OL}"/><circle cx="${x + 1.6}" cy="${f(ey - 2)}" r="1.8" fill="#fff"/><circle cx="${x - 1.3}" cy="${f(ey + 2.2)}" r=".9" fill="#fff"/>`,
          )
          .join("");
    const mouth = open
      ? `<path d="M57.5 ${f(my - 1)} q6.5 11 13 0 z" fill="#E2566E" stroke="${OL}" stroke-width="2.4" stroke-linejoin="round"/><ellipse cx="64" cy="${f(my + 3.6)}" rx="3.2" ry="1.8" fill="#FF9FB0"/>`
      : `<path d="M58 ${f(my - 1)} q3 4 6 0 q3 4 6 0" stroke="${OL}" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
    const armEl = (side) => {
      const x = side < 0 ? 64 - rx + 1 : 64 + rx - 1,
        ax = side < 0 ? 64 - rx + 4 : 64 + rx - 4;
      const rot = side < 0 ? 25 + arm : -25 - arm;
      return `<ellipse cx="${f(x)}" cy="${f(cy + 7)}" rx="6" ry="8.5" fill="${B.limb}" stroke="${OL}" stroke-width="3" transform="rotate(${f(rot)} ${f(ax)} ${f(cy + 1)})"/>`;
    };
    const ctx = { pom, rx, ry, bi: v.bi };
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-10 -20 148 148" width="${px}" height="${px}">
<defs>
  <radialGradient id="body" cx="38%" cy="30%" r="80%"><stop offset="0" stop-color="${B.hi}"/><stop offset=".6" stop-color="${B.mid}"/><stop offset="1" stop-color="${B.lo}"/></radialGradient>
  <linearGradient id="hat" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF6272"/><stop offset="1" stop-color="#D52F47"/></linearGradient>
  <linearGradient id="elf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#52D18E"/><stop offset="1" stop-color="#2A9A5E"/></linearGradient>
</defs>
<ellipse cx="64" cy="114" rx="${f(25 * sh)}" ry="${f(4.2 * sh)}" fill="#000" opacity=".2"/>
<g transform="rotate(${f(tilt)} 64 108)">
  <ellipse cx="52" cy="${f(footY(lf))}" rx="7.5" ry="5.2" fill="${B.limb}" stroke="${OL}" stroke-width="3"/>
  <ellipse cx="76" cy="${f(footY(rf))}" rx="7.5" ry="5.2" fill="${B.limb}" stroke="${OL}" stroke-width="3"/>
  ${acc === "reindeer" ? `<g transform="translate(64 ${f(band + 2)})">${antlers()}</g>` : ""}
  <ellipse cx="64" cy="${f(cy)}" rx="${f(rx)}" ry="${f(ry)}" fill="url(#body)" stroke="${OL}" stroke-width="3.2"/>
  ${acc === "scarf" ? scarf(cy, ry, rx, s) : ""}
  ${armEl(-1)}${armEl(1)}
  <ellipse cx="${f(64 + rx * 0.5)}" cy="${f(cy - ry * 0.18)}" rx="4" ry="2.4" fill="#fff" opacity=".9" transform="rotate(30 ${f(64 + rx * 0.5)} ${f(cy - ry * 0.18)})"/>
  <ellipse cx="45.5" cy="${f(cy + 8)}" rx="5" ry="3" fill="${B.cheek}" opacity=".9"/>
  <ellipse cx="82.5" cy="${f(cy + 8)}" rx="5" ry="3" fill="${B.cheek}" opacity=".9"/>
  ${eyes}${mouth}
  ${acc === "reindeer" ? `<circle cx="64" cy="${f(ey + 5.5)}" r="3.4" fill="#E23B4A" stroke="${OL}" stroke-width="1.8"/><circle cx="63" cy="${f(ey + 4.5)}" r="1" fill="#fff"/>` : ""}
  <g transform="translate(64 ${f(band)})">${topAcc(acc, ctx)}</g>
</g>
</svg>`;
  }

  // สร้าง sprite sheet ของท่าหนึ่ง (แคชไว้ ใช้ซ้ำได้)
  const cache = new Map();
  const idle = () =>
    new Promise((r) =>
      window.requestIdleCallback
        ? requestIdleCallback(() => r(), { timeout: 60 })
        : setTimeout(r, 0),
    );
  // เตรียมท่ายืนและท่าเดินของทุกแบบไว้ล่วงหน้า (ทำตอนเปิด overlay ก่อนเริ่ม LIVE)
  async function preloadAll(px, onProgress) {
    const total = COUNT * 2;
    let done = 0;
    for (let i = 0; i < COUNT; i++)
      for (const m of ["idle", "walk"]) {
        await sheetCanvas(i, m, px);
        onProgress && onProgress(++done, total);
      }
  }
  function loadImg(src) {
    return new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = rej;
      im.src = src;
    });
  }
  const urlCache = new Map();
  function sheet(index, mode, px = 192) {
    const key = `${index}:${mode}:${px}`;
    if (!urlCache.has(key))
      urlCache.set(
        key,
        sheetCanvas(index, mode, px).then(
          (cv) =>
            new Promise((r) =>
              cv.toBlob((b) => r(URL.createObjectURL(b)), "image/png"),
            ),
        ),
      );
    return urlCache.get(key);
  }
  // sprite sheet เป็น canvas ใช้วาดตรง ๆ ใน overlay (เร็วที่สุด)
  function sheetCanvas(index, mode, px = 192) {
    const key = `${index}:${mode}:${px}`;
    if (!cache.has(key)) {
      cache.set(
        key,
        (async () => {
          const v = variant(index),
            n = FRAMES[mode];
          const cv = document.createElement("canvas");
          cv.width = px * n;
          cv.height = px;
          const g = cv.getContext("2d");
          // วาดทีละเฟรม แล้วพักให้เบราว์เซอร์ได้วาดภาพเคลื่อนไหวก่อน จะได้ไม่กระตุก
          for (let i = 0; i < n; i++) {
            const im = await loadImg(
              "data:image/svg+xml;charset=utf-8," +
                encodeURIComponent(svg(i / n, mode, v, px)),
            );
            await idle();
            g.drawImage(im, i * px, 0, px, px);
          }
          return cv;
        })(),
      );
    }
    return cache.get(key);
  }

  window.Monsters = {
    COUNT,
    MOCHI,
    FRAMES,
    FRAME_MS,
    BODIES,
    ACCS,
    ACC_NAMES,
    TREES,
    variant,
    svg,
    sheet,
    sheetCanvas,
    preloadAll,
  };
})();
