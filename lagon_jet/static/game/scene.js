import * as T from "../lib/three.module.js";
const { sin, cos, PI } = Math;
const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(57, 1, 0.08, 600);
let renderer;
try {
    renderer = new T.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
    });
} catch (error) {
    document.querySelector("main").innerText =
        "WebGL 2 indisponible. Active l’accélération graphique du navigateur puis recharge le jeu.";
    throw error;
}
document.body.append(renderer.domElement);
function resize() {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(
        Math.min(
            devicePixelRatio,
            1.35,
            Math.sqrt(1800000 / (innerWidth * innerHeight)),
        ),
    );
    renderer.setSize(innerWidth, innerHeight);
}
window.addEventListener("resize", resize);
resize();
import { RGBELoader } from "../lib/RGBELoader.js";
scene.fog = new T.FogExp2(0xb4d2de, 0.0051);
scene.add(new T.HemisphereLight(0xf8fcff, 0x8aa7bb, 1.18));
const sun = new T.DirectionalLight(0xffe1b3, 2.18);
sun.position.set(8, 7, -3);
scene.add(sun, sun.target);
const loader = new T.TextureLoader();
function tex(name, repeatX, repeatY) {
    const m = loader.load("./textures/" + name + ".jpg");
    m.wrapS = m.wrapT = T.RepeatWrapping;
    m.colorSpace = T.SRGBColorSpace;
    m.repeat.set(repeatX, repeatY);
    m.anisotropy = 4;
    return m;
}
const sand = tex("coast_sand_01", 9, 128),
    stone = tex("rock_face_03", 4, 2),
    bark = tex("palm_tree_bark", 1, 6);
let seed = 41085;
function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
}
const sky = new T.Mesh(
    new T.SphereGeometry(490, 48, 32),
    new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        uniforms: { hdr: { value: null }, loaded: { value: false } },
        vertexShader: `varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `varying vec3 v;uniform bool loaded;uniform sampler2D hdr;
void main(){vec3 d=normalize(v);
vec2 uv=vec2(fract(atan(d.z,d.x)*.159155+.26),asin(clamp(d.y,-1.,1.))*.31831+.5);
vec3 sky=vec3(.18,.52,.80);
if(loaded){
vec3 h=texture2D(hdr,uv).rgb;
sky=pow(1.-exp(-h*1.7),vec3(.47));
sky*=vec3(.82,.96,1.075);sky=mix(vec3(dot(sky,vec3(.3,.59,.11))),sky,1.45);
}
float glare=max(0.,dot(normalize(vec3(.59,.35,-1.)),d));
gl_FragColor=vec4(mix(vec3(.875,.907,.92),sky,smoothstep(-.06,.24,d.y))+.22*pow(glare,8.)+pow(glare,450.),1.);
}`,
    }),
);
scene.add(sky);
new RGBELoader().load("./textures/sky.hdr", (texture) => {
    texture.wrapS = T.RepeatWrapping;
    sky.material.uniforms.hdr.value = texture;
    sky.material.uniforms.loaded.value = true;
    const source = texture.image.data,
        small = new Uint16Array(256 * 128 * 4);
    for (let y = 0; y < 128; y++)
        for (let x = 0; x < 256; x++) {
            const p = (y * 8 * 2048 + x * 8) * 4;
            small.set(source.subarray(p, p + 4), (y * 256 + x) * 4);
        }
    const env = new T.DataTexture(
        small,
        256,
        128,
        T.RGBAFormat,
        T.HalfFloatType,
    );
    env.flipY = texture.flipY;
    env.mapping = T.EquirectangularReflectionMapping;
    env.needsUpdate = true;
    scene.environment = env;
    scene.environmentIntensity = 0.48;
});
// Periodic waves in two directions, sampled at different scales in the shader.
function rippleTexture() {
    const n = 256,
        slopes = new Uint8Array(n * n * 4),
        h = new Float32Array(n * n);
    for (let j = 0; j < 48; j++) {
        const k = 3 + random() ** 2 * 44,
            phase = random() * 6.28;
        const a = (Math.round(k * (random() - 0.5) * 1.55) * 2 * PI) / n,
            b = (Math.round(k) * 2 * PI) / n;
        for (let y = 0; y < n; y++)
            for (let x = 0; x < n; x++)
                h[y * n + x] += sin(x * a + y * b + phase) / k;
    }
    for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
            const p = y * n + x;
            slopes[4 * p] = T.MathUtils.clamp(
                128 + (h[p] - h[y * n + ((x + 1) % n)]) * 260,
                0,
                255,
            );
            slopes[4 * p + 1] = T.MathUtils.clamp(
                128 + (h[p] - h[((y + 1) % n) * n + x]) * 260,
                0,
                255,
            );
            slopes[4 * p + 2] = Math.min(255, Math.abs(h[p]) * 150);
            slopes[4 * p + 3] = 255;
        }
    const map = new T.DataTexture(slopes, n, n);
    map.generateMipmaps = true;
    map.minFilter = T.LinearMipmapLinearFilter;
    map.magFilter = T.LinearFilter;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.needsUpdate = true;
    return map;
}
const reflection = new T.WebGLRenderTarget(640, 360);
const mirror = new T.PerspectiveCamera(),
    direction = new T.Vector3();
const sea = new T.Mesh(
    new T.PlaneGeometry(540, 540, 216, 216).rotateX(-PI / 2),
    new T.ShaderMaterial({
        uniforms: {
            time: { value: 0 },
            pilot: { value: new T.Vector3() },
            rivals: { value: Array.from({ length: 3 }, () => new T.Vector3()) },
            ripples: { value: rippleTexture() },
            reflection: { value: reflection.texture },
        },
        vertexShader: `uniform float time;varying vec3 p;varying vec4 proj;void main(){p=(modelMatrix*vec4(position,1.)).xyz;proj=projectionMatrix*viewMatrix*vec4(p,1.);p.y=.16*sin(p.x*.45+p.z*.64+time*2.)+.09*sin(p.x*.7-p.z*.33+time*1.4);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
        fragmentShader: `varying vec3 p;varying vec4 proj;uniform float time;uniform vec3 pilot;uniform vec3 rivals[3];uniform sampler2D ripples;uniform sampler2D reflection;
float foam(vec2 q,float h){
float tail=max(0.,q.y);
float width=.52+.31*tail;
float edge=abs(abs(q.x)-width);
return smoothstep(-.8,.85,q.y)*exp(-.16*tail)*smoothstep(.09,.65,h-edge*.72+max(0.,1.-abs(q.x)*.86)*.27);
}
void main(){
float t=time;vec2 uv=p.xz;
vec3 a=texture2D(ripples,uv*.071+vec2(.012,t*.036)).rgb;
vec3 b=texture2D(ripples,uv.yx*.137-vec2(.032*t,.015*t)).rgb;
vec3 c=texture2D(ripples,uv*.43+vec2(.04*t,-.09*t)).rgb;
vec2 slope=(a.xy-.5)*.38+(b.yx-.5)*.23+(c.xy-.5)*.13;
slope+=vec2(.057,.079)*cos(dot(uv,vec2(.45,.64))+t*2.);
vec3 n=normalize(vec3(slope.x,1.,slope.y));
vec3 eye=normalize(cameraPosition-p);vec3 r=reflect(-eye,n);
float fres=pow(1.-clamp(dot(n,eye),0.,1.),3.);
vec2 st=proj.xy/proj.w*.5+.5;
vec3 reflectionColor=texture2D(reflection,vec2(st.x,1.-st.y)+slope*vec2(.14,.29)).rgb;
float sand=smoothstep(16.,56.,abs(uv.x)+a.z*5.+sin(uv.y*.13)*3.);
vec3 base=mix(vec3(.001,.235,.295),vec3(.02,.65,.53),sand);
base*=.72+.26*a.z+.16*b.z+.15*sin(uv.y*.42+uv.x*.27);
vec3 color=mix(base,reflectionColor,.11+.64*fres);
float sun=max(0.,dot(r,normalize(vec3(.52,.37,-1.))));
color+=vec3(1.,.89,.69)*(.42*pow(sun,110.)+3.4*pow(sun,1150.));
vec2 q=uv-pilot.xy;
color*=1.-.74*exp(-q.x*q.x*2.2-q.y*q.y*.4);
float bubbles=.42*a.z+.72*b.z+.48*c.z;
float wake=pilot.z*foam(q,bubbles);
for(int i=0;i<3;i++)wake+=rivals[i].z*foam(uv-rivals[i].xy,bubbles);
color=mix(color,vec3(.81,.97,1.),min(1.,wake*1.34));
gl_FragColor=vec4(mix(color,vec3(.46,.66,.74),smoothstep(38.,195.,length(p-cameraPosition))),1.);
#include <colorspace_fragment>
}`,
    }),
);
scene.add(sea);
function drawReflection() {
    mirror.copy(camera);
    mirror.position.y *= -1;
    camera.getWorldDirection(direction);
    direction.y *= -1;
    mirror.lookAt(direction.add(mirror.position));
    sea.visible = false;
    jet.visible = false;
    renderer.setRenderTarget(reflection);
    renderer.render(scene, mirror);
    renderer.setRenderTarget(null);
    sea.visible = true;
    jet.visible = true;
}
function group(parent, x = 0, y = 0, z = 0) {
    const g = new T.Group();
    parent.add(g);
    g.position.set(x, y, z);
    return g;
}
const ball = new T.SphereGeometry(1, 20, 14),
    cube = new T.BoxGeometry(),
    tube = new T.CylinderGeometry(1, 1, 1, 16),
    rock = new T.DodecahedronGeometry(1);
const materials = new Map();
function shape(g, geo, color, x, y, z, w, h, l) {
    if (!materials.has(color))
        materials.set(
            color,
            new T.MeshStandardMaterial({ color, roughness: 0.33 }),
        );
    const m = new T.Mesh(geo, materials.get(color));
    m.position.set(x, y, z);
    m.scale.set(w, h, l);
    g.add(m);
    return m;
}
function rod(g, color, a, b, width) {
    const v = new T.Vector3(...a),
        u = new T.Vector3(...b),
        mid = v.clone().lerp(u, 0.5),
        m = shape(
            g,
            tube,
            color,
            ...mid.toArray(),
            width,
            v.distanceTo(u),
            width,
        );
    m.quaternion.setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        u.sub(v).normalize(),
    );
    return m;
}
const dark = 0x101d2b,
    orange = 0xff4a13,
    white = 0xfaf9ec,
    mint = 0x00f5cd;
const jet = group(scene);

// Cross sections run from bow to stern. Keep the hard chines between panels.
function fairing(sections, colors) {
    const rings = sections.map(([z, w, y, h]) =>
        [
            [0, 0],
            [0.74, 0.05],
            [1, 0.38],
            [0.97, 0.56],
            [0.73, 0.95],
            [0, 1],
            [-0.73, 0.95],
            [-0.97, 0.56],
            [-1, 0.38],
            [-0.74, 0.05],
        ].map(([a, b]) => [w * a, y + b * h, z]),
    );
    const faces = new Map();
    for (let j = 0; j < 10; j++) {
        const key = colors[Math.min(j, 9 - j)];
        if (!faces.has(key)) faces.set(key, []);
        const k = (j + 1) % 10;
        for (let i = 1; i < rings.length; i++) {
            const a = rings[i - 1],
                b = rings[i];
            faces
                .get(key)
                .push(...a[j], ...a[k], ...b[j], ...a[k], ...b[k], ...b[j]);
        }
    }
    for (const [color, vertices] of faces) {
        const g = new T.BufferGeometry();
        g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
        g.computeVertexNormals();
        shape(jet, g, color, 0, 0, 0, 1, 1, 1);
    }
}
const graphite = 0x26394b;
fairing(
    [
        [-2, 0.015, 0.49, 0.12],
        [-1.75, 0.39, 0.16, 0.54],
        [-1.21, 0.619, -0.08, 0.78],
        [-0.65, 0.675, -0.16, 0.75],
        [0.15, 0.645, -0.2, 0.65],
        [1.24, 0.59, -0.12, 0.54],
        [1.63, 0.53, -0.03, 0.43],
        [1.64, 0.01, 0.16, 0.01],
    ],
    [dark, graphite, dark, orange, white],
);
fairing(
    [
        [-1.94, 0.01, 0.56, 0.04],
        [-1.56, 0.374, 0.49, 0.32],
        [-0.95, 0.51, 0.47, 0.55],
        [-0.64, 0.47, 0.46, 0.55],
        [-0.25, 0.31, 0.37, 0.3],
        [-0.1, 0.02, 0.39, 0.05],
    ],
    [dark, orange, white, orange, graphite],
);
fairing(
    [
        [-0.42, 0.04, 0.5, 0.17],
        [-0.13, 0.27, 0.43, 0.32],
        [0.34, 0.316, 0.4, 0.34],
        [0.77, 0.36, 0.39, 0.47],
        [1.24, 0.32, 0.39, 0.39],
        [1.34, 0.25, 0.4, 0.26],
        [1.35, 0.01, 0.41, 0.01],
    ],
    [dark, orange, white, dark, dark],
);
shape(jet, cube, graphite, 0, 0.396, 1.44, 1.02, 0.085, 0.395);
for (let j = 0; j < 8; j++)
    shape(jet, cube, dark, 0, 0.445, 1.28 + 0.045 * j, 0.88, 0.022, 0.024);
for (const s of [-1, 1]) {
    rod(jet, graphite, [s * 0.36, 0.55, 1.14], [s * 0.42, 0.5, 1.46], 0.035);
    rod(jet, dark, [s * 0.42, 0.5, 1.46], [s * 0.42, 0.4, 1.49], 0.034);
    rod(jet, orange, [s * 0.41, 0.45, 1.51], [s * 0.54, 0.42, 1.47], 0.042);
    rod(jet, white, [s * 0.57, 0.303, 0.02], [s * 0.536, 0.31, 1.27], 0.021);
    rod(jet, graphite, [s * 0.36, 0.9, -0.85], [s * 0.59, 1.04, -0.91], 0.03);
    shape(jet, ball, dark, s * 0.586, 1.05, -0.9, 0.143, 0.072, 0.081);
    shape(jet, ball, 0x83daca, s * 0.586, 1.05, -0.87, 0.119, 0.055, 0.063);
    for (let j = 0; j < 4; j++)
        shape(
            jet,
            cube,
            dark,
            s * (0.49 + j * 0.012),
            0.72 - j * 0.028,
            -0.93 + j * 0.1,
            0.047,
            0.17,
            0.056,
        ).rotation.x = 0.52;
    shape(jet, ball, 0xd7fff7, s * 0.325, 0.685, -1.55, 0.135, 0.039, 0.109);
    shape(jet, ball, 0xff1711, s * 0.31, 0.327, 1.637, 0.165, 0.042, 0.027);
}
for (const [z, r, c] of [
    [1.64, 0.18, graphite],
    [1.72, 0.14, dark],
    [1.785, 0.11, 0x708794],
    [1.795, 0.087, 0x000512],
])
    shape(jet, tube, c, 0, 0.135, z, r, 0.113, r).rotation.x = PI / 2;
rod(jet, graphite, [0, 0.62, -0.72], [0, 1, -0.53], 0.085);
shape(jet, ball, 0x102c40, 0, 0.963, -1.035, 0.308, 0.193, 0.12).rotation.x =
    0.66;
function decal(parent, text, w, h, x, y, z) {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 180;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.font = "italic 1000 145px Arial";
    ctx.textAlign = "center";
    ctx.fillText(text, 256, 142, 490);
    const texture = new T.CanvasTexture(c);
    texture.colorSpace = T.SRGBColorSpace;
    const m = new T.Mesh(
        new T.PlaneGeometry(w, h),
        new T.MeshBasicMaterial({
            map: texture,
            transparent: true,
            depthWrite: false,
        }),
    );
    m.position.set(x, y, z);
    parent.add(m);
    return m;
}

for (const s of [-1, 1]) {
    const mark = decal(jet, "JET 07", 0.68, 0.148, s * 0.611, 0.221, 0.7);
    mark.rotation.order = "YXZ";
    mark.rotation.y = s * 1.52;
    mark.rotation.x = -0.099;
}

// Ring profiles form the fabric, flotation vest and the shell of the helmet.
const suit = 0x141b24,
    trim = 0x344151,
    visor = 0x113149,
    gold = 0xeb9b2f;
function profile(parent, color, sections, count = 24) {
    const verts = [],
        idx = [],
        uv = [];
    sections.forEach(([y, rx, rz, z], i) => {
        for (let j = 0; j <= count; j++) {
            const a = (PI * 2 * j) / count;
            verts.push(rx * sin(a), y, z + rz * cos(a));
            uv.push(j / count, i / (sections.length - 1));
            const k = i * (count + 1) + j;
            if (i && j)
                idx.push(
                    k - count - 2,
                    k - count - 1,
                    k,
                    k - count - 2,
                    k,
                    k - 1,
                );
        }
    });
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return shape(parent, geo, color, 0, 0, 0, 1, 1, 1);
}
function limb(parent, color, from, to, radii) {
    const vec = new T.Vector3(...to).sub(new T.Vector3(...from));
    const limb = profile(
        parent,
        color,
        radii.map((r, i) => [
            (i * vec.length()) / (radii.length - 1),
            r,
            r * 0.93,
            0,
        ]),
        16,
    );
    limb.position.set(...from);
    limb.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), vec.normalize());
    return limb;
}
const rider = group(jet, 0, 0.755, 0.19);
rider.name = "pilot";
rod(rider, dark, [-0.478, 0.241, -0.714], [0.478, 0.241, -0.714], 0.038);
profile(rider, suit, [
    [-0.08, 0.18, 0.17, 0.012],
    [0.045, 0.225, 0.192, 0.02],
    [0.18, 0.179, 0.139, -0.028],
    [0.34, 0.19, 0.15, -0.08],
    [0.52, 0.235, 0.17, -0.14],
    [0.6, 0.221, 0.144, -0.174],
    [0.65, 0.105, 0.09, -0.19],
]);
profile(rider, orange, [
    [0.123, 0.175, 0.14, -0.005],
    [0.145, 0.211, 0.167, -0.008],
    [0.205, 0.213, 0.17, -0.033],
    [0.29, 0.203, 0.166, -0.061],
    [0.409, 0.225, 0.176, -0.1],
    [0.53, 0.245, 0.183, -0.14],
    [0.613, 0.232, 0.151, -0.172],
    [0.645, 0.155, 0.145, -0.187],
    [0.662, 0.09, 0.102, -0.195],
]);
for (const y of [0.189, 0.312]) {
    const v = -0.033 - (y - 0.19) * 0.31;
    profile(rider, dark, [
        [y - 0.028, 0.208, 0.16, v],
        [y - 0.023, 0.216, 0.18, v + 0.01],
        [y + 0.023, 0.217, 0.18, v - 0.007],
        [y + 0.028, 0.207, 0.163, v - 0.011],
    ]);
    shape(rider, cube, trim, 0, y, v + 0.184, 0.083, 0.049, 0.014);
}
const back = group(rider, 0, 0.487, 0.062);
back.name = "bib";
back.rotation.x = -0.34;
shape(back, cube, dark, 0, 0, 0, 0.256, 0.235, 0.044);
decal(back, "07", 0.21, 0.135, 0, 0.012, 0.024);
decal(back, "LAGON", 0.178, 0.04, 0, -0.074, 0.024);
profile(rider, dark, [
    [0.6, 0.106, 0.11, -0.19],
    [0.69, 0.085, 0.085, -0.2],
    [0.78, 0.089, 0.09, -0.22],
]);
const head = group(rider, 0, 0.816, -0.218);
head.name = "helmet";
profile(
    head,
    orange,
    [
        [-0.161, 0.115, 0.142, -0.026],
        [-0.138, 0.147, 0.186, -0.036],
        [-0.048, 0.167, 0.192, -0.009],
        [0.041, 0.168, 0.188, 0],
        [0.105, 0.144, 0.16, 0.009],
        [0.149, 0.104, 0.116, 0.01],
        [0.171, 0.055, 0.065, 0.012],
        [0.179, 0, 0, 0.013],
    ],
    40,
);
profile(
    head,
    dark,
    [
        [-0.17, 0.097, 0.127, -0.026],
        [-0.155, 0.129, 0.159, -0.026],
        [-0.139, 0.149, 0.19, -0.034],
    ],
    40,
);
profile(
    head,
    white,
    [
        [-0.078, 0.164, 0.192, -0.018],
        [-0.056, 0.169, 0.194, -0.013],
    ],
    40,
);
const lens = shape(
    head,
    new T.SphereGeometry(1, 48, 20, 0, PI, 0.94, 1.25),
    visor,
    0,
    0.008,
    -0.002,
    0.175,
    0.144,
    0.22,
);
lens.rotation.y = PI;
const glass = materials.get(visor);
glass.roughness = 0.115;
glass.metalness = 0.6;
glass.envMapIntensity = 2.4;
shape(head, ball, dark, 0, 0.086, -0.095, 0.166, 0.019, 0.144);
shape(head, ball, orange, 0, -0.114, -0.162, 0.109, 0.048, 0.079);
shape(head, cube, dark, 0, -0.118, -0.239, 0.117, 0.026, 0.018);
shape(head, ball, dark, 0, 0.032, 0.183, 0.105, 0.031, 0.012);
decal(head, "LJ", 0.087, 0.037, 0, 0.032, 0.197);
for (const s of [-1, 1]) {
    const at = (x, y, z) => [s * x, y, z];
    shape(head, ball, dark, ...at(0.161, 0.011, 0), 0.022, 0.048, 0.049);
    shape(head, ball, trim, ...at(0.181, 0.011, 0), 0.006, 0.027, 0.028);
    shape(
        head,
        ball,
        white,
        ...at(0.073, 0.127, 0.004),
        0.022,
        0.036,
        0.112,
    ).rotation.z = s * -0.37;
    rod(rider, suit, at(0.151, 0.366, 0.049), at(0.159, 0.596, -0.078), 0.024);
    rod(rider, white, at(0.16, 0.517, -0.014), at(0.159, 0.584, -0.052), 0.021);
    shape(rider, ball, suit, ...at(0.223, 0.535, -0.166), 0.103, 0.114, 0.111);
    limb(
        rider,
        suit,
        at(0.228, 0.55, -0.171),
        at(0.359, 0.294, -0.275),
        [0.089, 0.093, 0.084, 0.086, 0.077, 0.068],
    );
    limb(
        rider,
        orange,
        at(0.267, 0.474, -0.203),
        at(0.283, 0.439, -0.217),
        [0.094, 0.089],
    );
    limb(
        rider,
        white,
        at(0.295, 0.419, -0.224),
        at(0.301, 0.408, -0.228),
        [0.089, 0.088],
    );
    shape(
        rider,
        ball,
        0x955236,
        ...at(0.359, 0.295, -0.276),
        0.067,
        0.066,
        0.069,
    );
    limb(
        rider,
        0x955236,
        at(0.359, 0.296, -0.272),
        at(0.408, 0.241, -0.687),
        [0.064, 0.074, 0.073, 0.063, 0.059, 0.048, 0.046, 0.047],
    );
    limb(
        rider,
        suit,
        at(0.393, 0.257, -0.562),
        at(0.41, 0.24, -0.698),
        [0.059, 0.056, 0.059, 0.064],
    );
    limb(
        rider,
        orange,
        at(0.396, 0.254, -0.582),
        at(0.399, 0.25, -0.604),
        [0.06, 0.059],
    );
    shape(rider, ball, suit, ...at(0.408, 0.244, -0.711), 0.075, 0.066, 0.084);
    shape(
        rider,
        ball,
        orange,
        ...at(0.406, 0.297, -0.717),
        0.059,
        0.021,
        0.052,
    );
    shape(jet, cube, dark, ...at(0.493, 0.397, 0.21), 0.17, 0.047, 1.33);
    limb(
        jet,
        suit,
        at(0.118, 0.784, 0.237),
        at(0.366, 0.646, -0.232),
        [0.116, 0.129, 0.126, 0.117, 0.106, 0.099],
    );
    shape(jet, ball, trim, ...at(0.369, 0.643, -0.22), 0.108, 0.103, 0.108);
    limb(
        jet,
        suit,
        at(0.366, 0.646, -0.22),
        at(0.461, 0.52, 0.275),
        [0.097, 0.089, 0.094, 0.092, 0.078, 0.061],
    );
    shape(jet, ball, dark, ...at(0.465, 0.476, 0.187), 0.086, 0.074, 0.174);
    shape(jet, cube, trim, ...at(0.466, 0.433, 0.18), 0.151, 0.026, 0.284);
}
materials.get(suit).roughness = 0.82;
materials.get(0x955236).roughness = 0.77;
materials.get(trim).roughness = 0.7;
jet.traverse((m) => {
    if (m.isMesh && !m.material.map) {
        m.castShadow = true;
        m.receiveShadow = true;
    }
});
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
sun.castShadow = true;
sun.shadow.mapSize.set(768, 768);
Object.assign(sun.shadow.camera, {
    left: -2.45,
    right: 2.45,
    top: 2.45,
    bottom: -2.45,
    near: 0.5,
    far: 22,
});
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.normalBias = 0.009;
sun.shadow.bias = -0.00018;
const land = group(scene);
const roof = new T.ConeGeometry(1, 1, 4).rotateY(PI / 4);
const umbrella = new T.ConeGeometry(1, 1, 12);
function bungalow(x, z) {
    const villa = group(land, x, 0, z);
    for (const a of [-1, 1])
        for (const b of [-1, 1]) {
            shape(
                villa,
                tube,
                0x593928,
                a * 3.4,
                0.57,
                b * 3.4,
                0.18,
                3.6,
                0.18,
            );
            shape(
                villa,
                cube,
                0xffefcd,
                a * 2.85,
                3.21,
                b * 2.85,
                0.29,
                3.54,
                0.29,
            );
        }
    shape(villa, cube, 0x74402b, 0, 1.6, 0, 8.8, 0.35, 8.8);
    shape(villa, cube, 0x164b59, 0, 3.18, 0, 5.6, 3.05, 5.6);
    shape(villa, roof, 0x784429, 0, 6, 0, 7.4, 3.2, 7.4);
    shape(villa, roof, 0xa06c3e, 0, 6.23, 0, 7.4, 3.2, 7.4);
    for (const side of [-1, 1]) {
        shape(villa, cube, 0x593620, side * 4, 2.64, 0, 0.12, 0.105, 8.2);
        for (let j = -4; j <= 4; j++)
            shape(villa, cube, 0xf3d796, side * 4, 2.2, j, 0.07, 0.93, 0.07);
    }
    for (let j = -2; j <= 2; j++)
        shape(villa, cube, 0xfed79c, 0, 3.15, j, 5.7, 3, 0.083);
}
for (let side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
        const z = 12 - i * 196 + side * 43;
        shape(land, cube, 0xb3855c, side * 55, 1.2, z, 29, 0.37, 2.6);
        for (let j = 0; j < 7; j++)
            for (let s of [-1, 1])
                shape(
                    land,
                    tube,
                    0x633f2a,
                    side * (41 + j * 4),
                    0.72,
                    z + s * 1.23,
                    0.15,
                    3.4,
                    0.15,
                );
        bungalow(side * 40, z - 5.4);
        bungalow(side * 46, z + 5.4);
        for (let j = 0; j < 5; j++) {
            const beach = group(
                land,
                side * (shore(z - 24 - j * 6, side) + 1),
                0,
                z - 24 - j * 6,
            );
            shape(beach, tube, white, 0, 1.85, 0, 0.059, 3.7, 0.059);
            shape(
                beach,
                umbrella,
                j % 2 ? orange : white,
                0,
                3.8,
                0,
                2.2,
                1.1,
                2.2,
            );
        }
    }
}
for (let i = 0; i < 4; i++) {
    const beacon = group(land, (i % 2 ? -1 : 1) * 52, 0, -95 - i * 400);
    shape(beacon, rock, 0x58656b, 0, -1, 0, 9, 4, 10);
    for (let j = 0; j < 6; j++)
        shape(
            beacon,
            tube,
            j % 2 ? white : orange,
            0,
            3 + j * 2.7,
            0,
            3.04 - 0.22 * j,
            2.73,
            3.04 - 0.22 * j,
        );
    shape(beacon, tube, dark, 0, 18, 0, 2.9, 0.6, 2.9);
    shape(beacon, tube, 0xffde81, 0, 19.3, 0, 1.6, 2.12, 1.6);
    shape(beacon, umbrella, orange, 0, 21, 0, 2.36, 1.65, 2.36);
}

// Sandbanks rise continuously out of the water. Faces darken inland under the canopy.
function shore(z, side) {
    return (
        48 + 4 * sin(z * 0.04 + side) + 3 * cos(z * 0.095) + 3 * sin(z * 0.015)
    );
}
for (const side of [-1, 1]) {
    const strip = new T.PlaneGeometry(1, 1, 18, 540);
    const pos = strip.attributes.position,
        colors = [];
    for (let i = 0; i < pos.count; i++) {
        const z = -820 + pos.getY(i) * 2040,
            u = (pos.getX(i) + 0.5) * 90;
        const y =
            -2 +
            Math.min(6, u * 0.265) +
            Math.max(0, u - 20) * (0.22 + 0.1 * sin(0.035 * z)) +
            0.077 * sin(0.7 * z) +
            random() * 0.22;
        pos.setXYZ(i, side * (shore(z, side) + u - 7), y, z);
        const shade = 1 - 0.86 * T.MathUtils.smoothstep(u, 13, 25);
        colors.push(shade, shade, shade);
    }
    strip.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    strip.computeVertexNormals();
    scene.add(
        new T.Mesh(
            strip,
            new T.MeshStandardMaterial({
                map: sand,
                side: T.DoubleSide,
                vertexColors: true,
                color: 0xfff4df,
            }),
        ),
    );
}
function painted(draw) {
    const sheet = document.createElement("canvas");
    sheet.width = sheet.height = 512;
    draw(sheet.getContext("2d"));
    const map = new T.CanvasTexture(sheet);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 2;
    return map;
}
const crown = painted((ctx) => {
    function spray(x, y, size) {
        for (let i = 0; i < 145; i++) {
            const a = random() * PI * 2,
                r = Math.sqrt(random()) * size;
            const u = x + cos(a) * r,
                v = y + sin(a) * r * 0.83;
            ctx.fillStyle =
                "hsl(" +
                (74 + random() * 38) +
                " 43% " +
                (14 + (1 - v / 512) * 23 + random() * 14) +
                "%)";
            ctx.beginPath();
            ctx.ellipse(
                u,
                v,
                4 + random() * 10,
                3 + random() * 4,
                a,
                0,
                PI * 2,
            );
            ctx.fill();
        }
    }
    for (let i = 0; i < 74; i++) {
        const a = random() * PI * 2,
            r = Math.sqrt(random()) * 188;
        spray(256 + r * cos(a), 242 + sin(a) * r, 33 + random() * 39);
    }
});
const treePlane = new T.PlaneGeometry();
const treeMat = new T.MeshBasicMaterial({
    map: crown,
    color: 0x9aab81,
    alphaTest: 0.34,
    side: T.DoubleSide,
});
const frond = painted((ctx) => {
    ctx.fillStyle = "#717828";
    ctx.fillRect(0, 251, 512, 8);
    for (let s of [-1, 1])
        for (let i = 0; i < 88; i++) {
            const x = i * 5.76,
                w = (0.22 + 0.75 * sin((PI * i) / 91)) * (163 + random() * 76),
                l = (512 - x) * (0.12 + random() * 0.16);
            ctx.fillStyle =
                "hsl(" +
                (69 + random() * 34) +
                " 57% " +
                (16 + random() * 23) +
                "%)";
            ctx.beginPath();
            ctx.moveTo(x, 256);
            ctx.quadraticCurveTo(
                x + l * 0.35,
                256 + s * w * 0.74,
                x + l,
                256 + s * w,
            );
            ctx.quadraticCurveTo(
                x + l * 0.31 + 12,
                256 + s * w * 0.72,
                x + 11,
                256,
            );
            ctx.fill();
        }
});
const blade = new T.PlaneGeometry(1, 1, 10, 4);
for (let i = 0; i < blade.attributes.position.count; i++) {
    const a = blade.attributes.position,
        u = a.getX(i) + 0.5,
        v = a.getY(i);
    a.setXYZ(
        i,
        u * 5,
        1.18 * sin(u * PI) - 0.8 * u * u - 1.46 * Math.abs(v),
        v * 2.15,
    );
}
blade.computeVertexNormals();
const palms = new T.MeshLambertMaterial({
    map: frond,
    side: T.DoubleSide,
    alphaTest: 0.36,
});
const trunk = new T.CylinderGeometry(0.14, 0.32, 1, 8, 9);
for (let i = 0; i < trunk.attributes.position.count; i++) {
    const p = trunk.attributes.position;
    p.setX(i, p.getX(i) + 0.49 * sin((p.getY(i) + 0.5) * PI));
}
const wood = new T.MeshLambertMaterial({ map: bark, color: 0xd19f6c });
const ridge = new T.SphereGeometry(1, 32, 22);
for (let i = 0; i < ridge.attributes.position.count; i++) {
    const p = ridge.attributes.position,
        x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i);
    const stretch =
        1 +
        0.052 * sin(12 * x + 8 * y) +
        0.071 * sin(7 * z - 5 * y) +
        0.04 * cos(x * 25 + z * 12);
    p.setXYZ(i, x * stretch, y * stretch, z * stretch);
}
ridge.computeVertexNormals();
const cliff = new T.MeshStandardMaterial({ map: stone, color: 0x769082 });
for (let side of [-1, 1]) {
    for (let n = 0; n < 195; n++) {
        const z = 110 - n * 10 + random() * 4;
        const x = shore(z, side);
        const palm = group(land, side * (x + 3 + random() * 8), 0.46, z);
        palm.rotation.z = side * (random() - 0.25) * 0.47;
        palm.rotation.x = random() * 0.4 - 0.2;
        const height = 6 + random() * 10;
        shape(palm, trunk, white, 0, height / 2, 0, 1, height, 1).material =
            wood;
        const top = group(palm, 0, height, 0);
        for (let j = 0; j < 13; j++) {
            const leaf = group(top);
            leaf.rotation.y = j * 2.4;
            leaf.rotation.z = 0.94 - j * 0.117;
            const size = 0.66 + random() * 0.48;
            shape(leaf, blade, white, 0, 0, 0, size, size, size).material =
                palms;
        }
        for (let k = 0; k < 5; k++) {
            const depth = 13 + random() * 47;
            const tree = group(
                land,
                side * (x + depth),
                3 + depth * 0.23 + random() * 4,
                z + random() * 10,
            );
            const scale = 7 + random() * 15;
            for (let a = 0; a < 2; a++)
                shape(
                    tree,
                    treePlane,
                    white,
                    0,
                    0,
                    0,
                    scale,
                    scale * 0.95,
                    1,
                ).material = treeMat;
            tree.children[0].rotation.y = 0.82;
            tree.children[1].rotation.y = -0.82;
        }
        if (n % 6 === 0)
            shape(
                land,
                ridge,
                white,
                side * (148 + random() * 60),
                -12,
                z,
                36 + random() * 26,
                31 + random() * 38,
                38 + random() * 36,
            ).material = cliff;
        if (n % 7 === 3)
            shape(
                land,
                ridge,
                white,
                side * (x + 3),
                -0.84,
                z,
                4 + random() * 5,
                2 + random() * 4,
                4 + random() * 7,
            ).material = cliff;
    }
}
for (let i = 0; i < 10; i++) {
    const side = i % 2 ? -1 : 1;
    const island = group(land, side * 89, 0, -i * 166 - 74);
    if (i % 3 !== 2) {
        const boat = group(island, -side * 48, 0.37, 4);
        shape(boat, ball, white, 0, 0, 0, 1.25, 0.75, 4);
        shape(boat, tube, dark, 0, 5, 0, 0.065, 10, 0.065);
        const sail = new T.BufferGeometry();
        sail.setAttribute(
            "position",
            new T.Float32BufferAttribute([0, 1, 0, 0, 10, 0, 2, 1, 3.5], 3),
        );
        sail.computeVertexNormals();
        const cloth = shape(boat, sail, 0xfff2cb, 0, 0, 0, 1, 1, 1);
        cloth.material.side = T.DoubleSide;
    }
}
land.updateMatrixWorld();
const batches = new Map();
land.traverse((o) => {
    if (!o.isMesh) return;
    const key =
        o.geometry.uuid +
        o.material.uuid +
        Math.floor(o.matrixWorld.elements[14] / 164);
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push(o);
});
for (const list of batches.values()) {
    const mesh = new T.InstancedMesh(
        list[0].geometry,
        list[0].material,
        list.length,
    );
    list.forEach((m, i) => mesh.setMatrixAt(i, m.matrixWorld));
    mesh.computeBoundingSphere();
    scene.add(mesh);
}
scene.remove(land);
const spray = new T.BufferGeometry(),
    drops = new Float32Array(3 * 420);
spray.setAttribute("position", new T.BufferAttribute(drops, 3));
const mistMap = painted((ctx) => {
    const tint = ctx.createRadialGradient(256, 256, 0, 256, 256, 256);
    tint.addColorStop(0, "white");
    tint.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, 512, 512);
});
const mist = new T.Points(
    spray,
    new T.PointsMaterial({
        map: mistMap,
        size: 0.119,
        color: 0xeeffff,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
    }),
);
jet.add(mist);
mist.frustumCulled = false;
const opponents = [0x009dff, 0xffc100, 0xed168d].map((color, i) => {
    const copy = jet.clone();
    copy.traverse((m) => {
        m.castShadow = false;
        m.receiveShadow = false;
        if (m.material === materials.get(orange))
            m.material = new T.MeshStandardMaterial({ color });
        if (m.isMesh && m.material?.map) m.visible = false;
    });

    const badge = copy.getObjectByName("pilot").getObjectByName("bib");
    decal(badge, ["12", "24", "19"][i], 0.21, 0.135, 0, 0.012, 0.024);
    scene.add(copy);
    return copy;
});

// Render each driver's actual gear in the small race portraits.
const studio = new T.Scene(),
    portraitCam = new T.PerspectiveCamera(31, 1, 0.1, 6);
portraitCam.position.set(0.59, 0.895, -0.94);
portraitCam.lookAt(0, 0.728, -0.21);
studio.add(new T.HemisphereLight(0xfff8ee, 0x8899bb, 1.69));
const keyLight = new T.DirectionalLight(0xfff4ee, 2.8);
keyLight.position.set(4, 5, -4);
studio.add(keyLight);
renderer.setPixelRatio(1);
renderer.setSize(144, 144, false);
export const portraits = [...opponents, jet].map((model) => {
    const torso = model.getObjectByName("pilot").clone();
    torso.position.set(0, 0, 0);
    studio.add(torso);
    renderer.render(studio, portraitCam);
    const url = renderer.domElement.toDataURL();
    studio.remove(torso);
    return url;
});
resize();
const gates = [];
for (let i = 0; i < 20; i++) {
    const gate = group(scene);
    gates.push(gate);
    for (const s of [-1, 1]) {
        const buoy = group(gate, s * 8, 0, 0);
        shape(buoy, tube, dark, 0, 0.15, 0, 0.93, 0.42, 0.93);
        shape(buoy, tube, s < 0 ? orange : mint, 0, 1, 0, 0.69, 1.65, 0.69);
        shape(buoy, tube, white, 0, 1.24, 0, 0.71, 0.34, 0.71);
        shape(buoy, tube, dark, 0, 2.92, 0, 0.057, 2.4, 0.057);
        shape(
            buoy,
            cube,
            s < 0 ? orange : mint,
            s * 0.63,
            3.6,
            0,
            1.28,
            0.87,
            0.06,
        );
    }
}
const arch = group(scene);
for (const s of [-1, 1]) shape(arch, tube, dark, s * 9, 3, 0, 0.41, 7, 0.41);
for (let i = 0; i < 32; i++)
    for (let j = 0; j < 2; j++)
        shape(
            arch,
            cube,
            (i + j) % 2 ? white : dark,
            -9.3 + i * 0.6,
            6 + j * 0.6,
            0,
            0.61,
            0.61,
            0.52,
        );
export function course(points, width) {
    gates.forEach((g, i) => {
        g.userData.active = g.visible = i < points.length;
        if (g.visible) {
            g.position.set(points[i], 0, -75 * (i + 1));
            g.children.forEach((b, k) => (b.position.x = (k ? 1 : -1) * width));
        }
    });
    arch.position.set(points.at(-1), 0, -75 * points.length);
}
export function render(t, x, d, v, angle, show, bots) {
    opponents.forEach((copy, i) => {
        const b = bots[i];
        const wake = sea.material.uniforms.rivals.value[i];
        copy.visible =
            !show && !!b && !b.finish && b.d > d - 6 && b.d < d + 175;
        if (!copy.visible) {
            wake.z = 0;
            return;
        }
        copy.position.set(
            b.x,
            0.16 * sin(b.x * 0.45 - b.d * 0.64 + t * 2) +
                0.09 * sin(b.x * 0.7 + b.d * 0.33 + t * 1.4) +
                b.v * 0.004,
            -b.d,
        );
        copy.rotation.set(
            0.045 * sin(-b.d * 0.64 + t * 2) + b.v * 0.004,
            -b.angle,
            -b.angle * 0.54,
            "YXZ",
        );
        wake.set(b.x, -b.d, b.v / 26);
    });
    const z = -d;
    jet.position.set(
        x,
        0.16 * sin(x * 0.45 + z * 0.64 + t * 2) +
            0.09 * sin(x * 0.7 - z * 0.33 + t * 1.4) +
            v * 0.004,
        z,
    );
    jet.rotation.set(
        0.045 * sin(z * 0.64 + t * 2) + v * 0.004,
        -angle,
        -angle * 0.57,
        "YXZ",
    );
    rider.rotation.z = -angle * 0.32;
    mist.visible = v > 1;
    for (let i = 0; i < 420; i++) {
        const f = (t * 2.1 + i * 0.618) % 1;
        drops[i * 3] =
            (i % 2 ? 1 : -1) * (0.46 + f * (0.5 + sin(i) * 0.42) * v * 0.13);
        drops[i * 3 + 1] =
            0.12 + f * (1 - f) * v * 0.24 * (0.52 + 0.48 * sin(i * 13));
        drops[i * 3 + 2] = 0.22 + f * v * 0.39;
    }
    spray.attributes.position.needsUpdate = true;
    sea.position.set(0, 0, Math.round(z / 2.25) * 2.25);
    sea.material.uniforms.time.value = t;
    sea.material.uniforms.pilot.value.set(x, z, v / 26);
    gates.forEach((g, i) => {
        g.position.y = 0.12 * sin(t * 2 + i);
        g.visible =
            g.userData.active &&
            g.position.z > z - 200 &&
            g.position.z < z + 10 &&
            g.position.z < 0;
    });
    camera.position.set(
        x + (show ? 3.62 + sin(t * 0.25) * 0.45 : -angle * 1.9),
        show ? 1.48 : 3.74 + jet.position.y * 0.22,
        z + (show ? 2.74 : 7.45 + v * 0.034),
    );
    camera.lookAt(
        x + (show ? -1.46 : angle * 1.6),
        show ? 0.84 : 0.78,
        z - (show ? -1.24 : 5),
    );
    sky.position.copy(camera.position);
    rider.rotation.x = -0.045 - v * 0.002 + 0.018 * sin(t * 4 + z * 0.36);
    head.rotation.y = -angle * 0.47 + sin(t * 1.3) * 0.046;
    sun.position.set(x + 8, 7, z - 3);
    sun.target.position.set(x, 0.65, z);
    drawReflection();
    renderer.render(scene, camera);
}
