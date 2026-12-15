import { render, course, portraits } from "./scene.js?v=32";
const $ = (id) => document.getElementById(id);
const keys = new Set(),
    buttons = [...$("courses").children];
let level,
    points,
    width,
    state = "home",
    v = 0,
    x = 0,
    d = 0,
    angle = 0,
    time,
    index,
    miss,
    flash = 0,
    t = 0;

let versus = true,
    bots = [];
const modes = [...$("modes").children];
modes.forEach(
    (button, i) =>
        (button.onclick = () => {
            versus = i === 0;
            modes.forEach((item) =>
                item.classList.toggle("selected", item === button),
            );
        }),
);
// Each rider follows a different line through the gates. Speed includes
// lateral travel, acceleration out of the start and a cost for turning.
function makeBots() {
    return ["Aya", "Noé", "Kimi"].map((name, id) => {
        const lane = [-3.8, 3.7, 7.2][id];
        const line = [
            lane,
            ...points.map(
                (p, k) =>
                    p + [-2.6, 0.55, 3.15][id] + 0.73 * Math.sin(1.7 * k + id),
            ),
        ];
        return {
            id,
            name,
            line,
            x: lane,
            d: 0,
            v: 0,
            angle: 0,
            elapsed: 0,
            finish: 0,
        };
    });
}
function drive(bot, dt) {
    if (bot.finish) return;
    const { line, id } = bot;
    const k = Math.floor(bot.d / 75),
        u = bot.d / 75 - k;
    const delta = line[k + 1] - line[k];
    const slope = (delta * 6 * u * (1 - u)) / 75;
    bot.angle = Math.atan(slope);
    bot.elapsed += dt;
    const top =
        [24.8, 23.1, 21.8][id] +
        0.65 * Math.sin(bot.elapsed * 1.3 + id) -
        Math.abs(slope) * 3;
    bot.v = Math.min(top, bot.v + dt * [9.2, 10.6, 8.3][id]);
    bot.d += bot.v * Math.cos(bot.angle) * dt;
    const f = Math.min(1, bot.d / 75 - k);
    bot.x = line[k] + delta * f * f * (3 - 2 * f);
    if (bot.d >= points.length * 75) bot.finish = bot.elapsed;
}
function record() {
    return Number(localStorage.getItem("lagon19-" + level)) || Infinity;
}
function select(n) {
    level = n;
    width = n ? 5.5 : 8;
    points = n
        ? [
              0, 12, 21, 4, -13, -25, -8, 10, 23, 6, -12, 4, 19, 8, -10, -22,
              -4, 15, 7, 0,
          ]
        : [0, 8, 16, 8, -5, -16, -9, 5, 16, 9, -3, 0];
    buttons.forEach((b, i) => b.classList.toggle("selected", i === level));
    course(points, width);
    $("best").textContent =
        points.length +
        " portes   /   " +
        (record() < Infinity
            ? "Record local · " + record().toFixed(2) + " s"
            : "Premier chrono à établir");
}
buttons.forEach((b, i) => (b.onclick = () => select(i)));
select(0);
import { mix } from "./sound.js?v=41";
$("full").onclick = () =>
    document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen();
function display(running) {
    $("menu").hidden = running;
    document.body.classList.toggle("playing", running);
    $("hud").hidden = $("pause").hidden = !running;
    $("notice").textContent = "";
    keys.clear();
}
function start() {
    if (state !== "paused") {
        x = d = v = angle = index = miss = 0;
        time = -3;
        flash = 0;
        bots = versus ? makeBots() : [];
        $("rank").hidden = !versus;
        $("results").hidden = true;
    }
    state = "race";
    display(true);
    standings = "";
    window.focus();
}
function pause() {
    if (state !== "race") return;
    state = "paused";
    display(false);
    $("title").textContent = "PAUSE";
    $("info").textContent = "Chrono suspendu";
    $("modes").hidden = $("courses").hidden = $("best").hidden = true;
    $("home").hidden = false;
    $("go").textContent = "Reprendre";
    $("reset").hidden = false;
}
$("pause").onclick = pause;
$("go").onclick = start;
$("reset").onclick = () => {
    state = "home";
    start();
};
$("home").onclick = () => window.location.reload();
window.onblur = pause;
document.addEventListener("visibilitychange", () => {
    if (document.hidden) pause();
});
window.onkeydown = (e) => {
    if (e.code === "KeyP" && !e.repeat) {
        if (state === "paused") start();
        else pause();
    }
    if (e.key.startsWith("Arrow")) e.preventDefault();
    keys.add(e.key.toLowerCase());
};
window.onkeyup = (e) => keys.delete(e.key.toLowerCase());
for (const b of document.querySelectorAll("[data-key]")) {
    const key = b.dataset.key.toLowerCase();
    b.onpointerdown = (e) => {
        b.setPointerCapture(e.pointerId);
        keys.add(key);
    };
    b.onlostpointercapture =
        b.onpointercancel =
        b.onpointerup =
            () => keys.delete(key);
}
const down = (...names) => Number(names.some((k) => keys.has(k)));
function finish() {
    state = "done";
    display(false);
    const total = time + miss * 3,
        better = total < record();
    if (better) localStorage.setItem("lagon19-" + level, total);
    $("title").textContent = total.toFixed(2) + " s";
    $("title").style.fontSize = "min(10vh,10vw)";
    $("info").textContent =
        (better ? "Nouveau record ! " : "") +
        (index - miss) +
        "/" +
        index +
        " portes franchies · " +
        time.toFixed(2) +
        " s + " +
        miss * 3 +
        " s de pénalité";
    $("modes").hidden = $("courses").hidden = $("best").hidden = false;
    $("results").hidden = !versus;
    if (versus) {
        for (const b of bots) while (!b.finish) drive(b, 1 / 90);
        const scores = [...bots, { name: "Vous", finish: total, id: 3 }].sort(
            (a, b) => a.finish - b.finish || a.id - b.id,
        );
        const rank = scores.findIndex((b) => b.id === 3) + 1;
        $("title").textContent = rank === 1 ? "VICTOIRE" : rank + "ᵉ / 4";
        $("results").replaceChildren(
            ...scores.map((b, i) => {
                const item = document.createElement("span");
                item.textContent =
                    i + 1 + "  " + b.name + "  " + b.finish.toFixed(2) + " s";
                item.className = "pilot" + b.id;
                return item;
            }),
        );
    }
    $("home").hidden = false;
    $("reset").hidden = true;
    $("go").textContent = "Rejouer ↗";
    select(level);
    x = d = v = angle = 0;
}
function update(dt) {
    time += dt;
    if (time < 0) {
        $("notice").textContent = Math.ceil(-time);
        return;
    }
    bots.forEach((b) => drive(b, dt));
    const throttle = down("arrowup", "z", "w"),
        brake = down("arrowdown", "s");
    const steer = down("arrowright", "d") - down("arrowleft", "q", "a");
    angle += (steer * 0.69 - angle) * (1 - Math.exp(-dt * 4.9));
    v = Math.max(
        0,
        v +
            dt *
                (9.4 * throttle -
                    16 * brake -
                    1.15 -
                    0.012 * v * v -
                    Math.abs(angle) * v * 0.11),
    );
    x += Math.sin(angle) * v * dt;
    if (Math.abs(x) > 34) {
        x = Math.sign(x) * 34;
        v *= 0.7;
        angle = 0;
    }
    d += Math.cos(angle) * v * dt;
    if (d >= 75 * (index + 1)) {
        const hit = Math.abs(x - points[index]) < width - 0.45;
        if (!hit) miss++;
        $("notice").textContent = hit ? "PARFAIT" : "+3 s";
        flash = time + 0.85;
        if (++index === points.length) return finish();
    }
    if (time >= flash) $("notice").textContent = time < 0.9 ? "GO !" : "";
}
const drivers = ["Aya", "Noé", "Kimi", "Vous"];
const colors = ["#36b4ff", "#ffcc1e", "#ff46ac", "#ff5c24"];
let standings = "";
function showRank(order, waiting) {
    const key = (waiting ? "grid" : "race") + order.map((b) => b.id).join("");
    if (key === standings) return;
    standings = key;
    const rank = order.findIndex((b) => b.id === 3) + 1;
    const panel = $("rank");
    if (!panel.childElementCount) {
        panel.innerHTML =
            '<div id="place"></div><div id="leaders">' +
            drivers
                .map(
                    (name, i) =>
                        `<div id="row${i}" class="row" style="--paint:${colors[i]}"><span></span><img src="${portraits[i]}" alt=""><em>${name}</em></div>`,
                )
                .join("") +
            "</div>";
    }
    const badge = $("place");
    badge.hidden = waiting;
    if (!waiting && badge.dataset.place !== String(rank)) {
        badge.dataset.place = String(rank);
        badge.innerHTML =
            "<b>" + rank + "</b><sup>" + (rank === 1 ? "er" : "e") + "</sup>";
        badge.animate(
            [
                { transform: "scale(1.38) rotate(-8deg)" },
                { transform: "scale(1)" },
            ],
            { duration: 380, easing: "ease-out" },
        );
    }
    order.forEach((b, i) => {
        const row = $("row" + b.id);
        row.style.setProperty("--order", i);
        row.firstElementChild.textContent = waiting ? "•" : i + 1;
    });
}
let last = performance.now();
function frame(now) {
    let dt = Math.min(0.35, (now - last) * 0.001);
    last = now;
    if (state !== "paused") t += dt;
    if (state === "race") {
        while (dt > 0 && state === "race") {
            const step = Math.min(dt, 1 / 90);
            update(step);
            dt -= step;
        }
        if (state === "race") {
            if (versus) {
                const order = [...bots, { name: "Vous", d, id: 3 }].sort(
                    (a, b) => b.d - a.d || b.id - a.id,
                );
                showRank(order, time <= 0);
            }
            $("timer").textContent =
                Math.max(0, time).toFixed(2) + " s  + " + miss * 3 + " s";
            const offset = points[index] - x;
            $("next").textContent =
                index +
                1 +
                " / " +
                points.length +
                "  ·  " +
                (Math.abs(offset) < width - 0.45
                    ? "↑"
                    : offset > 0
                      ? "→"
                      : "←") +
                " " +
                Math.ceil((index + 1) * 75 - d) +
                " m";
            $("speed").textContent = Math.round(v * 3.6) + " km/h";
            $("track").firstElementChild.style.width =
                (d / (points.length * 75)) * 100 + "%";
        }
    }
    mix(state, v, t, time);
    if (state !== "paused") render(t, x, d, v, angle, state !== "race", bots);
    requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
