// Make a classic-script build of the vendored Three.js module for file:// previews.
// Run after updating js/vendor/three.module.min.js.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve, dirname } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const source = readFileSync(resolve(root, "js/vendor/three.module.min.js"), "utf8");
const exportList = source.match(/export\{([^}]*)\};?\s*$/);
if (!exportList) throw new Error("Three.js export list not found");

const entries = exportList[1].split(",").map(entry => {
    const match = entry.trim().match(/^([\w$]+)(?: as ([\w$]+))?$/);
    if (!match) throw new Error(`Unexpected export: ${entry}`);
    return `${match[2] || match[1]}:${match[1]}`;
});
const globalBuild = source.slice(0, exportList.index)
    + `\nwindow.RinThree={${entries.join(",")}};\n})();\n`;
writeFileSync(resolve(root, "js/vendor/three.global.min.js"),
    "(function(){\n" + globalBuild);
console.log(`Wrote classic Three.js bundle (${entries.length} exports)`);
