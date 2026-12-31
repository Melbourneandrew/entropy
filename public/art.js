// A deterministic two-ink print. Each contour is sampled from a common
// profile so neighboring lines can fold together without breaking the ridge.
export function print(canvas, id) {
  let state = parseInt(id.slice(-8), 16);
  const rand = () =>
    (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
  const c = canvas.getContext("2d"),
    w = canvas.width,
    h = canvas.height;
  const [ink, sky] = [
    ["#0a207e", "#2156ff"],
    ["#08185a", "#3450ee"],
    ["#0c4239", "#138472"],
    ["#55141e", "#ef5028"],
    ["#351671", "#7951ed"],
  ][parseInt(id[0], 16) % 5];
  const paper = "#fff1cb";
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);
  const x = 350 + rand() * 500,
    y = 435 + rand() * 160,
    r = 180 + rand() * 108;
  function circle(x, y, r) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  c.fillStyle = paper;
  for (let i = 0; i < 170; i++)
    circle(rand() * w, rand() * h * 0.59, rand() * 2.3);
  for (let i = 0; i < 7; i++) {
    const a = rand() * w,
      b = rand() * 640,
      d = 9 + rand() * 23;
    c.beginPath();
    c.moveTo(a, b - d);
    for (let j = 0; j < 4; j++) {
      let t = (j * Math.PI) / 2;
      c.quadraticCurveTo(a, b, a + Math.cos(t) * d, b + Math.sin(t) * d);
    }
    c.fill();
  }
  circle(x, y, r);
  c.save();
  c.clip();
  c.fillStyle = sky;
  for (let i = 0; i < 19; i++)
    c.fillRect(x - r, y + (i * r) / 19, r * 2, i * 0.51);
  c.restore();
  for (let layer = 0; layer < 4; layer++) {
    const offset = rand() * 6,
      angle = rand() * 6,
      period = 170 + rand() * 110;
    const ridge = (u, t) =>
      635 +
      layer * 161 +
      t * 11 +
      (105 * Math.sin(u / period + offset + t * 0.021) +
        48 * Math.cos(u / 106 + angle - t * 0.018) +
        18 * Math.sin(u / 52 + offset + t * 0.017));
    function trace(t) {
      c.beginPath();
      for (let u = 0; u <= w; u += 3) c.lineTo(u, ridge(u, t));
    }
    trace(0);
    c.lineTo(w, h);
    c.lineTo(0, h);
    c.closePath();
    c.fillStyle = layer % 2 ? ink : paper;
    c.fill();
    c.strokeStyle = layer % 2 ? paper : sky;
    for (let i = 1; i < 48; i++) {
      trace(i);
      c.lineWidth =
        layer % 2 ? Math.max(1, 4 - i * 0.085) : Math.min(10, 1 + i * 0.36);
      c.stroke();
    }
  }
  const img = c.getImageData(0, 0, w, h),
    v = img.data;
  for (let i = 0; i < v.length; i += 4) {
    const grit = (rand() - 0.5) * 54 + (rand() < 0.038 ? rand() * 125 : 0);
    for (let j = 0; j < 3; j++) v[i + j] += grit;
  }
  c.putImageData(img, 0, 0);
}
