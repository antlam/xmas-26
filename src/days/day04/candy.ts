export const CANDIES = ['gumdrop', 'peppermint', 'star', 'heart', 'cane'] as const;
export type Candy = (typeof CANDIES)[number];

/** Candy stamps, drawn in the folk palette, centred on (x, y). */
export function drawCandy(g: CanvasRenderingContext2D, k: Candy, x: number, y: number, rot: number, scale = 1) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.scale(scale, scale);
  g.lineJoin = 'round';
  g.shadowColor = 'rgba(60,30,10,0.35)';
  g.shadowOffsetY = 3;
  g.shadowBlur = 3;
  if (k === 'gumdrop') {
    g.fillStyle = '#8fc27c';
    g.beginPath();
    g.moveTo(-18, 14);
    g.bezierCurveTo(-20, -22, 20, -22, 18, 14);
    g.closePath();
    g.fill();
    g.shadowColor = 'transparent';
    g.fillStyle = 'rgba(255,255,255,0.8)';
    for (const [a, b] of [[-8, -4], [4, -10], [8, 2], [-2, 6], [-10, 8]]) g.fillRect(a, b, 2.5, 2.5);
  } else if (k === 'peppermint') {
    g.fillStyle = '#fffaf0';
    g.beginPath();
    g.arc(0, 0, 18, 0, Math.PI * 2);
    g.fill();
    g.shadowColor = 'transparent';
    g.fillStyle = '#d9473a';
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, 16, (i * Math.PI) / 3, (i * Math.PI) / 3 + Math.PI / 6);
      g.closePath();
      g.fill();
    }
  } else if (k === 'star') {
    g.fillStyle = '#f5d27a';
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 8 : 16;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
    // a thick round-joined outline in the same colour rounds off the points
    g.strokeStyle = '#f5d27a';
    g.lineWidth = 6;
    g.stroke();
    // shine
    g.shadowColor = 'transparent';
    g.fillStyle = 'rgba(255,255,255,0.65)';
    g.beginPath();
    g.ellipse(-4, -6, 3.2, 2, -0.6, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.4)';
    g.beginPath();
    g.arc(4, 3, 1.6, 0, Math.PI * 2);
    g.fill();
  } else if (k === 'heart') {
    g.fillStyle = '#9b5fd6';
    g.beginPath();
    g.moveTo(0, 16);
    g.bezierCurveTo(-26, -2, -12, -22, 0, -8);
    g.bezierCurveTo(12, -22, 26, -2, 0, 16);
    g.fill();
    g.shadowColor = 'transparent';
    g.fillStyle = 'rgba(255,255,255,0.6)';
    g.beginPath();
    g.arc(-8, -6, 3, 0, Math.PI * 2);
    g.fill();
  } else {
    // candy cane
    g.lineCap = 'round';
    g.lineWidth = 9;
    g.strokeStyle = '#fffaf0';
    g.beginPath();
    g.moveTo(4, 20);
    g.lineTo(4, -8);
    g.arc(-4, -8, 8, 0, Math.PI, true);
    g.stroke();
    g.shadowColor = 'transparent';
    // red stripes with flat ends, so white shows between them
    g.lineCap = 'butt';
    g.strokeStyle = '#d9473a';
    g.lineWidth = 9;
    g.setLineDash([5, 5]);
    g.stroke();
    g.setLineDash([]);
  }
  g.restore();
}
