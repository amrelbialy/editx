interface Point {
  x: number;
  y: number;
}

export interface PathCommand {
  verb: "M" | "L" | "C" | "Z";
  points: Point[];
}

const numberToken = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;

export function readPathCommands(data: string): PathCommand[] | undefined {
  const d = data.trim();
  if (!d || d.length > 64 * 1024) return;
  const commands = d.match(/[MLCZ][^MLCZ]*/g);
  if (!commands || commands.length > 1024 || commands.join("") !== d) return;
  const result: PathCommand[] = [];
  let open = false;
  for (const command of commands) {
    const verb = command[0];
    if (verb !== "M" && verb !== "L" && verb !== "C" && verb !== "Z") return;
    if (verb === "M" ? open : !open) return;
    const tokens = command
      .slice(1)
      .trim()
      .split(/[\s,]+/)
      .filter(Boolean);
    const count = verb === "Z" ? 0 : verb === "C" ? 6 : 2;
    if (tokens.length !== count || !tokens.every((value) => numberToken.test(value))) return;
    const values = tokens.map(Number);
    if (!values.every(Number.isFinite)) return;
    const points: Point[] = [];
    for (let i = 0; i < values.length; i += 2) points.push({ x: values[i], y: values[i + 1] });
    result.push({ verb, points });
    open = verb !== "Z";
  }
  if (!open) return result;
}

export function writePathCommands(commands: PathCommand[]): string {
  return commands
    .map(
      ({ verb, points }) =>
        `${verb}${points
          .flatMap(({ x, y }) => [x, y])
          .map((value) => Number(value.toFixed(6)))
          .join(" ")}`,
    )
    .join(" ");
}

export function pathInViewport(
  d: string,
  [left, top, width, height]: number[],
): string | undefined {
  const commands = readPathCommands(d);
  if (!commands) return;
  for (const { points } of commands) {
    for (const point of points) {
      point.x -= left;
      point.y -= top;
      // Canva rounds some control points just outside the SVG viewport.
      if (point.x < -0.1 || point.x > width + 0.1 || point.y < -0.1 || point.y > height + 0.1)
        return;
    }
  }
  return writePathCommands(commands);
}
