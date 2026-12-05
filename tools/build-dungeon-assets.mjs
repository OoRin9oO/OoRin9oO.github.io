// Build classic scripts so GLB models also work when index.html is opened via file://.
// Three.js GLTFLoader is MIT-licensed: https://github.com/mrdoob/three.js/blob/r160/LICENSE
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const loader = readFileSync(resolve(root, "tools/vendor/GLTFLoader.r160.js"), "utf8");
const imports = loader.match(/^import \{([\s\S]*?)\} from 'three';\s*import \{ toTrianglesDrawMode \} from '\.\.\/utils\/BufferGeometryUtils\.js';/);
if (!imports) throw new Error("Unexpected GLTFLoader imports");
const names = imports[1].split(",").map(name => name.trim()).filter(Boolean).join(",");
const classicLoader = loader.replace(imports[0],
    `const {${names}} = window.RinThree;\nconst toTrianglesDrawMode = () => { throw new Error('Unsupported glTF draw mode'); };`)
    .replace(/export \{ GLTFLoader \};\s*$/, "window.RinGLTFLoader = GLTFLoader;\n})();\n");
writeFileSync(resolve(root, "js/vendor/GLTFLoader.global.js"),
    "/* Three.js GLTFLoader r160, MIT License. See tools/vendor/GLTFLoader.r160.js */\n(function(){\n" + classicLoader);

const files = ["corridor.glb", "gate.glb", "room-small.glb",
    "character-human.glb", "character-orc.glb", "weapon-sword.glb"];
const models = Object.fromEntries(files.map(file => [file.replace(".glb", ""),
    readFileSync(resolve(root, "assets/models/kenney", file)).toString("base64")]));
writeFileSync(resolve(root, "js/vendor/dungeon-assets.js"),
    "/* Kenney Modular Dungeon Kit and Mini Dungeon, CC0. See assets/models/kenney/README.md */\n" +
    "window.RinDungeonAssets=" + JSON.stringify(models) + ";\n");
console.log("Built GLB loader and dungeon asset bundle");
