"use strict";

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isSmallScreen = () => Math.min(window.innerWidth, window.innerHeight) < 760;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const random = (min, max) => min + Math.random() * (max - min);

/* ---------------- Hero video: exactly one source, chosen by orientation ---------------- */
const heroVideo = document.getElementById("heroVideo");
const celebrateBtn = document.getElementById("celebrateBtn");
const soundNote = document.getElementById("soundNote");
let currentHeroSource = "";

function chooseHeroVideo() {
  const portrait = window.matchMedia("(orientation: portrait)").matches;
  const nextSource = portrait ? "videos/mobile.mp4" : "videos/laptop.mp4";
  if (nextSource === currentHeroSource) return;
  currentHeroSource = nextSource;
  heroVideo.classList.remove("ready");
  heroVideo.src = nextSource;
  heroVideo.load();
  const playPromise = heroVideo.play();
  if (playPromise) playPromise.catch(() => {});
}
heroVideo.addEventListener("canplay", () => heroVideo.classList.add("ready"));
heroVideo.addEventListener("error", () => heroVideo.classList.remove("ready"), true);
chooseHeroVideo();
window.addEventListener("orientationchange", () => window.setTimeout(chooseHeroVideo, 250));
let resizeTimer = 0;
window.addEventListener("resize", () => {
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(chooseHeroVideo, 300);
});

/* ---------------- Confetti ---------------- */
const confettiCanvas = document.getElementById("confettiCanvas");
const confettiCtx = confettiCanvas.getContext("2d");
let confettiPieces = [];
let confettiFrame = 0;

function sizeConfetti() {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  confettiCanvas.width = Math.floor(window.innerWidth * ratio);
  confettiCanvas.height = Math.floor(window.innerHeight * ratio);
  confettiCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
}
sizeConfetti();
window.addEventListener("resize", sizeConfetti);

function launchConfetti() {
  if (reducedMotion) return;
  const count = isSmallScreen() ? 90 : 170;
  const colors = ["#0a6b3a", "#14a35c", "#ffffff", "#d4af37", "#ffe89a"];
  confettiPieces = Array.from({ length: count }, () => ({
    x: random(0, window.innerWidth),
    y: random(-window.innerHeight * 0.35, -20),
    w: random(6, 13),
    h: random(9, 20),
    vy: random(2.4, 6.2),
    vx: random(-1.8, 1.8),
    rotation: random(0, Math.PI * 2),
    spin: random(-0.16, 0.16),
    color: colors[Math.floor(Math.random() * colors.length)],
    circle: Math.random() > 0.72
  }));
  cancelAnimationFrame(confettiFrame);
  const started = performance.now();
  const draw = (now) => {
    confettiCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    confettiPieces.forEach((piece) => {
      piece.x += piece.vx + Math.sin(now / 180 + piece.rotation) * 0.7;
      piece.y += piece.vy;
      piece.rotation += piece.spin;
      confettiCtx.save();
      confettiCtx.translate(piece.x, piece.y);
      confettiCtx.rotate(piece.rotation);
      confettiCtx.fillStyle = piece.color;
      if (piece.circle) {
        confettiCtx.beginPath();
        confettiCtx.arc(0, 0, piece.w / 2, 0, Math.PI * 2);
        confettiCtx.fill();
      } else {
        confettiCtx.fillRect(-piece.w / 2, -piece.h / 2, piece.w, piece.h);
      }
      confettiCtx.restore();
    });
    if (now - started < 5200 && confettiPieces.some((piece) => piece.y < window.innerHeight + 40)) {
      confettiFrame = requestAnimationFrame(draw);
    } else {
      confettiCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    }
  };
  confettiFrame = requestAnimationFrame(draw);
}

celebrateBtn.addEventListener("click", async () => {
  launchConfetti();
  heroVideo.muted = false;
  heroVideo.volume = 1;
  try {
    await heroVideo.play();
    soundNote.textContent = heroVideo.classList.contains("ready")
      ? "Celebration started — sound is on."
      : "Celebration started. Add the video file to hear its sound.";
    celebrateBtn.textContent = "🎉 Celebrating Quaid-e-Azam";
  } catch (error) {
    soundNote.textContent = "Celebration started. Your browser kept the video muted.";
  }
});

/* ---------------- GSAP entrance and scroll animation ---------------- */
if (window.gsap) {
  if (window.ScrollTrigger) gsap.registerPlugin(ScrollTrigger);
  if (!reducedMotion) {
    gsap.fromTo(".reveal", { y: 34, opacity: 0 }, { y: 0, opacity: 1, duration: 0.95, stagger: 0.13, ease: "power3.out", delay: 0.15 });
    if (window.ScrollTrigger) {
      gsap.utils.toArray(".section-heading, .stage-card, .portrait-card, .quiz-card, .card-layout").forEach((element) => {
        gsap.fromTo(element, { y: 46, opacity: 0 }, {
          y: 0, opacity: 1, duration: 0.85, ease: "power3.out",
          scrollTrigger: { trigger: element, start: "top 86%", once: true }
        });
      });
      gsap.utils.toArray(".timeline-item").forEach((item, index) => {
        gsap.fromTo(item, { x: index % 2 ? 54 : -54, opacity: 0 }, {
          x: 0, opacity: 1, duration: 0.75, ease: "power3.out",
          scrollTrigger: { trigger: item, start: "top 88%", once: true }
        });
      });
    }
  }
}

/* ---------------- Historical photo fallback ---------------- */
const quaidPhoto = document.getElementById("quaidPhoto");
const portraitCard = document.getElementById("portraitCard");
function markPhotoMissing() { portraitCard.classList.add("image-missing"); }
quaidPhoto.addEventListener("error", markPhotoMissing);
if (quaidPhoto.complete && quaidPhoto.naturalWidth === 0) markPhotoMissing();

/* ---------------- Shared Three.js stage helper ---------------- */
const animatedStages = [];

function createStage(elementId, cameraZ) {
  const element = document.getElementById(elementId);
  if (!element || !window.THREE) return null;
  try {
    const renderer = new THREE.WebGLRenderer({ antialias: !isSmallScreen(), alpha: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSmallScreen() ? 1.5 : 2));
    if ("outputColorSpace" in renderer && THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
    element.appendChild(renderer.domElement);
    element.closest(".stage-card").classList.add("has-3d");
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.set(0, 0, cameraZ);
    scene.add(new THREE.AmbientLight(0xffffff, 1.55));
    const keyLight = new THREE.DirectionalLight(0xffe89a, 2.2);
    keyLight.position.set(4, 6, 7);
    scene.add(keyLight);
    const fillLight = new THREE.PointLight(0x7dffb0, 18, 18);
    fillLight.position.set(-5, -2, 5);
    scene.add(fillLight);
    const stage = { element, renderer, scene, camera, visible: false, update: null };
    const resize = () => {
      const width = Math.max(1, element.clientWidth);
      const height = Math.max(1, element.clientHeight);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    resize();
    window.addEventListener("resize", resize);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver((entries) => { stage.visible = entries[0].isIntersecting; }, { threshold: 0.04 }).observe(element);
    } else {
      stage.visible = true;
    }
    animatedStages.push(stage);
    return stage;
  } catch (error) {
    return null;
  }
}

let lastFrameTime = performance.now();
function animateStages(now) {
  const delta = clamp((now - lastFrameTime) / 1000, 0, 0.05);
  lastFrameTime = now;
  if (!document.hidden) {
    animatedStages.forEach((stage) => {
      if (!stage.visible) return;
      if (stage.update) stage.update(delta, now / 1000);
      stage.renderer.render(stage.scene, stage.camera);
    });
  }
  requestAnimationFrame(animateStages);
}
requestAnimationFrame(animateStages);

function makeCanvasTexture(width, height, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d"), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  if ("colorSpace" in texture && THREE.SRGBColorSpace) texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/* ---------------- 3D celebration note rain ---------------- */
function noteTexture(value, back) {
  const palettes = {
    500: ["#0a6b3a", "#d9f7e3", "#d4af37"],
    1000: ["#075e63", "#e2fbff", "#ffe89a"],
    5000: ["#6d4c00", "#fff3bf", "#0a6b3a"]
  };
  const [dark, light, accent] = palettes[value];
  return makeCanvasTexture(512, 256, (ctx, w, h) => {
    const gradient = ctx.createLinearGradient(0, 0, w, h);
    gradient.addColorStop(0, light);
    gradient.addColorStop(0.55, "#ffffff");
    gradient.addColorStop(1, light);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = dark;
    ctx.lineWidth = 14;
    ctx.strokeRect(14, 14, w - 28, h - 28);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.strokeRect(34, 34, w - 68, h - 68);
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = dark;
    for (let x = -80; x < w + 80; x += 54) {
      ctx.beginPath();
      ctx.arc(x, h / 2, 72, 0, Math.PI * 2);
      ctx.strokeStyle = dark;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = dark;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (!back) {
      ctx.font = "900 92px Georgia, serif";
      ctx.fillText(String(value), w / 2, 104);
      ctx.font = "800 27px Arial, sans-serif";
      ctx.fillText("CELEBRATION NOTE", w / 2, 170);
      ctx.font = "900 25px Arial, sans-serif";
      ctx.fillStyle = "#9a3412";
      ctx.fillText("NOT REAL CURRENCY", w / 2, 211);
      ctx.font = "900 34px Arial, sans-serif";
      ctx.fillStyle = dark;
      ctx.fillText(String(value), 76, 62);
      ctx.fillText(String(value), w - 76, h - 58);
    } else {
      ctx.font = "900 52px Georgia, serif";
      ctx.fillText("150 YEARS", w / 2, 82);
      ctx.font = "800 29px Arial, sans-serif";
      ctx.fillText("UNITY · FAITH · DISCIPLINE", w / 2, 143);
      ctx.font = "900 25px Arial, sans-serif";
      ctx.fillStyle = "#9a3412";
      ctx.fillText("NOT REAL CURRENCY", w / 2, 205);
      ctx.font = "54px Arial, sans-serif";
      ctx.fillStyle = accent;
      ctx.fillText("★", w / 2, 188);
    }
  });
}

const notesStage = createStage("notesStage", 9);
if (notesStage) {
  const values = [500, 1000, 5000];
  const materials = {};
  values.forEach((value) => {
    const edge = new THREE.MeshStandardMaterial({ color: 0xf7ead0, roughness: 0.72 });
    const front = new THREE.MeshStandardMaterial({ map: noteTexture(value, false), roughness: 0.58 });
    const back = new THREE.MeshStandardMaterial({ map: noteTexture(value, true), roughness: 0.58 });
    materials[value] = [edge, edge, edge, edge, front, back];
  });
  const noteGeometry = new THREE.BoxGeometry(1.72, 0.86, 0.035);
  const noteCount = reducedMotion ? 8 : (isSmallScreen() ? 18 : 34);
  const notes = [];
  for (let i = 0; i < noteCount; i += 1) {
    const value = values[i % values.length];
    const note = new THREE.Mesh(noteGeometry, materials[value]);
    note.position.set(random(-4.7, 4.7), random(-4.4, 5.2), random(-2.4, 1.4));
    note.rotation.set(random(0, Math.PI), random(0, Math.PI), random(0, Math.PI));
    const scale = random(0.72, 1.12);
    note.scale.setScalar(scale);
    note.userData = {
      fallSpeed: random(0.42, 1.05),
      sway: random(0.5, 1.5),
      phase: random(0, Math.PI * 2),
      spinX: random(-0.75, 0.75),
      spinY: random(-1.05, 1.05),
      spinZ: random(-0.45, 0.45),
      flipping: false
    };
    notes.push(note);
    notesStage.scene.add(note);
  }
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  notesStage.element.addEventListener("pointerdown", (event) => {
    const rect = notesStage.element.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, notesStage.camera);
    const hit = raycaster.intersectObjects(notes, false)[0];
    if (!hit || hit.object.userData.flipping) return;
    const note = hit.object;
    note.userData.flipping = true;
    if (window.gsap && !reducedMotion) {
      gsap.to(note.rotation, { y: note.rotation.y + Math.PI, duration: 0.65, ease: "back.out(1.5)", onComplete: () => { note.userData.flipping = false; } });
      gsap.fromTo(note.scale, { x: note.scale.x, y: note.scale.y, z: note.scale.z }, { x: note.scale.x * 1.18, y: note.scale.y * 1.18, z: note.scale.z * 1.18, duration: 0.22, yoyo: true, repeat: 1 });
    } else {
      note.rotation.y += Math.PI;
      note.userData.flipping = false;
    }
  });
  notesStage.update = (delta, time) => {
    const speedScale = reducedMotion ? 0.18 : 1;
    notes.forEach((note) => {
      note.position.y -= note.userData.fallSpeed * delta * speedScale;
      note.position.x += Math.sin(time * note.userData.sway + note.userData.phase) * delta * 0.34 * speedScale;
      if (!note.userData.flipping) {
        note.rotation.x += note.userData.spinX * delta * speedScale;
        note.rotation.y += note.userData.spinY * delta * speedScale;
        note.rotation.z += note.userData.spinZ * delta * speedScale;
      }
      if (note.position.y < -4.9) {
        note.position.y = 5.1;
        note.position.x = random(-4.7, 4.7);
      }
      if (note.position.x > 5.4) note.position.x = -5.4;
      if (note.position.x < -5.4) note.position.x = 5.4;
    });
  };
}

/* ---------------- 3D cake, 150 candles and fireworks ---------------- */
const cakeStage = createStage("cakeStage", 8.4);
const cakeStatus = document.getElementById("cakeStatus");
const relightBtn = document.getElementById("relightBtn");
let candlesLit = true;
let blowOutCandles = () => {};

if (cakeStage) {
  cakeStage.camera.position.set(0, 1.25, 8.4);
  cakeStage.camera.lookAt(0, 0.25, 0);
  const cake = new THREE.Group();
  cake.position.y = -1.25;
  cakeStage.scene.add(cake);

  const plate = new THREE.Mesh(
    new THREE.CylinderGeometry(2.65, 2.85, 0.16, 64),
    new THREE.MeshStandardMaterial({ color: 0xf7ead0, metalness: 0.38, roughness: 0.28 })
  );
  plate.position.y = -0.72;
  cake.add(plate);

  const layers = [
    { radius: 2.25, height: 0.92, y: -0.18, color: 0x0a6b3a },
    { radius: 1.78, height: 0.82, y: 0.68, color: 0xffffff },
    { radius: 1.3, height: 0.74, y: 1.45, color: 0x0a6b3a }
  ];
  layers.forEach((layer, index) => {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(layer.radius, layer.radius, layer.height, 72),
      new THREE.MeshStandardMaterial({ color: layer.color, roughness: 0.48 })
    );
    mesh.position.y = layer.y;
    cake.add(mesh);
    const icing = new THREE.Mesh(
      new THREE.TorusGeometry(layer.radius - 0.03, 0.09, 14, 72),
      new THREE.MeshStandardMaterial({ color: index === 1 ? 0xd4af37 : 0xffffff, roughness: 0.35 })
    );
    icing.rotation.x = Math.PI / 2;
    icing.position.y = layer.y + layer.height / 2;
    cake.add(icing);
    const decorationCount = isSmallScreen() ? 14 : 22;
    for (let i = 0; i < decorationCount; i += 1) {
      const angle = (i / decorationCount) * Math.PI * 2;
      const pearl = new THREE.Mesh(
        new THREE.SphereGeometry(0.075, 14, 10),
        new THREE.MeshStandardMaterial({ color: i % 2 ? 0xffe89a : 0xd4af37, metalness: 0.45, roughness: 0.25 })
      );
      pearl.position.set(Math.cos(angle) * (layer.radius - 0.08), layer.y + layer.height / 2 + 0.08, Math.sin(angle) * (layer.radius - 0.08));
      cake.add(pearl);
    }
  });

  const flames = [];
  const digitTexture = (digit) => makeCanvasTexture(160, 200, (ctx, w, h) => {
    ctx.fillStyle = "#063d25";
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(8, 8, w - 16, h - 16, 28); else ctx.rect(8, 8, w - 16, h - 16);
    ctx.fill();
    ctx.strokeStyle = "#d4af37";
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.fillStyle = "#ffe89a";
    ctx.font = "900 118px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(digit, w / 2, h / 2 + 4);
  });
  ["1", "5", "0"].forEach((digit, index) => {
    const x = (index - 1) * 0.72;
    const candle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.13, 0.92, 24),
      new THREE.MeshStandardMaterial({ color: index === 1 ? 0xd4af37 : 0xffffff, roughness: 0.38 })
    );
    candle.position.set(x, 2.28, 0);
    cake.add(candle);
    const digitCard = new THREE.Mesh(
      new THREE.PlaneGeometry(0.46, 0.58),
      new THREE.MeshBasicMaterial({ map: digitTexture(digit), transparent: true, side: THREE.DoubleSide })
    );
    digitCard.position.set(x, 2.28, 0.145);
    cake.add(digitCard);
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.13, 0.42, 24),
      new THREE.MeshBasicMaterial({ color: 0xffb703, transparent: true, opacity: 0.96 })
    );
    flame.position.set(x, 2.96, 0);
    cake.add(flame);
    const innerFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.065, 0.27, 20),
      new THREE.MeshBasicMaterial({ color: 0xfff3bf, transparent: true, opacity: 0.98 })
    );
    innerFlame.position.set(x, 2.93, 0.015);
    cake.add(innerFlame);
    flames.push(flame, innerFlame);
  });
  const candleLight = new THREE.PointLight(0xffc857, 22, 8);
  candleLight.position.set(0, 3.1, 1.4);
  cake.add(candleLight);

  const bursts = [];
  function launchFirework(x, y, color) {
    const count = reducedMotion ? 24 : (isSmallScreen() ? 65 : 120);
    const positions = new Float32Array(count * 3);
    const velocities = [];
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = random(-0.4, 0.4);
      const angle = Math.random() * Math.PI * 2;
      const speed = random(0.7, 2.6);
      velocities.push({ x: Math.cos(angle) * speed, y: Math.sin(angle) * speed, z: random(-0.35, 0.35) });
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({ color, size: isSmallScreen() ? 0.075 : 0.09, transparent: true, opacity: 1, depthWrite: false });
    const points = new THREE.Points(geometry, material);
    cakeStage.scene.add(points);
    bursts.push({ points, velocities, age: 0, life: random(1.5, 2.2) });
  }
  function launchFireworks() {
    const colors = [0xffe89a, 0xffffff, 0x39ff88, 0xd4af37];
    for (let i = 0; i < (isSmallScreen() ? 4 : 7); i += 1) {
      window.setTimeout(() => launchFirework(random(-3.4, 3.4), random(1.4, 3.4), colors[i % colors.length]), reducedMotion ? 0 : i * 210);
    }
  }

  blowOutCandles = () => {
    if (!candlesLit) return;
    candlesLit = false;
    flames.forEach((flame) => {
      if (window.gsap && !reducedMotion) {
        gsap.to(flame.scale, { x: 0.01, y: 0.01, z: 0.01, duration: 0.38, ease: "power2.in", onComplete: () => { flame.visible = false; } });
      } else {
        flame.visible = false;
      }
    });
    candleLight.intensity = 0;
    cakeStatus.textContent = "The 150 candles are out — fireworks for Quaid-e-Azam!";
    relightBtn.hidden = false;
    launchFireworks();
    launchConfetti();
  };
  relightBtn.addEventListener("click", () => {
    candlesLit = true;
    flames.forEach((flame) => {
      flame.visible = true;
      flame.scale.set(1, 1, 1);
    });
    candleLight.intensity = 22;
    cakeStatus.textContent = "The candles are lit again.";
    relightBtn.hidden = true;
  });
  cakeStage.element.addEventListener("pointerdown", blowOutCandles);
  cakeStage.element.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      blowOutCandles();
    }
  });

  cakeStage.update = (delta, time) => {
    cake.rotation.y = reducedMotion ? 0.18 : Math.sin(time * 0.42) * 0.34;
    cake.position.y = -1.25 + (reducedMotion ? 0 : Math.sin(time * 1.25) * 0.045);
    if (candlesLit) {
      flames.forEach((flame, index) => {
        const flicker = reducedMotion ? 1 : 1 + Math.sin(time * 11 + index * 1.7) * 0.13;
        flame.scale.set(flicker, 1 + Math.cos(time * 13 + index) * (reducedMotion ? 0 : 0.16), flicker);
        flame.rotation.z = reducedMotion ? 0 : Math.sin(time * 7 + index) * 0.08;
      });
      candleLight.intensity = reducedMotion ? 20 : 20 + Math.sin(time * 12) * 3;
    }
    for (let i = bursts.length - 1; i >= 0; i -= 1) {
      const burst = bursts[i];
      burst.age += delta;
      const positions = burst.points.geometry.attributes.position;
      burst.velocities.forEach((velocity, index) => {
        velocity.y -= delta * 0.72;
        positions.array[index * 3] += velocity.x * delta;
        positions.array[index * 3 + 1] += velocity.y * delta;
        positions.array[index * 3 + 2] += velocity.z * delta;
      });
      positions.needsUpdate = true;
      burst.points.material.opacity = clamp(1 - burst.age / burst.life, 0, 1);
      if (burst.age >= burst.life) {
        cakeStage.scene.remove(burst.points);
        burst.points.geometry.dispose();
        burst.points.material.dispose();
        bursts.splice(i, 1);
      }
    }
  };
} else {
  const fallbackCake = document.getElementById("cakeStage");
  fallbackCake.addEventListener("click", () => {
    cakeStatus.textContent = "The 150 candles are out — fireworks for Quaid-e-Azam!";
    relightBtn.hidden = false;
    launchConfetti();
  });
  relightBtn.addEventListener("click", () => {
    cakeStatus.textContent = "The candles are lit again.";
    relightBtn.hidden = true;
  });
}

/* ---------------- Quiz based only on the timeline ---------------- */
const quizData = [
  { question: "Where was Muhammad Ali Jinnah born in 1876?", options: ["Karachi", "Lahore", "London", "Delhi"], answer: 0 },
  { question: "In which year was he called to the bar in London?", options: ["1876", "1896", "1916", "1940"], answer: 1 },
  { question: "Which 1916 event led to praise for him as an ambassador of Hindu-Muslim unity?", options: ["Lahore Resolution", "Lucknow Pact", "Creation of Pakistan", "His birth in Karachi"], answer: 1 },
  { question: "What milestone took place in 1940?", options: ["He became Governor-General", "He passed away", "The Lahore Resolution", "He was called to the bar"], answer: 2 },
  { question: "What happened in 1947?", options: ["Pakistan was created and he became first Governor-General", "He was born in Karachi", "The Lucknow Pact was signed", "He was called to the bar"], answer: 0 }
];
const quizQuestions = document.getElementById("quizQuestions");
const quizForm = document.getElementById("quizForm");
const quizResult = document.getElementById("quizResult");

quizData.forEach((item, questionIndex) => {
  const fieldset = document.createElement("fieldset");
  fieldset.className = "quiz-question";
  const legend = document.createElement("legend");
  legend.textContent = `${questionIndex + 1}. ${item.question}`;
  fieldset.appendChild(legend);
  const grid = document.createElement("div");
  grid.className = "answer-grid";
  item.options.forEach((option, optionIndex) => {
    const label = document.createElement("label");
    label.className = "answer-option";
    const input = document.createElement("input");
    input.type = "radio";
    input.name = `question-${questionIndex}`;
    input.value = String(optionIndex);
    const text = document.createElement("span");
    text.textContent = option;
    label.append(input, text);
    grid.appendChild(label);
  });
  fieldset.appendChild(grid);
  quizQuestions.appendChild(fieldset);
});

quizForm.addEventListener("submit", (event) => {
  event.preventDefault();
  let score = 0;
  let answered = 0;
  quizData.forEach((item, questionIndex) => {
    const selected = quizForm.querySelector(`input[name="question-${questionIndex}"]:checked`);
    const labels = quizForm.querySelectorAll(`input[name="question-${questionIndex}"]`);
    labels.forEach((input) => {
      const label = input.closest(".answer-option");
      label.classList.remove("correct", "wrong");
      if (Number(input.value) === item.answer) label.classList.add("correct");
    });
    if (selected) {
      answered += 1;
      if (Number(selected.value) === item.answer) score += 1;
      else selected.closest(".answer-option").classList.add("wrong");
    }
  });
  if (answered < quizData.length) {
    quizResult.textContent = `You answered ${answered} of 5. Please answer every question.`;
    return;
  }
  const badge = score >= 4 ? `<br><span class="badge">🇵🇰 Proud Pakistani Badge</span>` : "";
  const message = score === 5 ? "Perfect score — excellent!" : score >= 4 ? "Great work!" : "Good try — read the timeline and try again.";
  quizResult.innerHTML = `Your score: ${score} / 5<br>${message}${badge}`;
  if (score >= 4) launchConfetti();
});
document.getElementById("quizReset").addEventListener("click", () => {
  quizForm.reset();
  quizResult.textContent = "";
  quizForm.querySelectorAll(".answer-option").forEach((label) => label.classList.remove("correct", "wrong"));
});

/* ---------------- Downloadable birthday card ---------------- */
const visitorName = document.getElementById("visitorName");
const cardName = document.getElementById("cardName");
const cardStatus = document.getElementById("cardStatus");
const birthdayCard = document.getElementById("birthdayCard");

visitorName.addEventListener("input", () => {
  const name = visitorName.value.trim();
  cardName.textContent = name || "Your Name";
  cardStatus.textContent = name ? `Preview ready for ${name}.` : "Your preview updates as you type.";
  if (window.gsap && !reducedMotion) {
    gsap.fromTo(birthdayCard, { scale: 0.992, rotate: -0.25 }, { scale: 1, rotate: 0, duration: 0.35, ease: "power2.out" });
  }
});

function drawStar(ctx, cx, cy, spikes, outerRadius, innerRadius) {
  let rotation = Math.PI / 2 * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerRadius);
  for (let i = 0; i < spikes; i += 1) {
    ctx.lineTo(cx + Math.cos(rotation) * outerRadius, cy + Math.sin(rotation) * outerRadius);
    rotation += step;
    ctx.lineTo(cx + Math.cos(rotation) * innerRadius, cy + Math.sin(rotation) * innerRadius);
    rotation += step;
  }
  ctx.lineTo(cx, cy - outerRadius);
  ctx.closePath();
  ctx.fill();
}

document.getElementById("downloadCard").addEventListener("click", () => {
  const name = visitorName.value.trim() || "Your Name";
  const canvas = document.getElementById("cardCanvas");
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  gradient.addColorStop(0, "#021d12");
  gradient.addColorStop(0.58, "#0a6b3a");
  gradient.addColorStop(1, "#063d25");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.globalAlpha = 0.2;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(1080, 70, 230, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#14a35c";
  ctx.beginPath(); ctx.arc(90, 760, 260, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = "#d4af37";
  ctx.lineWidth = 5;
  ctx.strokeRect(42, 42, canvas.width - 84, canvas.height - 84);
  ctx.fillStyle = "#ffe89a";
  drawStar(ctx, 1010, 150, 5, 58, 24);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffe89a";
  ctx.font = "800 34px Arial, sans-serif";
  ctx.fillText("150TH BIRTH ANNIVERSARY", 600, 118);
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 92px Georgia, serif";
  ctx.fillText("Happy Birthday", 600, 238);
  ctx.fillText("Quaid-e-Azam", 600, 342);
  ctx.font = "800 34px Arial, sans-serif";
  ctx.fillText("1876 · 150 YEARS · 2026", 600, 418);
  ctx.font = "400 34px Arial, sans-serif";
  ctx.fillText("With respect from", 600, 512);
  let nameSize = 76;
  ctx.font = `700 ${nameSize}px Georgia, serif`;
  while (ctx.measureText(name).width > 980 && nameSize > 34) {
    nameSize -= 4;
    ctx.font = `700 ${nameSize}px Georgia, serif`;
  }
  ctx.fillStyle = "#ffe89a";
  ctx.fillText(name, 600, 602);
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 32px Arial, sans-serif";
  ctx.fillText("UNITY · FAITH · DISCIPLINE", 600, 704);
  const link = document.createElement("a");
  link.download = "quaid-e-azam-150-birthday-card.png";
  link.href = canvas.toDataURL("image/png");
  link.click();
  cardStatus.textContent = "Your birthday card PNG has been downloaded.";
  launchConfetti();
});

/* ---------------- Waving 3D flag ---------------- */
const flagStage = createStage("flagStage", 7.4);
if (flagStage) {
  flagStage.camera.position.set(0, 0.15, 7.4);
  flagStage.camera.lookAt(0, 0, 0);
  const flagTexture = makeCanvasTexture(1024, 640, (ctx, w, h) => {
    ctx.fillStyle = "#01411c";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w * 0.25, h);
    const centerX = w * 0.625;
    const centerY = h * 0.52;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(centerX, centerY, 150, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#01411c";
    ctx.beginPath();
    ctx.arc(centerX + 52, centerY - 28, 132, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    drawStar(ctx, centerX + 112, centerY - 92, 5, 58, 24);
  });
  const flagGeometry = new THREE.PlaneGeometry(4.8, 3, isSmallScreen() ? 36 : 56, isSmallScreen() ? 22 : 34);
  const flag = new THREE.Mesh(flagGeometry, new THREE.MeshStandardMaterial({ map: flagTexture, side: THREE.DoubleSide, roughness: 0.62 }));
  flag.position.x = 0.28;
  flagStage.scene.add(flag);
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, 4.5, 20),
    new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.72, roughness: 0.25 })
  );
  pole.position.set(-2.14, -0.35, -0.03);
  flagStage.scene.add(pole);
  const finial = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 24, 16),
    new THREE.MeshStandardMaterial({ color: 0xffe89a, metalness: 0.65, roughness: 0.2 })
  );
  finial.position.set(-2.14, 1.98, -0.03);
  flagStage.scene.add(finial);
  const originalPositions = flagGeometry.attributes.position.array.slice();
  flagStage.update = (delta, time) => {
    const positions = flagGeometry.attributes.position;
    const waveTime = reducedMotion ? 0.7 : time * 2.35;
    for (let i = 0; i < positions.count; i += 1) {
      const x = originalPositions[i * 3];
      const y = originalPositions[i * 3 + 1];
      const edgeStrength = clamp((x + 2.4) / 4.8, 0, 1);
      positions.array[i * 3 + 2] = Math.sin(x * 2.15 - waveTime + y * 0.55) * 0.24 * edgeStrength
        + Math.sin(y * 3.1 + waveTime * 0.72) * 0.045 * edgeStrength;
    }
    positions.needsUpdate = true;
    flagGeometry.computeVertexNormals();
    flag.rotation.y = reducedMotion ? -0.08 : Math.sin(time * 0.55) * 0.1;
  };
}
