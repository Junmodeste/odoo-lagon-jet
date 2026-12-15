const $ = (id) => document.getElementById(id);
const audioButton = $("audio"),
    track = $("trackAudio"),
    song = $("song");
let context,
    master,
    rev,
    water,
    filter,
    engine,
    tone,
    enabled = false,
    lastCount = 0,
    source = "";
function connectAudio() {
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = 0;
    master.connect(context.destination);
    engine = context.createOscillator();
    engine.type = "sawtooth";
    tone = context.createOscillator();
    tone.type = "triangle";
    filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = 0.6;
    rev = context.createGain();
    rev.gain.value = 0;
    engine.connect(filter);
    tone.connect(filter);
    filter.connect(rev).connect(master);
    engine.start();
    tone.start();
    const noise = context.createBuffer(
        1,
        context.sampleRate * 2,
        context.sampleRate,
    );
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    const waves = context.createBufferSource();
    waves.buffer = noise;
    waves.loop = true;
    const swell = context.createBiquadFilter();
    swell.type = "bandpass";
    swell.frequency.value = 1050;
    swell.Q.value = 0.48;
    water = context.createGain();
    water.gain.value = 0;
    waves.connect(swell).connect(water).connect(master);
    waves.start();
}
function beep(freq, duration, delay = 0) {
    const osc = context.createOscillator(),
        amp = context.createGain(),
        at = context.currentTime + delay;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(0.0001, at);
    amp.gain.exponentialRampToValueAtTime(0.16, at + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    osc.connect(amp).connect(master);
    osc.start(at);
    osc.stop(at + duration + 0.02);
}
function startTrack() {
    if (!enabled) return;
    if (source) {
        song.hidden = true;
        track.volume = 0.52;
        track.play().catch(() => {
            if (source && enabled)
                $("music").options[2].textContent = "Fichier illisible";
        });
        return;
    }
    if ($("music").value === "motor") return;
    if (!song.firstElementChild) {
        const frame = document.createElement("iframe");
        frame.title = "Himra — DJOROBITÉ";
        frame.allow =
            "autoplay; encrypted-media; picture-in-picture; fullscreen";
        frame.referrerPolicy = "strict-origin-when-cross-origin";
        frame.src =
            "https://widget.deezer.com/widget/dark/track/4033831161?autoplay=true";
        song.append(frame);
    }
    song.hidden = false;
}
function stopTrack() {
    song.hidden = true;
    song.replaceChildren();
    track.pause();
}
async function setSound(on) {
    enabled = on;
    audioButton.setAttribute("aria-pressed", String(on));
    audioButton.textContent = on ? "Son · ON" : "Son · OFF";
    if (!on) {
        if (context) master.gain.setTargetAtTime(0, context.currentTime, 0.008);
        stopTrack();
        return;
    }
    startTrack();
    try {
        if (!context) connectAudio();
        await context.resume();
        if (!enabled) return;
        master.gain.setTargetAtTime(0.82, context.currentTime, 0.012);
        beep(659, 0.22);
        beep(988, 0.31, 0.095);
    } catch {
        audioButton.textContent = "Réessayer le son";
        enabled = false;
        stopTrack();
    }
}
audioButton.onclick = () => setSound(!enabled);
$("music").onchange = () => {
    if ($("music").value === "file") {
        $("file").click();
        return;
    }
    stopTrack();
    if (source) {
        URL.revokeObjectURL(source);
        source = "";
        track.removeAttribute("src");
    }
    if ($("music").value === "himra") setSound(true);
};
$("file").oncancel = () => {
    $("music").value = source ? "file" : "himra";
};
$("file").onchange = () => {
    const file = $("file").files[0];
    if (!file) return;
    stopTrack();
    if (source) URL.revokeObjectURL(source);
    source = URL.createObjectURL(file);
    track.src = source;
    setSound(true);
};
function mix(state, v, t, time) {
    if (!enabled || !context) return;
    const now = context.currentTime,
        racing = state === "race",
        accelerating = racing && time >= 0;
    const hz = 91 + v * 5.2 + Math.sin(t * 29) * 2.9;
    engine.frequency.setTargetAtTime(hz, now, 0.042);
    tone.frequency.setTargetAtTime(hz * 2.016, now, 0.042);
    filter.frequency.setTargetAtTime(425 + v * 29, now, 0.07);
    rev.gain.setTargetAtTime(racing ? 0.132 + v * 0.002 : 0.052, now, 0.065);
    water.gain.setTargetAtTime(
        0.046 + 0.019 * Math.sin(t * 1.4) + (accelerating ? v * 0.004 : 0),
        now,
        0.075,
    );
    const n = racing ? Math.max(0, Math.ceil(-time)) : -1;
    if (n !== lastCount && n >= 0 && time < 0.4)
        beep(n ? 550 : 1100, n ? 0.18 : 0.48);
    lastCount = n;
}
export { mix };

