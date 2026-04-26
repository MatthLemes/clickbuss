export const drawPixelSprite = (
  ctx: CanvasRenderingContext2D,
  pixelData: string[][],
  colors: Record<string, string>,
  x: number,
  y: number,
  pixelSize: number
) => {
  pixelData.forEach((row, rowIndex) => {
    row.forEach((pixel, colIndex) => {
      if (pixel !== ' ' && colors[pixel]) {
        ctx.fillStyle = colors[pixel];
        ctx.fillRect(x + colIndex * pixelSize, y + rowIndex * pixelSize, pixelSize, pixelSize);
      }
    });
  });
};

// Character Layouts (12x16 pixels approx)
export const FAN_PIXELS = [
  "   XXXX   ", // Head
  "  X    X  ",
  "  X O O X ",
  "  X  V  X ",
  "   XXXX   ",
  "    XX    ", // Neck
  " XXXXXXXX ", // Shoulders
  " X      X ", // Arms (Waving up)
  " X  XX  X ", // Torso
  " X  XX  X ",
  "    XX    ",
  "   XX XX  ", // Legs
  "   XX XX  ",
  "   XX XX  ",
];

// Simplified for now, will refine in the actual draw calls
export const BUS_PIXELS = [
  "  XXXXXXXXXX  ",
  " XXXXXXXXXXXX ",
  "XXXXXXXXXXXXXX",
  "X  X  X  X   X",
  "XXXXXXXXXXXXXX",
  " X  X    X  X ",
];
