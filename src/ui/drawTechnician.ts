import { COLORS } from '../data/colors';

export type TechnicianPose = 'idle' | 'run' | 'cast';

/**
 * Procedural placeholder technician — original art inspired by the design brief,
 * drawn with Phaser primitives (not copied sprites).
 */
export function drawTechnician(
  g: Phaser.GameObjects.Graphics,
  cx: number,
  cy: number,
  scale: number,
  pose: TechnicianPose,
  t = 0,
): void {
  g.clear();
  const s = scale;

  // Cloak body
  g.fillStyle(Phaser.Display.Color.HexStringToColor(COLORS.navyMid).color, 1);
  g.lineStyle(Math.max(1, s * 0.08), Phaser.Display.Color.HexStringToColor(COLORS.teal).color, 1);

  const lean = pose === 'run' ? 0.15 : pose === 'cast' ? -0.05 : 0;
  const bob = pose === 'idle' ? Math.sin(t * 3) * s * 0.02 : 0;

  // Boots
  g.fillStyle(Phaser.Display.Color.HexStringToColor(COLORS.leather).color, 1);
  g.fillRect(cx - s * 0.18 + lean * s, cy + s * 0.28 + bob, s * 0.14, s * 0.1);
  g.fillRect(cx + s * 0.02 + lean * s, cy + s * 0.28 + bob, s * 0.14, s * 0.1);

  // Legs / tunic
  g.fillStyle(Phaser.Display.Color.HexStringToColor(COLORS.brown).color, 1);
  g.fillRect(cx - s * 0.16 + lean * s, cy + s * 0.05 + bob, s * 0.32, s * 0.28);

  // Cloak
  g.fillStyle(Phaser.Display.Color.HexStringToColor(COLORS.navyMid).color, 1);
  g.fillTriangle(
    cx + lean * s,
    cy - s * 0.35 + bob,
    cx - s * 0.35 + lean * s - (pose === 'run' ? s * 0.15 : 0),
    cy + s * 0.25 + bob,
    cx + s * 0.3 + lean * s,
    cy + s * 0.25 + bob,
  );

  // Teal trim
  g.lineStyle(Math.max(1, s * 0.06), Phaser.Display.Color.HexStringToColor(COLORS.teal).color, 1);
  g.strokeTriangle(
    cx + lean * s,
    cy - s * 0.35 + bob,
    cx - s * 0.35 + lean * s - (pose === 'run' ? s * 0.15 : 0),
    cy + s * 0.25 + bob,
    cx + s * 0.3 + lean * s,
    cy + s * 0.25 + bob,
  );

  // Tool belt
  g.fillStyle(Phaser.Display.Color.HexStringToColor(COLORS.brass).color, 1);
  g.fillRect(cx - s * 0.18 + lean * s, cy + s * 0.08 + bob, s * 0.36, s * 0.06);

  // Hood / head
  g.fillStyle(Phaser.Display.Color.HexStringToColor(COLORS.navyLight).color, 1);
  g.fillCircle(cx + lean * s, cy - s * 0.28 + bob, s * 0.16);
  g.fillStyle(Phaser.Display.Color.HexStringToColor(COLORS.skin).color, 1);
  g.fillCircle(cx + lean * s * 0.5, cy - s * 0.26 + bob, s * 0.1);
  // Eyes
  g.fillStyle(Phaser.Display.Color.HexStringToColor(COLORS.teal).color, 1);
  g.fillCircle(cx + s * 0.02 + lean * s, cy - s * 0.28 + bob, s * 0.025);

  // Staff
  const staffX = pose === 'cast' ? cx + s * 0.35 : cx + s * 0.28 + lean * s;
  const staffTop = cy - s * 0.45 + bob;
  const staffBot = cy + s * 0.35 + bob;
  g.lineStyle(Math.max(1, s * 0.07), Phaser.Display.Color.HexStringToColor(COLORS.brown).color, 1);
  if (pose === 'run') {
    g.lineBetween(staffX, staffTop + s * 0.1, staffX - s * 0.2, staffBot);
  } else {
    g.lineBetween(staffX, staffTop, staffX, staffBot);
  }
  // Crystal
  g.fillStyle(Phaser.Display.Color.HexStringToColor(COLORS.teal).color, 1);
  g.fillTriangle(
    staffX,
    staffTop - s * 0.08,
    staffX - s * 0.08,
    staffTop + s * 0.06,
    staffX + s * 0.08,
    staffTop + s * 0.06,
  );

  // Cast rings
  if (pose === 'cast') {
    g.lineStyle(
      Math.max(1, s * 0.04),
      Phaser.Display.Color.HexStringToColor(COLORS.teal).color,
      0.8,
    );
    g.strokeCircle(cx + s * 0.45, cy - s * 0.05 + bob, s * 0.12 + Math.sin(t * 8) * s * 0.02);
    g.strokeCircle(cx + s * 0.55, cy - s * 0.05 + bob, s * 0.2);
  }
}
