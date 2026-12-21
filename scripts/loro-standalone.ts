import type { BunPlugin } from "bun";
import { dirname, join } from "node:path";

const helpers = [0, 1, 2, 3, 4].map(
  (index) => `./snippets/loro-wasm-ef3e2cca073a29c9/inline${index}.js`,
);
const wasmPath =
  "const path = require('path').join(__dirname, 'loro_wasm_bg.wasm');";

export function adaptLoroSource(source: string) {
  for (const helper of helpers) {
    const dynamicHelper = "require(String.raw`" + helper + "`)";
    if (!source.includes(dynamicHelper))
      throw new Error(`Missing Loro helper import: ${helper}`);
    source = source.replace(
      dynamicHelper,
      `require(${JSON.stringify(helper)})`,
    );
  }
  if (
    source.includes("require(String.raw`") ||
    source.split(wasmPath).length !== 2
  )
    throw new Error(
      "Unexpected Loro Node resource layout; review the standalone adapter before building",
    );
  return `import embeddedWasm from "./loro_wasm_bg.wasm" with { type: "file" };\n${source.replace(wasmPath, "const path = embeddedWasm;")}`;
}

export async function createLoroStandalonePlugin(): Promise<BunPlugin> {
  const entry = Bun.resolveSync(
    "loro-crdt/nodejs/loro_wasm.js",
    join(import.meta.dir, "../apps/server"),
  );
  const directory = dirname(entry);
  const metadata = await Bun.file(join(directory, "../package.json")).json();
  if (metadata.version !== "1.21.2")
    throw new Error(
      `Loro ${metadata.version} has not been validated for standalone builds`,
    );
  for (const helper of helpers) {
    if (!(await Bun.file(join(directory, helper)).exists()))
      throw new Error(`Loro standalone helper is missing: ${helper}`);
  }
  const wasm = await Bun.file(
    join(directory, "loro_wasm_bg.wasm"),
  ).arrayBuffer();
  if (!WebAssembly.validate(wasm))
    throw new Error("Loro standalone WASM is invalid");
  const contents = adaptLoroSource(await Bun.file(entry).text());
  return {
    name: "loro-standalone",
    setup(build) {
      build.onLoad({ filter: /loro_wasm\.js$/ }, ({ path }) => {
        if (path !== entry) return;
        return { contents, loader: "js", resolveDir: directory };
      });
    },
  };
}
