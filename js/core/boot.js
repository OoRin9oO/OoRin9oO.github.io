/* 全站启动动画：不依赖主题脚本或外部素材。 */
(function () {
    "use strict";
    const screen = document.getElementById("bootScreen");
    if (!screen) return;
    const log = document.getElementById("bootLog");
    const status = document.getElementById("bootStatus");
    const percent = document.getElementById("bootPercent");
    const progress = document.getElementById("bootProgress");
    const command = document.getElementById("bootCommand");
    const prompt = document.getElementById("bootPrompt");
    const timers = [];
    let finished = false;
    const later = (fn, delay) => timers.push(setTimeout(fn, delay));
    function write(value, duration) {
        command.textContent = "";
        for (let i = 1; i <= value.length; i++)
            later(() => { command.textContent = value.slice(0, i); }, i * duration / value.length);
    }
    function line(message, ok = false) {
        const item = document.createElement("p");
        item.className = "boot-line" + (ok ? " ok" : "");
        item.textContent = message;
        log.appendChild(item);
        log.scrollTop = log.scrollHeight;
    }
    function finish() {
        if (finished) return;
        finished = true;
        timers.forEach(clearTimeout);
        screen.classList.add("boot-exit");
        timers.push(setTimeout(() => {
            document.documentElement.classList.remove("booting");
            screen.remove();
        }, 550));
    }
    document.getElementById("bootSkip").addEventListener("click", finish);
    screen.addEventListener("keydown", event => {
        if (event.key === "Escape" || event.key === "Enter") { event.preventDefault(); finish(); }
    });
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { finish(); return; }
    write("boot rin9 --mode=personal", 900);
    const steps = [
        [900, "RIN9 BIOS v1.0 · PERSONAL SPACE", "正在检查系统", 9],
        [1550, "MEMORY CHECK · 64 / 64 FRAGMENTS OK", "正在校验记忆", 18],
        [2400, "MOUNT /works /notes /gallery", "正在挂载内容", 30],
        [3300, "INTERFACE · 4 MODES AVAILABLE", "正在初始化界面", 42],
        [4700, "USER guest · SESSION CREATED", "正在验证访客", 57],
        [5650, "PASSWORD ACCEPTED · ACCESS GRANTED", "登录成功", 70],
        [6800, "SYNC STORY FRAGMENTS · COMPLETE", "正在整理内容", 82],
        [8000, "CONNECT rin9.local · WELCOME HOME", "即将进入网站", 94],
        [9200, "SYSTEM READY", "准备就绪", 100],
    ];
    later(() => { prompt.textContent = "login:"; write("guest", 650); }, 3600);
    later(() => { prompt.textContent = "password:"; command.textContent = "••••••••"; }, 5050);
    later(() => { prompt.textContent = "rin9@web:~$"; write("open /home", 700); }, 7150);
    steps.forEach(([time, message, label, value]) => timers.push(setTimeout(() => {
        line(message, value === 100);
        status.textContent = label;
        percent.textContent = String(value).padStart(2, "0") + "%";
        progress.style.width = value + "%";
    }, time)));
    timers.push(setTimeout(finish, 10000));
})();
