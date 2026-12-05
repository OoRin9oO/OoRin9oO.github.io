/* 余火之境：第三人称 3D 探索主题，内容来自 SITE_DATA。 */
(function () {
    "use strict";
    const ZONES = [
        { id: "home", name: "余火祭坛", icon: "✦", x: 0, z: 0, color: 0xffaa55 },
        { id: "works", name: "锻造庭院", icon: "⚒", x: 15, z: -10, color: 0xff7848 },
        { id: "milestones", name: "回忆墓园", icon: "✧", x: -15, z: -12, color: 0xa9c9d0 },
        { id: "notes", name: "旅人手记", icon: "✎", x: -16, z: 12, color: 0xd4c28e },
        { id: "gallery", name: "幻影画廊", icon: "▧", x: 16, z: 13, color: 0xb6a1ed },
        { id: "links", name: "传送门", icon: "◇", x: 0, z: -23, color: 0x88cebb },
    ];
    const safeUrl = value => /^(https?:\/\/|mailto:|(?:\.\.?\/)?(?:img|music)\/)/i.test(String(value || "").trim()) ? String(value).trim() : "#";

    window.RinThemes.register({
        id: "souls",
        mount(root, ctx) {
            const esc = ctx.esc, data = () => window.SITE_DATA || {};
            const zones = () => ZONES.filter(z => !((data().layout || {}).hidden || []).includes(z.id));
            let THREE, renderer, scene, camera, hero, flame, fireLight, embers, frame = 0, disposed = false;
            let playerMixer, bossMixer, playerClips, bossClips, playerMotion = "", bossMotion = "", bossVisual, playerPivot;
            let active = null, near = null, yaw = 0, pitch = .48, dragging = false, moved = false;
            let last = 0, meshes = [], labels = [], clickable = [], pointerX = 0;
            let weapon, dummy, dummyCore, stamina = 100, dodgeTime = 0, attackTime = 0, attackHit = false, recovery = 0;
            let dodgeX = 0, dodgeZ = 0, facingX = 0, facingZ = -1, dummyHealth = 280, dummyRespawn = 0;
            let playerHealth = 100, invulnerable = 0, bossPhase = "idle", bossTimer = 0, bossCooldown = 1.2;
            let bossSword, bossGlow, bossWarning, portal, mode = "battle", won = false, bossIntroShown = false, deathTime = 0;
            let parryTime = 0, parryCooldown = 0;
            const textures = [];
            const pos = { x: 0, z: 34 }, keys = new Set();

            root.innerHTML = `<main class="souls" aria-label="余火之境 3D 探索模式">
                <div class="souls-stage" id="soulsStage"><div class="souls-loading" id="soulsLoading">正在点燃余火…</div></div>
                <div class="souls-vignette"></div>
                <div class="souls-head"><span class="souls-kicker">RIN9 · 独立战斗地图</span><h1>守忆者之路</h1></div>
                <div class="souls-hud"><span>旅人</span><div class="souls-hp"><i id="soulsPlayerHp"></i></div>
                    <div class="souls-stamina"><i id="soulsStamina"></i></div><span id="soulsPlace">荒原入口</span></div>
                <div class="souls-target" id="soulsTarget" hidden>守忆者 · 最后的门卫<div><i id="soulsTargetHp"></i></div></div>
                <div class="souls-event" id="soulsEvent" hidden></div>
                <div class="souls-prompt" id="soulsPrompt" aria-live="polite">点击场景进入 · 移动鼠标转视角</div>
                <button class="souls-interact" id="soulsInteract" hidden>互动 E</button>
                <div class="souls-controls">WASD 移动　Shift 疾跑　F 翻滚　左键攻击　右键 / Q 格挡　Esc 退出鼠标控制</div>
                <div class="souls-map" id="soulsMap" aria-label="地标快捷入口"></div>
                <div class="souls-pad" aria-label="触屏移动"><button data-dir="up" aria-label="前进">▲</button><div>
                    <button data-dir="left" aria-label="向左">◀</button><button data-dir="down" aria-label="后退">▼</button>
                    <button data-dir="right" aria-label="向右">▶</button></div><button data-action="dodge">翻滚</button><button data-action="attack">攻击</button><button data-action="parry">格挡</button></div>
                <aside class="souls-panel" id="soulsPanel" aria-hidden="true" aria-label="地标内容">
                    <button class="souls-close" id="soulsClose" aria-label="关闭内容">×</button><div id="soulsPanelBody"></div></aside>
            </main>`;
            const $ = s => root.querySelector(s), stage = $("#soulsStage"), panel = $("#soulsPanel");
            const list = (items, fn) => items.length ? items.map(fn).join("") : '<p class="souls-empty">这里还没有留下痕迹。</p>';
            const link = (url, label) => `<a href="${esc(safeUrl(url))}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`;
            function content(id) {
                const d = data(), p = d.profile || {};
                if (id === "archive") return ZONES.filter(z => z.id !== "home").map(z =>
                    `<section class="souls-archive-section"><h3>${z.icon} ${esc(((d.sections || {})[z.id] || {}).title || z.name)}</h3>${content(z.id)}</section>`).join("");
                if (id === "home") return `<p>${esc(p.intro || p.tagline || "欢迎来到这里。")}</p><p class="souls-flavor">篝火尚未熄灭。沿着道路，拾起散落的故事。</p>`;
                if (id === "works") return list(d.works || [], w => `<article class="souls-entry">${w.cover ? `<img src="${esc(safeUrl(w.cover))}" alt="" loading="lazy">` : ""}<div><small>${esc(w.status || "作品")}</small><h3>${esc(w.title)}</h3><p>${esc(w.desc)}</p><div class="souls-tags">${(w.tags || []).map(t => `<span>${esc(t)}</span>`).join("")}</div><div class="souls-links">${(w.links || []).map(l => link(l.url, l.label)).join("")}</div></div></article>`);
                if (id === "milestones") return list(d.milestones || [], m => `<article class="souls-entry"><div><small>${esc(m.date)}</small><h3>${esc(m.icon || "✧")} ${esc(m.title)}</h3><p>${esc(m.desc)}</p></div></article>`);
                if (id === "notes") return list(d.notes || [], n => `<article class="souls-entry"><div><small>${esc(n.date)}</small><h3>${esc(n.title)}</h3><p>${esc(n.desc)}</p><div class="souls-photos">${(n.images || []).map(src => `<button data-photo="${esc(safeUrl(src))}" aria-label="放大记录照片"><img src="${esc(safeUrl(src))}" alt="" loading="lazy"></button>`).join("")}</div></div></article>`);
                if (id === "gallery") return `<div class="souls-gallery">${list(d.gallery || [], g => `<button data-photo="${esc(safeUrl(g.src))}" data-caption="${esc(g.caption)}"><img src="${esc(safeUrl(g.src))}" alt="${esc(g.caption)}" loading="lazy"><span>${esc(g.caption)}</span></button>`)}</div>`;
                return list(d.links || [], l => `<article class="souls-entry"><div><h3>${esc(l.icon || "◇")} ${esc(l.name)}</h3><div class="souls-links">${link(l.url, "开启传送门")}</div></div></article>`);
            }
            function open(id) {
                const z = id === "archive" && won ? { id, name: "全部记忆", icon: "✦" } : zones().find(item => item.id === id);
                if (!z) return;
                active = id; keys.clear();
                if (document.pointerLockElement === renderer?.domElement) document.exitPointerLock();
                const title = ((data().sections || {})[id] || {}).title || z.name;
                const body = !won && id !== "home" ? `<div class="souls-sealed"><p>这段记忆被守忆者封住了。</p><p>沿祭坛北面的石路前行，击败守忆者后，所有记忆都会向你敞开。</p><button data-close-panel>继续挑战</button></div>` : content(id);
                $("#soulsPanelBody").innerHTML = `<div class="souls-panel-title"><span>${z.icon}</span><small>拾起记忆 · ${z.name}</small><h2>${esc(title)}</h2></div>${body}`;
                panel.classList.add("open"); panel.setAttribute("aria-hidden", "false"); $("#soulsClose").focus();
            }
            function close() { active = null; panel.classList.remove("open"); panel.setAttribute("aria-hidden", "true"); }
            function announce(title, subtitle, button) {
                const box = $("#soulsEvent");
                box.innerHTML = `<strong>${esc(title)}</strong><span>${esc(subtitle)}</span>${button ? `<button data-open-archive>查看全部记忆</button>` : ""}`;
                box.hidden = false;
                if (!button) setTimeout(() => { if (!disposed && !won) box.hidden = true; }, 3000);
            }
            function victory() {
                won = true; dummyHealth = 0; bossPhase = "dead"; deathTime = 1.2;
                portal.position.set(dummy.position.x, 0, dummy.position.z);
                portal.visible = true;
                announce("守忆者已陨落", "圆庭中出现了通往记忆之境的传送门。", false);
                if (document.pointerLockElement === renderer?.domElement) document.exitPointerLock();
            }
            function respawn() {
                playerHealth = 100; stamina = 100; pos.x = 0; pos.z = 34;
                dodgeTime = 0; attackTime = 0; parryTime = 0; parryCooldown = 0; invulnerable = 1; keys.clear();
                dummyHealth = 280; dummy.position.set(0, 0, -25); dummy.visible = true;
                dummyCore.material.color.setHex(0xbcb3a0); bossWarning.visible = false;
                bossSword.rotation.z = 0; bossGlow.intensity = 3;
                bossPhase = "idle"; bossTimer = 0; bossCooldown = 1.8;
                deathTime = 0;
                bossIntroShown = false;
                announce("你已失去余火", "在荒原入口重生。沿石路可以再次挑战守忆者。", false);
            }
            function renderMap() {
                $("#soulsMap").innerHTML = mode === "battle"
                    ? `<div class="souls-route">荒原入口<br><span>↓ 石路与断墙</span><br>守忆者圆庭</div>`
                    : zones().map(z => `<button data-zone="${z.id}" title="查看${z.name}">${z.icon}<span>${z.name}</span></button>`).join("");
            }
            function playMotion(mixer, clips, current, next, duration) {
                if (!mixer || !clips?.[next] || current === next) return current;
                const previous = clips[current];
                if (previous) previous.fadeOut(.13);
                const action = clips[next]; action.reset();
                action.setEffectiveTimeScale(duration ? action.getClip().duration / duration : 1);
                action.fadeIn(.13).play();
                return next;
            }
            async function loadModels() {
                function script(src, globalName) {
                    if (window[globalName]) return Promise.resolve();
                    return new Promise((resolve, reject) => {
                        const element = document.createElement("script");
                        element.src = new URL(src, document.baseURI).href;
                        element.onload = () => window[globalName] ? resolve() : reject(new Error(src + " 未注册"));
                        element.onerror = () => reject(new Error(src + " 加载失败"));
                        document.head.appendChild(element);
                    });
                }
                await Promise.all([
                    script("js/vendor/GLTFLoader.global.js", "RinGLTFLoader"),
                    script("js/vendor/dungeon-assets.js", "RinDungeonAssets"),
                ]);
                if (disposed) return;
                const loader = new window.RinGLTFLoader();
                const parse = name => new Promise((resolve, reject) => {
                    const encoded = window.RinDungeonAssets[name];
                    const bytes = Uint8Array.from(atob(encoded), ch => ch.charCodeAt(0));
                    loader.parse(bytes.buffer, "", resolve, reject);
                });
                const results = await Promise.allSettled([
                    parse("corridor"), parse("gate"), parse("room-small"),
                    parse("character-human"), parse("character-orc"), parse("weapon-sword"),
                ]);
                if (disposed || mode !== "battle") return;
                const [corridor, gate, room, human, orc, sword] = results.map(result => result.status === "fulfilled" ? result.value : null);
                const shadows = model => model?.scene.traverse(object => {
                    if (object.isMesh) { object.castShadow = true; object.receiveShadow = true; }
                });
                [corridor, gate, room, human, orc, sword].forEach(shadows);
                if (corridor) {
                    for (let z = 27; z >= -9; z -= 4.5) {
                        const segment = corridor.scene.clone(true);
                        segment.position.set(0, .03, z); scene.add(segment);
                    }
                }
                if (gate) { const arch = gate.scene; arch.position.set(0, .05, -14); scene.add(arch); }
                if (room) { const arena = room.scene; arena.scale.setScalar(1.55); arena.position.set(0, .17, -25); scene.add(arena); }
                if (human) {
                    hero.children.forEach(child => { child.visible = false; });
                    playerPivot = new THREE.Group(); playerPivot.position.y = 1.25; hero.add(playerPivot);
                    human.scene.position.y = -1.25;
                    human.scene.scale.setScalar(2.55); playerPivot.add(human.scene);
                    if (sword) {
                        const grip = human.scene.getObjectByName("arm-right");
                        if (grip) { const blade = sword.scene; blade.position.set(-.03, -.26, -.02); blade.rotation.z = Math.PI; grip.add(blade); }
                    }
                    playerMixer = new THREE.AnimationMixer(human.scene);
                    playerClips = Object.fromEntries(human.animations.map(clip => [clip.name, playerMixer.clipAction(clip)]));
                    playerMotion = playMotion(playerMixer, playerClips, "", "idle");
                }
                if (orc) {
                    dummy.children.forEach(child => { if (child !== bossWarning && child !== bossGlow) child.visible = false; });
                    bossVisual = orc.scene; bossVisual.scale.setScalar(4.6); dummy.add(bossVisual);
                    bossMixer = new THREE.AnimationMixer(bossVisual);
                    bossClips = Object.fromEntries(orc.animations.map(clip => [clip.name, bossMixer.clipAction(clip)]));
                    bossClips.die?.setLoop(THREE.LoopOnce, 1);
                    if (bossClips.die) bossClips.die.clampWhenFinished = true;
                    if (sword) {
                        const grip = bossVisual.getObjectByName("arm-right");
                        if (grip) { const blade = sword.scene.clone(true); blade.position.set(-.03, -.26, -.02); blade.rotation.z = Math.PI; grip.add(blade); }
                    }
                    bossMotion = playMotion(bossMixer, bossClips, "", "idle");
                }
                for (const result of results) if (result.status === "rejected") console.warn("模型加载失败，使用简化模型：", result.reason);
            }

            function material(color, roughness = 1) { return new THREE.MeshStandardMaterial({ color, roughness, flatShading: true }); }
            function mesh(geo, mat, x, y, z, group = scene) {
                const obj = new THREE.Mesh(geo, mat); obj.position.set(x, y, z); group.add(obj); meshes.push(obj); return obj;
            }
            function column(x, z, h, broken = false) {
                mesh(new THREE.CylinderGeometry(.65, .8, .4, 8), material(0x434b48), x, .2, z);
                mesh(new THREE.CylinderGeometry(.45, .55, h, 8), material(0x59605a), x, h / 2 + .4, z).rotation.z = broken ? .12 : 0;
                mesh(new THREE.CylinderGeometry(.7, .55, .36, 8), material(0x414945), x, h + .55, z);
                for (let ring = 0; ring < 3; ring++)
                    mesh(new THREE.CylinderGeometry(.5, .52, .09, 8), material(0x777b70), x, .72 + ring * .55, z);
            }
            function groundTexture() {
                const canvas = document.createElement("canvas"); canvas.width = canvas.height = 256;
                const g = canvas.getContext("2d");
                g.fillStyle = "#303832"; g.fillRect(0, 0, 256, 256);
                for (let i = 0; i < 4200; i++) {
                    const n = (i * 97.31) % 256, y = (i * 193.73) % 256;
                    g.fillStyle = i % 3 ? "#394039" : "#242c29";
                    g.fillRect(n, y, i % 9 ? 2 : 5, i % 7 ? 2 : 4);
                }
                for (let i = 0; i < 18; i++) {
                    g.strokeStyle = "rgba(12,18,17,.28)"; g.lineWidth = 1;
                    g.beginPath(); g.moveTo((i * 53) % 256, (i * 41) % 256);
                    g.lineTo((i * 53 + 47) % 256, (i * 41 + 31) % 256); g.stroke();
                }
                const texture = new THREE.CanvasTexture(canvas); texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
                texture.repeat.set(16, 16); texture.colorSpace = THREE.SRGBColorSpace; textures.push(texture);
                return texture;
            }
            function createLandmark(z) {
                const group = new THREE.Group(); group.position.set(z.x, 0, z.z); scene.add(group);
                const stone = material(0x363e3d), trim = material(0x727263), glow = new THREE.MeshBasicMaterial({ color: z.color });
                mesh(new THREE.CylinderGeometry(3.1, 3.5, .35, 10), stone, 0, .18, 0, group);
                mesh(new THREE.TorusGeometry(2.45, .07, 5, 40), trim, 0, .4, 0, group).rotation.x = Math.PI / 2;
                if (z.id === "home") {
                    mesh(new THREE.CylinderGeometry(.38, .55, 1.1, 7), stone, 0, .9, 0, group);
                    flame = mesh(new THREE.ConeGeometry(.58, 1.6, 7), glow, 0, 2.1, 0, group);
                    mesh(new THREE.ConeGeometry(.35, 1.05, 7), new THREE.MeshBasicMaterial({ color: 0xffdd99 }), 0, 2.13, 0, group);
                    for (let i = 0; i < 7; i++) {
                        const a = i * Math.PI * 2 / 7;
                        mesh(new THREE.DodecahedronGeometry(.55, 0), stone, Math.cos(a) * 1.25, .45, Math.sin(a) * 1.25, group);
                    }
                    fireLight = new THREE.PointLight(z.color, 17, 16); fireLight.position.set(0, 2.4, 0); group.add(fireLight);
                } else if (z.id === "links") {
                    for (const side of [-1, 1]) {
                        mesh(new THREE.BoxGeometry(.8, 5.5, 1.1), stone, side * 1.5, 2.8, 0, group);
                    }
                    mesh(new THREE.BoxGeometry(3.8, .8, 1.3), stone, 0, 5.9, 0, group);
                    mesh(new THREE.PlaneGeometry(2.3, 4.8), new THREE.MeshBasicMaterial({ color: z.color, transparent: true, opacity: .34, side: THREE.DoubleSide }), 0, 3.2, 0, group);
                } else {
                    const heights = z.id === "milestones" ? [2.2, 3.6, 2.8] : [3.8, 4.7, 3.2];
                    heights.forEach((h, i) => {
                        const angle = i * Math.PI * 2 / 3;
                        mesh(new THREE.BoxGeometry(.8, h, .8), stone, Math.sin(angle) * 1.7, h / 2 + .4, Math.cos(angle) * 1.7, group);
                    });
                    mesh(new THREE.OctahedronGeometry(.8), glow, 0, 3.1, 0, group);
                    if (z.id === "works") {
                        mesh(new THREE.BoxGeometry(2.5, .3, 1.1), trim, 0, 1.2, 0, group);
                        mesh(new THREE.CylinderGeometry(.45, .6, 1.1, 6), stone, 0, .55, 0, group);
                    } else if (z.id === "gallery") {
                        for (const side of [-1, 1]) {
                            const frame = mesh(new THREE.BoxGeometry(.18, 2.1, 2.3), trim, side * 1.7, 2.1, 0, group);
                            frame.rotation.y = side * .32;
                        }
                    } else if (z.id === "milestones") {
                        for (let i = 0; i < 3; i++)
                            mesh(new THREE.BoxGeometry(1, 1.1 + i * .28, .45), stone, i - 1, .8, 2.3, group);
                    }
                }
                const light = new THREE.PointLight(z.color, 5, 9); light.position.set(0, 3, 0); group.add(light);
                group.traverse(obj => { if (obj.isMesh) { obj.userData.zone = z.id; clickable.push(obj); } });
                const label = document.createElement("button"); label.className = "souls-label"; label.textContent = `${z.icon} ${z.name}`; label.dataset.zone = z.id;
                stage.appendChild(label); labels.push({ el: label, z });
            }
            function buildScene() {
                scene = new THREE.Scene(); scene.background = new THREE.Color(0x10151a); scene.fog = new THREE.FogExp2(0x10151a, .019);
                camera = new THREE.PerspectiveCamera(58, 1, .1, 160);
                renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
                renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75)); renderer.outputColorSpace = THREE.SRGBColorSpace;
                renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.28;
                renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
                stage.prepend(renderer.domElement);
                scene.add(new THREE.HemisphereLight(0x9fb8c9, 0x292418, 1.9));
                const moon = new THREE.DirectionalLight(0xc2d1d8, 1.7); moon.position.set(-15, 25, -20);
                moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048);
                moon.shadow.camera.left = -42; moon.shadow.camera.right = 42;
                moon.shadow.camera.top = 48; moon.shadow.camera.bottom = -48;
                moon.shadow.camera.near = 1; moon.shadow.camera.far = 110;
                moon.shadow.bias = -.00025; scene.add(moon);
                const ground = mesh(new THREE.PlaneGeometry(130, 130), new THREE.MeshStandardMaterial({ map: groundTexture(), roughness: 1, color: 0x97968c }), 0, -.05, 0);
                ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
                const pathMat = material(0x6f6d62);
                const steppingStone = new THREE.InstancedMesh(new THREE.BoxGeometry(.92, .1, .72), pathMat, 180);
                const stoneDummy = new THREE.Object3D(); let stoneCount = 0;
                for (let i = 0; i < 76; i++) for (const side of [-1, 1]) {
                    stoneDummy.position.set(side * (.65 + Math.sin(i * 4.3 + side) * .17), .025, 35 - i * .79);
                    stoneDummy.rotation.set(0, Math.sin(i * 2.7) * .13, 0);
                    stoneDummy.scale.set(.9 + i % 3 * .1, 1, .8 + i % 4 * .08); stoneDummy.updateMatrix();
                    steppingStone.setMatrixAt(stoneCount++, stoneDummy.matrix);
                }
                steppingStone.count = stoneCount; scene.add(steppingStone); meshes.push(steppingStone);
                const arenaStone = material(0x494b47);
                mesh(new THREE.CylinderGeometry(10.5, 11, .25, 48), arenaStone, 0, .02, -25);
                const arenaRing = mesh(new THREE.TorusGeometry(9.7, .13, 6, 64), material(0x8b7560), 0, .19, -25);
                arenaRing.rotation.x = Math.PI / 2;
                for (let i = 0; i < 12; i++) {
                    const angle = i * Math.PI / 6;
                    column(Math.cos(angle) * 10, -25 + Math.sin(angle) * 10, 2.7 + i % 3 * .5, i % 4 === 0);
                }
                for (const z of [23, 8, -8]) {
                    for (const side of [-1, 1]) column(side * 3.5, z, 2.5 + (z === -8 ? 1 : 0), z === 8);
                    const left = mesh(new THREE.BoxGeometry(.65, .7, 1), material(0x505650), -3.5, 3.4, z);
                    const right = mesh(new THREE.BoxGeometry(.65, .7, 1), material(0x505650), 3.5, 3.4, z);
                    left.rotation.z = .13; right.rotation.z = -.13;
                }
                const mist = mesh(new THREE.PlaneGeometry(100, 100), new THREE.MeshBasicMaterial({ color: 0x8ca0a0, transparent: true, opacity: .045, depthWrite: false }), 0, .12, 0);
                mist.rotation.x = -Math.PI / 2;
                mesh(new THREE.CylinderGeometry(.48, .64, .65, 8), material(0x4c4a40), 0, .35, 31);
                flame = mesh(new THREE.ConeGeometry(.48, 1.4, 7), new THREE.MeshBasicMaterial({ color: 0xffb164 }), 0, 1.25, 31);
                fireLight = new THREE.PointLight(0xffa85c, 10, 12); fireLight.position.set(0, 1.8, 31); scene.add(fireLight);
                const sparks = new Float32Array(90 * 3);
                for (let i = 0; i < 90; i++) {
                    sparks[i * 3] = Math.sin(i * 17.3) * (i % 8) * .16;
                    sparks[i * 3 + 1] = .5 + (i * .47) % 5;
                    sparks[i * 3 + 2] = Math.cos(i * 11.9) * (i % 7) * .17;
                }
                const sparkGeo = new THREE.BufferGeometry(); sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparks, 3));
                embers = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: 0xffae61, size: .12, transparent: true, opacity: .85, depthWrite: false }));
                embers.position.z = 31;
                scene.add(embers);
                for (let i = 0; i < 58; i++) {
                    const x = Math.sin(i * 43.7) * 31, z = Math.cos(i * 19.1) * 30;
                    if ((Math.abs(x) < 5 && z > -18 && z < 38) || Math.hypot(x, z + 25) < 12) continue;
                    if (i % 4 === 0) column(x, z, 1.8 + i % 3, i % 2 === 0);
                    else {
                        const rock = mesh(new THREE.DodecahedronGeometry(.7 + i % 4 * .23, 0), material(i % 2 ? 0x37403b : 0x424740), x, .45, z);
                        rock.scale.y = .45;
                    }
                }
                const grassMat = material(0x46534a);
                const grass = new THREE.InstancedMesh(new THREE.ConeGeometry(.14, .55, 3), grassMat, 450);
                const tuft = new THREE.Object3D(); let tuftCount = 0;
                for (let i = 0; i < 450; i++) {
                    const x = Math.sin(i * 23.31) * 31, z = Math.cos(i * 17.73) * 31;
                    if ((Math.abs(x) < 4 && z > -18 && z < 38) || Math.hypot(x, z + 25) < 11) continue;
                    tuft.position.set(x, .24, z); tuft.rotation.y = i * 2.4;
                    tuft.scale.setScalar(.7 + i % 5 * .12); tuft.updateMatrix(); grass.setMatrixAt(tuftCount++, tuft.matrix);
                }
                grass.count = tuftCount; scene.add(grass); meshes.push(grass);
                const body = new THREE.Group(); scene.add(body); hero = body;
                const armor = material(0x343a3e, .7), cloth = material(0x20272a), metal = material(0x9b9f99, .3);
                mesh(new THREE.CylinderGeometry(.3, .46, 1.2, 8), armor, 0, 1.3, 0, body);
                mesh(new THREE.SphereGeometry(.32, 10, 8), material(0x9b9385), 0, 2.12, 0, body);
                mesh(new THREE.SphereGeometry(.35, 10, 7, 0, Math.PI * 2, 0, Math.PI / 2), metal, 0, 2.2, 0, body);
                mesh(new THREE.ConeGeometry(.66, 1.7, 7), cloth, 0, 1.02, -.19, body).rotation.x = -.2;
                for (const side of [-1, 1]) {
                    mesh(new THREE.CylinderGeometry(.12, .16, .85, 6), armor, side * .42, 1.35, 0, body).rotation.z = side * .27;
                    mesh(new THREE.CylinderGeometry(.15, .17, .72, 6), armor, side * .18, .38, 0, body);
                }
                weapon = mesh(new THREE.BoxGeometry(.12, 1.8, .13), metal, .72, 1.1, -.1, body);
                weapon.rotation.z = -.2;
                mesh(new THREE.BoxGeometry(.58, .09, .12), metal, .73, .48, -.1, body);
                const contact = mesh(new THREE.CircleGeometry(.65, 24), new THREE.MeshBasicMaterial({ color: 0x050707, transparent: true, opacity: .35, depthWrite: false }), 0, .015, 0, body);
                contact.rotation.x = -Math.PI / 2;
                dummy = new THREE.Group(); dummy.position.set(0, 0, -25); scene.add(dummy);
                const darkArmor = material(0x33373d, .65), bone = material(0xbcb3a0), ember = material(0xb95143);
                mesh(new THREE.CylinderGeometry(.65, .9, 2.3, 8), darkArmor, 0, 1.7, 0, dummy);
                mesh(new THREE.ConeGeometry(1.1, 2.1, 8), material(0x181d23), 0, .95, -.3, dummy);
                dummyCore = mesh(new THREE.SphereGeometry(.55, 10, 8), bone, 0, 3.15, 0, dummy);
                mesh(new THREE.ConeGeometry(.48, 1.2, 6), darkArmor, 0, 3.7, 0, dummy);
                for (const side of [-1, 1]) {
                    mesh(new THREE.BoxGeometry(.42, 1.7, .5), darkArmor, side * .95, 1.95, 0, dummy).rotation.z = side * .23;
                    mesh(new THREE.ConeGeometry(.3, .7, 5), bone, side * .98, 3.05, 0, dummy).rotation.z = side * .5;
                }
                bossSword = mesh(new THREE.BoxGeometry(.22, 3.2, .3), bone, 1.55, 1.65, .15, dummy);
                mesh(new THREE.BoxGeometry(.9, .18, .35), ember, 1.55, .45, .15, dummy);
                bossGlow = new THREE.PointLight(0xcb5140, 3, 7); bossGlow.position.set(0, 2.6, .5); dummy.add(bossGlow);
                bossWarning = mesh(new THREE.RingGeometry(2.45, 2.65, 40), new THREE.MeshBasicMaterial({ color: 0xe9634e, transparent: true, opacity: .7, side: THREE.DoubleSide, depthWrite: false }), 0, .06, 0, dummy);
                bossWarning.rotation.x = -Math.PI / 2; bossWarning.visible = false;
                portal = new THREE.Group(); scene.add(portal); portal.visible = false;
                const portalStone = material(0x556665), portalGlow = new THREE.MeshBasicMaterial({ color: 0x8ce8d1, side: THREE.DoubleSide });
                for (const side of [-1, 1]) {
                    mesh(new THREE.BoxGeometry(.7, 4.8, 1), portalStone, side * 1.65, 2.4, 0, portal);
                    mesh(new THREE.OctahedronGeometry(.28), portalGlow, side * 1.65, 4.9, 0, portal);
                }
                mesh(new THREE.BoxGeometry(4, .8, 1.1), portalStone, 0, 5.15, 0, portal);
                mesh(new THREE.PlaneGeometry(2.55, 4.25), new THREE.MeshBasicMaterial({ color: 0x62cbb6, transparent: true, opacity: .42, side: THREE.DoubleSide, depthWrite: false }), 0, 2.6, 0, portal);
                const portalLight = new THREE.PointLight(0x77ddc2, 9, 12); portalLight.position.set(0, 2.5, .4); portal.add(portalLight);
                if (won) dummy.visible = false;
                resize(); $("#soulsLoading").remove(); frame = requestAnimationFrame(tick);
            }
            function enterMemoryScene() {
                if (mode !== "battle" || !won || !portal || Math.hypot(pos.x - portal.position.x, pos.z - portal.position.z) > 4.5) return;
                if (document.pointerLockElement === renderer?.domElement) document.exitPointerLock();
                keys.clear(); active = null; mode = "memory";
                attackTime = 0; dodgeTime = 0; bossPhase = "dead";
                const oldScene = scene;
                scene = new THREE.Scene(); scene.background = new THREE.Color(0x111922);
                scene.fog = new THREE.FogExp2(0x111922, .025);
                scene.add(new THREE.HemisphereLight(0xa9bacd, 0x29272d, 1.8));
                const light = new THREE.DirectionalLight(0xc8d6df, 1.5); light.position.set(-14, 22, -15); scene.add(light);
                mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshStandardMaterial({ map: groundTexture(), roughness: 1, color: 0xabb7af }), 0, -.08, 0).rotation.x = -Math.PI / 2;
                scene.add(hero);
                pos.x = 0; pos.z = 5; yaw = 0; pitch = .48;
                hero.position.set(pos.x, 0, pos.z); hero.rotation.z = 0;
                flame = null; fireLight = null; embers = null;
                labels.forEach(item => item.el.remove()); labels = []; clickable = [];
                zones().forEach(createLandmark);
                for (let i = 0; i < 32; i++) {
                    const x = Math.sin(i * 17.3) * 27, z = Math.cos(i * 11.7) * 27;
                    if (zones().some(zone => Math.hypot(x - zone.x, z - zone.z) < 4)) continue;
                    mesh(new THREE.DodecahedronGeometry(.7 + i % 3 * .22), material(0x454e4c), x, .45, z).scale.y = .55;
                }
                oldScene.traverse(obj => {
                    obj.geometry?.dispose();
                    if (obj.material) (Array.isArray(obj.material) ? obj.material : [obj.material]).forEach(mat => mat.dispose());
                });
                $(".souls-head .souls-kicker").textContent = "RIN9 · 记忆之境";
                $(".souls-head h1").textContent = "余火之境";
                $("#soulsEvent").hidden = true;
                renderMap();
            }
            function resize() { if (!renderer) return; const w = Math.max(1, stage.clientWidth), h = Math.max(1, stage.clientHeight); camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h); }
            function movement() {
                const dx = Number(keys.has("right")) - Number(keys.has("left"));
                const dz = Number(keys.has("down")) - Number(keys.has("up"));
                if (!dx && !dz) return null;
                const length = Math.hypot(dx, dz);
                return { x: (Math.cos(yaw) * dx + Math.sin(yaw) * dz) / length,
                    z: (-Math.sin(yaw) * dx + Math.cos(yaw) * dz) / length };
            }
            function dodge() {
                if (active || dodgeTime > 0 || attackTime > 0 || parryTime > 0 || stamina < 32) return;
                const dir = movement() || { x: facingX, z: facingZ };
                dodgeX = dir.x; dodgeZ = dir.z; dodgeTime = .47;
                stamina -= 32; recovery = .65;
            }
            function attack() {
                if (mode !== "battle" || active || dodgeTime > 0 || attackTime > 0 || parryTime > 0 || stamina < 22 || !hero) return;
                attackTime = .46; attackHit = false; stamina -= 22; recovery = .7;
            }
            function parry() {
                if (mode !== "battle" || active || won || dodgeTime > 0 || attackTime > 0 || parryCooldown > 0 || stamina < 16) return;
                parryTime = .3; parryCooldown = .9; stamina -= 16; recovery = .55;
            }
            function updateBoss(dt, now) {
                if (mode !== "battle" || won || !dummy || active) return;
                const dx = pos.x - dummy.position.x, dz = pos.z - dummy.position.z;
                const distance = Math.hypot(dx, dz);
                if (dummyRespawn > 0) {
                    dummyRespawn = Math.max(0, dummyRespawn - dt);
                    if (dummyRespawn === 0) dummyCore.material.color.setHex(0xbcb3a0);
                }
                if (distance > 15 && bossPhase === "idle") return;
                if (!bossIntroShown) {
                    bossIntroShown = true;
                    announce("守忆者", "跨过此处，才能拾回全部记忆。", false);
                }
                dummy.rotation.y = Math.atan2(dx, dz);
                if (bossPhase === "idle") {
                    bossCooldown -= dt;
                    if (distance > 3.2 && distance < 15) {
                        dummy.position.x += dx / distance * 2.2 * dt;
                        dummy.position.z += dz / distance * 2.2 * dt;
                    }
                    if (distance < 4.1 && bossCooldown <= 0) {
                        bossPhase = "windup"; bossTimer = .8;
                        bossWarning.visible = true;
                    }
                } else if (bossPhase === "windup") {
                    bossTimer -= dt;
                    bossWarning.material.opacity = .45 + Math.sin(now * .03) * .25;
                    bossSword.rotation.z = -.45 - (.8 - bossTimer) * 1.3;
                    bossGlow.intensity = 5 + Math.sin(now * .025) * 2;
                    if (bossTimer <= 0) {
                        bossPhase = "swing"; bossTimer = .32; bossWarning.visible = false;
                        const hitDistance = Math.hypot(pos.x - dummy.position.x, pos.z - dummy.position.z);
                        if (hitDistance < 3.2 && dodgeTime <= 0 && invulnerable <= 0) {
                            if (parryTime > 0) {
                                parryTime = 0;
                                dummyHealth = Math.max(0, dummyHealth - 48);
                                dummyRespawn = .28;
                                bossGlow.intensity = 8;
                                root.classList.add("souls-parry");
                                setTimeout(() => root.classList.remove("souls-parry"), 360);
                                if (dummyHealth === 0) victory();
                                else { bossPhase = "stagger"; bossTimer = 1.05; bossCooldown = 1.4; }
                                return;
                            }
                            playerHealth = Math.max(0, playerHealth - 32);
                            invulnerable = .75;
                            root.classList.add("souls-hurt");
                            setTimeout(() => root.classList.remove("souls-hurt"), 280);
                            if (playerHealth === 0) respawn();
                        }
                    }
                } else if (bossPhase === "swing") {
                    bossTimer -= dt; bossSword.rotation.z = 1.3 - (.32 - bossTimer) * 3;
                    if (bossTimer <= 0) { bossPhase = "idle"; bossCooldown = 1.35; bossSword.rotation.z = 0; bossGlow.intensity = 3; }
                } else if (bossPhase === "stagger") {
                    bossTimer -= dt;
                    if (bossTimer <= 0) { bossPhase = "idle"; bossGlow.intensity = 3; bossSword.rotation.z = 0; }
                }
            }
            function tick(now) {
                const dt = Math.min((now - (last || now)) / 1000, .05); last = now;
                invulnerable = Math.max(0, invulnerable - dt);
                parryTime = Math.max(0, parryTime - dt);
                parryCooldown = Math.max(0, parryCooldown - dt);
                if (!active) {
                    const dir = movement();
                    const sprinting = !!dir && keys.has("sprint") && stamina > 1 && dodgeTime <= 0 && attackTime <= 0;
                    if (dodgeTime > 0) {
                        pos.x += dodgeX * 13 * dt * Math.min(1, dodgeTime * 3.6);
                        pos.z += dodgeZ * 13 * dt * Math.min(1, dodgeTime * 3.6);
                        dodgeTime = Math.max(0, dodgeTime - dt);
                        if (playerPivot) playerPivot.rotation.x = -2 * Math.PI * (1 - dodgeTime / .47);
                        else hero.rotation.z = Math.sin((.47 - dodgeTime) / .47 * Math.PI) * .8;
                    } else {
                        hero.rotation.z *= .72;
                        if (playerPivot) playerPivot.rotation.x *= .65;
                        if (dir) {
                            const speed = (sprinting ? 9 : attackTime > 0 ? 2.4 : 5.2) * dt;
                            pos.x += dir.x * speed; pos.z += dir.z * speed;
                            facingX = dir.x; facingZ = dir.z;
                            hero.rotation.y = Math.atan2(dir.x, dir.z);
                            hero.position.y = Math.sin(now * (sprinting ? .019 : .013)) * .075;
                        } else hero.position.y *= .8;
                    }
                    pos.x = Math.max(-32, Math.min(32, pos.x));
                    pos.z = Math.max(-32, Math.min(32, pos.z));
                    if (sprinting) { stamina = Math.max(0, stamina - 17 * dt); recovery = .35; }
                    recovery = Math.max(0, recovery - dt);
                    if (recovery === 0 && !sprinting) stamina = Math.min(100, stamina + 24 * dt);
                    if (mode === "battle" && attackTime > 0) {
                        attackTime = Math.max(0, attackTime - dt);
                        weapon.rotation.z = -.2 + Math.sin((.46 - attackTime) / .46 * Math.PI) * 1.8;
                        if (!attackHit && attackTime < .23) {
                            attackHit = true;
                            const vx = dummy.position.x - pos.x, vz = dummy.position.z - pos.z;
                            const distance = Math.hypot(vx, vz);
                            if (!won && dummyHealth > 0 && distance < 3.1 && (vx * facingX + vz * facingZ) / Math.max(distance, .001) > -.1) {
                                dummyHealth = Math.max(0, dummyHealth - 34);
                                dummyCore.material.color.setHex(0xe9b565);
                                dummyRespawn = .18;
                                if (dummyHealth === 0) victory();
                            }
                        }
                    } else weapon.rotation.z += (-.2 - weapon.rotation.z) * .2;
                }
                hero.position.x = pos.x; hero.position.z = pos.z;
                updateBoss(dt, now);
                const target = new THREE.Vector3(pos.x, 1.5, pos.z);
                const distance = 7.8, horizontal = Math.cos(pitch) * distance;
                camera.position.lerp(new THREE.Vector3(pos.x + Math.sin(yaw) * horizontal, 1.5 + Math.sin(pitch) * distance, pos.z + Math.cos(yaw) * horizontal), Math.min(1, dt * 12));
                camera.lookAt(target);
                if (mode === "battle") {
                    deathTime = Math.max(0, deathTime - dt);
                    dummy.visible = !won || deathTime > 0;
                    if (bossVisual) bossVisual.scale.setScalar(4.6 * (dummyRespawn > 0 ? 1.07 : 1));
                    if (playerMixer) {
                        const walking = !!movement();
                        const motion = attackTime > 0 ? "attack-melee-right" : parryTime > 0 ? "attack-melee-left" : dodgeTime > 0 ? "idle" :
                            walking ? (keys.has("sprint") ? "sprint" : "walk") : "idle";
                        playerMotion = playMotion(playerMixer, playerClips, playerMotion, motion, attackTime > 0 ? .46 : undefined);
                        playerMixer.update(dt);
                    }
                    if (bossMixer) {
                        const distanceToHero = Math.hypot(dummy.position.x - pos.x, dummy.position.z - pos.z);
                        const motion = won ? "die" : bossPhase === "swing" ? "attack-melee-right" : bossPhase === "stagger" ? "fall" :
                            bossPhase === "idle" && distanceToHero > 3.2 && distanceToHero < 15 ? "walk" : "idle";
                        bossMotion = playMotion(bossMixer, bossClips, bossMotion, motion, bossPhase === "swing" ? .32 : undefined);
                        bossMixer.update(dt);
                    }
                } else if (playerMixer) {
                    playerMotion = playMotion(playerMixer, playerClips, playerMotion, movement() ? "walk" : "idle");
                    playerMixer.update(dt);
                }
                const targetHud = $("#soulsTarget");
                targetHud.hidden = mode !== "battle" || won || Math.hypot(dummy.position.x - pos.x, dummy.position.z - pos.z) > 15;
                $("#soulsTargetHp").style.width = (dummyHealth / 280 * 100) + "%";
                $("#soulsPlayerHp").style.width = playerHealth + "%";
                $("#soulsStamina").style.width = stamina + "%";
                if (mode === "memory") {
                    const nearest = zones().map(z => ({ z, distance: Math.hypot(z.x - pos.x, z.z - pos.z) })).sort((a, b) => a.distance - b.distance)[0];
                    near = nearest?.distance < 4.4 ? nearest.z : null;
                    $("#soulsPlace").textContent = nearest?.z.name || "记忆之境";
                    $("#soulsPrompt").textContent = near ? `E · 查看${near.name}` : "沿着光芒探索记忆地标";
                    $("#soulsInteract").hidden = !near;
                    $("#soulsInteract").textContent = near ? `查看${near.name}` : "互动 E";
                    labels.forEach(({ el, z }) => {
                        const v = new THREE.Vector3(z.x, z.id === "links" ? 6.5 : 4.4, z.z).project(camera);
                        el.hidden = v.z > 1 || v.z < -1;
                        el.style.left = `${(v.x * .5 + .5) * 100}%`;
                        el.style.top = `${(-v.y * .5 + .5) * 100}%`;
                    });
                } else {
                    near = null;
                    const atPortal = won && portal && Math.hypot(pos.x - portal.position.x, pos.z - portal.position.z) < 4.5;
                    $("#soulsInteract").hidden = !atPortal;
                    $("#soulsInteract").textContent = "进入传送门";
                    $("#soulsPlace").textContent = pos.z < -14 ? "守忆者圆庭" : pos.z < 12 ? "断墙石路" : "荒原入口";
                    $("#soulsPrompt").textContent = atPortal ? "E · 进入记忆之境" : won ? "靠近圆庭中央的传送门" :
                        bossPhase === "stagger" ? "格挡成功 · 守忆者露出破绽" :
                        document.pointerLockElement === renderer?.domElement ? "沿石路向前 · F 翻滚 · 右键格挡" : "点击场景进入 · 沿石路前往圆庭";
                }
                if (flame) flame.scale.y = 1 + Math.sin(now * .012) * .18;
                if (fireLight) fireLight.intensity = 15 + Math.sin(now * .014) * 2;
                if (embers) {
                    const p = embers.geometry.attributes.position;
                    for (let i = 0; i < p.count; i++) p.array[i * 3 + 1] = .5 + (i * .47 + now * .00065) % 5;
                    p.needsUpdate = true;
                }
                renderer.render(scene, camera); frame = requestAnimationFrame(tick);
            }
            const dirs = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", w: "up", s: "down", a: "left", d: "right" };
            function keydown(e) {
                if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
                const dir = dirs[e.key] || dirs[e.key.toLowerCase()];
                if (dir && !active) { e.preventDefault(); keys.add(dir); }
                if (e.key === "Shift") keys.add("sprint");
                if (e.code === "KeyF" && !e.ctrlKey && !e.altKey && !e.metaKey && !active) { e.preventDefault(); if (!e.repeat) dodge(); }
                if (e.code === "KeyQ" && !e.ctrlKey && !e.altKey && !e.metaKey && !active) { e.preventDefault(); if (!e.repeat) parry(); }
                if (e.code === "KeyE" && !active) {
                    if (mode === "battle") enterMemoryScene();
                    else if (near) open(near.id);
                }
                if (e.key === "Escape" && active) close();
            }
            function keyup(e) { const dir = dirs[e.key] || dirs[e.key.toLowerCase()]; if (dir) keys.delete(dir); if (e.key === "Shift") keys.delete("sprint"); }
            function blur() { keys.clear(); dragging = false; }
            function navClick(e) { const a = e.target.closest("#navLinks a, .nav-brand"); if (!a) return; const id = (a.getAttribute("href") || "").slice(1); if (ZONES.some(z => z.id === id)) { e.preventDefault(); if (mode === "memory") open(id); else announce("记忆尚在远方", "先穿过石路，直面守忆者。", false); } }
            function click(e) {
                const photo = e.target.closest("[data-photo]");
                if (photo) { ctx.openLightbox(photo.dataset.photo, photo.dataset.caption || ""); return; }
                if (e.target.closest("#soulsInteract")) { if (mode === "battle") enterMemoryScene(); else if (near) open(near.id); return; }
                if (e.target.closest("[data-open-archive], #soulsArchiveBtn")) { $("#soulsEvent").hidden = true; open("archive"); return; }
                const z = e.target.closest("[data-zone]"); if (z) open(z.dataset.zone);
                if (e.target.closest("#soulsClose, [data-close-panel]")) close();
            }
            function pick(e) {
                const ray = new THREE.Raycaster();
                const mouse = new THREE.Vector2(e.clientX / stage.clientWidth * 2 - 1, -(e.clientY / stage.clientHeight * 2 - 1));
                ray.setFromCamera(mouse, camera);
                return ray.intersectObjects(clickable)[0]?.object.userData.zone;
            }
            function down(e) {
                if (e.target !== renderer?.domElement || active) return;
                if (e.pointerType === "mouse") {
                    if (document.pointerLockElement === renderer.domElement) {
                        if (e.button === 2) { e.preventDefault(); parry(); }
                        else if (e.button === 0) attack();
                    }
                    else {
                        const request = renderer.domElement.requestPointerLock?.();
                        request?.catch?.(() => {
                            $("#soulsPrompt").textContent = "浏览器未允许鼠标控制，请检查指针锁定权限";
                        });
                    }
                    return;
                }
                dragging = true; moved = false; pointerX = e.clientX; stage.setPointerCapture(e.pointerId);
            }
            function look(e) {
                if (document.pointerLockElement !== renderer?.domElement || active) return;
                yaw -= e.movementX * .0026;
                pitch = Math.max(.18, Math.min(1.05, pitch + e.movementY * .0023));
            }
            function move(e) { if (!dragging) return; const delta = e.clientX - pointerX; pointerX = e.clientX; if (Math.abs(delta) > 1) moved = true; yaw -= delta * .005; pitch = Math.max(.18, Math.min(1.05, pitch + e.movementY * .003)); }
            function up(e) { if (!dragging) return; dragging = false; if (!moved && renderer) { const zone = pick(e); if (zone) open(zone); } }
            renderMap();
            document.addEventListener("keydown", keydown); document.addEventListener("keyup", keyup); document.addEventListener("click", navClick);
            window.addEventListener("blur", blur); window.addEventListener("resize", resize);
            document.addEventListener("mousemove", look);
            root.addEventListener("click", click); stage.addEventListener("pointerdown", down); stage.addEventListener("pointermove", move); stage.addEventListener("pointerup", up); stage.addEventListener("pointercancel", up);
            root.querySelectorAll("[data-dir]").forEach(button => { const dir = button.dataset.dir; button.addEventListener("pointerdown", e => { e.preventDefault(); keys.add(dir); button.setPointerCapture(e.pointerId); }); for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) button.addEventListener(event, () => keys.delete(dir)); });
            root.querySelector('[data-action="dodge"]').addEventListener("click", dodge);
            root.querySelector('[data-action="attack"]').addEventListener("click", attack);
            root.querySelector('[data-action="parry"]').addEventListener("click", parry);
            stage.addEventListener("contextmenu", e => e.preventDefault());
            function loadClassicThree() {
                if (window.RinThree) return Promise.resolve(window.RinThree);
                return new Promise((resolve, reject) => {
                    const script = document.createElement("script");
                    script.src = new URL("js/vendor/three.global.min.js", document.baseURI).href;
                    script.onload = () => window.RinThree ? resolve(window.RinThree) : reject(new Error("Three.js 全局脚本未注册"));
                    script.onerror = () => reject(new Error("Three.js 本地脚本加载失败"));
                    document.head.appendChild(script);
                });
            }
            const threePromise = location.protocol === "file:"
                ? loadClassicThree()
                : import(new URL("js/vendor/three.module.min.js", document.baseURI).href).catch(loadClassicThree);
            threePromise.then(mod => {
                if (disposed) return;
                THREE = mod;
                window.RinThree = mod;
                buildScene();
                loadModels().catch(error => console.warn("战斗模型回退为简化版：", error));
            }).catch(error => {
                if (disposed) return;
                $("#soulsLoading").textContent = `3D 场景加载失败：${error.message || "未知错误"}`;
                console.error("余火之境加载失败", error);
            });
            return { update() { renderMap(); if (active) open(active); }, unmount() {
                disposed = true; cancelAnimationFrame(frame);
                if (document.pointerLockElement === renderer?.domElement) document.exitPointerLock();
                document.removeEventListener("keydown", keydown); document.removeEventListener("keyup", keyup); document.removeEventListener("click", navClick);
                document.removeEventListener("mousemove", look);
                window.removeEventListener("blur", blur); window.removeEventListener("resize", resize);
                if (scene) scene.traverse(obj => { if (obj.geometry) obj.geometry.dispose(); if (obj.material) { const mats = Array.isArray(obj.material) ? obj.material : [obj.material]; mats.forEach(m => m.dispose()); } });
                textures.forEach(texture => texture.dispose());
                renderer?.dispose(); renderer?.forceContextLoss?.(); root.innerHTML = "";
            } };
        },
    });
})();
