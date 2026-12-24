/**
 * True 3D WebGL Dragon Ball Z Arcade Pinball Machine
 * Built on Three.js r147 with PBR hardwood & chrome materials, studio env reflections,
 * interactive glass cover, 3D spring plunger, steel nails, Dragon Radar push button,
 * halved Hoi-Poi Capsule catch dish, and Kamehameha / Super Saiyan VFX.
 */
(function (root, factory) {
  root.PinballScene3D = factory(root);
})(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';

  const THREE = root.THREE;
  const P = root.PinballPhysics;
  const B = P.BOARD;

  const SCALE = 0.01; // 100 logical px = 1.0 world unit (4.60w x 6.10l)
  const TILT_RAD = 0.175; // ~10 deg realistic inclined wooden board

  function pxToX(px) {
    return (px - B.WIDTH / 2) * SCALE;
  }
  function pxToZ(py) {
    return (py - B.HEIGHT / 2) * SCALE;
  }

  // ---- Procedural High-Res Textures (Zero external image dependencies) ----

  // Seamless Factory-Printed Dragon Ball Z Trim: Deep Royal Navy + Brushed Gold Pinstripes + Glowing Dragon Ball Medallions (ZERO tiling seams!)
  function makeRainbowTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 1024;
    const ctx = c.getContext('2d');

    // Deep glossy Goku Royal Navy base
    const bg = ctx.createLinearGradient(0, 0, 256, 0);
    bg.addColorStop(0.0, '#0f172a');
    bg.addColorStop(0.18, '#1e3a8a');
    bg.addColorStop(0.5, '#1d4ed8');
    bg.addColorStop(0.82, '#1e3a8a');
    bg.addColorStop(1.0, '#0f172a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 1024);

    // Subtle vertical metallic sheen lines (seamless in Y)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.fillRect(72, 0, 18, 1024);
    ctx.fillRect(166, 0, 12, 1024);

    // Crisp double Super Saiyan Gold outer pinstripes running smoothly along the entire trim
    const drawGoldStripe = (x, w) => {
      const g = ctx.createLinearGradient(x, 0, x + w, 0);
      g.addColorStop(0, '#b45309');
      g.addColorStop(0.5, '#fef08a');
      g.addColorStop(1, '#d97706');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, w, 1024);
    };
    drawGoldStripe(10, 16);
    drawGoldStripe(34, 6);
    drawGoldStripe(216, 6);
    drawGoldStripe(230, 16);

    // Cleanly spaced Dragon Ball Z emblem medallions (alternating 4-Star Dragon Ball & Goku Orange Crest)
    function drawStar(cx, cy, r) {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const rad = i % 2 === 0 ? r : r * 0.45;
        const sx = cx + Math.cos(a) * rad;
        const sy = cy + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.closePath();
      ctx.fill();
    }

    const centersY = [128, 384, 640, 896];
    centersY.forEach((cy, idx) => {
      // Subtle golden energy diamond accent between medallions
      ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
      ctx.beginPath();
      ctx.moveTo(128, cy - 128);
      ctx.lineTo(148, cy - 102);
      ctx.lineTo(128, cy - 76);
      ctx.lineTo(108, cy - 102);
      ctx.closePath();
      ctx.fill();

      if (idx % 2 === 0) {
        // Glowing 4-Star Dragon Ball medallion
        const orbG = ctx.createRadialGradient(112, cy - 14, 6, 128, cy, 56);
        orbG.addColorStop(0, '#fef08a');
        orbG.addColorStop(0.45, '#f59e0b');
        orbG.addColorStop(0.88, '#ea580c');
        orbG.addColorStop(1, '#7c2d12');
        ctx.fillStyle = orbG;
        ctx.beginPath();
        ctx.arc(128, cy, 54, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 5;
        ctx.stroke();

        // 4 crisp red stars
        ctx.fillStyle = '#dc2626';
        drawStar(112, cy - 14, 11);
        drawStar(144, cy - 14, 11);
        drawStar(112, cy + 16, 11);
        drawStar(144, cy + 16, 11);
      } else {
        // Goku Turtle Hermit Crest medallion (悟)
        ctx.fillStyle = '#fef3c7';
        ctx.beginPath();
        ctx.arc(128, cy, 54, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 7;
        ctx.stroke();

        ctx.fillStyle = '#0f172a';
        ctx.font = '900 64px "Microsoft JhengHei", "KaiTi", serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('悟', 128, cy + 4);
      }
    });

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 2);
    tex.anisotropy = 16;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  // Reusable radial energy plasma / Super Saiyan flame aura texture
  function makeAuraSpriteTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(128, 128, 6, 128, 128, 124);
    g.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    g.addColorStop(0.25, 'rgba(255, 255, 255, 0.85)');
    g.addColorStop(0.55, 'rgba(255, 255, 255, 0.35)');
    g.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  // Rising Super Saiyan golden flame curtain texture (for towering cabinet transformation aura!)
  function makeFlameCurtainTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 512, 512);
    // Draw layered upward-licking anime Super Saiyan golden aura tongues
    for (let i = 0; i < 18; i++) {
      const fx = (i / 18) * 512 + 14;
      const fw = 36 + (i % 3) * 18;
      const fh = 290 + ((i * 73) % 195);
      const grad = ctx.createLinearGradient(fx, 512, fx, 512 - fh);
      grad.addColorStop(0.0, 'rgba(255, 255, 230, 0.95)');
      grad.addColorStop(0.25, 'rgba(250, 204, 21, 0.85)');
      grad.addColorStop(0.65, 'rgba(249, 115, 22, 0.42)');
      grad.addColorStop(1.0, 'rgba(250, 204, 21, 0.0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(fx - fw * 0.7, 512);
      ctx.quadraticCurveTo(fx - fw * 0.4, 512 - fh * 0.55, fx + (i % 2 === 0 ? 10 : -10), 512 - fh);
      ctx.quadraticCurveTo(fx + fw * 0.4, 512 - fh * 0.55, fx + fw * 0.7, 512);
      ctx.closePath();
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function makePlayfieldTexture(maxAniso) {
    const c = document.createElement('canvas');
    c.width = 1840;
    c.height = 2440;
    const ctx = c.getContext('2d');
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = maxAniso || 16;
    tex.encoding = THREE.sRGBEncoding;

    function drawOverlay() {
      ctx.save();
      ctx.scale(2, 2);
      // Slot lane numbers & crisp dark backing under the 11 lanes
      ctx.textAlign = 'center';
      for (let i = 0; i < B.NUM_SLOTS; i++) {
        const cx = (B.LEFT_WALL + (i + 0.5) * B.SLOT_W) * 2;
        ctx.fillStyle = 'rgba(10, 16, 36, 0.42)';
        ctx.fillRect(cx - 26, 912, 52, 216);
        ctx.fillStyle = '#fef08a';
        ctx.strokeStyle = '#9a3412';
        ctx.lineWidth = 5;
        ctx.font = '900 30px sans-serif';
        ctx.strokeText(String(i + 1), cx, 1094);
        ctx.fillText(String(i + 1), cx, 1094);
      }
      ctx.restore();
      tex.needsUpdate = true;
    }

    // Fallback DBZ gradient while image decodes
    const g = ctx.createLinearGradient(0, 0, 0, 2440);
    g.addColorStop(0, '#0c1f4a');
    g.addColorStop(0.45, '#1e3a8a');
    g.addColorStop(0.8, '#c2410c');
    g.addColorStop(1, '#f59e0b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1840, 2440);
    drawOverlay();

    if (root.PINBALL_DBZ_ASSETS && root.PINBALL_DBZ_ASSETS.playfieldUrl) {
      const img = new Image();
      img.onload = function () {
        ctx.clearRect(0, 0, 1840, 2440);
        // Cover-fit vertical DBZ playfield artwork cleanly
        ctx.drawImage(img, 0, 0, 1840, 2440);
        // Subtle dark vignette at bottom lanes so glowing gold numbers & LEDs pop
        const vg = ctx.createLinearGradient(0, 1780, 0, 2440);
        vg.addColorStop(0, 'rgba(10, 16, 36, 0.0)');
        vg.addColorStop(1, 'rgba(10, 16, 36, 0.45)');
        ctx.fillStyle = vg;
        ctx.fillRect(0, 1780, 1840, 660);
        drawOverlay();
      };
      img.src = root.PINBALL_DBZ_ASSETS.playfieldUrl;
    }

    return tex;
  }

  function makeBackboardTexture(maxAniso) {
    const c = document.createElement('canvas');
    c.width = 2048;
    c.height = 1024;
    const ctx = c.getContext('2d');
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = maxAniso || 16;
    tex.encoding = THREE.sRGBEncoding;

    function drawBackboardLabels() {
      ctx.save();
      ctx.scale(2, 2);

      // Fiery Dragon Ball Z Arcade Emblem at top center
      ctx.textAlign = 'center';
      ctx.font = '900 62px "Arial Black", "Microsoft JhengHei", sans-serif';
      ctx.lineWidth = 11;
      ctx.strokeStyle = '#7c2d12';
      ctx.strokeText('DRAGON BALL Z', 512, 82);
      const tg = ctx.createLinearGradient(0, 26, 0, 88);
      tg.addColorStop(0, '#fef08a');
      tg.addColorStop(0.5, '#f97316');
      tg.addColorStop(1, '#dc2626');
      ctx.fillStyle = tg;
      ctx.fillText('DRAGON BALL Z', 512, 82);

      // Clear functional badges under left coin acceptor & right marble funnel
      ctx.fillStyle = 'rgba(10, 16, 36, 0.84)';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(62, 434, 152, 36, 10);
      ctx.roundRect(806, 434, 156, 36, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.font = '800 22px "Microsoft JhengHei", sans-serif';
      ctx.fillText('投幣換珠', 138, 459);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText('投入鋼珠', 884, 459);

      // Multiplier bar banner
      ctx.fillStyle = 'rgba(10, 16, 36, 0.78)';
      ctx.beginPath();
      ctx.roundRect(272, 396, 480, 44, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.font = '900 23px "Microsoft JhengHei", sans-serif';
      ctx.fillText('七龍珠倍率轉盤  2 • 4 • 6 • 8 • 10', 512, 426);

      ctx.restore();
      tex.needsUpdate = true;
    }

    // Deep indigo fallback
    const g = ctx.createLinearGradient(0, 0, 0, 1024);
    g.addColorStop(0, '#0f172a');
    g.addColorStop(1, '#c2410c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 2048, 1024);
    drawBackboardLabels();

    if (root.PINBALL_DBZ_ASSETS && root.PINBALL_DBZ_ASSETS.backboardUrl) {
      const img = new Image();
      img.onload = function () {
        ctx.clearRect(0, 0, 2048, 1024);
        ctx.drawImage(img, 0, 0, 2048, 1024);
        drawBackboardLabels();
      };
      img.src = root.PINBALL_DBZ_ASSETS.backboardUrl;
    }

    return tex;
  }

  // Glass cover subtle studio sheen + diagonal specular reflection map
  function makeGlassSheenTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 640;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 512, 640);

    // Crisp diagonal window specular streaks across crystal-clear acrylic glass (never milky!)
    const g1 = ctx.createLinearGradient(0, 0, 512, 640);
    g1.addColorStop(0.0, 'rgba(255,255,255,0.12)');
    g1.addColorStop(0.16, 'rgba(255,255,255,0.0)');
    g1.addColorStop(0.28, 'rgba(255,255,255,0.34)');
    g1.addColorStop(0.35, 'rgba(255,255,255,0.0)');
    g1.addColorStop(0.68, 'rgba(255,255,255,0.0)');
    g1.addColorStop(0.76, 'rgba(255,255,255,0.22)');
    g1.addColorStop(0.84, 'rgba(255,255,255,0.0)');
    g1.addColorStop(1.0, 'rgba(180,230,255,0.14)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, 512, 640);

    // Thin crisp rim highlight along glass edges
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 508, 636);

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  // Multiplier lamp cap texture ("2", "4", "6", "8", "10") — High-Res 256x256
  function makeLampTexture(numText, active, maxAniso) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.scale(2, 2);
    const g = ctx.createRadialGradient(58, 52, 8, 64, 64, 62);
    if (active) {
      g.addColorStop(0, '#facc15');
      g.addColorStop(0.52, '#ea580c');
      g.addColorStop(1, '#991b1b');
    } else {
      g.addColorStop(0, '#475569');
      g.addColorStop(0.7, '#1e293b');
      g.addColorStop(1, '#090d16');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);

    ctx.fillStyle = active ? '#ffffff' : '#cbd5e1';
    ctx.strokeStyle = active ? '#450a0a' : '#020617';
    ctx.lineWidth = active ? 9 : 6;
    ctx.font = '900 58px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeText(numText, 64, 68);
    ctx.fillText(numText, 64, 68);

    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = maxAniso || 16;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  // Procedural Studio Environment Map for ultra-crisp mirror reflections on chrome steel balls, glass & nails
  function buildStudioEnvMap(renderer) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x0b1120);

    // High-contrast overhead bright softbox (creates crisp specular dot on every steel ball!)
    const topLight = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 14),
      new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
    );
    topLight.position.set(-1.5, 9.5, 2.5);
    topLight.rotation.x = Math.PI / 2;
    envScene.add(topLight);

    // Secondary crisp rim highlight bar
    const topBar = new THREE.Mesh(
      new THREE.PlaneGeometry(2.5, 16),
      new THREE.MeshBasicMaterial({ color: 0xffe4b5, side: THREE.DoubleSide })
    );
    topBar.position.set(5.5, 8.5, 1);
    topBar.rotation.x = Math.PI / 2;
    envScene.add(topBar);

    // Warm night-market golden reflection wall (left)
    const leftPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 7),
      new THREE.MeshBasicMaterial({ color: 0xffc864, side: THREE.DoubleSide })
    );
    leftPanel.position.set(-10, 3.5, 3);
    leftPanel.rotation.y = Math.PI / 2;
    envScene.add(leftPanel);

    // Cool sky-cyan reflection wall (right)
    const rightPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 7),
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc, side: THREE.DoubleSide })
    );
    rightPanel.position.set(10, 3.5, 3);
    rightPanel.rotation.y = -Math.PI / 2;
    envScene.add(rightPanel);

    // Front bright window strip for crisp curved highlights on steel balls & glass sheet
    const frontStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 2.4),
      new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
    );
    frontStrip.position.set(1.5, 6.2, 10);
    frontStrip.lookAt(0, 0, 0);
    envScene.add(frontStrip);

    // Dark floor reflection contrast (gives steel balls deep chrome realism!)
    const floorRefl = new THREE.Mesh(
      new THREE.PlaneGeometry(26, 26),
      new THREE.MeshBasicMaterial({ color: 0x050811, side: THREE.DoubleSide })
    );
    floorRefl.position.set(0, -6, 0);
    floorRefl.rotation.x = -Math.PI / 2;
    envScene.add(floorRefl);

    const envRT = pmrem.fromScene(envScene, 0.02);
    pmrem.dispose();
    return envRT.texture;
  }

  // ---- Dynamic Helical 3D Steel Spring Geometry Builder ----
  function buildHelixGeometry(length, radius, turns, tubeR) {
    const pts = [];
    const segs = turns * 18;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const ang = t * turns * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(ang) * radius, Math.sin(ang) * radius, t * length));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    return new THREE.TubeGeometry(curve, segs, tubeR, 8, false);
  }

  // ---- Seamless 2D Organic Hardwood Grain Generator (Warm Varnished Honey-Oak / Teak Wood — ZERO Cardboard Stripes!) ----
  function makeRealWoodTextures(maxAniso) {
    const size = 512;
    const albedoCanvas = document.createElement('canvas');
    albedoCanvas.width = size;
    albedoCanvas.height = size;
    const aCtx = albedoCanvas.getContext('2d');
    const aImg = aCtx.createImageData(size, size);

    const roughCanvas = document.createElement('canvas');
    roughCanvas.width = size;
    roughCanvas.height = size;
    const rCtx = roughCanvas.getContext('2d');
    const rImg = rCtx.createImageData(size, size);

    // Tileable 2D periodic value noise (seamless across 0..period)
    function hash2(ix, iy) {
      let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
      n = (n ^ (n >>> 13)) * 1274126177;
      return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
    }

    function periodicNoise(u, v, px, py) {
      const x = u * px;
      const y = v * py;
      const x0 = Math.floor(x);
      const y0 = Math.floor(y);
      const fx = x - x0;
      const fy = y - y0;
      const sx = fx * fx * (3 - 2 * fx);
      const sy = fy * fy * (3 - 2 * fy);
      const ix0 = ((x0 % px) + px) % px;
      const ix1 = (ix0 + 1) % px;
      const iy0 = ((y0 % py) + py) % py;
      const iy1 = (iy0 + 1) % py;

      const v00 = hash2(ix0, iy0);
      const v10 = hash2(ix1, iy0);
      const v01 = hash2(ix0, iy1);
      const v11 = hash2(ix1, iy1);
      const nx0 = v00 + (v10 - v00) * sx;
      const nx1 = v01 + (v11 - v01) * sx;
      return nx0 + (nx1 - nx0) * sy;
    }

    function fbm(u, v) {
      return (
        periodicNoise(u, v, 3, 2) * 0.52 +
        periodicNoise(u, v, 6, 4) * 0.28 +
        periodicNoise(u, v, 12, 8) * 0.14 +
        periodicNoise(u, v, 24, 16) * 0.06
      );
    }

    const aData = aImg.data;
    const rData = rImg.data;

    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;

        // Organic flowing cathedral hardwood growth rings (stretched along X/plank direction)
        const warp = fbm(u, v) * 2.15 + periodicNoise(u, v, 2, 5) * 0.65;
        const ringCoord = v * 9.0 + warp * 2.4;
        const ringFract = ringCoord - Math.floor(ringCoord);
        // Asymmetric wood ring curve: wide warm earlywood + crisp narrow darker latewood grain!
        const ringBand = Math.pow(Math.sin(ringFract * Math.PI), 0.55);
        const lateWood = Math.pow(1 - ringBand, 2.4);

        // Fine elongated natural hardwood fiber streaks & pores
        const fiber = periodicNoise(u, v, 18, 96);
        const pore = periodicNoise(u, v, 48, 128) > 0.86 ? 0.14 : 0.0;
        const broadTone = periodicNoise(u, v, 2, 3);

        // Warm lacquered honey-teak / golden-oak hardwood palette (pairs gorgeously with DBZ orange/blue/gold!)
        const t = Math.max(0, Math.min(1, lateWood * 0.72 + (1 - fiber) * 0.18 + pore));
        const warmShift = (broadTone - 0.5) * 22;

        // Earlywood (warm golden honey oak: #cf8a3c) -> Latewood (rich chestnut walnut grain: #7a4218)
        const r = Math.max(0, Math.min(255, Math.round(212 - t * 92 + warmShift)));
        const g = Math.max(0, Math.min(255, Math.round(142 - t * 78 + warmShift * 0.65)));
        const b = Math.max(0, Math.min(255, Math.round(64 - t * 42 + warmShift * 0.3)));

        const idx = (y * size + x) * 4;
        aData[idx] = r;
        aData[idx + 1] = g;
        aData[idx + 2] = b;
        aData[idx + 3] = 255;

        // Subtle varnished lacquer roughness (silky smooth wood, slightly rougher inside dark pores)
        const roughVal = Math.max(55, Math.min(165, Math.round(84 + lateWood * 38 + pore * 120 + (fiber - 0.5) * 22)));
        rData[idx] = roughVal;
        rData[idx + 1] = roughVal;
        rData[idx + 2] = roughVal;
        rData[idx + 3] = 255;
      }
    }

    aCtx.putImageData(aImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);

    const albedo = new THREE.CanvasTexture(albedoCanvas);
    albedo.wrapS = THREE.RepeatWrapping;
    albedo.wrapT = THREE.RepeatWrapping;
    albedo.anisotropy = maxAniso || 8;
    albedo.encoding = THREE.sRGBEncoding;

    const rough = new THREE.CanvasTexture(roughCanvas);
    rough.wrapS = THREE.RepeatWrapping;
    rough.wrapT = THREE.RepeatWrapping;
    rough.anisotropy = maxAniso || 8;

    return { albedo, rough };
  }

  // Procedural brushed stainless steel roughness/bump texture for chrome coin mech & plunger hardware
  function makeBrushedMetalTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#303030';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y++) {
      const v = Math.max(24, Math.min(82, Math.round(46 + (Math.random() - 0.5) * 32)));
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(0, y, 256, 1);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 2);
    return tex;
  }

  // High-Res Capsule Corp Hoi-Poi Capsule Outer Shell Texture (White + Royal Blue + Chrome Center Band + "CAPSULE No. 7" / "C")
  // Mapped onto halved horizontal barrel: u = left(-X) -> right(+X), v = back-rim(0) -> bottom(0.5) -> front-belly(0.75) -> front-rim(1)
  function makeCapsuleShellTexture(maxAniso) {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 512;
    const ctx = c.getContext('2d');

    // Left half (x: 0..512): Glossy Capsule Corp Pearl White
    const wg = ctx.createLinearGradient(0, 0, 0, 512);
    wg.addColorStop(0, '#ffffff');
    wg.addColorStop(0.45, '#f1f5f9');
    wg.addColorStop(1, '#cbd5e1');
    ctx.fillStyle = wg;
    ctx.fillRect(0, 0, 512, 512);

    // Right half (x: 512..1024): Iconic Capsule Corp Royal Cobalt Blue
    const bg = ctx.createLinearGradient(0, 0, 0, 512);
    bg.addColorStop(0, '#3b82f6');
    bg.addColorStop(0.45, '#1d4ed8');
    bg.addColorStop(1, '#1e3a8a');
    ctx.fillStyle = bg;
    ctx.fillRect(512, 0, 512, 512);

    // Metallic dark + gold + chrome center twist-lock seam band at x = 512
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(486, 0, 52, 512);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(494, 0, 10, 512);
    ctx.fillRect(520, 0, 10, 512);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(505, 0, 14, 512);

    // Crisp sci-fi seam trim lines along front curved belly
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.lineWidth = 4;
    ctx.strokeRect(20, 24, 446, 220);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
    ctx.strokeRect(558, 24, 446, 220);

    // Draw "CAPSULE No. 7" & "C" logo high on the front curved belly (canvas y = 16..140, clearly visible from front view!)
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Left white half: bold Capsule Corp No. 7 plate
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(78, 18, 336, 112, 22);
    ctx.fill();
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 7;
    ctx.stroke();

    ctx.fillStyle = '#fef08a';
    ctx.font = '900 34px "Arial Black", sans-serif';
    ctx.fillText('CAPSULE', 246, 54);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 44px "Arial Black", sans-serif';
    ctx.fillText('No. 7', 246, 100);

    // Right blue half: iconic white circular Capsule Corp emblem with bold "C"
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(774, 74, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.fillStyle = '#1d4ed8';
    ctx.font = '900 72px "Arial Black", sans-serif';
    ctx.fillText('C', 774, 79);
    ctx.restore();

    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = maxAniso || 8;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  // Machined Sci-Fi Capsule Interior Texture (visible looking DOWN into the halved Hoi-Poi Capsule dish!)
  function makeCapsuleInnerTexture(maxAniso) {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 512;
    const ctx = c.getContext('2d');

    // Left interior half: sleek light brushed titanium-white tint; Right interior half: deep Capsule Corp slate-blue tint
    const lg = ctx.createLinearGradient(0, 0, 0, 512);
    lg.addColorStop(0, '#475569');
    lg.addColorStop(0.5, '#64748b');
    lg.addColorStop(1, '#334155');
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, 512, 512);

    const rg = ctx.createLinearGradient(0, 0, 0, 512);
    rg.addColorStop(0, '#1e3a5f');
    rg.addColorStop(0.5, '#2b4c7e');
    rg.addColorStop(1, '#172554');
    ctx.fillStyle = rg;
    ctx.fillRect(512, 0, 512, 512);

    // Subtle machined concentric panel grooves & tech grid lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)';
    ctx.lineWidth = 3;
    for (let x = 64; x < 1024; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }
    for (let y = 64; y < 512; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(1024, y);
      ctx.stroke();
    }

    // Center metallic seam stripe
    ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
    ctx.fillRect(496, 0, 32, 512);
    ctx.fillStyle = 'rgba(250, 204, 21, 0.65)';
    ctx.fillRect(508, 0, 8, 512);

    // Laser-etched Capsule Corp "No. 7" & "C" logo cleanly visible across the back-curved slope & bottom floor!
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Left interior: "CAPSULE CORP. / No. 7" etched badge
    ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
    ctx.font = '900 34px "Arial Black", sans-serif';
    ctx.fillText('CAPSULE CORP.', 256, 178);
    ctx.fillStyle = 'rgba(254, 240, 138, 0.85)';
    ctx.font = '900 54px "Arial Black", sans-serif';
    ctx.fillText('No. 7', 256, 238);

    // Right interior: Iconic Capsule Corp circular "C" emblem
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.75)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(768, 210, 62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.font = '900 78px "Arial Black", sans-serif';
    ctx.fillText('C', 768, 216);

    ctx.restore();

    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = maxAniso || 8;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  // High-Res Procedural Wooden Playfield Impact Crater Texture (deep dark dent + splintered oak rim + cracks + scorch!)
  function makeCraterTexture(maxAniso) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    const cx = 256, cy = 256;

    // 1. Deep recessed dark dent shadow gradient
    const g = ctx.createRadialGradient(cx, cy, 12, cx, cy, 220);
    g.addColorStop(0.0, 'rgba(3, 6, 14, 0.98)');
    g.addColorStop(0.32, 'rgba(15, 18, 28, 0.94)');
    g.addColorStop(0.56, 'rgba(58, 34, 16, 0.88)');
    g.addColorStop(0.74, 'rgba(146, 94, 42, 0.55)');
    g.addColorStop(0.88, 'rgba(30, 20, 12, 0.22)');
    g.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, 220, 0, Math.PI * 2);
    ctx.fill();

    // 2. Jagged torn splintered oak shards around the crater rim
    ctx.save();
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 + (Math.sin(i * 7.3) * 0.14);
      const rIn = 82 + (i % 3) * 14;
      const rOut = 148 + (i % 4) * 22;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a - 0.09) * rIn, cy + Math.sin(a - 0.09) * rIn);
      ctx.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
      ctx.lineTo(cx + Math.cos(a + 0.09) * rIn, cy + Math.sin(a + 0.09) * rIn);
      ctx.closePath();
      ctx.fillStyle = i % 2 === 0 ? 'rgba(218, 162, 92, 0.78)' : 'rgba(124, 68, 26, 0.82)';
      ctx.fill();
    }

    // 3. Sharp dark radial wood fracture cracks radiating outward
    ctx.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      let ang = (i / 14) * Math.PI * 2 + Math.sin(i * 3.1) * 0.2;
      let px = cx + Math.cos(ang) * 72;
      let py = cy + Math.sin(ang) * 72;
      ctx.beginPath();
      ctx.moveTo(px, py);
      for (let s = 0; s < 5; s++) {
        ang += Math.sin(i * 11 + s * 5) * 0.24;
        px += Math.cos(ang) * 32;
        py += Math.sin(ang) * 32;
        ctx.lineTo(px, py);
      }
      ctx.strokeStyle = 'rgba(8, 10, 18, 0.90)';
      ctx.lineWidth = 4.5 - (i % 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 224, 178, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // 4. Subtle cyan-gold Ki scorch glow right inside the crushed core
    const eg = ctx.createRadialGradient(cx, cy, 4, cx, cy, 92);
    eg.addColorStop(0.0, 'rgba(125, 211, 252, 0.55)');
    eg.addColorStop(0.5, 'rgba(56, 189, 248, 0.22)');
    eg.addColorStop(1.0, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = eg;
    ctx.beginPath();
    ctx.arc(cx, cy, 92, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = maxAniso || 4;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  // Soft studio tabletop contact ambient occlusion shadow beneath cabinet & catch tray
  function makeTableAOTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(128, 128, 32, 128, 128, 124);
    g.addColorStop(0.0, 'rgba(0, 0, 0, 0.72)');
    g.addColorStop(0.58, 'rgba(0, 0, 0, 0.42)');
    g.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(c);
    return tex;
  }

  // ---- Main 3D Scene Controller ----
  function create(container, callbacks) {
    const cb = callbacks || {};
    const isMobile =
      /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') ||
      ((navigator.maxTouchPoints || 0) > 1 && Math.min(window.innerWidth, window.innerHeight) <= 900);
    let perfMode = isMobile ? 'smooth' : 'high'; // Auto smooth 60 FPS on phones, crisp high on desktop!

    const BG_BASE_HEX = 0x101829;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(BG_BASE_HEX);
    scene.fog = new THREE.FogExp2(BG_BASE_HEX, 0.026);

    const w = container.clientWidth || 720;
    const h = container.clientHeight || 680;
    const initAspect = w / h;
    const initFov = initAspect < 0.85 ? Math.min(50, Math.round(37 / Math.max(0.74, initAspect))) : 37;
    const camera = new THREE.PerspectiveCamera(initFov, initAspect, 0.1, 60);

    const renderer = new THREE.WebGLRenderer({
      antialias: true, // Hardware MSAA is fast in mobile tile SRAM and essential for crisp zero-jaggy edges!
      powerPreference: 'high-performance',
    });
    renderer.setSize(w, h);
    // Keep crisp retina clarity on phones (1.75x in smooth mode, 2x in high mode) with full hardware MSAA!
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, perfMode === 'smooth' ? 1.75 : 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.95; // Sweet-spot midpoint: rich natural timber & steel depth, zero plastic washout!
    renderer.outputEncoding = THREE.sRGBEncoding;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const maxAniso = Math.min(isMobile ? 4 : 8, renderer.capabilities.getMaxAnisotropy());
    const envMap = buildStudioEnvMap(renderer);
    scene.environment = envMap;

    // ---- Balanced Natural Arcade Studio Lighting (Preserves Deep Shadow Contrast & Wood Tactility!) ----
    const hemi = new THREE.HemisphereLight(0xfff8ee, 0x131d30, isMobile ? 0.50 : 0.43);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff5e2, 1.12);
    keyLight.position.set(-4.6, 10.8, 6.4);
    keyLight.castShadow = true;
    // Mobile uses 512x512 shadows (4x faster GPU shadow pass!), desktop uses 1024x1024
    const shadowRes = isMobile ? 512 : 1024;
    keyLight.shadow.mapSize.set(shadowRes, shadowRes);
    keyLight.shadow.camera.near = 3;
    keyLight.shadow.camera.far = 24;
    keyLight.shadow.camera.left = -4.8;
    keyLight.shadow.camera.right = 4.8;
    keyLight.shadow.camera.top = 5.6;
    keyLight.shadow.camera.bottom = -4.8;
    keyLight.shadow.bias = -0.0006;
    scene.add(keyLight);

    // Subtle warm front fill on desktop (folded into hemisphere light on mobile to save per-pixel light ops!)
    const frontFillLight = new THREE.DirectionalLight(0xfff2dc, isMobile ? 0 : 0.18);
    frontFillLight.position.set(3.6, 4.8, 7.8);
    if (!isMobile) scene.add(frontFillLight);

    const rimLight = new THREE.DirectionalLight(0x88c0f8, 0.54);
    rimLight.position.set(6.5, 6.2, -3.5);
    scene.add(rimLight);

    // Dynamic Light #1 (Shared between Backboard warm glow, Kamehameha cyan blast, and Rolling Ki ball!)
    const dynamicPlayLight = new THREE.PointLight(0xffb480, 0.68, 8.0);
    dynamicPlayLight.position.set(0, 2.7, -1.6);
    scene.add(dynamicPlayLight);

    // Dynamic Light #2 (Dedicated Blazing Golden Super Saiyan Transformation Light!)
    const ssjMainLight = new THREE.PointLight(0xfacc15, 0, 19);
    ssjMainLight.position.set(0, 3.2, 0.9);
    scene.add(ssjMainLight);

    // ---- Studio Tabletop Surface + Soft Grounded Contact AO Shadow ----
    const tableMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(12.5, 12.5, 0.4, 48),
      new THREE.MeshStandardMaterial({ color: 0x111a2e, roughness: 0.76, metalness: 0.12 })
    );
    tableMesh.position.set(0, -1.05, 0.4);
    tableMesh.receiveShadow = true;
    scene.add(tableMesh);

    const tableAoMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(7.8, 10.6),
      new THREE.MeshBasicMaterial({
        map: makeTableAOTexture(),
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      })
    );
    tableAoMesh.rotation.x = -Math.PI / 2;
    tableAoMesh.position.set(0, -0.842, 0.45);
    scene.add(tableAoMesh);

    // ---- Tactile Real Varnished Hardwood PBR Materials (2D Organic Wood Grain — Zero Cardboard Stripes!) ----
    const woodMaps = makeRealWoodTextures(maxAniso);
    const brushedMetalTex = makeBrushedMetalTexture();

    // BoxGeometry wood (UVs 0..1 -> repeat 1.2x1.2)
    const boxWoodAlbedo = woodMaps.albedo;
    const boxWoodRough = woodMaps.rough;
    boxWoodAlbedo.repeat.set(1.15, 1.15);
    boxWoodRough.repeat.set(1.15, 1.15);

    const yellowWoodMat = new THREE.MeshStandardMaterial({
      color: 0xffeed8, // Lets natural honey-oak / golden-teak wood albedo shine richly!
      map: boxWoodAlbedo,
      roughnessMap: boxWoodRough,
      bumpMap: boxWoodRough,
      bumpScale: 0.0038, // Silky satin wood micro-pores
      roughness: 0.78,
      metalness: 0.03,
      envMapIntensity: 0.60,
    });

    // ExtrudeGeometry wood (world-unit UVs on sidewalls & top arch -> scale 0.24 so grain size matches planks!)
    const extWoodAlbedo = woodMaps.albedo.clone();
    extWoodAlbedo.needsUpdate = true;
    extWoodAlbedo.repeat.set(0.24, 0.24);
    const extWoodRough = woodMaps.rough.clone();
    extWoodRough.needsUpdate = true;
    extWoodRough.repeat.set(0.24, 0.24);

    const extrudedWoodMat = new THREE.MeshStandardMaterial({
      color: 0xffeed8,
      map: extWoodAlbedo,
      roughnessMap: extWoodRough,
      bumpMap: extWoodRough,
      bumpScale: 0.0038,
      roughness: 0.78,
      metalness: 0.03,
      envMapIntensity: 0.60,
    });

    const innerWoodMat = new THREE.MeshStandardMaterial({
      color: 0xc28a58,
      map: boxWoodAlbedo,
      roughnessMap: boxWoodRough,
      bumpMap: boxWoodRough,
      bumpScale: 0.003,
      roughness: 0.80,
      metalness: 0.03,
      envMapIntensity: 0.55,
    });
    const rainbowMat = new THREE.MeshStandardMaterial({
      map: makeRainbowTexture(),
      roughness: 0.24,
      metalness: 0.14,
      envMapIntensity: 0.85,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.96,
      roughness: 0.16,
      roughnessMap: brushedMetalTex,
      bumpMap: brushedMetalTex,
      bumpScale: 0.005,
      envMapIntensity: 1.65,
    });
    const steelNailMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      metalness: 0.95,
      roughness: 0.15,
      envMapIntensity: 1.75,
    });
    const redPinMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0x9a3412,
      emissiveIntensity: 0.35,
      roughness: 0.20,
      metalness: 0.08,
      envMapIntensity: 0.85,
    });
    const brassTrimMat = new THREE.MeshStandardMaterial({
      color: 0xd4a038,
      metalness: 0.86,
      roughness: 0.26,
      roughnessMap: brushedMetalTex,
      bumpMap: brushedMetalTex,
      bumpScale: 0.004,
      envMapIntensity: 1.45,
    });
    const finWoodMat = new THREE.MeshStandardMaterial({
      color: 0xdec099,
      map: extWoodAlbedo,
      roughnessMap: extWoodRough,
      bumpMap: extWoodRough,
      bumpScale: 0.0042,
      roughness: 0.74,
      metalness: 0.04,
      envMapIntensity: 0.58,
    });
    const rubberTipMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.62,
      metalness: 0.12,
      bumpMap: brushedMetalTex,
      bumpScale: 0.012,
      envMapIntensity: 0.65,
    });

    // ---- Cabinet Root Group ----
    const cabinet = new THREE.Group();
    scene.add(cabinet);

    // Playfield tilted group (10 deg tilt)
    const boardGroup = new THREE.Group();
    boardGroup.position.set(0, 0.38, 0);
    boardGroup.rotation.x = TILT_RAD;
    cabinet.add(boardGroup);

    // 1. Playfield Wooden Deck (rich midpoint balance so Dragon Ball art, steel ball & lit lanes all pop!)
    const playfieldMat = new THREE.MeshStandardMaterial({
      map: makePlayfieldTexture(maxAniso),
      color: 0xe0e4f0,
      roughness: 0.30,
      metalness: 0.04,
      envMapIntensity: 0.48,
    });
    const deckGeo = new THREE.BoxGeometry(B.WIDTH * SCALE, 0.22, B.HEIGHT * SCALE);
    const deckMesh = new THREE.Mesh(deckGeo, [
      innerWoodMat, innerWoodMat, playfieldMat, innerWoodMat, innerWoodMat, innerWoodMat,
    ]);
    deckMesh.position.set(0, -0.11, 0);
    deckMesh.receiveShadow = true;
    boardGroup.add(deckMesh);

    // 2. Curved Yellow Top Arch Wall + Left/Right Inner Rails (Exact Elliptical Boundary)
    const railHeight = 0.28;
    const archWallShape = new THREE.Shape();
    const outerPad = 0.235; // Sits 0.005 inside leftWall/rightWall (+/-2.30) -> zero side Z-fighting!
    archWallShape.moveTo(pxToX(B.LEFT_WALL) - outerPad, -pxToZ(B.FLOOR_Y));
    archWallShape.lineTo(pxToX(B.LEFT_WALL) - outerPad, -pxToZ(10));
    archWallShape.lineTo(pxToX(B.RIGHT_WALL) + outerPad, -pxToZ(10));
    archWallShape.lineTo(pxToX(B.RIGHT_WALL) + outerPad, -pxToZ(B.FLOOR_Y));
    archWallShape.lineTo(pxToX(B.RIGHT_WALL), -pxToZ(B.FLOOR_Y));
    archWallShape.lineTo(pxToX(B.RIGHT_WALL), -pxToZ(B.ARCH_CY));
    // Inner elliptical cutout (counterclockwise in shape Y = -Z)
    const segs = 64;
    for (let i = 0; i <= segs; i++) {
      const t = -(i / segs) * Math.PI;
      const ex = B.ARCH_CX + B.ARCH_RX * Math.cos(t);
      const ey = B.ARCH_CY + B.ARCH_RY * Math.sin(t);
      archWallShape.lineTo(pxToX(ex), -pxToZ(ey));
    }
    archWallShape.lineTo(pxToX(B.LEFT_WALL), -pxToZ(B.FLOOR_Y));
    archWallShape.closePath();

    const archGeo = new THREE.ExtrudeGeometry(archWallShape, {
      depth: railHeight,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.012,
      bevelSegments: 2,
    });
    archGeo.rotateX(-Math.PI / 2);
    const archMesh = new THREE.Mesh(archGeo, extrudedWoodMat);
    archMesh.position.y = 0;
    archMesh.castShadow = true;
    archMesh.receiveShadow = true;
    boardGroup.add(archMesh);

    // Inner Yellow Launch-Lane Divider Wall
    const launchWallLen = (B.FLOOR_Y - B.LAUNCH_WALL_TOP) * SCALE;
    const launchWallMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, railHeight * 0.92, launchWallLen),
      yellowWoodMat
    );
    launchWallMesh.position.set(
      pxToX(B.LAUNCH_WALL_X),
      railHeight * 0.46,
      pxToZ((B.FLOOR_Y + B.LAUNCH_WALL_TOP) / 2)
    );
    launchWallMesh.castShadow = true;
    launchWallMesh.receiveShadow = true;
    boardGroup.add(launchWallMesh);

    // Hinged Translucent One-Way Flapper Gate at Launch Exit
    const flapperPivot = new THREE.Group();
    flapperPivot.position.set(pxToX(B.LAUNCH_WALL_X), 0.13, pxToZ(B.LAUNCH_WALL_TOP));
    const flapperMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.018, 0.22, 0.56),
      new THREE.MeshPhysicalMaterial({
        color: 0xe2e8f0,
        transparent: true,
        opacity: 0.52,
        roughness: 0.12,
      })
    );
    flapperMesh.position.set(0, 0, -0.28);
    flapperPivot.add(flapperMesh);
    boardGroup.add(flapperPivot);

    // 3. 52 Real 3D Steel Nails & Upper Red-Sleeved Guide Pins
    const pegMeshes = [];
    const pegBaseScaleY = [];
    const redPinGeo = new THREE.CylinderGeometry(0.032, 0.036, 0.25, 14);
    const steelShaftGeo = new THREE.CylinderGeometry(0.021, 0.023, 0.22, 12);
    const steelHeadGeo = new THREE.CylinderGeometry(0.038, 0.028, 0.025, 14);
    const nailShadowGeo = new THREE.CircleGeometry(0.052, 14);
    const nailShadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28 });

    for (let i = 0; i < P.PEGS.length; i++) {
      const p = P.PEGS[i];
      const g = new THREE.Group();
      g.position.set(pxToX(p.x), 0, pxToZ(p.y));

      // Contact shadow disc on wood
      const sh = new THREE.Mesh(nailShadowGeo, nailShadowMat);
      sh.rotation.x = -Math.PI / 2;
      sh.position.y = 0.002;
      g.add(sh);

      if (p.redCap) {
        const pin = new THREE.Mesh(redPinGeo, redPinMat);
        pin.position.y = 0.125;
        pin.castShadow = !isMobile;
        g.add(pin);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 8), redPinMat);
        cap.position.y = 0.25;
        g.add(cap);
      } else {
        const shaft = new THREE.Mesh(steelShaftGeo, steelNailMat);
        shaft.position.y = 0.11;
        shaft.castShadow = !isMobile;
        g.add(shaft);
        const head = new THREE.Mesh(steelHeadGeo, chromeMat);
        head.position.y = 0.225;
        head.castShadow = !isMobile;
        g.add(head);
      }

      boardGroup.add(g);
      pegMeshes.push(g);
      pegBaseScaleY.push(1);
    }

    // 4. 8 Side Wall Deflector Bumpers (Machined hardwood body + brushed brass top cap!)
    const kickerGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.22, 16);
    const kickerCapGeo = new THREE.CylinderGeometry(0.082, 0.082, 0.028, 16);
    for (const k of P.WALL_KICKERS) {
      const kg = new THREE.Group();
      kg.position.set(pxToX(k.x), 0, pxToZ(k.y));
      kg.scale.set(k.r / 8, 1, k.r / 8);
      const body = new THREE.Mesh(kickerGeo, innerWoodMat);
      body.position.y = 0.11;
      body.castShadow = !isMobile;
      kg.add(body);
      const cap = new THREE.Mesh(kickerCapGeo, brassTrimMat);
      cap.position.y = 0.23;
      kg.add(cap);
      boardGroup.add(kg);
    }

    // 5. 12 Extruded 3D Varnished Hardwood Divider Fins with Brushed Brass Top Inlay Rail!
    const finLen = (B.FLOOR_Y - B.FIN_TOP_Y) * SCALE;
    const finShape = new THREE.Shape();
    finShape.moveTo(0, 0);
    finShape.lineTo(finLen, 0);
    finShape.lineTo(finLen, 0.26);
    finShape.lineTo(0.14, 0.26);
    finShape.quadraticCurveTo(0, 0.25, 0, 0.12);
    finShape.closePath();

    const finGeo = new THREE.ExtrudeGeometry(finShape, {
      depth: 0.056,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.006,
      bevelSegments: 2,
    });
    finGeo.translate(0, 0, -0.028);
    finGeo.rotateY(-Math.PI / 2);

    const finTopStripGeo = new THREE.BoxGeometry(0.044, 0.012, finLen - 0.16);

    // 10 internal fins + 2 outer visual fins matching the 12 lane dividers
    const allFinXs = [B.LEFT_WALL + 2, ...P.DIVIDERS.map((d) => d.x), B.LAUNCH_WALL_X - 4];
    for (const fx of allFinXs) {
      const fin = new THREE.Mesh(finGeo, finWoodMat);
      fin.position.set(pxToX(fx), 0, pxToZ(B.FIN_TOP_Y));
      fin.castShadow = true;
      fin.receiveShadow = true;
      boardGroup.add(fin);

      const strip = new THREE.Mesh(finTopStripGeo, brassTrimMat);
      strip.position.set(pxToX(fx), 0.268, pxToZ(B.FIN_TOP_Y) + finLen * 0.5 + 0.06);
      boardGroup.add(strip);
    }

    // 6. 11 Flush Under-Board Winning Lane LEDs (100% flat recessed light windows so steel balls roll smoothly over them!)
    const laneLamps = [];
    const laneFloorPlates = [];
    const laneHaloSprites = [];
    const heatBars = [];
    const lampWindowGeo = new THREE.CircleGeometry(0.088, 22);
    const lampBezelGeo = new THREE.RingGeometry(0.086, 0.104, 22);
    const lampBezelMat = new THREE.MeshBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.72 });
    const laneGlowTex = makeAuraSpriteTexture();

    for (let i = 0; i < B.NUM_SLOTS; i++) {
      const cx = pxToX(P.getSlotCenterX(i));
      const cz = pxToZ(B.FIN_TOP_Y + 34);

      // Full-lane illuminated floor strip (dark charcoal when OFF, blazing red-gold when LIT!)
      const floorMat = new THREE.MeshBasicMaterial({
        color: 0x0f172a,
        transparent: true,
        opacity: 0.48,
      });
      const floorPlate = new THREE.Mesh(
        new THREE.PlaneGeometry(B.SLOT_W * SCALE - 0.055, (B.FLOOR_Y - B.FIN_TOP_Y - 4) * SCALE),
        floorMat
      );
      floorPlate.rotation.x = -Math.PI / 2;
      floorPlate.position.set(cx, 0.007, pxToZ((B.FIN_TOP_Y + B.FLOOR_Y) / 2));
      boardGroup.add(floorPlate);
      laneFloorPlates.push(floorPlate);

      // Flush flat dark ring bezel embedded level with the wooden board
      const bezel = new THREE.Mesh(lampBezelGeo, lampBezelMat);
      bezel.rotation.x = -Math.PI / 2;
      bezel.position.set(cx, 0.009, cz);
      boardGroup.add(bezel);

      // Flush flat recessed LED lens (0 protrusion — balls roll right over it!)
      const mat = new THREE.MeshBasicMaterial({
        color: 0x1e293b,
      });
      const lamp = new THREE.Mesh(lampWindowGeo, mat);
      lamp.rotation.x = -Math.PI / 2;
      lamp.position.set(cx, 0.010, cz);
      boardGroup.add(lamp);
      laneLamps.push(lamp);

      // Soft upward additive glow emanating from the flush under-board LED
      const haloMat = new THREE.SpriteMaterial({
        map: laneGlowTex,
        color: 0xff6a00,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const halo = new THREE.Sprite(haloMat);
      halo.position.set(cx, 0.06, cz);
      halo.scale.set(0.56, 0.56, 1);
      boardGroup.add(halo);
      laneHaloSprites.push(halo);

      // Subtle glowing strip bar inside lane for live heatmap
      const hMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.45,
      });
      const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.006, 0.4), hMat);
      hBar.position.set(cx, 0.009, pxToZ(B.FLOOR_Y - 22));
      boardGroup.add(hBar);
      heatBars.push(hBar);
    }

    // 7. FULL-COVERAGE 3D TRANSPARENT GLASS COVER SHEET (玻璃罩子)
    const glassGroup = new THREE.Group();
    const glassW = (B.WIDTH - 6) * SCALE;
    const glassL = (B.HEIGHT - 22) * SCALE;

    // Mobile uses lightweight single-pass MeshStandardMaterial glass (avoids double-pass clearcoat GPU stall!)
    const glassMat = isMobile
      ? new THREE.MeshStandardMaterial({
          color: 0xe0f2fe,
          transparent: true,
          opacity: 0.09,
          roughness: 0.08,
          metalness: 0.15,
          envMapIntensity: 1.4,
          depthWrite: false,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.08,
          roughness: 0.02,
          metalness: 0.05,
          clearcoat: 1.0,
          clearcoatRoughness: 0.02,
          reflectivity: 1.0,
          envMapIntensity: 2.2,
          depthWrite: false,
        });
    const glassSheet = new THREE.Mesh(new THREE.BoxGeometry(glassW, 0.028, glassL), glassMat);
    glassSheet.position.set(0, 0.305, -0.05);
    glassGroup.add(glassSheet);

    // Crisp diagonal window specular sheen on top of glass
    const sheenMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(glassW - 0.04, glassL - 0.04),
      new THREE.MeshBasicMaterial({
        map: makeGlassSheenTexture(),
        transparent: true,
        opacity: 0.26,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    sheenMesh.rotation.x = -Math.PI / 2;
    sheenMesh.position.set(0, 0.321, -0.05);
    glassGroup.add(sheenMesh);

    // Progressive Spiderweb Glass Crack Canvas Layer (1024 x 1280, transparent until banged!)
    const crackCanvas = document.createElement('canvas');
    crackCanvas.width = 1024;
    crackCanvas.height = 1280;
    const crackCtx = crackCanvas.getContext('2d');
    const crackTex = new THREE.CanvasTexture(crackCanvas);
    crackTex.anisotropy = maxAniso;
    crackTex.encoding = THREE.sRGBEncoding;

    const crackMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(glassW - 0.04, glassL - 0.04),
      new THREE.MeshBasicMaterial({
        map: crackTex,
        transparent: true,
        opacity: 1.0,
        depthWrite: false,
      })
    );
    crackMesh.rotation.x = -Math.PI / 2;
    crackMesh.position.set(0, 0.323, -0.05);
    glassGroup.add(crackMesh);

    // Impact stress-ring flash right under the fist hit spot
    const impactRingMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const impactRing = new THREE.Mesh(new THREE.RingGeometry(0.08, 0.22, 28), impactRingMat);
    impactRing.rotation.x = -Math.PI / 2;
    impactRing.position.set(0, 0.326, 0);
    glassGroup.add(impactRing);

    // ---- 7b. High-Res Anime Cel-Shaded Clenched Fist Sprite + Grounded 3D Contact Shadow ----
    const fistGroup = new THREE.Group();
    fistGroup.visible = false;

    const fistTex = new THREE.Texture();
    fistTex.encoding = THREE.sRGBEncoding;
    fistTex.anisotropy = maxAniso;
    let fistAspect = 640 / 493;
    if (root.PINBALL_FIST_ASSET && root.PINBALL_FIST_ASSET.dataUrl) {
      fistAspect = root.PINBALL_FIST_ASSET.width / root.PINBALL_FIST_ASSET.height;
      const fImg = new Image();
      fImg.onload = function () {
        fistTex.image = fImg;
        fistTex.needsUpdate = true;
      };
      fImg.src = root.PINBALL_FIST_ASSET.dataUrl;
    }

    const fistSpriteMat = new THREE.SpriteMaterial({
      map: fistTex,
      transparent: true,
      opacity: 1.0,
      depthTest: false,
      depthWrite: false,
    });
    const fistSprite = new THREE.Sprite(fistSpriteMat);
    // Anchor at bottom-left hammer-fist impact point (0.28, 0.28) so the fist slams EXACTLY on the clicked spot!
    fistSprite.center.set(0.28, 0.28);
    fistSprite.renderOrder = 50;
    const baseFistH = 2.45;
    fistSprite.scale.set(baseFistH * fistAspect, baseFistH, 1);
    fistGroup.add(fistSprite);
    boardGroup.add(fistGroup);

    // Dynamic dark contact shadow on the glass right beneath the descending fist
    const fistShadowMat = new THREE.MeshBasicMaterial({
      color: 0x050814,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const fistShadowMesh = new THREE.Mesh(new THREE.CircleGeometry(0.58, 28), fistShadowMat);
    fistShadowMesh.rotation.x = -Math.PI / 2;
    fistShadowMesh.position.set(0, 0.325, 0);
    glassGroup.add(fistShadowMesh);

    // Polished green-tinted front edge of real glass pane resting above the front deck
    const glassEdgeMesh = new THREE.Mesh(
      new THREE.BoxGeometry(glassW, 0.032, 0.03),
      new THREE.MeshStandardMaterial({
        color: 0x86efac,
        transparent: true,
        opacity: 0.58,
        roughness: 0.12,
        metalness: 0.1,
      })
    );
    glassEdgeMesh.position.set(0, 0.305, glassL / 2 - 0.05);
    glassGroup.add(glassEdgeMesh);

    // 4 Chrome glass corner clips
    const clipGeo = new THREE.BoxGeometry(0.18, 0.05, 0.18);
    [
      [-glassW / 2 + 0.08, -glassL / 2 + 0.03],
      [glassW / 2 - 0.08, -glassL / 2 + 0.03],
      [-glassW / 2 + 0.08, glassL / 2 - 0.12],
      [glassW / 2 - 0.08, glassL / 2 - 0.12],
    ].forEach(([cx, cz]) => {
      const clip = new THREE.Mesh(clipGeo, chromeMat);
      clip.position.set(cx, 0.315, cz);
      glassGroup.add(clip);
    });
    boardGroup.add(glassGroup);

    // ---- 8. Outer 3D Wooden Cabinet Side Cheeks + Rainbow T-Molding Trim ----
    const sideShape = new THREE.Shape();
    // Sidewall coordinates in (z, y) plane -> rotated to live along X = +/-2.42
    sideShape.moveTo(-3.45, -0.82);
    sideShape.lineTo(4.02, -0.82);
    sideShape.lineTo(4.02, 0.48);    // Front deck height
    sideShape.lineTo(-2.75, 1.56);   // Sloping playfield rim up toward backboard
    sideShape.lineTo(-2.75, 3.85);   // Upright backboard front edge
    sideShape.lineTo(-3.45, 3.85);   // Backboard top back
    sideShape.closePath();

    const sideWallGeo = new THREE.ExtrudeGeometry(sideShape, {
      depth: 0.24,
      bevelEnabled: false,
    });
    sideWallGeo.rotateY(-Math.PI / 2);

    const leftWall = new THREE.Mesh(sideWallGeo, extrudedWoodMat);
    leftWall.position.set(-2.30, 0, 0);
    leftWall.castShadow = true;
    leftWall.receiveShadow = true;
    cabinet.add(leftWall);

    const rightWall = new THREE.Mesh(sideWallGeo, extrudedWoodMat);
    rightWall.position.set(2.54, 0, 0);
    rightWall.castShadow = true;
    rightWall.receiveShadow = true;
    cabinet.add(rightWall);

    // DBZ Gold-and-Navy Side Trim along sloping rims, vertical backboard edges & top header (clean single-stretch UV, zero seams!)
    const solidTrimMat = new THREE.MeshStandardMaterial({
      color: 0x172554,
      roughness: 0.28,
      metalness: 0.22,
    });
    const trimBoxMats = [
      solidTrimMat, // +X
      solidTrimMat, // -X
      rainbowMat,   // +Y (top visible face shows clean DBZ gold pinstripes + Dragon Ball / 悟 medallions!)
      solidTrimMat, // -Y
      solidTrimMat, // +Z
      solidTrimMat, // -Z
    ];
    function addTrimStrip(p1, p2, xPos) {
      const dir = new THREE.Vector3().subVectors(p2, p1);
      const len = dir.length();
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.07, len + 0.02), trimBoxMats);
      strip.position.copy(p1).add(p2).multiplyScalar(0.5);
      strip.position.x = xPos;
      strip.lookAt(xPos, p2.y, p2.z);
      cabinet.add(strip);
    }
    for (const sx of [-2.42, 2.42]) {
      addTrimStrip(new THREE.Vector3(0, 0.50, 4.02), new THREE.Vector3(0, 1.58, -2.75), sx);
      addTrimStrip(new THREE.Vector3(0, 1.58, -2.75), new THREE.Vector3(0, 3.86, -2.75), sx);
      addTrimStrip(new THREE.Vector3(0, 3.86, -2.75), new THREE.Vector3(0, 3.86, -3.45), sx);
    }
    // Top horizontal DBZ trim bar across backboard (rotated so medallions run smoothly horizontally!)
    const topTrimMat = new THREE.MeshStandardMaterial({
      color: 0x1e3a8a,
      roughness: 0.28,
      metalness: 0.25,
    });
    const topTrim = new THREE.Mesh(new THREE.BoxGeometry(5.12, 0.16, 0.22), topTrimMat);
    topTrim.position.set(0, 3.82, -2.85);
    cabinet.add(topTrim);
    const topGoldBar = new THREE.Mesh(
      new THREE.BoxGeometry(5.14, 0.045, 0.23),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.45 })
    );
    topGoldBar.position.set(0, 3.89, -2.85);
    cabinet.add(topGoldBar);

    // Cabinet Bottom Base Box (ends cleanly at z=+2.94 behind frontDeck & strictly inside leftWall/rightWall -> ZERO Z-fighting!)
    const baseBox = new THREE.Mesh(new THREE.BoxGeometry(4.59, 0.64, 6.38), yellowWoodMat);
    baseBox.position.set(0, -0.50, -0.25);
    baseBox.castShadow = true;
    baseBox.receiveShadow = true;
    cabinet.add(baseBox);

    // ---- 9. Upright Backboard Assembly (DBZ Art, Coin Slot, LEDs, 2/4/6/8/10 Lamps, Marble Funnel) ----
    const backboardGroup = new THREE.Group();
    backboardGroup.position.set(0, 2.48, -2.92);
    cabinet.add(backboardGroup);

    const bbBacking = new THREE.Mesh(new THREE.BoxGeometry(4.59, 2.58, 0.34), yellowWoodMat);
    bbBacking.position.set(0, 0, -0.18);
    bbBacking.castShadow = true;
    backboardGroup.add(bbBacking);

    const bbArt = new THREE.Mesh(
      new THREE.PlaneGeometry(4.58, 2.38),
      new THREE.MeshStandardMaterial({ map: makeBackboardTexture(maxAniso), roughness: 0.28, metalness: 0.05 })
    );
    bbArt.position.set(0, 0.02, 0.005);
    backboardGroup.add(bbArt);

    // 9a. Left: 3D Metallic 10-NT$ Coin Acceptor (Click to insert coin & dispense marbles!)
    const coinGroup = new THREE.Group();
    coinGroup.position.set(-1.66, 0.14, 0.05);
    const coinPlate = new THREE.Mesh(new THREE.BoxGeometry(0.74, 1.40, 0.10), chromeMat);
    coinPlate.castShadow = true;
    coinPlate.userData = { interact: 'coin_exchange' };
    coinGroup.add(coinPlate);

    const coinBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.08, 24), chromeMat);
    coinBezel.rotation.x = Math.PI / 2;
    coinBezel.position.set(0, 0.20, 0.06);
    coinBezel.userData = { interact: 'coin_exchange' };
    coinGroup.add(coinBezel);

    const coinSlit = new THREE.Mesh(
      new THREE.BoxGeometry(0.036, 0.20, 0.04),
      new THREE.MeshBasicMaterial({ color: 0x090d16 })
    );
    coinSlit.position.set(0, 0.20, 0.09);
    coinSlit.userData = { interact: 'coin_exchange' };
    coinGroup.add(coinSlit);

    const returnBtn = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.14, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.3 })
    );
    returnBtn.position.set(0, -0.32, 0.07);
    returnBtn.userData = { interact: 'coin_exchange' };
    coinGroup.add(returnBtn);
    backboardGroup.add(coinGroup);

    // 9b. Center-Top: Ultra-Crisp 1024x512 Recessed 7-Segment LED Scoreboard
    const ledCanvas = document.createElement('canvas');
    ledCanvas.width = 1024;
    ledCanvas.height = 512;
    const ledCtx = ledCanvas.getContext('2d');
    const ledTex = new THREE.CanvasTexture(ledCanvas);
    ledTex.anisotropy = maxAniso;
    ledTex.encoding = THREE.sRGBEncoding;

    const ledFrame = new THREE.Mesh(
      new THREE.BoxGeometry(1.48, 0.66, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x3b0a0a, roughness: 0.32 })
    );
    ledFrame.position.set(0, 0.24, 0.03);
    backboardGroup.add(ledFrame);

    const ledScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.36, 0.54),
      new THREE.MeshBasicMaterial({ map: ledTex })
    );
    ledScreen.position.set(0, 0.24, 0.075);
    backboardGroup.add(ledScreen);

    function updateLedDisplay(bank, bet) {
      ledCtx.fillStyle = '#0c0306';
      ledCtx.fillRect(0, 0, 1024, 512);
      ledCtx.strokeStyle = '#991b1b';
      ledCtx.lineWidth = 14;
      ledCtx.strokeRect(12, 12, 1000, 488);

      // Divider line between Bank and Bet
      ledCtx.strokeStyle = 'rgba(255,255,255,0.14)';
      ledCtx.lineWidth = 4;
      ledCtx.beginPath();
      ledCtx.moveTo(512, 34);
      ledCtx.lineTo(512, 478);
      ledCtx.stroke();

      // Razor-sharp labels (no muddy blur!)
      ledCtx.shadowBlur = 0;
      ledCtx.font = '900 66px "Microsoft JhengHei", "Noto Sans TC", sans-serif';
      ledCtx.textAlign = 'center';
      ledCtx.textBaseline = 'alphabetic';
      ledCtx.fillStyle = '#bbf7d0';
      ledCtx.fillText('持有鋼珠', 260, 118);
      ledCtx.fillStyle = '#fecaca';
      ledCtx.fillText('本局押注', 764, 118);

      // Auto-scale crisp bright LED digits cleanly for 2, 3, or 4 digits (up to 100 bet & 1000+ bank jackpots!)
      const bankStr = String(bank).padStart(2, '0');
      const betStr = String(bet).padStart(2, '0');
      const bankFontPx = bankStr.length >= 4 ? 158 : bankStr.length === 3 ? 202 : 250;
      const bankBack = bankStr.length >= 4 ? '8888' : bankStr.length === 3 ? '888' : '88';
      const betFontPx = betStr.length >= 3 ? 202 : 250;
      const betBack = betStr.length >= 3 ? '888' : '88';

      // Subtle dark unlit 88/888 backing segments for authentic arcade LED look
      ledCtx.fillStyle = 'rgba(255, 255, 255, 0.05)';
      ledCtx.font = `900 ${bankFontPx}px "Consolas", "Courier New", monospace`;
      ledCtx.fillText(bankBack, 260, 405);
      ledCtx.font = `900 ${betFontPx}px "Consolas", "Courier New", monospace`;
      ledCtx.fillText(betBack, 764, 405);

      // Crisp bright LED digits
      ledCtx.fillStyle = '#4ade80';
      ledCtx.shadowColor = '#22c55e';
      ledCtx.shadowBlur = 18;
      ledCtx.font = `900 ${bankFontPx}px "Consolas", "Courier New", monospace`;
      ledCtx.fillText(bankStr, 260, 405);

      ledCtx.fillStyle = '#ff3355';
      ledCtx.shadowColor = '#ef4444';
      ledCtx.font = `900 ${betFontPx}px "Consolas", "Courier New", monospace`;
      ledCtx.fillText(betStr, 764, 405);
      ledCtx.shadowBlur = 0;
      ledTex.needsUpdate = true;
    }
    updateLedDisplay(30, 0);

    // 9c. Center-Bottom: 5 Physical Multiplier Lamps (2, 4, 6, 8, 10)
    const multLampMeshes = {};
    const multValues = [2, 4, 6, 8, 10];
    const lampTexturesOn = {};
    const lampTexturesOff = {};

    multValues.forEach((m, idx) => {
      lampTexturesOn[m] = makeLampTexture(String(m), true, maxAniso);
      lampTexturesOff[m] = makeLampTexture(String(m), false, maxAniso);

      const lx = -0.96 + idx * 0.48;
      const ly = -0.36;
      const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.22, 0.07, 24), chromeMat);
      bezel.rotation.x = Math.PI / 2;
      bezel.position.set(lx, ly, 0.03);
      backboardGroup.add(bezel);

      const faceMat = new THREE.MeshStandardMaterial({
        map: lampTexturesOff[m],
        emissive: 0x000000,
        emissiveIntensity: 0,
        roughness: 0.22,
      });
      // Upright CircleGeometry so multiplier numerals 2/4/6/8/10 read crisp & straight!
      const face = new THREE.Mesh(new THREE.CircleGeometry(0.175, 24), faceMat);
      face.position.set(lx, ly, 0.068);
      face.userData = { interact: 'mult_lamp', mult: m };
      backboardGroup.add(face);
      multLampMeshes[m] = face;
    });

    // 9d. Right: 3D Hardwood Marble Insertion Funnel (bolted 100% FLUSH against backboard -> ZERO side floating gap!)
    const hopperGroup = new THREE.Group();
    hopperGroup.position.set(1.66, 0.20, 0.045);
    const hopperBack = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.24, 0.09), yellowWoodMat);
    hopperBack.userData = { interact: 'marble_slot' };
    hopperGroup.add(hopperBack);

    // Open-top hollow wooden funnel chute seated cleanly into hopperBack (z = 0.02..0.38)
    const funnelL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.36), yellowWoodMat);
    funnelL.position.set(-0.24, 0.36, 0.20);
    funnelL.userData = { interact: 'marble_slot' };
    hopperGroup.add(funnelL);

    const funnelR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.36), yellowWoodMat);
    funnelR.position.set(0.24, 0.36, 0.20);
    funnelR.userData = { interact: 'marble_slot' };
    hopperGroup.add(funnelR);

    const funnelFront = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.28, 0.06), yellowWoodMat);
    funnelFront.position.set(0, 0.29, 0.35);
    funnelFront.castShadow = true;
    funnelFront.userData = { interact: 'marble_slot' };
    hopperGroup.add(funnelFront);

    const funnelBottom = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.34), innerWoodMat);
    funnelBottom.position.set(0, 0.16, 0.20);
    funnelBottom.rotation.x = -0.35;
    funnelBottom.userData = { interact: 'marble_slot' };
    hopperGroup.add(funnelBottom);

    const topDropHole = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.24, 0.03),
      new THREE.MeshBasicMaterial({ color: 0x090d16 })
    );
    topDropHole.position.set(0, 0.34, 0.052);
    topDropHole.userData = { interact: 'marble_slot' };
    hopperGroup.add(topDropHole);

    // Lower U-shaped return cup seated directly INTO hopperBack (z = 0.03 -> ZERO floating air gap from side view!)
    const lowerLip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.18, 0.18, 18, 1, false, 0, Math.PI),
      yellowWoodMat
    );
    lowerLip.rotation.z = Math.PI;
    lowerLip.rotation.y = Math.PI / 2;
    lowerLip.position.set(0, -0.36, 0.03);
    lowerLip.userData = { interact: 'marble_slot' };
    hopperGroup.add(lowerLip);

    const hopperHole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 0.04, 16),
      new THREE.MeshBasicMaterial({ color: 0x090d16 })
    );
    hopperHole.rotation.x = Math.PI / 2;
    hopperHole.position.set(0, -0.22, 0.052);
    hopperHole.userData = { interact: 'marble_slot' };
    hopperGroup.add(hopperHole);
    backboardGroup.add(hopperGroup);

    // ---- 10. Front Wooden Control Deck (Single unbroken front plank y=-0.82..+0.44, x=-2.295..+2.295 -> ZERO Z-fighting!) ----
    const frontDeck = new THREE.Mesh(new THREE.BoxGeometry(4.59, 1.26, 1.05), yellowWoodMat);
    frontDeck.position.set(0, -0.19, 3.48);
    frontDeck.castShadow = true;
    frontDeck.receiveShadow = true;
    cabinet.add(frontDeck);

    // ---- 10b. 3D CAPSULE CORP DRAGON RADAR PUSH BUTTON (龍珠雷達立體按鈕!) ----
    const btnGroup = new THREE.Group();
    btnGroup.position.set(-0.55, 0.45, 3.48);

    // Gold base accent collar resting cleanly on the oak deck
    const radarGoldCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.355, 0.375, 0.032, 32),
      new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.72, roughness: 0.26 })
    );
    radarGoldCollar.position.y = 0.012;
    radarGoldCollar.userData = { interact: 'arcade_button' };
    btnGroup.add(radarGoldCollar);

    // Pearl-white Capsule Corp circular casing (iconic Dragon Radar outer shell!)
    const pearlShellMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.22,
      metalness: 0.18,
      envMapIntensity: 1.1,
    });
    const btnRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.33, 0.345, 0.095, 32),
      pearlShellMat
    );
    btnRing.position.y = 0.052;
    btnRing.castShadow = true;
    btnRing.userData = { interact: 'arcade_button' };
    btnGroup.add(btnRing);

    // Iconic Dragon Radar top stem & push-crown at 12 o'clock (physically clicks IN when pressed!)
    const crownGroup = new THREE.Group();
    crownGroup.position.set(0, 0.06, -0.35);
    const crownNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.10, 14), chromeMat);
    crownNeck.rotation.x = Math.PI / 2;
    crownNeck.userData = { interact: 'arcade_button' };
    crownGroup.add(crownNeck);

    const crownCap = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.045, 18), pearlShellMat);
    crownCap.rotation.x = Math.PI / 2;
    crownCap.position.set(0, 0, -0.055);
    crownCap.castShadow = true;
    crownCap.userData = { interact: 'arcade_button' };
    crownGroup.add(crownCap);
    btnGroup.add(crownGroup);

    // Dark recessed socket well inside the white bezel so the deep button plunge is unmistakably visible!
    const radarWell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.292, 0.292, 0.02, 32),
      new THREE.MeshBasicMaterial({ color: 0x050a14 })
    );
    radarWell.position.y = 0.094;
    btnGroup.add(radarWell);

    // Expanding emerald pulse ring around the radar casing on press (gives crisp tactile activation feedback!)
    const radarPulseRingMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const radarPulseRing = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.42, 32), radarPulseRingMat);
    radarPulseRing.rotation.x = -Math.PI / 2;
    radarPulseRing.position.y = 0.025;
    btnGroup.add(radarPulseRing);

    // Live Animated 512x512 Emerald Dragon Radar Screen Canvas (crisp on Retina; throttled update rate on mobile!)
    const radarCanvas = document.createElement('canvas');
    radarCanvas.width = 512;
    radarCanvas.height = 512;
    const radarCtx = radarCanvas.getContext('2d');
    const radarTex = new THREE.CanvasTexture(radarCanvas);
    radarTex.anisotropy = maxAniso;
    radarTex.encoding = THREE.sRGBEncoding;

    const radarBlips = [
      { x: 185, y: 155, phase: 0.0 },
      { x: 332, y: 180, phase: 1.4 },
      { x: 308, y: 318, phase: 2.7 },
      { x: 162, y: 295, phase: 4.1 },
    ];

    function drawRadarScreen(nowMs, pingBoost) {
      const cx = 256, cy = 256, R = 242;
      // Keep deep rich emerald green even on press (ZERO pale washout!)
      const bg = radarCtx.createRadialGradient(cx, cy, 18, cx, cy, R);
      bg.addColorStop(0, '#065f46');
      bg.addColorStop(0.68, '#044e3b');
      bg.addColorStop(1, '#022c22');
      radarCtx.fillStyle = bg;
      radarCtx.fillRect(0, 0, 512, 512);

      // Crisp green coordinate gridlines (classic Bulma Dragon Radar squares!)
      radarCtx.strokeStyle = 'rgba(52, 211, 153, 0.46)';
      radarCtx.lineWidth = 4;
      for (let p = 64; p < 512; p += 64) {
        radarCtx.beginPath();
        radarCtx.moveTo(p, 0);
        radarCtx.lineTo(p, 512);
        radarCtx.moveTo(0, p);
        radarCtx.lineTo(512, p);
        radarCtx.stroke();
      }

      // Crosshair axes + concentric range circle
      radarCtx.strokeStyle = 'rgba(110, 231, 183, 0.78)';
      radarCtx.lineWidth = 5;
      radarCtx.beginPath();
      radarCtx.moveTo(cx, 16);
      radarCtx.lineTo(cx, 496);
      radarCtx.moveTo(16, cy);
      radarCtx.lineTo(496, cy);
      radarCtx.stroke();

      radarCtx.strokeStyle = 'rgba(110, 231, 183, 0.38)';
      radarCtx.lineWidth = 4;
      radarCtx.beginPath();
      radarCtx.arc(cx, cy, 130, 0, Math.PI * 2);
      radarCtx.stroke();

      // Continuous sonar sweep + fast bright double-wave ping when physically pressed!
      const sweep = ((nowMs * 0.00075) % 1);
      radarCtx.strokeStyle = `rgba(110, 231, 183, ${(1 - sweep) * 0.78})`;
      radarCtx.lineWidth = 7;
      radarCtx.beginPath();
      radarCtx.arc(cx, cy, 24 + sweep * 215, 0, Math.PI * 2);
      radarCtx.stroke();

      if (pingBoost > 0.02) {
        const pProg = 1 - pingBoost;
        radarCtx.strokeStyle = `rgba(250, 204, 21, ${pingBoost * 0.95})`;
        radarCtx.lineWidth = 10;
        radarCtx.beginPath();
        radarCtx.arc(cx, cy, 20 + pProg * 225, 0, Math.PI * 2);
        radarCtx.stroke();
      }

      // Blinking golden Dragon Ball blips (flare sharply gold on press!)
      for (const bl of radarBlips) {
        const blink = 0.52 + 0.48 * Math.sin(nowMs * 0.008 + bl.phase);
        const rad = 14 + blink * 5 + pingBoost * 8;
        const glow = radarCtx.createRadialGradient(bl.x, bl.y, 2, bl.x, bl.y, rad * 2.2);
        glow.addColorStop(0, 'rgba(254, 240, 138, 1.0)');
        glow.addColorStop(0.45, `rgba(250, 204, 21, ${Math.min(1, 0.78 * blink + pingBoost * 0.4)})`);
        glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
        radarCtx.fillStyle = glow;
        radarCtx.beginPath();
        radarCtx.arc(bl.x, bl.y, rad * 2.2, 0, Math.PI * 2);
        radarCtx.fill();

        radarCtx.fillStyle = '#fef08a';
        radarCtx.beginPath();
        radarCtx.arc(bl.x, bl.y, 11 + pingBoost * 3, 0, Math.PI * 2);
        radarCtx.fill();
      }

      // Iconic center crimson triangle indicator (player position)
      radarCtx.fillStyle = '#ef4444';
      radarCtx.strokeStyle = '#ffffff';
      radarCtx.lineWidth = 4;
      radarCtx.beginPath();
      radarCtx.moveTo(cx, cy - 22);
      radarCtx.lineTo(cx - 17, cy + 16);
      radarCtx.lineTo(cx + 17, cy + 16);
      radarCtx.closePath();
      radarCtx.fill();
      radarCtx.stroke();

      // Glossy subtle curved glass highlight arc on top-left
      radarCtx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      radarCtx.lineWidth = 14;
      radarCtx.beginPath();
      radarCtx.arc(cx, cy, 206, Math.PI * 1.12, Math.PI * 1.48);
      radarCtx.stroke();

      radarTex.needsUpdate = true;
    }
    drawRadarScreen(0, 0);

    // Tall, chunky depressible radar plunger cap (sits proudly at y=0.125, plunges DEEP down to y=0.030 when pressed!)
    const arcadeBtnCap = new THREE.Group();
    const BTN_REST_Y = 0.125;
    arcadeBtnCap.position.y = BTN_REST_Y;

    const radarSideRim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.272, 0.278, 0.14, 32),
      chromeMat
    );
    radarSideRim.castShadow = true;
    radarSideRim.userData = { interact: 'arcade_button' };
    arcadeBtnCap.add(radarSideRim);

    const radarScreenFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.262, 32),
      new THREE.MeshBasicMaterial({ map: radarTex })
    );
    radarScreenFace.rotation.x = -Math.PI / 2;
    radarScreenFace.position.y = 0.071;
    radarScreenFace.userData = { interact: 'arcade_button' };
    arcadeBtnCap.add(radarScreenFace);

    // Convex clear glass crystal dome over the Dragon Radar screen
    const radarCrystal = new THREE.Mesh(
      new THREE.SphereGeometry(0.265, isMobile ? 16 : 24, isMobile ? 8 : 12, 0, Math.PI * 2, 0, Math.PI * 0.22),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.18,
        roughness: 0.06,
        metalness: 0.15,
        envMapIntensity: 1.6,
        depthWrite: false,
      })
    );
    radarCrystal.position.y = -0.134;
    radarCrystal.userData = { interact: 'arcade_button' };
    arcadeBtnCap.add(radarCrystal);

    btnGroup.add(arcadeBtnCap);
    cabinet.add(btnGroup);

    // Small Tubular Cabinet Maintenance Key Lock (clearly a tiny cylindrical lock, NOT a coin slot!)
    const lockRing = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.04, 20), chromeMat);
    lockRing.position.set(0.52, 0.45, 3.36);
    cabinet.add(lockRing);
    const lockBarrel = new THREE.Mesh(
      new THREE.RingGeometry(0.042, 0.062, 18),
      new THREE.MeshBasicMaterial({ color: 0x1e293b, side: THREE.DoubleSide })
    );
    lockBarrel.rotation.x = -Math.PI / 2;
    lockBarrel.position.set(0.52, 0.472, 3.36);
    cabinet.add(lockBarrel);

    // Clean recessed chrome frame sitting cleanly proud of frontDeck (+4.005) -> zero Z-fighting
    const chuteFrame = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.30, 0.03), chromeMat);
    chuteFrame.position.set(-0.22, -0.22, 4.015);
    cabinet.add(chuteFrame);

    // ---- 11. PROTRUDING 3D CHROME SPRING PLUNGER ASSEMBLY (拉把 + 彈簧) ----
    // Mounted along the exact launch-lane X axis, protruding out the front-right face!
    const plungerX = pxToX(B.LAUNCH_LANE_CX); // ~ +1.92
    const plungerMount = new THREE.Group();
    plungerMount.position.set(plungerX, 0.02, 4.00);
    plungerMount.rotation.x = TILT_RAD;
    cabinet.add(plungerMount);

    // Chrome mounting bracket flange bolted to front cabinet face
    const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.24, 0.12, 24), chromeMat);
    flange.rotation.x = Math.PI / 2;
    flange.position.z = 0.04;
    plungerMount.add(flange);

    // Dynamic 3D External Coiled Steel Spring (compresses visibly when pulled!)
    const springMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      metalness: 0.96,
      roughness: 0.22,
    });
    const springMesh = new THREE.Mesh(buildHelixGeometry(0.68, 0.105, 7, 0.021), springMat);
    springMesh.position.z = 0.08;
    springMesh.castShadow = true;
    plungerMount.add(springMesh);

    // Moving Plunger Rod + Tapered Chrome Handle + Rounded Mushroom Pull-Knob
    // Long shaft anchored deep inside cabinet so it NEVER detaches even at 100% pull!
    const plungerRodGroup = new THREE.Group();
    plungerMount.add(plungerRodGroup);

    // Exact-fit chrome shaft: rear end sits strictly inside the front wooden deck (-0.94 at 0% rest -> -0.22 at 100% pull)
    // Mathematically impossible to EITHER poke into the playfield OR detach from the cabinet!
    const outerShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 1.86, 16), chromeMat);
    outerShaft.rotation.x = Math.PI / 2;
    outerShaft.position.z = -0.01; // Spans local z = -0.94..+0.92 (frontDeck spans -1.04..0.0!)
    outerShaft.userData = { interact: 'plunger_knob' };
    plungerRodGroup.add(outerShaft);

    // Chrome spring retainer washer mounted flush against front of grip cone
    const gripWasher = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 20), chromeMat);
    gripWasher.rotation.x = Math.PI / 2;
    gripWasher.position.z = 0.76;
    gripWasher.userData = { interact: 'plunger_knob' };
    plungerRodGroup.add(gripWasher);

    const gripCone = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.115, 0.34, 20), chromeMat);
    gripCone.rotation.x = Math.PI / 2;
    gripCone.position.z = 0.94;
    gripCone.castShadow = true;
    gripCone.userData = { interact: 'plunger_knob' };
    plungerRodGroup.add(gripCone);

    const knobMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      metalness: 0.98,
      roughness: 0.10,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const pullKnob = new THREE.Mesh(new THREE.SphereGeometry(0.18, 24, 16), knobMat);
    pullKnob.scale.set(1.0, 1.0, 0.72);
    pullKnob.position.z = 1.18;
    pullKnob.castShadow = true;
    pullKnob.userData = { interact: 'plunger_knob' };
    plungerRodGroup.add(pullKnob);

    // Generous invisible hit-sphere around the knob so grabbing with mouse or mobile thumb feels effortless!
    const knobHitbox = new THREE.Mesh(
      new THREE.SphereGeometry(0.62, 12, 10),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    knobHitbox.position.z = 1.12;
    knobHitbox.userData = { interact: 'plunger_knob' };
    plungerRodGroup.add(knobHitbox);

    // Inner Machined Steel-Ball Striker Assembly (dark textured rubber bumper + chrome cup + brass collar + steel rod!)
    const innerPusherGroup = new THREE.Group();
    innerPusherGroup.position.set(pxToX(B.LAUNCH_LANE_CX), 0.085, pxToZ(B.PLUNGER_REST_Y + B.BALL_R + 3));

    const innerRubberPad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.078, 0.082, 0.032, 20),
      rubberTipMat
    );
    innerRubberPad.rotation.x = Math.PI / 2;
    innerRubberPad.position.z = 0.014;
    innerPusherGroup.add(innerRubberPad);

    const innerChromeCup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.086, 0.080, 0.056, 20),
      chromeMat
    );
    innerChromeCup.rotation.x = Math.PI / 2;
    innerChromeCup.position.z = 0.056;
    innerPusherGroup.add(innerChromeCup);

    const innerBrassCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.062, 0.054, 0.026, 18),
      brassTrimMat
    );
    innerBrassCollar.rotation.x = Math.PI / 2;
    innerBrassCollar.position.z = 0.096;
    innerPusherGroup.add(innerBrassCollar);

    const innerRod = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.36, 12), chromeMat);
    innerRod.rotation.x = Math.PI / 2;
    innerRod.position.z = 0.25;
    innerPusherGroup.add(innerRod);
    boardGroup.add(innerPusherGroup);

    // ---- 11b. DRAGON BALL Z VFX: Kamehameha Charge Orb & Beam, Ball Ki Aura, Super Saiyan Cabinet Transformation ----
    const auraSpriteTex = makeAuraSpriteTexture();
    const flameCurtainTex = makeFlameCurtainTexture();

    // A) Kamehameha Charge Orb inside launch lane while pulling the spring handle!
    const kameChargeGroup = new THREE.Group();
    kameChargeGroup.visible = false;
    const kameCoreMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 20, 16),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    kameChargeGroup.add(kameCoreMesh);

    const kameHaloMat = new THREE.SpriteMaterial({
      map: auraSpriteTex,
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const kameHaloSprite = new THREE.Sprite(kameHaloMat);
    kameHaloSprite.scale.set(0.65, 0.65, 1);
    kameChargeGroup.add(kameHaloSprite);

    const kameChargeRing = new THREE.Mesh(
      new THREE.RingGeometry(0.14, 0.18, 24),
      new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    kameChargeGroup.add(kameChargeRing);
    boardGroup.add(kameChargeGroup);

    // B) Kamehameha Laser Beam Blasting Up the Launch Lane on Release!
    const kameBeamGroup = new THREE.Group();
    kameBeamGroup.visible = false;
    const launchBeamLen = 4.65;
    const kameOuterBeamMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const kameOuterBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.24, launchBeamLen, 16, 1, true),
      kameOuterBeamMat
    );
    kameOuterBeam.rotation.x = Math.PI / 2;
    kameOuterBeam.position.set(pxToX(B.LAUNCH_LANE_CX), 0.12, pxToZ(320));
    kameBeamGroup.add(kameOuterBeam);

    const kameInnerBeamMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const kameInnerBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.095, launchBeamLen, 14, 1, true),
      kameInnerBeamMat
    );
    kameInnerBeam.rotation.x = Math.PI / 2;
    kameInnerBeam.position.set(pxToX(B.LAUNCH_LANE_CX), 0.12, pxToZ(320));
    kameBeamGroup.add(kameInnerBeam);

    const kameShockRings = [];
    for (let r = 0; r < 3; r++) {
      const rm = new THREE.MeshBasicMaterial({
        color: 0xbae6fd,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.14, 0.23, 20), rm);
      ring.position.set(pxToX(B.LAUNCH_LANE_CX), 0.12, pxToZ(B.PLUNGER_REST_Y));
      kameBeamGroup.add(ring);
      kameShockRings.push({ mesh: ring, mat: rm, offset: r * 0.30 });
    }
    boardGroup.add(kameBeamGroup);

    let kameBeamT = 0;
    function triggerKamehamehaBeam(powerPct) {
      if (powerPct < 18) return;
      kameBeamT = 1.0;
      kameBeamGroup.visible = true;
    }

    // C) Progressive Ki Aura & Lightning Following the Active Rolling Steel Ball!
    const ballKiGroup = new THREE.Group();
    ballKiGroup.visible = false;

    const ballAuraOuterMat = new THREE.SpriteMaterial({
      map: auraSpriteTex,
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ballAuraOuter = new THREE.Sprite(ballAuraOuterMat);
    ballAuraOuter.renderOrder = 25;
    ballKiGroup.add(ballAuraOuter);

    const ballAuraCoreMat = new THREE.SpriteMaterial({
      map: auraSpriteTex,
      color: 0xfef08a,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ballAuraCore = new THREE.Sprite(ballAuraCoreMat);
    ballAuraCore.renderOrder = 26;
    ballKiGroup.add(ballAuraCore);

    // 3 crackling mini lightning arcs orbiting the ball when Ki >= 55%!
    const ballArcs = [];
    for (let a = 0; a < 3; a++) {
      const geo = new THREE.BufferGeometry();
      const pos = new Float32Array(6 * 3);
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const mat = new THREE.LineBasicMaterial({
        color: a === 0 ? 0xffffff : 0x38bdf8,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
      });
      const line = new THREE.Line(geo, mat);
      line.visible = false;
      ballKiGroup.add(line);
      ballArcs.push({ line, geo, pos });
    }
    boardGroup.add(ballKiGroup);

    // Zero-GC Pooled GPU Ki Spark System (THREE.Points = 1 Draw Call total!)
    const KI_POOL_SIZE = isMobile ? 28 : 72;
    const kiPosArr = new Float32Array(KI_POOL_SIZE * 3);
    const kiColArr = new Float32Array(KI_POOL_SIZE * 3);
    const kiPool = [];
    for (let i = 0; i < KI_POOL_SIZE; i++) {
      kiPosArr[i * 3 + 1] = -999; // Offscreen when inactive
      kiPool.push({ active: false, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, life: 0, r: 1, g: 1, b: 1 });
    }
    const kiPointsGeo = new THREE.BufferGeometry();
    kiPointsGeo.setAttribute('position', new THREE.BufferAttribute(kiPosArr, 3));
    kiPointsGeo.setAttribute('color', new THREE.BufferAttribute(kiColArr, 3));
    const kiPointsMat = new THREE.PointsMaterial({
      size: 0.24,
      map: auraSpriteTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const kiPointsMesh = new THREE.Points(kiPointsGeo, kiPointsMat);
    kiPointsMesh.frustumCulled = false;
    boardGroup.add(kiPointsMesh);
    let kiPoolCursor = 0;

    function spawnKiBurst(px, py, kiPct, count) {
      const isGold = kiPct >= 50;
      const rawN = count || 8;
      const n = perfMode === 'smooth' ? Math.max(2, Math.round(rawN * 0.5)) : rawN;
      for (let i = 0; i < n; i++) {
        const kp = kiPool[kiPoolCursor];
        kiPoolCursor = (kiPoolCursor + 1) % KI_POOL_SIZE;
        const ang = Math.random() * Math.PI * 2;
        const spd = 0.6 + Math.random() * 1.9;
        kp.active = true;
        kp.x = pxToX(px);
        kp.y = 0.14;
        kp.z = pxToZ(py);
        kp.vx = Math.cos(ang) * spd;
        kp.vy = 0.8 + Math.random() * 1.8;
        kp.vz = Math.sin(ang) * spd;
        kp.life = 1.0;
        if (i % 3 === 0) {
          kp.r = 1.0; kp.g = 1.0; kp.b = 1.0;
        } else if (isGold) {
          kp.r = 1.0; kp.g = 0.82; kp.b = 0.12;
        } else {
          kp.r = 0.22; kp.g = 0.78; kp.b = 1.0;
        }
      }
    }

    // D) FULL SUPER SAIYAN CABINET AWAKENING VFX (60 FPS Optimized: 3 Sculpted Curtains + 1 GPU Points Cloud!)
    const ssjGroup = new THREE.Group();
    ssjGroup.visible = false;
    cabinet.add(ssjGroup);

    // 3 sculpted golden flame curtains surrounding the cabinet during Super Saiyan awakening
    const ssjCurtains = [];
    const curtainSpecs = [
      { w: 6.2, h: 7.2, x: 0, y: 2.85, z: -3.35, ry: 0 },
      { w: 7.4, h: 5.5, x: -2.62, y: 1.95, z: 0.35, ry: Math.PI / 2 },
      { w: 7.4, h: 5.5, x: 2.62, y: 1.95, z: 0.35, ry: -Math.PI / 2 },
    ];
    for (const cs of curtainSpecs) {
      const ct = flameCurtainTex.clone();
      ct.needsUpdate = true;
      ct.wrapS = THREE.RepeatWrapping;
      const mat = new THREE.MeshBasicMaterial({
        map: ct,
        color: 0xfef08a,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(cs.w, cs.h), mat);
      mesh.position.set(cs.x, cs.y, cs.z);
      mesh.rotation.y = cs.ry;
      ssjGroup.add(mesh);
      ssjCurtains.push({ mesh, mat, tex: ct, baseY: cs.y });
    }

    const ssjGroundRingMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ssjGroundRing = new THREE.Mesh(new THREE.RingGeometry(3.2, 4.3, 40), ssjGroundRingMat);
    ssjGroundRing.rotation.x = -Math.PI / 2;
    ssjGroundRing.position.set(0, -0.82, 0.4);
    ssjGroup.add(ssjGroundRing);

    // 6 (3 on mobile) Crackling 3D Super Saiyan Golden-Cyan Lightning Bolts
    const ssjBolts = [];
    const boltCount = isMobile ? 3 : 6;
    for (let b = 0; b < boltCount; b++) {
      const geo = new THREE.BufferGeometry();
      const pts = new Float32Array(8 * 3);
      geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
      const mat = new THREE.LineBasicMaterial({
        color: b % 3 === 0 ? 0x7dd3fc : 0xfef08a,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
      });
      const line = new THREE.Line(geo, mat);
      ssjGroup.add(line);
      ssjBolts.push({ line, geo, pts, timer: 0 });
    }

    // Rising Golden Super Saiyan Energy Embers rendered in ONE SINGLE GPU Draw Call (THREE.Points)!
    const EMBER_COUNT = isMobile ? 30 : 72;
    const emberPosArr = new Float32Array(EMBER_COUNT * 3);
    const ssjEmbers = [];
    for (let e = 0; e < EMBER_COUNT; e++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 2.3 + Math.random() * 2.0;
      const y = -0.6 + Math.random() * 5.6;
      ssjEmbers.push({ angle: ang, rad, y, speedY: 4.5 + Math.random() * 5.5 });
      emberPosArr[e * 3] = Math.cos(ang) * rad;
      emberPosArr[e * 3 + 1] = y;
      emberPosArr[e * 3 + 2] = 0.35 + Math.sin(ang) * (rad + 1.0);
    }
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPosArr, 3));
    const emberPointsMat = new THREE.PointsMaterial({
      size: 0.46,
      map: auraSpriteTex,
      color: 0xfde047,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const ssjEmberPoints = new THREE.Points(emberGeo, emberPointsMat);
    ssjGroup.add(ssjEmberPoints);

    const ssjState = {
      active: false,
      t: 0,
      dur: 4.2,
      intensity: 1.0,
    };

    function triggerSuperSaiyanMode(kiPct) {
      ssjState.active = true;
      ssjState.t = 0;
      ssjState.dur = kiPct >= 70 ? 4.4 : 3.2;
      ssjState.intensity = Math.max(0.65, Math.min(1.35, (kiPct || 100) / 85));
      ssjGroup.visible = true;
      // Exciting power-up jolt on tray steel balls!
      for (const tb of trayBalls) {
        if (!tb.active) continue;
        tb.vy += 0.65 + Math.random() * 0.7;
        tb.vx += (Math.random() - 0.5) * 0.8;
      }
    }

    // ---- 11c. 4-ACT CINEMATIC WIN FINISHER: Slow-Mo -> Spirit Bomb Levitation (Glass Break!) -> Crater Slam -> Top-Down Kamehameha! ----
    // A) Spirit Bomb (Genki Dama) translucent plasma sphere centered DIRECTLY ON the levitating steel ball!
    const spiritBombGroup = new THREE.Group();
    spiritBombGroup.visible = false;
    const sbCoreMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sbCoreMesh = new THREE.Mesh(new THREE.SphereGeometry(0.24, 22, 16), sbCoreMat);
    spiritBombGroup.add(sbCoreMesh);

    const sbShellMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sbShellMesh = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 18), sbShellMat);
    spiritBombGroup.add(sbShellMesh);

    const sbHaloMat = new THREE.SpriteMaterial({
      map: auraSpriteTex,
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sbHaloSprite = new THREE.Sprite(sbHaloMat);
    sbHaloSprite.scale.set(1.55, 1.55, 1);
    spiritBombGroup.add(sbHaloSprite);

    const sbArcs = [];
    for (let a = 0; a < 3; a++) {
      const geo = new THREE.BufferGeometry();
      const pos = new Float32Array(7 * 3);
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const mat = new THREE.LineBasicMaterial({
        color: a === 0 ? 0xffffff : 0x38bdf8,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
      });
      const line = new THREE.Line(geo, mat);
      spiritBombGroup.add(line);
      sbArcs.push({ line, geo, pos });
    }
    boardGroup.add(spiritBombGroup);

    // B) Inward-Spiraling Spirit Energy Stream Particles (Single GPU THREE.Points Draw Call!)
    const SPIRIT_STREAM_N = isMobile ? 42 : 90;
    const spiritStreamPos = new Float32Array(SPIRIT_STREAM_N * 3);
    const spiritStreamData = [];
    for (let i = 0; i < SPIRIT_STREAM_N; i++) {
      spiritStreamPos[i * 3 + 1] = -999;
      spiritStreamData.push({
        angle: (i / SPIRIT_STREAM_N) * Math.PI * 2 + Math.random() * 0.5,
        rad: 1.0 + Math.random() * 2.4,
        yOff: (Math.random() - 0.5) * 1.4,
        phase: Math.random(),
        speed: 0.85 + Math.random() * 0.9,
      });
    }
    const spiritStreamGeo = new THREE.BufferGeometry();
    spiritStreamGeo.setAttribute('position', new THREE.BufferAttribute(spiritStreamPos, 3));
    const spiritStreamMat = new THREE.PointsMaterial({
      size: 0.24,
      map: auraSpriteTex,
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const spiritStreamPoints = new THREE.Points(spiritStreamGeo, spiritStreamMat);
    spiritStreamPoints.visible = false;
    spiritStreamPoints.frustumCulled = false;
    boardGroup.add(spiritStreamPoints);

    // C) Persistent 3D Wooden Playfield Crater (stays carved on wood until next launch or repair!)
    const craterGroup = new THREE.Group();
    craterGroup.visible = false;
    const craterTex = makeCraterTexture(maxAniso);
    const craterDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(0.76, 0.76),
      new THREE.MeshBasicMaterial({
        map: craterTex,
        transparent: true,
        opacity: 0.98,
        depthWrite: false,
      })
    );
    craterDisc.rotation.x = -Math.PI / 2;
    craterDisc.position.y = 0.012;
    craterGroup.add(craterDisc);

    // 3D Raised Splintered Oak Rim Ring around the crater for tangible depth from oblique angles!
    const rimTorusGeo = new THREE.TorusGeometry(0.185, 0.028, 7, 22);
    rimTorusGeo.rotateX(Math.PI / 2);
    {
      const pAttr = rimTorusGeo.attributes.position;
      for (let i = 0; i < pAttr.count; i++) {
        const vx = pAttr.getX(i), vy = pAttr.getY(i), vz = pAttr.getZ(i);
        const jitter = 1 + Math.sin(Math.atan2(vz, vx) * 7) * 0.14;
        pAttr.setXYZ(i, vx * jitter, vy * (0.65 + (i % 3) * 0.28), vz * jitter);
      }
      pAttr.needsUpdate = true;
      rimTorusGeo.computeVertexNormals();
    }
    const craterRimMesh = new THREE.Mesh(
      rimTorusGeo,
      new THREE.MeshStandardMaterial({ color: 0x7c461b, roughness: 0.88, metalness: 0.02 })
    );
    craterRimMesh.position.y = 0.016;
    craterGroup.add(craterRimMesh);

    const craterWaveMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const craterWaveMesh = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.30, 32), craterWaveMat);
    craterWaveMesh.rotation.x = -Math.PI / 2;
    craterWaveMesh.position.y = 0.024;
    craterGroup.add(craterWaveMesh);
    boardGroup.add(craterGroup);

    // Flying wood splinter chunks burst on crater slam!
    const splinterGeo = new THREE.BoxGeometry(0.055, 0.018, 0.024);
    const splinterMat = new THREE.MeshStandardMaterial({ color: 0xb47236, roughness: 0.82 });
    const splinters = [];
    for (let i = 0; i < 14; i++) {
      const sm = new THREE.Mesh(splinterGeo, splinterMat);
      sm.visible = false;
      boardGroup.add(sm);
      splinters.push({ mesh: sm, active: false, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, life: 0 });
    }

    function spawnWoodSplinters(lx, lz) {
      for (let i = 0; i < splinters.length; i++) {
        const sp = splinters[i];
        const ang = (i / splinters.length) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
        const spd = 1.2 + Math.random() * 2.4;
        sp.active = true;
        sp.life = 1.0;
        sp.mesh.visible = true;
        sp.mesh.position.set(lx, 0.06, lz);
        sp.mesh.scale.setScalar(0.75 + Math.random() * 0.9);
        sp.vx = Math.cos(ang) * spd;
        sp.vy = 1.6 + Math.random() * 2.6;
        sp.vz = Math.sin(ang) * spd;
        sp.rx = (Math.random() - 0.5) * 16;
        sp.ry = (Math.random() - 0.5) * 16;
      }
    }

    // D) Top-Down Playfield Kamehameha Beam (blasts along +Z from upper playfield -> crater -> winning slot!)
    const finisherBeamGroup = new THREE.Group();
    finisherBeamGroup.visible = false;
    const finChargeMat = new THREE.SpriteMaterial({
      map: auraSpriteTex,
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const finChargeOrb = new THREE.Sprite(finChargeMat);
    finisherBeamGroup.add(finChargeOrb);

    const finBeamLen = 3.55;
    const finOuterBeamMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const finOuterBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.25, finBeamLen, 16, 1, true),
      finOuterBeamMat
    );
    finOuterBeam.rotation.x = Math.PI / 2;
    finisherBeamGroup.add(finOuterBeam);

    const finInnerBeamMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const finInnerBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.105, finBeamLen, 14, 1, true),
      finInnerBeamMat
    );
    finInnerBeam.rotation.x = Math.PI / 2;
    finisherBeamGroup.add(finInnerBeam);

    const finBeamRings = [];
    for (let r = 0; r < 3; r++) {
      const rm = new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.27, 20), rm);
      finisherBeamGroup.add(ring);
      finBeamRings.push({ mesh: ring, mat: rm, offset: r * 0.33 });
    }
    boardGroup.add(finisherBeamGroup);

    // Finisher Timeline Controller (Paced 7.40s 4-Act Cinema: Slow-Mo -> Centered Spirit Bomb -> Crater + Overhead Return -> 2.05s Kamehameha!)
    const finisher = {
      active: false,
      t: 0,
      dur: 7.40,
      slotIdx: 5,
      startX: 0,
      startZ: 0,
      craterX: 0,
      craterZ: 0,
      targetZ: 0,
      ballX: 0,
      ballY: 0.1,
      ballZ: 0,
      startYaw: -0.3,
      savedCam: null,
      craterWaveT: 0,
      flags: {},
      onFinish: null,
    };
    const finTmpWorld = new THREE.Vector3();
    const finCinePos = new THREE.Vector3();
    const finCineLook = new THREE.Vector3();

    function clearCrater() {
      craterGroup.visible = false;
      finisher.craterWaveT = 0;
    }

    function triggerWinFinisher(slotIdx, ballPxX, ballPxY, onFinish) {
      const sIdx = Math.max(0, Math.min(B.NUM_SLOTS - 1, slotIdx));
      const slotCenterPxX = B.LEFT_WALL + (sIdx + 0.5) * B.SLOT_W;
      finisher.active = true;
      finisher.t = 0;
      finisher.slotIdx = sIdx;
      finisher.startX = pxToX(typeof ballPxX === 'number' ? ballPxX : slotCenterPxX);
      finisher.startZ = pxToZ(typeof ballPxY === 'number' ? ballPxY : B.FIN_TOP_Y - 26);
      finisher.craterX = pxToX(slotCenterPxX);
      // Carve crater on wide-open playfield right at the entrance mouth above the winning lane's divider fins!
      finisher.craterZ = pxToZ(B.FIN_TOP_Y - 14);
      finisher.targetZ = pxToZ(B.SENSOR_Y);
      finisher.ballX = finisher.startX;
      finisher.ballY = B.BALL_R * SCALE * 1.08;
      finisher.ballZ = finisher.startZ;
      finisher.startYaw = camState.yaw;
      finisher.savedCam = { ...camGoal };
      finisher.flags = { glassBroken: false, chargeAudio: false, slammed: false, kameChargeAudio: false, beamFired: false };
      finisher.onFinish = typeof onFinish === 'function' ? onFinish : null;

      // Clear any previous crater & reset VFX
      craterGroup.visible = false;
      spiritBombGroup.visible = false;
      spiritStreamPoints.visible = false;
      finisherBeamGroup.visible = false;

      if (root.PinballAudio) root.PinballAudio.slowMoEnter();
    }

    // ---- 12. 3D HALVED HOI-POI CAPSULE CATCH TRAY (剖開的膠囊公司萬能膠囊接珠盤!) ----
    const TRAY_CX = -0.22;
    const TRAY_CY = -0.30;
    const TRAY_CZ = 4.49;
    const CAP_R_OUT = 0.43;
    const CAP_R_IN = 0.365;
    const CAP_HALF_LEN = 0.88; // Straight barrel = 1.76, plus left/right domes (0.43 each) -> total 2.62 wide!

    const trayGroup = new THREE.Group();
    trayGroup.position.set(TRAY_CX, TRAY_CY, TRAY_CZ);
    cabinet.add(trayGroup);

    const capWhiteMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.20,
      metalness: 0.14,
      envMapIntensity: 1.1,
    });
    const capBlueMat = new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      roughness: 0.22,
      metalness: 0.18,
      envMapIntensity: 1.15,
    });
    const capInnerLeftMat = new THREE.MeshStandardMaterial({
      color: 0x526075,
      roughness: 0.36,
      metalness: 0.52,
      envMapIntensity: 0.95,
      side: THREE.BackSide,
    });
    const capInnerRightMat = new THREE.MeshStandardMaterial({
      color: 0x22406c,
      roughness: 0.36,
      metalness: 0.52,
      envMapIntensity: 0.95,
      side: THREE.BackSide,
    });
    const capCutRimMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.26,
      metalness: 0.58,
      envMapIntensity: 1.1,
    });

    const capsuleShellTex = makeCapsuleShellTexture(maxAniso);
    const capOuterBarrelMat = new THREE.MeshStandardMaterial({
      map: capsuleShellTex,
      roughness: 0.20,
      metalness: 0.16,
      envMapIntensity: 1.15,
      side: THREE.FrontSide,
    });

    // Exact Half-Cylinder Barrel along X, open UPWARD (y = 0) with curved bottom belly (y <= 0)!
    // CylinderGeometry theta in [0, PI] after rotateZ(-PI/2):
    //   x' = +y (left -L to right +L), y' = -r*sin(theta) <= 0 (BOTTOM BELLY!), z' = +r*cos(theta) (+r front -> -r back)
    const outerBarrelGeo = new THREE.CylinderGeometry(
      CAP_R_OUT, CAP_R_OUT, CAP_HALF_LEN * 2, 40, 1, true, 0, Math.PI
    );
    outerBarrelGeo.rotateZ(-Math.PI / 2);
    // Remap UVs so U runs left(-X)->right(+X) and V runs back-rim(0)->bottom(0.5)->front-belly(0.75)->front-rim(1)
    {
      const uvAttr = outerBarrelGeo.attributes.uv;
      for (let i = 0; i < uvAttr.count; i++) {
        const oldU = uvAttr.getX(i); // 0 at front rim -> 1 at back rim
        const oldV = uvAttr.getY(i); // 0 at left (-L) -> 1 at right (+L)
        uvAttr.setXY(i, oldV, 1 - oldU);
      }
      uvAttr.needsUpdate = true;
    }
    const outerBarrelMesh = new THREE.Mesh(outerBarrelGeo, capOuterBarrelMat);
    outerBarrelMesh.castShadow = true;
    outerBarrelMesh.receiveShadow = true;
    trayGroup.add(outerBarrelMesh);

    const capInnerBarrelMat = new THREE.MeshStandardMaterial({
      map: makeCapsuleInnerTexture(maxAniso),
      roughness: 0.36,
      metalness: 0.52,
      envMapIntensity: 0.95,
      side: THREE.BackSide,
    });
    const innerBarrelGeo = new THREE.CylinderGeometry(
      CAP_R_IN, CAP_R_IN, CAP_HALF_LEN * 2, 36, 1, true, 0, Math.PI
    );
    innerBarrelGeo.rotateZ(-Math.PI / 2);
    // Remap inner UVs so U = left(-X)->right(+X), V = front-rim(0)->bottom(0.5)->back-rim(1) -> upright from above!
    {
      const uvAttr = innerBarrelGeo.attributes.uv;
      for (let i = 0; i < uvAttr.count; i++) {
        const oldU = uvAttr.getX(i); // 0 at front rim -> 1 at back rim
        const oldV = uvAttr.getY(i); // 0 at left (-L) -> 1 at right (+L)
        uvAttr.setXY(i, oldV, oldU);
      }
      uvAttr.needsUpdate = true;
    }
    const innerBarrelMesh = new THREE.Mesh(innerBarrelGeo, capInnerBarrelMat);
    innerBarrelMesh.receiveShadow = true;
    trayGroup.add(innerBarrelMesh);

    // Exact Bottom-Half Spherical End Domes (theta in [PI/2, PI] -> y <= 0 strictly!)
    // Three.js SphereGeometry: x = -r*cos(phi)*sin(theta), y = r*cos(theta), z = r*sin(phi)*sin(theta)
    // Left dome (bulges -X, cos(phi)>=0): phi in [-PI/2, +PI/2]
    const leftDomeOuterGeo = new THREE.SphereGeometry(CAP_R_OUT, 28, 18, -Math.PI * 0.5, Math.PI, Math.PI * 0.5, Math.PI * 0.5);
    const leftDomeInnerGeo = new THREE.SphereGeometry(CAP_R_IN, 24, 16, -Math.PI * 0.5, Math.PI, Math.PI * 0.5, Math.PI * 0.5);

    const leftDomeOuter = new THREE.Mesh(leftDomeOuterGeo, capWhiteMat);
    leftDomeOuter.position.x = -CAP_HALF_LEN;
    leftDomeOuter.castShadow = true;
    leftDomeOuter.receiveShadow = true;
    trayGroup.add(leftDomeOuter);

    const leftDomeInner = new THREE.Mesh(leftDomeInnerGeo, capInnerLeftMat);
    leftDomeInner.position.x = -CAP_HALF_LEN;
    leftDomeInner.receiveShadow = true;
    trayGroup.add(leftDomeInner);

    // Right dome (bulges +X, cos(phi)<=0): phi in [+PI/2, +3*PI/2]
    const rightDomeOuterGeo = new THREE.SphereGeometry(CAP_R_OUT, 28, 18, Math.PI * 0.5, Math.PI, Math.PI * 0.5, Math.PI * 0.5);
    const rightDomeInnerGeo = new THREE.SphereGeometry(CAP_R_IN, 24, 16, Math.PI * 0.5, Math.PI, Math.PI * 0.5, Math.PI * 0.5);

    const rightDomeOuter = new THREE.Mesh(rightDomeOuterGeo, capBlueMat);
    rightDomeOuter.position.x = CAP_HALF_LEN;
    rightDomeOuter.castShadow = true;
    rightDomeOuter.receiveShadow = true;
    trayGroup.add(rightDomeOuter);

    const rightDomeInner = new THREE.Mesh(rightDomeInnerGeo, capInnerRightMat);
    rightDomeInner.position.x = CAP_HALF_LEN;
    rightDomeInner.receiveShadow = true;
    trayGroup.add(rightDomeInner);

    // Crisp horizontal gold-metallic sliced wall-thickness rim sealing outer & inner shells along y = 0!
    const wallThick = CAP_R_OUT - CAP_R_IN;
    const rimFront = new THREE.Mesh(new THREE.BoxGeometry(CAP_HALF_LEN * 2, 0.018, wallThick), capCutRimMat);
    rimFront.position.set(0, -0.008, (CAP_R_OUT + CAP_R_IN) / 2);
    trayGroup.add(rimFront);

    const rimBack = new THREE.Mesh(new THREE.BoxGeometry(CAP_HALF_LEN * 2, 0.018, wallThick), capCutRimMat);
    rimBack.position.set(0, -0.008, -(CAP_R_OUT + CAP_R_IN) / 2);
    trayGroup.add(rimBack);

    // Semicircular left & right horizontal end rims (rotateX(-PI/2) -> x' = r*cos(t), z' = -r*sin(t), normal +Y)
    const leftEndRimGeo = new THREE.RingGeometry(CAP_R_IN, CAP_R_OUT, 28, 1, Math.PI * 0.5, Math.PI);
    leftEndRimGeo.rotateX(-Math.PI / 2);
    const leftEndRim = new THREE.Mesh(leftEndRimGeo, capCutRimMat);
    leftEndRim.position.set(-CAP_HALF_LEN, 0.001, 0);
    trayGroup.add(leftEndRim);

    const rightEndRimGeo = new THREE.RingGeometry(CAP_R_IN, CAP_R_OUT, 28, 1, -Math.PI * 0.5, Math.PI);
    rightEndRimGeo.rotateX(-Math.PI / 2);
    const rightEndRim = new THREE.Mesh(rightEndRimGeo, capCutRimMat);
    rightEndRim.position.set(CAP_HALF_LEN, 0.001, 0);
    trayGroup.add(rightEndRim);

    // Metallic center split-band torus wrapping cleanly around the BOTTOM belly at x = 0 (y <= 0!)
    const midBandGeo = new THREE.TorusGeometry(CAP_R_OUT + 0.006, 0.022, 12, 36, Math.PI);
    midBandGeo.rotateX(Math.PI);
    midBandGeo.rotateY(Math.PI / 2);
    const midBand = new THREE.Mesh(midBandGeo, chromeMat);
    trayGroup.add(midBand);

    // Subtle interior recessed center divider rib along bottom cavity (extra sci-fi detail!)
    const innerRibGeo = new THREE.TorusGeometry(CAP_R_IN - 0.004, 0.010, 8, 28, Math.PI);
    innerRibGeo.rotateX(Math.PI);
    innerRibGeo.rotateY(Math.PI / 2);
    const innerRib = new THREE.Mesh(innerRibGeo, chromeMat);
    trayGroup.add(innerRib);

    // Iconic Hoi-Poi Capsule sliced half-button click-cap mounted flush on the right blue dome tip!
    const tipBaseGeo = new THREE.CylinderGeometry(0.14, 0.16, 0.11, 20, 1, false, 0, Math.PI);
    tipBaseGeo.rotateZ(-Math.PI / 2);
    const capTipBase = new THREE.Mesh(tipBaseGeo, chromeMat);
    capTipBase.position.set(CAP_HALF_LEN + CAP_R_OUT - 0.01, 0, 0);
    trayGroup.add(capTipBase);

    const tipBtnGeo = new THREE.CylinderGeometry(0.105, 0.105, 0.08, 20, 1, false, 0, Math.PI);
    tipBtnGeo.rotateZ(-Math.PI / 2);
    const capTipBtn = new THREE.Mesh(tipBtnGeo, capWhiteMat);
    capTipBtn.position.set(CAP_HALF_LEN + CAP_R_OUT + 0.06, 0, 0);
    trayGroup.add(capTipBtn);

    // Gold sliced top plate covering the cut face of the right Hoi-Poi click-cap
    const tipTopPlate = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.014, 0.24), capCutRimMat);
    tipTopPlate.position.set(CAP_HALF_LEN + CAP_R_OUT + 0.02, -0.005, 0);
    trayGroup.add(tipTopPlate);

    // Two sleek chrome mounting brackets bolting the halved capsule cleanly onto the front oak panel!
    const bracketGeo = new THREE.BoxGeometry(0.12, 0.14, 0.16);
    [-0.64, 0.64].forEach((bx) => {
      const br = new THREE.Mesh(bracketGeo, chromeMat);
      br.position.set(bx, -0.09, -CAP_R_OUT - 0.02);
      trayGroup.add(br);
    });

    // Payout slot dark opening sitting cleanly in front of chuteFrame (zero Z-fighting)
    const payoutSlot = new THREE.Mesh(
      new THREE.BoxGeometry(0.94, 0.21, 0.02),
      new THREE.MeshBasicMaterial({ color: 0x090d16 })
    );
    payoutSlot.position.set(-0.22, -0.22, 4.032);
    cabinet.add(payoutSlot);

    // ---- 13. Mirror-Polished 60 FPS Optimized Chrome Steel Balls (24x18 = 4x faster, silky smooth PBR mirror!) ----
    const marbleGeo = new THREE.SphereGeometry(B.BALL_R * SCALE, 24, 18);
    // Standard PBR mirror chrome (zero expensive clearcoat double-pass on 26 tray balls!)
    const steelBallColors = [0xf8fafc, 0xf1f5f9, 0xeef2f6, 0xe2e8f0];
    const marbleMats = steelBallColors.map(
      (col, idx) =>
        new THREE.MeshStandardMaterial({
          color: col,
          metalness: 0.99,
          roughness: 0.055 + idx * 0.012,
          envMapIntensity: 2.25,
        })
    );

    const activeMarbleMesh = new THREE.Mesh(marbleGeo, marbleMats[0]);
    activeMarbleMesh.scale.setScalar(1.08); // Slightly proud for effortless high-speed visual tracking
    activeMarbleMesh.castShadow = true;
    activeMarbleMesh.visible = false;
    boardGroup.add(activeMarbleMesh);

    // High-contrast grounded dark contact shadow + crisp locator ring directly beneath active steel ball!
    const activeBallShadow = new THREE.Mesh(
      new THREE.CircleGeometry(B.BALL_R * SCALE * 1.55, 22),
      new THREE.MeshBasicMaterial({
        color: 0x020617,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
      })
    );
    activeBallShadow.rotation.x = -Math.PI / 2;
    activeBallShadow.visible = false;
    boardGroup.add(activeBallShadow);

    // Always-on sleek luminous comet trail so fast-moving steel ball is NEVER lost against bright art!
    const fastTrailMeshes = [];
    const fastTrailHistory = [];
    const fastTrailGeo = new THREE.SphereGeometry(B.BALL_R * SCALE * 0.72, 8, 6);
    const fastTrailCount = isMobile ? 5 : 10;
    for (let i = 0; i < fastTrailCount; i++) {
      const tMat = new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const tm = new THREE.Mesh(fastTrailGeo, tMat);
      tm.visible = false;
      boardGroup.add(tm);
      fastTrailMeshes.push({ mesh: tm, mat: tMat });
    }

    // Subtle trail ribbon dots inside glass (optional overlay)
    const trailDots = [];
    const trailDotGeo = new THREE.SphereGeometry(0.022, 6, 6);
    const trailDotMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.7 });
    for (let i = 0; i < 45; i++) {
      const m = new THREE.Mesh(trailDotGeo, trailDotMat);
      m.visible = false;
      boardGroup.add(m);
      trailDots.push(m);
    }

    // ---- 14. GPU-Instanced Exact-Count Steel Ball Payout Waterfall + Real 3D Capsule Overflow-to-Ground Physics ----
    const MAX_TRAY_BALLS = isMobile ? 100 : 260; // Renders all balls in ONE GPU draw call (silky 60 FPS!)
    const trayBallGeo = new THREE.SphereGeometry(B.BALL_R * SCALE, isMobile ? 12 : 18, isMobile ? 10 : 14);
    const trayInstMesh = new THREE.InstancedMesh(trayBallGeo, marbleMats[0], MAX_TRAY_BALLS);
    trayInstMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    trayInstMesh.castShadow = false;
    trayInstMesh.receiveShadow = true;
    trayInstMesh.frustumCulled = false;
    trayInstMesh.count = 0;
    cabinet.add(trayInstMesh);

    const trayDummy = new THREE.Object3D();
    const trayBalls = [];
    const flyingAnims = [];
    let payoutQueue = 0;
    let payoutAccum = 0;
    let lastClinkMs = 0;

    function playThrottledClink(vol) {
      const tNow = performance.now();
      if (tNow - lastClinkMs > 52) {
        lastClinkMs = tNow;
        if (root.PinballAudio) root.PinballAudio.trayClink(vol || 0);
      }
    }

    function dispenseOneSteelBall() {
      // If > 260 balls are already visible (e.g. 500~1000 ball mega jackpot!), recycle oldest settled floor ball
      // so the capsule stays brimming full and ALL won balls physically pour out & overflow at 60 FPS!
      if (trayBalls.length >= MAX_TRAY_BALLS) {
        let recycleIdx = trayBalls.findIndex((b) => b.onFloor);
        if (recycleIdx < 0) recycleIdx = 0;
        trayBalls.splice(recycleIdx, 1);
      }
      trayBalls.push({
        active: true,
        onFloor: false,
        clinked: false,
        x: TRAY_CX + (Math.random() - 0.5) * 0.66,
        y: -0.20 + (Math.random() - 0.5) * 0.04,
        z: 4.10,
        vx: (Math.random() - 0.5) * 2.05,
        vy: 0.14 + Math.random() * 0.30,
        vz: 0.96 + Math.random() * 0.78,
      });
    }

    // Dispenses the EXACT won/refilled steel ball count! Overflows capsule rim onto studio floor when full!
    function spawnTrayPayoutMarbles(count) {
      const n = Math.max(0, Math.round(count || 0));
      if (n <= 0) return;
      payoutQueue += n;
    }

    function clearTrayMarbles() {
      payoutQueue = 0;
      trayBalls.length = 0;
      trayInstMesh.count = 0;
      // Leave 6 neat starter steel balls in the capsule
      spawnTrayPayoutMarbles(6);
    }

    // Coin-exchange refill animation: 1) silver 10-NT$ coin drops into left coin acceptor; 2) exact count pours into capsule!
    const coinGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.025, 20);
    coinGeo.rotateZ(Math.PI / 2);
    const coinMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.96,
      roughness: 0.16,
    });

    function playRefillAnimation(count) {
      // Drop a shiny 10-NT$ coin into the top-left silver coin acceptor
      const coinMesh = new THREE.Mesh(coinGeo, coinMat);
      coinMesh.castShadow = true;
      cabinet.add(coinMesh);
      flyingAnims.push({
        type: 'coin_insert',
        mesh: coinMesh,
        delay: 0,
        t: 0,
        dur: 0.28,
        start: new THREE.Vector3(-1.66, 3.18, -2.35),
        mid: new THREE.Vector3(-1.66, 2.95, -2.62),
        end: new THREE.Vector3(-1.66, 2.82, -2.84),
      });
      // Dispense exact steel ball count out of the bottom payout chute into the halved capsule!
      spawnTrayPayoutMarbles(count || 20);
    }

    // Steel-ball bet insert animation: 1) steel ball drops into top-right funnel; 2) ball pops up onto plunger!
    let waitingSettleT = 0;
    function playInsertAnimation() {
      const mesh = new THREE.Mesh(marbleGeo, marbleMats[0]);
      mesh.castShadow = true;
      cabinet.add(mesh);
      flyingAnims.push({
        type: 'marble_insert',
        mesh,
        delay: 0,
        t: 0,
        dur: 0.28,
        start: new THREE.Vector3(1.66, 3.65, -2.35),
        mid: new THREE.Vector3(1.66, 3.38, -2.55),
        end: new THREE.Vector3(1.66, 3.12, -2.62),
      });
      waitingSettleT = 1.0; // Triggers crisp pop-up bounce on the plunger marble
    }

    // ---- 14b. Glass Bang, Spiderweb Crack Generator, Cabinet Shake & Glass Shards ----
    let glassBangCount = 0;
    const crackOrigins = [];
    const shardParticles = [];
    const shardGeo = new THREE.TetrahedronGeometry(0.055, 0);
    const shardMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.85,
      roughness: 0.05,
      metalness: 0.1,
      clearcoat: 1.0,
    });

    const fistAnim = {
      active: false,
      t: 0,
      dur: 0.46,
      hitDone: false,
      lx: 0,
      lz: 0,
      ringT: 0,
    };

    const shakeState = {
      time: 0,
      strength: 0,
    };

    function drawGlassCrackAt(localX, localZ, bangNum) {
      // Map boardGroup local (x, z) onto crackCanvas (1024 x 1280)
      const u = (localX + (glassW - 0.04) / 2) / (glassW - 0.04);
      const v = (localZ + 0.05 + (glassL - 0.04) / 2) / (glassL - 0.04);
      const cx = Math.max(40, Math.min(984, u * 1024));
      const cy = Math.max(40, Math.min(1240, v * 1280));

      crackCtx.save();

      // Subtle white scuff on bangs 1-2; real branching cracks starting from bang 3!
      if (bangNum <= 2) {
        const g = crackCtx.createRadialGradient(cx, cy, 2, cx, cy, 34);
        g.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
        g.addColorStop(1, 'rgba(255, 255, 255, 0)');
        crackCtx.fillStyle = g;
        crackCtx.beginPath();
        crackCtx.arc(cx, cy, 34, 0, Math.PI * 2);
        crackCtx.fill();
        crackCtx.restore();
        crackTex.needsUpdate = true;
        return;
      }

      const stage = bangNum - 2; // 1 = hairline, 2..4 = medium spiderweb, 5+ = heavily shattered!
      const numRays = Math.min(18, 6 + stage * 2);
      const maxLen = Math.min(460, 120 + stage * 65);
      const rayTips = [];

      // Crushed white glass impact core
      const coreR = Math.min(26, 8 + stage * 3);
      const cg = crackCtx.createRadialGradient(cx, cy, 1, cx, cy, coreR * 2.2);
      cg.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
      cg.addColorStop(0.45, 'rgba(210, 240, 255, 0.45)');
      cg.addColorStop(1, 'rgba(255, 255, 255, 0)');
      crackCtx.fillStyle = cg;
      crackCtx.beginPath();
      crackCtx.arc(cx, cy, coreR * 2.2, 0, Math.PI * 2);
      crackCtx.fill();

      // Helper to stroke crisp glass fissure (dark shadow + bright refracting white edge)
      function strokeFissure(points, width) {
        crackCtx.lineCap = 'round';
        crackCtx.lineJoin = 'round';
        crackCtx.strokeStyle = 'rgba(15, 23, 42, 0.48)';
        crackCtx.lineWidth = width + 1.8;
        crackCtx.beginPath();
        points.forEach(([px, py], idx) => (idx === 0 ? crackCtx.moveTo(px, py) : crackCtx.lineTo(px, py)));
        crackCtx.stroke();

        crackCtx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
        crackCtx.lineWidth = width;
        crackCtx.stroke();
      }

      // Jagged radial fracture rays
      for (let i = 0; i < numRays; i++) {
        let ang = (i / numRays) * Math.PI * 2 + (Math.random() - 0.5) * 0.42;
        const len = maxLen * (0.42 + Math.random() * 0.68);
        const segs = 5 + Math.floor(Math.random() * 5);
        const pts = [[cx, cy]];
        let px = cx, py = cy;
        for (let s = 1; s <= segs; s++) {
          ang += (Math.random() - 0.5) * 0.38;
          const step = len / segs;
          px += Math.cos(ang) * step;
          py += Math.sin(ang) * step;
          pts.push([px, py]);

          // Secondary branching fork
          if (s >= 2 && Math.random() < 0.45) {
            const bAng = ang + (Math.random() < 0.5 ? 1 : -1) * (0.45 + Math.random() * 0.45);
            const bLen = step * (1.2 + Math.random() * 1.4);
            strokeFissure(
              [
                [px, py],
                [px + Math.cos(bAng) * bLen * 0.5, py + Math.sin(bAng) * bLen * 0.5],
                [px + Math.cos(bAng + 0.2) * bLen, py + Math.sin(bAng + 0.2) * bLen],
              ],
              Math.max(1.0, 1.8 - s * 0.2)
            );
          }
        }
        strokeFissure(pts, Math.min(3.2, 1.4 + stage * 0.28));
        rayTips.push({ ang, pts });
      }

      // Concentric spiderweb fracture rings connecting radial rays
      const numRings = Math.min(5, stage);
      for (let r = 1; r <= numRings; r++) {
        const ringPts = [];
        for (let i = 0; i <= rayTips.length; i++) {
          const ray = rayTips[i % rayTips.length];
          const idx = Math.min(ray.pts.length - 1, r);
          const p = ray.pts[idx];
          if (p) ringPts.push(p);
        }
        if (ringPts.length > 2) {
          strokeFissure(ringPts, Math.max(1.1, 2.2 - r * 0.25));
        }
      }

      // Connect stress fissure to previous crack center if close enough
      if (crackOrigins.length > 0) {
        const prev = crackOrigins[crackOrigins.length - 1];
        const midX = (cx + prev.cx) / 2 + (Math.random() - 0.5) * 45;
        const midY = (cy + prev.cy) / 2 + (Math.random() - 0.5) * 45;
        strokeFissure([[cx, cy], [midX, midY], [prev.cx, prev.cy]], 1.8);
      }
      crackOrigins.push({ cx, cy });
      crackCtx.restore();
      crackTex.needsUpdate = true;
    }

    function spawnGlassShards(localX, localZ, count) {
      for (let i = 0; i < count; i++) {
        const m = new THREE.Mesh(shardGeo, shardMat);
        m.scale.set(0.6 + Math.random() * 1.1, 0.25, 0.6 + Math.random() * 1.2);
        m.position.set(localX, 0.35, localZ);
        boardGroup.add(m);
        const a = Math.random() * Math.PI * 2;
        const sp = 0.7 + Math.random() * 2.1;
        shardParticles.push({
          mesh: m,
          vx: Math.cos(a) * sp,
          vy: 1.2 + Math.random() * 2.2,
          vz: Math.sin(a) * sp,
          rx: (Math.random() - 0.5) * 14,
          ry: (Math.random() - 0.5) * 14,
          life: 1.0,
        });
      }
    }

    function bangGlass(localX, localZ) {
      if (!glassGroup.visible) return;
      // If user rage-clicks rapidly before previous swing finishes, complete previous impact immediately!
      if (fistAnim.active && !fistAnim.hitDone) {
        fistAnim.hitDone = true;
        executeGlassImpact();
      }
      const lx = typeof localX === 'number' ? Math.max(-1.85, Math.min(1.85, localX)) : (Math.random() - 0.5) * 2.2;
      const lz = typeof localZ === 'number' ? Math.max(-2.3, Math.min(2.2, localZ)) : (Math.random() - 0.5) * 2.6;

      fistAnim.active = true;
      fistAnim.t = 0;
      fistAnim.hitDone = false;
      fistAnim.lx = lx;
      fistAnim.lz = lz;
      fistGroup.visible = true;
    }

    function executeGlassImpact() {
      glassBangCount++;
      fistAnim.ringT = 1.0;
      impactRing.position.set(fistAnim.lx, 0.328, fistAnim.lz);

      // Violent cabinet & camera shake!
      shakeState.time = 0.42;
      shakeState.strength = Math.min(1.5, 0.85 + glassBangCount * 0.08);

      // Jolt all steel balls resting in the halved capsule tray so they jump & clatter!
      for (const tb of trayBalls) {
        if (!tb.active) continue;
        tb.vy += 0.85 + Math.random() * 0.95;
        tb.vx += (Math.random() - 0.5) * 1.1;
        tb.vz += (Math.random() - 0.5) * 0.9;
        tb.clinked = false;
      }

      // Audio & progressive cracking
      if (root.PinballAudio) {
        root.PinballAudio.glassBang(1.0 + Math.min(0.3, glassBangCount * 0.04));
        if (glassBangCount >= 3) {
          root.PinballAudio.glassCrack(glassBangCount >= 6);
        }
      }

      drawGlassCrackAt(fistAnim.lx, fistAnim.lz, glassBangCount);
      if (glassBangCount >= 4) {
        spawnGlassShards(fistAnim.lx, fistAnim.lz, glassBangCount >= 7 ? 14 : 7);
      }

      if (cb.onGlassBang) {
        cb.onGlassBang(glassBangCount, fistAnim.lx);
      }
    }

    function repairGlass() {
      glassBangCount = 0;
      crackOrigins.length = 0;
      crackCtx.clearRect(0, 0, 1024, 1280);
      crackTex.needsUpdate = true;
      clearCrater();
      if (root.PinballAudio) root.PinballAudio.glassRepair();
    }

    // Button physical hold-and-plunge spring physics!
    let btnPressT = 0;
    let btnHeld = false;
    let btnDepth = 0; // 0 = up, 1 = fully plunged down into bezel
    let btnVel = 0;
    function animateArcadeButton() {
      btnPressT = 1.0;
      btnDepth = 1.0; // Instant crisp tactile slam down!
      btnVel = 0;
    }

    // ---- Plunger Visual Kinematics (Pull -> Snap Forward -> Recoil) ----
    let currentPullPct = 0; // 0..100
    let snapAnimOffset = 0; // Extra forward thrust on release
    let snapVelocity = 0;
    let isDraggingPlunger = false;
    let dragStartClientY = 0;
    let dragStartClientX = 0;
    let lastTickBucket = 0;

    function updatePlungerGeometry(pullPct, extraOffset) {
      const pullDist = (pullPct / 100) * 0.72 + (extraOffset || 0);
      plungerRodGroup.position.z = pullDist;

      // External helical spring stays continuously seated from chrome flange (z=0.08) to grip washer (z=0.76+pullDist)!
      const springLen = Math.max(0.24, 0.68 + pullDist);
      springMesh.scale.z = springLen / 0.68;

      // Sync inner pusher rod strictly inside launch lane behind steel ball
      innerPusherGroup.position.z = pxToZ(B.PLUNGER_REST_Y + B.BALL_R + 3) + Math.min(0.45, Math.max(-0.08, pullDist * 0.58));
    }

    function triggerPlungerSnap(releasedPower) {
      snapAnimOffset = (releasedPower / 100) * 0.72;
      snapVelocity = -18.5; // Fast metallic snap forward!
      currentPullPct = 0;
    }

    // ---- Camera Views, Full 360° Free Orbit & Screen-Space Pan (Free Anchor Anywhere!) ----
    const isPortraitInit = initAspect < 0.85;
    const CAMERA_PRESETS = {
      arcade: isPortraitInit
        ? { yaw: -0.06, pitch: 0.60, dist: 15.8, targetX: 0.12, targetY: 0.95, targetZ: 0.65 }
        : { yaw: -0.30, pitch: 0.62, dist: 13.6, targetX: 0, targetY: 0.88, targetZ: 0.55 },
      top: { yaw: 0.0, pitch: 1.32, dist: isPortraitInit ? 13.2 : 10.8, targetX: 0, targetY: 0.45, targetZ: 0.25 },
      closeup: { yaw: 0.14, pitch: 0.48, dist: isPortraitInit ? 9.4 : 7.4, targetX: 0.15, targetY: 0.12, targetZ: 2.65 },
    };
    const camState = { ...CAMERA_PRESETS.arcade };
    const camGoal = { ...CAMERA_PRESETS.arcade };
    const panRightVec = new THREE.Vector3();
    const panUpVec = new THREE.Vector3();

    function setCameraPreset(name) {
      const p = CAMERA_PRESETS[name] || CAMERA_PRESETS.arcade;
      // Normalize yaw to closest equivalent turn so resetting from 360° spin takes shortest smooth path!
      const twoPi = Math.PI * 2;
      const curMod = ((camState.yaw % twoPi) + twoPi) % twoPi;
      camState.yaw = curMod > Math.PI ? curMod - twoPi : curMod;
      Object.assign(camGoal, p);
    }

    function applyCamera() {
      camState.yaw += (camGoal.yaw - camState.yaw) * 0.14;
      camState.pitch += (camGoal.pitch - camState.pitch) * 0.14;
      camState.dist += (camGoal.dist - camState.dist) * 0.14;
      camState.targetX += (camGoal.targetX - camState.targetX) * 0.16;
      camState.targetY += (camGoal.targetY - camState.targetY) * 0.16;
      camState.targetZ += (camGoal.targetZ - camState.targetZ) * 0.16;

      const cp = Math.cos(camState.pitch);
      const sp = Math.sin(camState.pitch);
      camera.position.set(
        camState.targetX + Math.sin(camState.yaw) * cp * camState.dist,
        camState.targetY + sp * camState.dist,
        camState.targetZ + Math.cos(camState.yaw) * cp * camState.dist
      );
      camera.lookAt(camState.targetX, camState.targetY, camState.targetZ);
    }
    applyCamera();

    // Pan helper: shifts camera anchor (targetX/Y/Z) smoothly in screen-space along camera Right & Up axes!
    function panCameraByPixels(dx, dy) {
      camera.updateMatrixWorld();
      panRightVec.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
      panUpVec.setFromMatrixColumn(camera.matrixWorld, 1).normalize();
      const panSpeed = camState.dist * 0.00145;
      camGoal.targetX = Math.max(-4.5, Math.min(4.5, camGoal.targetX - panRightVec.x * dx * panSpeed + panUpVec.x * dy * panSpeed));
      camGoal.targetY = Math.max(-0.85, Math.min(4.6, camGoal.targetY - panRightVec.y * dx * panSpeed + panUpVec.y * dy * panSpeed));
      camGoal.targetZ = Math.max(-4.5, Math.min(6.2, camGoal.targetZ - panRightVec.z * dx * panSpeed + panUpVec.z * dy * panSpeed));
    }

    // ---- Raycasting for Direct 3D Interaction (Plunger Knob, Coin Slot, Arcade Button, Lamps, Hopper) ----
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let isOrbiting = false;
    let isPanning = false;
    let orbitLastX = 0;
    let orbitLastY = 0;
    let pointerDownX = 0;
    let pointerDownY = 0;
    let pendingGlassHit = null;
    let knobHovered = false;
    let touchPinchDist = 0;
    let touchMidX = 0;
    let touchMidY = 0;

    const interactTargets = [
      knobHitbox,
      pullKnob,
      gripCone,
      outerShaft,
      coinPlate,
      coinBezel,
      coinSlit,
      returnBtn,
      radarGoldCollar,
      radarSideRim,
      radarScreenFace,
      radarCrystal,
      crownNeck,
      crownCap,
      btnRing,
      hopperBack,
      funnelL,
      funnelR,
      funnelFront,
      funnelBottom,
      topDropHole,
      lowerLip,
      hopperHole,
      ...Object.values(multLampMeshes),
    ];

    function getHit(clientX, clientY) {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactTargets, false);
      return hits.length > 0 ? hits[0].object : null;
    }

    function getGlassHit(clientX, clientY) {
      if (!glassGroup.visible) return null;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObject(glassSheet, false);
      if (hits.length === 0) return null;
      return boardGroup.worldToLocal(hits[0].point.clone());
    }

    function onDown(clientX, clientY, evt) {
      if (finisher.active) return;
      pointerDownX = clientX;
      pointerDownY = clientY;
      pendingGlassHit = null;

      // Right-click, Middle-click, or Shift+Left-click -> Smooth Screen-Space Pan (move camera anchor anywhere!)
      const isMousePan =
        evt && (evt.button === 2 || evt.button === 1 || (evt.button === 0 && evt.shiftKey));
      if (isMousePan) {
        isPanning = true;
        orbitLastX = clientX;
        orbitLastY = clientY;
        renderer.domElement.style.cursor = 'move';
        if (evt.preventDefault) evt.preventDefault();
        return;
      }

      const hit = getHit(clientX, clientY);
      if (hit && hit.userData && hit.userData.interact) {
        const kind = hit.userData.interact;
        if (kind === 'plunger_knob') {
          if (cb.canPull && !cb.canPull()) return;
          isDraggingPlunger = true;
          dragStartClientY = clientY;
          dragStartClientX = clientX;
          lastTickBucket = 0;
          currentPullPct = 4;
          if (cb.onPullChange) cb.onPullChange(currentPullPct, true);
          evt.preventDefault();
          return;
        }
        if (kind === 'marble_slot' || kind === 'arcade_button') {
          if (kind === 'arcade_button') btnHeld = true;
          animateArcadeButton();
          if (cb.onInsertMarble) cb.onInsertMarble();
          return;
        }
        if (kind === 'coin_exchange') {
          if (cb.onRefill) cb.onRefill();
          return;
        }
        if (kind === 'mult_lamp') {
          if (cb.onSelectMultiplier) cb.onSelectMultiplier(hit.userData.mult);
          return;
        }
      }
      // Check if user clicked on the glass cover (if they release without dragging -> FIST SMASH!)
      pendingGlassHit = getGlassHit(clientX, clientY);

      // Dragging > 6px cancels glass punch and orbits the 3D camera freely (360 deg!)
      isOrbiting = true;
      orbitLastX = clientX;
      orbitLastY = clientY;
    }

    function onMove(clientX, clientY, evt) {
      if (isDraggingPlunger) {
        // Pulling downward or diagonally down-right compresses the 3D spring smoothly
        const dy = clientY - dragStartClientY;
        const dx = clientX - dragStartClientX;
        const dragDist = Math.max(0, dy * 0.92 + dx * 0.35);
        const pct = Math.max(2, Math.min(100, Math.round((dragDist / 135) * 100)));
        currentPullPct = pct;
        const bucket = Math.floor(pct / 7);
        if (bucket !== lastTickBucket) {
          lastTickBucket = bucket;
          if (root.PinballAudio) {
            root.PinballAudio.springTick(pct);
            root.PinballAudio.kameChargeTick(pct);
          }
        }
        if (cb.onPullChange) cb.onPullChange(pct, true);
        if (evt) evt.preventDefault();
        return;
      }
      if (isPanning) {
        const dx = clientX - orbitLastX;
        const dy = clientY - orbitLastY;
        orbitLastX = clientX;
        orbitLastY = clientY;
        panCameraByPixels(dx, dy);
        if (evt && evt.preventDefault) evt.preventDefault();
        return;
      }
      if (isOrbiting) {
        if (pendingGlassHit && Math.hypot(clientX - pointerDownX, clientY - pointerDownY) > 6) {
          pendingGlassHit = null; // User is orbiting, not punching the glass!
        }
        const dx = clientX - orbitLastX;
        const dy = clientY - orbitLastY;
        orbitLastX = clientX;
        orbitLastY = clientY;
        if (!pendingGlassHit) {
          // Full 360-degree yaw orbit + wide vertical pitch [0.06..1.50]!
          camGoal.yaw -= dx * 0.0065;
          camGoal.pitch = Math.max(0.06, Math.min(1.50, camGoal.pitch + dy * 0.0055));
        }
        return;
      }
      // Hover cursor & highlight on chrome pull knob / glass
      const hit = getHit(clientX, clientY);
      const isKnob = Boolean(hit && hit.userData && hit.userData.interact === 'plunger_knob');
      knobHovered = isKnob;
      if (isKnob) {
        renderer.domElement.style.cursor = 'grab';
      } else if (hit && hit.userData && hit.userData.interact) {
        renderer.domElement.style.cursor = 'pointer';
      } else if (getGlassHit(clientX, clientY)) {
        renderer.domElement.style.cursor = 'pointer';
      } else {
        renderer.domElement.style.cursor = 'default';
      }
    }

    function onUp() {
      btnHeld = false;
      if (isDraggingPlunger) {
        isDraggingPlunger = false;
        const releaseP = currentPullPct;
        triggerPlungerSnap(releaseP);
        if (cb.onPlungerRelease) cb.onPlungerRelease(releaseP);
      }
      if (pendingGlassHit) {
        bangGlass(pendingGlassHit.x, pendingGlassHit.z);
        pendingGlassHit = null;
      }
      if (isPanning) {
        isPanning = false;
        renderer.domElement.style.cursor = 'default';
      }
      isOrbiting = false;
    }

    const dom = renderer.domElement;
    dom.addEventListener('contextmenu', (e) => e.preventDefault());
    dom.addEventListener('mousedown', (e) => onDown(e.clientX, e.clientY, e));
    dom.addEventListener('dblclick', (e) => {
      // Double-click empty background smoothly resets camera anchor & angle back to default arcade view
      if (!getHit(e.clientX, e.clientY) && !getGlassHit(e.clientX, e.clientY)) {
        setCameraPreset('arcade');
      }
    });
    window.addEventListener('mousemove', (e) => onMove(e.clientX, e.clientY, e));
    window.addEventListener('mouseup', onUp);
    dom.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length === 1) {
          onDown(e.touches[0].clientX, e.touches[0].clientY, e);
        } else if (e.touches.length === 2) {
          isOrbiting = false;
          pendingGlassHit = null;
          isPanning = true;
          const t0 = e.touches[0], t1 = e.touches[1];
          touchPinchDist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
          touchMidX = (t0.clientX + t1.clientX) * 0.5;
          touchMidY = (t0.clientY + t1.clientY) * 0.5;
          e.preventDefault();
        }
      },
      { passive: false }
    );
    window.addEventListener(
      'touchmove',
      (e) => {
        if (e.touches.length === 1) {
          onMove(e.touches[0].clientX, e.touches[0].clientY, e);
        } else if (e.touches.length === 2 && isPanning) {
          const t0 = e.touches[0], t1 = e.touches[1];
          const midX = (t0.clientX + t1.clientX) * 0.5;
          const midY = (t0.clientY + t1.clientY) * 0.5;
          const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
          panCameraByPixels(midX - touchMidX, midY - touchMidY);
          if (touchPinchDist > 0) {
            camGoal.dist = Math.max(2.5, Math.min(20.0, camGoal.dist - (dist - touchPinchDist) * 0.035));
          }
          touchPinchDist = dist;
          touchMidX = midX;
          touchMidY = midY;
          e.preventDefault();
        }
      },
      { passive: false }
    );
    window.addEventListener('touchend', (e) => {
      if (e.touches.length < 2) touchPinchDist = 0;
      if (e.touches.length === 0) onUp();
    });

    // Wheel zoom (allows zooming super close down to dist=2.5 to inspect capsule, radar, steel balls & nails!)
    dom.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        camGoal.dist = Math.max(2.5, Math.min(20.0, camGoal.dist + e.deltaY * 0.0065));
      },
      { passive: false }
    );

    // Resize handling (widens FOV gently on narrow portrait phones so the full cabinet fits cleanly!)
    function handleResize() {
      const nw = container.clientWidth || 720;
      const nh = container.clientHeight || 680;
      const aspect = nw / nh;
      camera.aspect = aspect;
      camera.fov = aspect < 0.85 ? Math.min(50, Math.round(37 / Math.max(0.74, aspect))) : 37;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    }
    window.addEventListener('resize', handleResize);

    function setPerfMode(mode) {
      perfMode = mode === 'smooth' ? 'smooth' : 'high';
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, perfMode === 'smooth' ? 1.75 : 2));
      handleResize();
      return perfMode;
    }

    // ---- Pre-Warm All VFX Shaders at Startup (Eliminates First-Win Shader Compile Freeze!) ----
    (function prewarmShaders() {
      const prevVis = [
        kameChargeGroup.visible,
        kameBeamGroup.visible,
        ballKiGroup.visible,
        ssjGroup.visible,
        fistGroup.visible,
        spiritBombGroup.visible,
        spiritStreamPoints.visible,
        craterGroup.visible,
        finisherBeamGroup.visible,
      ];
      kameChargeGroup.visible = true;
      kameBeamGroup.visible = true;
      ballKiGroup.visible = true;
      ssjGroup.visible = true;
      fistGroup.visible = true;
      spiritBombGroup.visible = true;
      spiritStreamPoints.visible = true;
      craterGroup.visible = true;
      finisherBeamGroup.visible = true;
      renderer.compile(scene, camera);
      kameChargeGroup.visible = prevVis[0];
      kameBeamGroup.visible = prevVis[1];
      ballKiGroup.visible = prevVis[2];
      ssjGroup.visible = prevVis[3];
      fistGroup.visible = prevVis[4];
      spiritBombGroup.visible = prevVis[5];
      spiritStreamPoints.visible = prevVis[6];
      craterGroup.visible = prevVis[7];
      finisherBeamGroup.visible = prevVis[8];
    })();

    // ---- Per-Frame Update Called by Game Loop ----
    let prevBallX = null;
    let prevBallY = null;
    let trailWrite = 0;
    const pegPulse = new Float32Array(P.PEGS.length);
    const rollAxis = new THREE.Vector3();
    const rollQuat = new THREE.Quaternion();

    function syncAndRender(dt, gameState) {
      const now = performance.now();

      // 1. Camera smooth damping (or 4-Act Cinematic Finisher Camera!)
      if (!finisher.active) {
        applyCamera();
      }

      // 2. Knob hover glow
      const knobGlow = isDraggingPlunger ? 0.55 : knobHovered ? 0.32 : 0.06 + 0.06 * Math.sin(now / 350);
      knobMat.emissive.setHex(isDraggingPlunger ? 0xf59e0b : 0xfacc15);
      knobMat.emissiveIntensity = gameState.bet > 0 && !gameState.ball ? knobGlow : 0;

      // 3. Plunger spring physics (pull vs snappy recoil)
      if (!isDraggingPlunger) {
        if (Math.abs(snapAnimOffset) > 0.002 || Math.abs(snapVelocity) > 0.01) {
          snapAnimOffset += snapVelocity * dt;
          if (snapAnimOffset <= -0.06) {
            snapAnimOffset = -0.06;
            snapVelocity = -snapVelocity * 0.32;
          }
          // Restoring spring back to 0
          snapVelocity += -snapAnimOffset * 260 * dt;
          snapVelocity *= 0.82;
          updatePlungerGeometry(0, snapAnimOffset);
        } else {
          snapAnimOffset = 0;
          snapVelocity = 0;
          // Mirror slider power gently if user uses slider instead of direct pull
          updatePlungerGeometry(gameState.previewSliderPull ? gameState.power : 0, 0);
        }
      } else {
        updatePlungerGeometry(currentPullPct, 0);
      }

      // 4. Tactile Dragon Radar Mechanical Plunge + Crown Click-In + Spring Return + Emerald Ripple!
      if (btnPressT > 0) {
        btnPressT = Math.max(0, btnPressT - dt * 2.8);
      }
      const targetDepth = btnHeld ? 1.0 : btnPressT > 0.65 ? 1.0 : 0.0;
      // Snappy damped mechanical arcade micro-switch spring!
      const springForce = (targetDepth - btnDepth) * 260;
      btnVel = (btnVel + springForce * dt) * Math.pow(0.06, dt);
      btnDepth += btnVel * dt;
      if (!btnHeld && Math.abs(btnDepth) < 0.002 && Math.abs(btnVel) < 0.01) {
        btnDepth = 0;
        btnVel = 0;
      }
      // Deep physical plunge (0.095 units down into dark recessed socket!) + 12-o'clock crown clicks inward!
      arcadeBtnCap.position.y = BTN_REST_Y - btnDepth * 0.095;
      crownGroup.position.z = -0.35 + btnDepth * 0.048;

      // Crisp emerald energy pulse ring expanding around the bezel on click
      if (btnPressT > 0.01) {
        const rp = 1 - btnPressT;
        const rs = 1.0 + rp * 0.95;
        radarPulseRing.scale.set(rs, rs, 1);
        radarPulseRingMat.opacity = btnPressT * 0.78;
      } else {
        radarPulseRingMat.opacity = 0;
      }

      // Refresh animated radar sonar sweep & golden ping wave (throttled on smooth/mobile to eliminate GPU upload stutters!)
      const radarIntervalMs = perfMode === 'smooth' ? 130 : 40;
      if (!syncAndRender._lastRadarMs || now - syncAndRender._lastRadarMs > radarIntervalMs) {
        syncAndRender._lastRadarMs = now;
        drawRadarScreen(now, btnPressT);
      }

      // 5. One-way flapper gate animation
      const targetGateAngle = gameState.ball && !gameState.ball.hasExitedLaunch && gameState.ball.y < 185 ? 0.55 : 0;
      flapperPivot.rotation.y += (targetGateAngle - flapperPivot.rotation.y) * 0.25;

      // 6. Active Playfield Steel Ball + Grounded Contact Shadow + Always-Trackable Comet Trail!
      if (finisher.active) {
        // Finisher choreography takes direct control of activeMarbleMesh in Step 13e below!
        activeMarbleMesh.visible = true;
      } else if (gameState.ball) {
        const b = gameState.ball;
        const bx = pxToX(b.x);
        const bz = pxToZ(b.y);
        activeMarbleMesh.visible = true;
        activeMarbleMesh.position.set(bx, B.BALL_R * SCALE * 1.08, bz);

        activeBallShadow.visible = true;
        activeBallShadow.position.set(bx + 0.02, 0.009, bz + 0.025);

        // True rolling sphere quaternion update!
        if (prevBallX !== null) {
          const dx = bx - prevBallX;
          const dz = bz - prevBallY;
          const dist = Math.hypot(dx, dz);
          if (dist > 0.0001) {
            rollAxis.set(dz / dist, 0, -dx / dist);
            rollQuat.setFromAxisAngle(rollAxis, dist / (B.BALL_R * SCALE));
            activeMarbleMesh.quaternion.premultiply(rollQuat);
          }
        }
        prevBallX = bx;
        prevBallY = bz;

        // Smooth motion comet tail so fast-moving steel ball NEVER disappears against bright artwork!
        fastTrailHistory.unshift({ x: bx, z: bz });
        if (fastTrailHistory.length > fastTrailMeshes.length) fastTrailHistory.pop();
        const isGoldTrail = (gameState.ballKi || 0) >= 50;
        const spdNorm = Math.min(1, Math.hypot(b.vx, b.vy) / 550);
        for (let i = 0; i < fastTrailMeshes.length; i++) {
          const ft = fastTrailMeshes[i];
          const pt = fastTrailHistory[i];
          if (pt && i > 0) {
            const frac = 1 - i / fastTrailMeshes.length;
            ft.mesh.visible = true;
            ft.mesh.position.set(pt.x, B.BALL_R * SCALE * 0.9, pt.z);
            const sc = frac * (0.65 + spdNorm * 0.45);
            ft.mesh.scale.setScalar(sc);
            ft.mat.color.setHex(isGoldTrail ? 0xfacc15 : 0x38bdf8);
            ft.mat.opacity = frac * (0.28 + spdNorm * 0.42);
          } else {
            ft.mesh.visible = false;
          }
        }

        // Optional trajectory trail dots
        if (gameState.showOverlay) {
          const dot = trailDots[trailWrite % trailDots.length];
          dot.position.set(bx, 0.05, bz);
          dot.visible = true;
          trailWrite++;
        } else {
          for (const d of trailDots) d.visible = false;
        }
      } else if (gameState.bet > 0) {
        prevBallX = null;
        prevBallY = null;
        fastTrailHistory.length = 0;
        for (const ft of fastTrailMeshes) ft.mesh.visible = false;
        activeMarbleMesh.visible = true;
        const pullVisual = isDraggingPlunger
          ? (currentPullPct / 100) * 0.42
          : gameState.previewSliderPull
            ? (gameState.power / 100) * 0.42
            : 0;
        let popBounceY = 0;
        if (waitingSettleT > 0) {
          waitingSettleT = Math.max(0, waitingSettleT - dt * 2.8);
          popBounceY = Math.abs(Math.sin(waitingSettleT * Math.PI * 2.5)) * 0.16 * waitingSettleT;
        }
        const wx = pxToX(B.LAUNCH_LANE_CX);
        const wz = pxToZ(B.PLUNGER_REST_Y) + pullVisual;
        activeMarbleMesh.position.set(wx, B.BALL_R * SCALE * 1.08 + popBounceY, wz);
        activeBallShadow.visible = true;
        activeBallShadow.position.set(wx + 0.02, 0.009, wz + 0.025);
      } else {
        activeMarbleMesh.visible = false;
        activeBallShadow.visible = false;
        fastTrailHistory.length = 0;
        for (const ft of fastTrailMeshes) ft.mesh.visible = false;
        prevBallX = null;
        prevBallY = null;
      }

      // 7. Nail micro-vibration pulse on hit
      for (let i = 0; i < pegPulse.length; i++) {
        if (pegPulse[i] > 0) {
          pegPulse[i] = Math.max(0, pegPulse[i] - dt * 8);
          const s = 1 + pegPulse[i] * 0.18;
          pegMeshes[i].scale.set(s, 1, s);
        }
      }

      // 8. High-Contrast Flush Under-Board Winning Lanes (Bright Glowing Flat Floor & Recessed LED Window, Zero Protrusion!)
      const litSet = new Set(gameState.litLanes);
      const pulse = 0.72 + 0.28 * Math.sin(now / 140);
      const curProbs = gameState.curProbs || [];
      for (let i = 0; i < B.NUM_SLOTS; i++) {
        const isLit = litSet.has(i);
        const lm = laneLamps[i].material;
        const fp = laneFloorPlates[i].material;
        const hl = laneHaloSprites[i];

        if (isLit) {
          // Blazing neon crimson-gold under-board illumination (unmistakably obvious, 100% flat!)
          fp.color.setHex(0xff3b1f);
          fp.opacity = 0.58 + 0.24 * pulse;

          lm.color.setHex(0xfffbeb);

          hl.visible = true;
          hl.material.opacity = 0.85 * pulse;
          const hs = 0.52 + 0.18 * pulse;
          hl.scale.set(hs, hs, 1);
        } else {
          fp.color.setHex(0x090e1c);
          fp.opacity = 0.52;

          lm.color.setHex(0x1e293b);

          hl.visible = false;
        }

        const hb = heatBars[i];
        hb.visible = Boolean(gameState.showHeatmap);
        if (hb.visible && curProbs[i] !== undefined) {
          const pVal = curProbs[i];
          const barLen = Math.max(0.06, Math.min(0.76, pVal * 3.4));
          hb.scale.z = barLen / 0.4;
          hb.position.z = pxToZ(B.FLOOR_Y - 10) - barLen / 2;
          hb.material.color.setHex(isLit ? 0xfef08a : 0x38bdf8);
          hb.material.opacity = isLit ? 0.85 : 0.42;
        }
      }

      // 9. Glass cover visibility
      glassGroup.visible = Boolean(gameState.showGlass);

      // 10. Update 3D Choreographed Animations (Coin Insert / Refill Cascade)
      for (let i = flyingAnims.length - 1; i >= 0; i--) {
        const a = flyingAnims[i];
        if (a.delay > 0) {
          a.delay -= dt;
          continue;
        }
        a.mesh.visible = true;
        a.t += dt / a.dur;
        if (a.t >= 1) {
          cabinet.remove(a.mesh);
          flyingAnims.splice(i, 1);
          continue;
        }
        const t = a.t;
        const omt = 1 - t;
        // Quadratic Bezier arc
        a.mesh.position.set(
          omt * omt * a.start.x + 2 * omt * t * a.mid.x + t * t * a.end.x,
          omt * omt * a.start.y + 2 * omt * t * a.mid.y + t * t * a.end.y,
          omt * omt * a.start.z + 2 * omt * t * a.mid.z + t * t * a.end.z
        );
        a.mesh.rotation.x += dt * 12;
        if (a.type === 'refill' && !a.clinked && t > 0.78) {
          a.clinked = true;
          if (root.PinballAudio) root.PinballAudio.trayClink(0);
        }
      }

      // 11. Exact-Count Payout Stream + Real 3D Stacking & Halved Capsule Overflow-to-Ground Physics!
      if (payoutQueue > 0) {
        payoutAccum += dt;
        // Adaptive arcade fountain cadence: crisp for small wins, exhilarating waterfall for 100+ ball jackpots!
        const interval = payoutQueue > 140 ? 0.016 : payoutQueue > 45 ? 0.020 : payoutQueue > 14 ? 0.034 : 0.058;
        const burstPerTick = payoutQueue > 250 ? 3 : payoutQueue > 140 ? 2 : 1;
        while (payoutAccum >= interval && payoutQueue > 0) {
          payoutAccum -= interval;
          const take = Math.min(burstPerTick, payoutQueue);
          for (let k = 0; k < take; k++) {
            dispenseOneSteelBall();
            payoutQueue--;
          }
        }
      } else {
        payoutAccum = 0;
      }

      const rBall = B.BALL_R * SCALE;
      const capMaxDist = CAP_R_IN - rBall;
      const capOutDist = CAP_R_OUT + rBall;
      const floorY = -0.85 + rBall; // Studio tabletop top surface (-1.05 + 0.20)
      const minD = rBall * 2.02;
      const minD2 = minD * minD;
      const nBalls = trayBalls.length;

      // Integrate gravity & motion
      for (let i = 0; i < nBalls; i++) {
        const tb = trayBalls[i];
        tb.vy -= 11.2 * dt;
        tb.x += tb.vx * dt;
        tb.y += tb.vy * dt;
        tb.z += tb.vz * dt;
      }

      // 3D rigid-sphere collision & boundary solver (1 pass in smooth/mobile mode, 2 passes in high mode)
      const solverPasses = perfMode === 'smooth' ? 1 : 2;
      for (let iter = 0; iter < solverPasses; iter++) {
        // A) Ball-to-ball 3D stacking collisions
        for (let i = 0; i < nBalls; i++) {
          const tb = trayBalls[i];
          for (let j = i + 1; j < nBalls; j++) {
            const ob = trayBalls[j];
            const dx = ob.x - tb.x;
            if (dx >= minD || dx <= -minD) continue;
            const dz = ob.z - tb.z;
            if (dz >= minD || dz <= -minD) continue;
            const dy = ob.y - tb.y;
            if (dy >= minD || dy <= -minD) continue;
            const d2 = dx * dx + dy * dy + dz * dz;
            if (d2 > 0.00001 && d2 < minD2) {
              const d = Math.sqrt(d2);
              const nx = dx / d, ny = dy / d, nz = dz / d;
              const overlap = (minD - d) * 0.5;
              tb.x -= nx * overlap; tb.y -= ny * overlap; tb.z -= nz * overlap;
              ob.x += nx * overlap; ob.y += ny * overlap; ob.z += nz * overlap;
              if (iter === 0) {
                const rvx = ob.vx - tb.vx, rvy = ob.vy - tb.vy, rvz = ob.vz - tb.vz;
                const vn = rvx * nx + rvy * ny + rvz * nz;
                if (vn < 0) {
                  const imp = -0.58 * vn;
                  tb.vx -= imp * nx; tb.vy -= imp * ny; tb.vz -= imp * nz;
                  ob.vx += imp * nx; ob.vy += imp * ny; ob.vz += imp * nz;
                }
              }
            }
          }
        }

        // B) Capsule concave interior, rim overflow transition, outer capsule wall, cabinet wall & tabletop floor!
        for (let i = 0; i < nBalls; i++) {
          const tb = trayBalls[i];
          const localX = tb.x - TRAY_CX;
          const clampedX = Math.max(-CAP_HALF_LEN, Math.min(CAP_HALF_LEN, localX));
          const rx = localX - clampedX;
          const ry = tb.y - TRAY_CY;
          const rz = tb.z - TRAY_CZ;
          const horizDist = Math.hypot(rx, rz);

          // Keep balls from ever clipping backward into the wooden cabinet front/sides
          if (tb.y < 0.45 && tb.x > -2.32 - rBall && tb.x < 2.32 + rBall && tb.z > -3.15 - rBall && tb.z < 4.01 + rBall) {
            // Push out along the nearest horizontal cabinet face (most commonly front face z = 4.01 + rBall)
            const dFront = Math.abs(4.01 + rBall - tb.z);
            const dLeft = Math.abs(tb.x - (-2.32 - rBall));
            const dRight = Math.abs(2.32 + rBall - tb.x);
            if (dFront <= dLeft && dFront <= dRight) {
              tb.z = 4.01 + rBall;
              if (tb.vz < 0) tb.vz = -tb.vz * 0.35;
            } else if (dLeft < dRight) {
              tb.x = -2.32 - rBall;
              if (tb.vx > 0) tb.vx = -tb.vx * 0.35;
            } else {
              tb.x = 2.32 + rBall;
              if (tb.vx < 0) tb.vx = -tb.vx * 0.35;
            }
          }

          if (!tb.onFloor) {
            // Check if stacking or splash momentum pushed this steel ball OVER the open gold rim of the halved Hoi-Poi Capsule!
            if (ry >= -rBall * 0.55 && horizDist > CAP_R_IN - rBall * 0.65 && rz > -0.15) {
              tb.onFloor = true;
              const invH = 1 / Math.max(0.01, horizDist);
              tb.y = Math.max(tb.y, TRAY_CY + rBall * 0.45);
              tb.vx += rx * invH * 0.75 + (Math.random() - 0.5) * 0.95;
              tb.vz += rz * invH * 0.75;
              tb.vy = Math.max(tb.vy, 0.18);
            } else if (ry < 0) {
              // Inside the concave halved capsule bowl (cylinder + left/right hemispheres)
              const dist3 = Math.hypot(rx, ry, rz);
              if (dist3 > capMaxDist && dist3 > 0.0001) {
                const nx = rx / dist3;
                const ny = ry / dist3;
                const nz = rz / dist3;
                tb.x = TRAY_CX + clampedX + nx * capMaxDist;
                tb.y = TRAY_CY + ny * capMaxDist;
                tb.z = TRAY_CZ + nz * capMaxDist;
                if (iter === 0) {
                  const vn = tb.vx * nx + tb.vy * ny + tb.vz * nz;
                  if (vn > 0) {
                    if (vn > 0.45 && !tb.clinked) {
                      tb.clinked = true;
                      playThrottledClink(0);
                    }
                    tb.vx -= 1.28 * vn * nx;
                    tb.vy -= 1.28 * vn * ny;
                    tb.vz -= 1.28 * vn * nz;
                    tb.vx *= 0.91;
                    tb.vz *= 0.91;
                  }
                }
              }
            }
          } else {
            // Overflowed ball outside the capsule: bounce off outer capsule shell & land/scatter on studio ground!
            if (ry < 0.02) {
              const dist3 = Math.hypot(rx, ry, rz);
              if (dist3 < capOutDist && dist3 > 0.0001) {
                const nx = rx / dist3;
                const ny = ry / dist3;
                const nz = rz / dist3;
                tb.x = TRAY_CX + clampedX + nx * capOutDist;
                tb.y = TRAY_CY + ny * capOutDist;
                tb.z = TRAY_CZ + nz * capOutDist;
                if (iter === 0) {
                  const vn = tb.vx * nx + tb.vy * ny + tb.vz * nz;
                  if (vn < 0) {
                    tb.vx -= 1.35 * vn * nx;
                    tb.vy -= 1.35 * vn * ny;
                    tb.vz -= 1.35 * vn * nz;
                  }
                }
              }
            }

            // Studio tabletop / ground floor collision
            if (tb.y <= floorY) {
              tb.y = floorY;
              if (iter === 0) {
                if (tb.vy < -0.45) {
                  playThrottledClink(0);
                  tb.vy = -tb.vy * 0.38;
                } else {
                  tb.vy = 0;
                }
                tb.vx *= 0.975;
                tb.vz *= 0.975;
              }
            }

            // Keep spilled steel balls inside the circular studio tabletop (R <= 11.4)
            const rTable = Math.hypot(tb.x, tb.z - 0.4);
            if (rTable > 11.4) {
              const sc = 11.4 / rTable;
              tb.x *= sc;
              tb.z = 0.4 + (tb.z - 0.4) * sc;
              tb.vx *= -0.4;
              tb.vz *= -0.4;
            }
          }
        }
      }

      // Apply subtle damping & upload all active ball transforms in ONE GPU InstancedMesh buffer!
      trayInstMesh.count = nBalls;
      for (let i = 0; i < nBalls; i++) {
        const tb = trayBalls[i];
        tb.vx *= tb.onFloor ? 0.992 : 0.982;
        tb.vz *= tb.onFloor ? 0.992 : 0.982;
        trayDummy.position.set(tb.x, tb.y, tb.z);
        trayDummy.updateMatrix();
        trayInstMesh.setMatrixAt(i, trayDummy.matrix);
      }
      if (nBalls > 0) trayInstMesh.instanceMatrix.needsUpdate = true;

      // 12. Anime Clenched Fist Slam Animation + Grounded Shadow + Impact Ring + Cabinet Shake
      if (fistAnim.active) {
        fistAnim.t += dt / fistAnim.dur;
        const p = fistAnim.t;
        if (p >= 1) {
          fistAnim.active = false;
          fistGroup.visible = false;
          fistShadowMat.opacity = 0;
        } else {
          let hY = 0.34;
          let rotZ = 0;
          let sx = 1.0, sy = 1.0;
          let alpha = 1.0;

          if (p < 0.16) {
            // Dynamic anime wind-up: cock fist upward & slightly back
            const u = p / 0.16;
            hY = 1.45 + Math.sin(u * Math.PI * 0.5) * 0.65;
            rotZ = -0.34 * u; // Cocked clockwise upward
            sx = 1.06;
            sy = 1.06;
            alpha = Math.min(1, u * 3.0);
          } else if (p < 0.30) {
            // High-speed downward SMASH onto exact clicked spot!
            const u = (p - 0.16) / 0.14;
            const ease = u * u * u;
            hY = 2.10 - ease * 1.77;
            rotZ = -0.34 + ease * 0.50; // Snaps forward into strike angle (+0.16 rad)
            sx = 1.0 - ease * 0.06;
            sy = 1.0 + ease * 0.10;
          } else {
            if (!fistAnim.hitDone) {
              fistAnim.hitDone = true;
              executeGlassImpact();
            }
            const u = (p - 0.30) / 0.70;
            if (u < 0.22) {
              // Anime hit-stop impact squash + micro-vibration right on the glass!
              const su = u / 0.22;
              const sq = Math.sin(su * Math.PI);
              hY = 0.33 + Math.sin(su * Math.PI * 3) * 0.03;
              rotZ = 0.16 + sq * 0.06;
              sx = 1.0 + sq * 0.14;
              sy = 1.0 - sq * 0.12;
            } else {
              // Smooth recoil & fade out
              const ru = (u - 0.22) / 0.78;
              hY = 0.33 + Math.pow(ru, 1.5) * 1.75;
              rotZ = 0.16 * (1 - ru);
              alpha = Math.max(0, 1 - Math.pow(ru, 1.4));
            }
          }

          fistGroup.position.set(fistAnim.lx, hY, fistAnim.lz);
          fistSpriteMat.rotation = rotZ;
          fistSpriteMat.opacity = alpha;
          fistSprite.scale.set(baseFistH * fistAspect * sx, baseFistH * sy, 1);

          // Grounded dark contact shadow on glass shrinks & deepens as fist slams down!
          const distNorm = Math.max(0, Math.min(1, (hY - 0.33) / 1.8));
          fistShadowMesh.position.set(fistAnim.lx + 0.12, 0.325, fistAnim.lz + 0.06);
          const shScale = 0.75 + distNorm * 0.65;
          fistShadowMesh.scale.set(shScale * 1.35, shScale * 0.9, 1);
          fistShadowMat.opacity = (0.42 - distNorm * 0.30) * alpha;
        }
      }

      if (fistAnim.ringT > 0) {
        fistAnim.ringT = Math.max(0, fistAnim.ringT - dt * 4.5);
        const s = 1 + (1 - fistAnim.ringT) * 4.2;
        impactRing.scale.set(s, s, 1);
        impactRingMat.opacity = fistAnim.ringT * 0.72;
      }

      // Cabinet violent tilt-bang shake + micro camera punch
      if (shakeState.time > 0) {
        shakeState.time = Math.max(0, shakeState.time - dt);
        const decay = shakeState.time / 0.42;
        const amp = decay * decay * shakeState.strength;
        const freq = now * 0.068;
        cabinet.position.set(
          Math.sin(freq * 1.3) * 0.14 * amp,
          -Math.abs(Math.cos(freq * 1.7)) * 0.09 * amp,
          Math.cos(freq * 1.1) * 0.08 * amp
        );
        cabinet.rotation.set(
          Math.sin(freq * 1.5) * 0.028 * amp,
          Math.cos(freq * 1.2) * 0.022 * amp,
          Math.sin(freq * 1.9) * 0.036 * amp
        );
        camera.position.x += Math.sin(freq * 2.1) * 0.10 * amp;
        camera.position.y += Math.cos(freq * 2.3) * 0.09 * amp;
      } else {
        cabinet.position.set(0, 0, 0);
        cabinet.rotation.set(0, 0, 0);
      }

      // Update sparkling 3D glass shards
      for (let i = shardParticles.length - 1; i >= 0; i--) {
        const sp = shardParticles[i];
        sp.vy -= 8.5 * dt;
        sp.mesh.position.x += sp.vx * dt;
        sp.mesh.position.y += sp.vy * dt;
        sp.mesh.position.z += sp.vz * dt;
        if (sp.mesh.position.y < 0.34) {
          sp.mesh.position.y = 0.34;
          sp.vy = -sp.vy * 0.3;
          sp.vx *= 0.75;
          sp.vz *= 0.75;
        }
        sp.mesh.rotation.x += sp.rx * dt;
        sp.mesh.rotation.y += sp.ry * dt;
        sp.life -= dt * 0.9;
        sp.mesh.scale.multiplyScalar(0.985);
        if (sp.life <= 0) {
          boardGroup.remove(sp.mesh);
          shardParticles.splice(i, 1);
        }
      }

      // 13. DRAGON BALL Z VFX FRAME UPDATES (Consolidated 2-Light 60 FPS Pipeline + GPU Points!)
      const activePull = isDraggingPlunger
        ? currentPullPct
        : gameState.previewSliderPull && !gameState.ball && gameState.bet > 0
          ? gameState.power
          : 0;

      // Default shared playfield light to warm backboard ambiance; overridden by Kamehameha / Ki ball!
      let playLightSet = false;

      // 13a. Kamehameha Charging Energy Sphere behind waiting steel ball
      if (!gameState.ball && gameState.bet > 0 && activePull >= 8) {
        const pn = activePull / 100;
        kameChargeGroup.visible = true;
        const pullVisual = pn * 0.42;
        const kx = pxToX(B.LAUNCH_LANE_CX);
        const kz = pxToZ(B.PLUNGER_REST_Y) + pullVisual + 0.05;
        kameChargeGroup.position.set(kx, 0.11, kz);
        const pulseK = 1.0 + Math.sin(now * 0.025) * 0.14;
        const coreScale = (0.45 + pn * 1.15) * pulseK;
        kameCoreMesh.scale.setScalar(coreScale);
        kameHaloSprite.scale.set((0.45 + pn * 1.2) * pulseK, (0.45 + pn * 1.2) * pulseK, 1);
        kameChargeRing.scale.setScalar((0.6 + pn * 1.4) * pulseK);
        kameChargeRing.rotation.z = now * 0.012;
        kameChargeRing.rotation.x = Math.sin(now * 0.008) * 0.8;

        dynamicPlayLight.color.setHex(0x38bdf8);
        dynamicPlayLight.intensity = 1.0 + pn * 3.0;
        dynamicPlayLight.position.set(kx, 0.55, kz);
        playLightSet = true;
      } else {
        kameChargeGroup.visible = false;
      }

      // 13b. Kamehameha Beam Blast shooting up the launch lane!
      if (kameBeamT > 0) {
        kameBeamT = Math.max(0, kameBeamT - dt * 2.15);
        if (kameBeamT <= 0) {
          kameBeamGroup.visible = false;
        } else {
          const beamPulse = 0.85 + Math.sin(now * 0.06) * 0.18;
          const fade = Math.min(1, kameBeamT * 1.6);
          const radScale = (0.55 + kameBeamT * 0.95) * beamPulse;
          kameOuterBeam.scale.set(radScale, 1, radScale);
          kameInnerBeam.scale.set(radScale * 0.9, 1, radScale * 0.9);
          kameOuterBeamMat.opacity = 0.78 * fade;
          kameInnerBeamMat.opacity = 0.98 * fade;

          dynamicPlayLight.color.setHex(0x38bdf8);
          dynamicPlayLight.intensity = 3.4 * fade;
          dynamicPlayLight.position.set(pxToX(B.LAUNCH_LANE_CX), 0.85, pxToZ(320));
          playLightSet = true;

          for (const sr of kameShockRings) {
            const prog = ((1 - kameBeamT) * 1.8 + sr.offset) % 1;
            sr.mesh.position.z = pxToZ(B.PLUNGER_REST_Y) - prog * launchBeamLen;
            const rs = 0.7 + prog * 1.5;
            sr.mesh.scale.set(rs, rs, 1);
            sr.mat.opacity = (1 - prog) * fade * 0.9;
          }
        }
      }

      // 13c. Progressive Steel Ball Ki Aura & Crackling Lightning (grows with nail hits!)
      const ballKi = gameState.ballKi || 0;
      if (gameState.ball && ballKi > 0) {
        const kn = Math.min(1, ballKi / 100);
        const isGold = ballKi >= 50;
        const bx = pxToX(gameState.ball.x);
        const bz = pxToZ(gameState.ball.y);
        ballKiGroup.visible = true;
        ballKiGroup.position.set(bx, 0.10, bz);

        const auraPulse = 1.0 + Math.sin(now * 0.032) * 0.16;
        const auraSize = (0.34 + kn * 0.72) * auraPulse;
        ballAuraOuter.scale.set(auraSize, auraSize, 1);
        ballAuraOuterMat.color.setHex(isGold ? 0xfacc15 : 0x38bdf8);
        ballAuraOuterMat.opacity = 0.42 + kn * 0.56;

        ballAuraCore.scale.set(auraSize * 0.58, auraSize * 0.58, 1);
        ballAuraCoreMat.color.setHex(isGold ? 0xffffff : 0xbae6fd);
        ballAuraCoreMat.opacity = 0.35 + kn * 0.62;

        if (!playLightSet) {
          dynamicPlayLight.color.setHex(isGold ? 0xfacc15 : 0x38bdf8);
          dynamicPlayLight.intensity = 1.0 + kn * 3.0;
          dynamicPlayLight.position.set(bx, 0.65, bz);
          playLightSet = true;
        }

        activeMarbleMesh.material.emissive.setHex(isGold ? 0xd97706 : 0x0284c7);
        activeMarbleMesh.material.emissiveIntensity = kn * 0.75;

        if (ballKi >= 35 && Math.random() < kn * 0.45) {
          spawnKiBurst(gameState.ball.x, gameState.ball.y, ballKi, 1);
        }

        for (let a = 0; a < ballArcs.length; a++) {
          const arc = ballArcs[a];
          if (ballKi >= 55) {
            arc.line.visible = true;
            const baseA = now * 0.015 + (a * Math.PI * 2) / 3;
            const rArc = 0.12 + kn * 0.14;
            for (let k = 0; k < 6; k++) {
              const ang = baseA + k * 0.55;
              const j = (Math.random() - 0.5) * 0.09;
              arc.pos[k * 3] = Math.cos(ang) * rArc + j;
              arc.pos[k * 3 + 1] = 0.04 + Math.random() * 0.14;
              arc.pos[k * 3 + 2] = Math.sin(ang) * rArc + j;
            }
            arc.geo.attributes.position.needsUpdate = true;
          } else {
            arc.line.visible = false;
          }
        }
      } else {
        ballKiGroup.visible = false;
        if (activeMarbleMesh.material && activeMarbleMesh.material.emissive) {
          activeMarbleMesh.material.emissive.setHex(0x000000);
          activeMarbleMesh.material.emissiveIntensity = 0;
        }
      }

      if (!playLightSet) {
        dynamicPlayLight.color.setHex(0xffb480);
        dynamicPlayLight.intensity = 0.68;
        dynamicPlayLight.position.set(0, 2.7, -1.6);
      }

      // Update Pooled GPU Ki Sparks (Zero GC, Single Buffer Upload!)
      let anyKiDirty = false;
      for (let i = 0; i < KI_POOL_SIZE; i++) {
        const kp = kiPool[i];
        if (!kp.active) continue;
        anyKiDirty = true;
        kp.x += kp.vx * dt;
        kp.y += kp.vy * dt;
        kp.z += kp.vz * dt;
        kp.vy += 1.6 * dt;
        kp.life -= dt * 2.4;
        if (kp.life <= 0) {
          kp.active = false;
          kiPosArr[i * 3 + 1] = -999;
        } else {
          kiPosArr[i * 3] = kp.x;
          kiPosArr[i * 3 + 1] = kp.y;
          kiPosArr[i * 3 + 2] = kp.z;
          kiColArr[i * 3] = kp.r * kp.life;
          kiColArr[i * 3 + 1] = kp.g * kp.life;
          kiColArr[i * 3 + 2] = kp.b * kp.life;
        }
      }
      if (anyKiDirty) {
        kiPointsGeo.attributes.position.needsUpdate = true;
        kiPointsGeo.attributes.color.needsUpdate = true;
      }

      // 13d. SUPER SAIYAN CABINET TRANSFORMATION MODE (60 FPS Golden Aura, Lightning & Embers)
      if (ssjState.active) {
        ssjState.t += dt;
        const prog = ssjState.t / ssjState.dur;
        if (prog >= 1) {
          ssjState.active = false;
          ssjGroup.visible = false;
          ssjMainLight.intensity = 0;
          scene.background.setHex(BG_BASE_HEX);
          scene.fog.color.setHex(BG_BASE_HEX);
          yellowWoodMat.emissive.setHex(0x000000);
          yellowWoodMat.emissiveIntensity = 0;
          extrudedWoodMat.emissive.setHex(0x000000);
          extrudedWoodMat.emissiveIntensity = 0;
        } else {
          const env = prog < 0.10 ? prog / 0.10 : prog > 0.78 ? (1 - prog) / 0.22 : 1.0;
          const powerFlicker = (0.86 + Math.sin(now * 0.045) * 0.14) * env * ssjState.intensity;

          ssjMainLight.intensity = 5.4 * powerFlicker;
          yellowWoodMat.emissive.setHex(0xd97706);
          yellowWoodMat.emissiveIntensity = 0.34 * powerFlicker;
          extrudedWoodMat.emissive.setHex(0xd97706);
          extrudedWoodMat.emissiveIntensity = 0.34 * powerFlicker;

          const bgGold = Math.min(1, 0.26 * powerFlicker);
          scene.background.setRGB(0.063 + bgGold * 0.39, 0.094 + bgGold * 0.27, 0.161 - bgGold * 0.09);
          scene.fog.color.copy(scene.background);

          for (let i = 0; i < ssjCurtains.length; i++) {
            const c = ssjCurtains[i];
            // In smooth/mobile mode, keep the dramatic main rear flame curtain & skip the 2 side overdraw planes!
            if (perfMode === 'smooth' && i > 0) {
              c.mesh.visible = false;
              continue;
            }
            c.mesh.visible = true;
            c.tex.offset.x = (now * 0.0008 * (i % 2 === 0 ? 1 : -1)) % 1;
            c.mat.opacity = Math.min(0.84, 0.70 * powerFlicker);
            const sy = 0.86 + 0.30 * powerFlicker + Math.sin(now * 0.028 + i) * 0.11;
            c.mesh.scale.set(1 + Math.sin(now * 0.02 + i) * 0.05, sy, 1);
          }

          const ringProg = (ssjState.t * 1.15) % 1;
          const ringS = 0.85 + ringProg * 1.85;
          ssjGroundRing.scale.set(ringS, ringS, 1);
          ssjGroundRingMat.opacity = (1 - ringProg) * 0.72 * env;

          for (let b = 0; b < ssjBolts.length; b++) {
            const bolt = ssjBolts[b];
            bolt.timer -= dt;
            if (bolt.timer <= 0) {
              bolt.timer = 0.05 + Math.random() * 0.06;
              const sideAng = (b / ssjBolts.length) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
              const rad = 2.55 + Math.random() * 0.75;
              let bx = Math.cos(sideAng) * rad;
              let bz = 0.3 + Math.sin(sideAng) * (rad + 1.1);
              let by = -0.3 + Math.random() * 1.0;
              for (let k = 0; k < 8; k++) {
                bolt.pts[k * 3] = bx + (Math.random() - 0.5) * 0.55;
                bolt.pts[k * 3 + 1] = by + k * 0.64;
                bolt.pts[k * 3 + 2] = bz + (Math.random() - 0.5) * 0.55;
              }
              bolt.geo.attributes.position.needsUpdate = true;
            }
            bolt.line.visible = env > 0.12;
          }

          // Update 72 Rising Embers in a SINGLE GPU Points Buffer!
          for (let e = 0; e < EMBER_COUNT; e++) {
            const em = ssjEmbers[e];
            em.y += em.speedY * dt;
            if (em.y > 5.6) {
              em.y = -0.6;
              em.angle = Math.random() * Math.PI * 2;
            }
            emberPosArr[e * 3] = Math.cos(em.angle) * em.rad;
            emberPosArr[e * 3 + 1] = em.y;
            emberPosArr[e * 3 + 2] = 0.35 + Math.sin(em.angle) * (em.rad + 1.0);
          }
          emberGeo.attributes.position.needsUpdate = true;
          emberPointsMat.opacity = 0.92 * env;

          if (shakeState.time <= 0) {
            const tr = 0.028 * powerFlicker;
            cabinet.position.set(
              Math.sin(now * 0.09) * tr,
              Math.cos(now * 0.11) * tr * 0.6,
              Math.sin(now * 0.08) * tr
            );
          }
        }
      }

      // 13e. 4-ACT CINEMATIC WIN FINISHER (Slow-Mo -> Glass Break & Spirit Bomb Upward Shot -> Crater Slam -> Top-Down Kamehameha!)
      // Always animate flying wood splinters & crater shockwave even right after slam
      for (let i = 0; i < splinters.length; i++) {
        const sp = splinters[i];
        if (!sp.active) continue;
        sp.life -= dt * 1.45;
        if (sp.life <= 0) {
          sp.active = false;
          sp.mesh.visible = false;
        } else {
          sp.vy -= 9.8 * dt;
          sp.mesh.position.x += sp.vx * dt;
          sp.mesh.position.y = Math.max(0.015, sp.mesh.position.y + sp.vy * dt);
          sp.mesh.position.z += sp.vz * dt;
          sp.mesh.rotation.x += sp.rx * dt;
          sp.mesh.rotation.y += sp.ry * dt;
        }
      }
      if (finisher.craterWaveT > 0) {
        finisher.craterWaveT = Math.max(0, finisher.craterWaveT - dt * 2.1);
        const wp = 1 - finisher.craterWaveT;
        const ws = 0.7 + wp * 3.8;
        craterWaveMesh.scale.set(ws, ws, 1);
        craterWaveMat.opacity = finisher.craterWaveT * 0.92;
      } else {
        craterWaveMat.opacity = 0;
      }

      if (finisher.active) {
        finisher.t += dt;
        const ft = finisher.t;
        const baseBallY = B.BALL_R * SCALE * 1.08;

        if (ft < 1.05) {
          // ACT 1 (0.00 -> 1.05s): Slow-Motion Bullet-Time + Rotating Zoom-In on the winning lane!
          const u = ft / 1.05;
          const ease = 1 - Math.pow(1 - u, 3);
          finisher.ballX = finisher.startX + (finisher.craterX - finisher.startX) * ease;
          finisher.ballY = baseBallY;
          finisher.ballZ = finisher.startZ + (finisher.craterZ - finisher.startZ) * ease;

          boardGroup.updateMatrixWorld();
          finTmpWorld.set(finisher.ballX, finisher.ballY, finisher.ballZ);
          boardGroup.localToWorld(finTmpWorld);

          const yaw = finisher.startYaw + 0.72 * ease;
          const pitch = 0.62 - 0.14 * ease;
          const dist = 10.6 - 5.9 * ease;
          finCinePos.set(
            finTmpWorld.x + Math.sin(yaw) * Math.cos(pitch) * dist,
            finTmpWorld.y + Math.sin(pitch) * dist,
            finTmpWorld.z + Math.cos(yaw) * Math.cos(pitch) * dist
          );
          finCineLook.copy(finTmpWorld);
          camera.position.lerp(finCinePos, 0.16);
          camera.lookAt(finCineLook);

          activeMarbleMesh.material.emissive.setHex(0x38bdf8);
          activeMarbleMesh.material.emissiveIntensity = 0.35 + u * 0.65;
          dynamicPlayLight.color.setHex(0x38bdf8);
          dynamicPlayLight.intensity = 1.2 + u * 1.8;
          dynamicPlayLight.position.set(finisher.ballX, 0.7, finisher.ballZ);
        } else if (ft < 3.05) {
          // ACT 2 (1.05 -> 3.05s): Steel Ball Breaks Through Glass & Levitates -> Low-Angle UPWARD Shot -> Spirit Bomb Centered ON Ball!
          const u = (ft - 1.05) / 2.00;
          const easeRise = 1 - Math.pow(1 - u, 2.5);
          finisher.ballX = finisher.craterX;
          finisher.ballY = baseBallY + easeRise * 1.88;
          finisher.ballZ = finisher.craterZ;

          if (!finisher.flags.chargeAudio) {
            finisher.flags.chargeAudio = true;
            if (root.PinballAudio) root.PinballAudio.spiritBombCharge();
          }
          // Right as steel ball punches through glass sheet (y ~ 0.30) -> SMASH GLASS!
          if (!finisher.flags.glassBroken && finisher.ballY >= 0.30) {
            finisher.flags.glassBroken = true;
            if (glassGroup.visible) {
              glassBangCount = Math.max(glassBangCount + 2, 5);
              drawGlassCrackAt(finisher.ballX, finisher.ballZ, Math.max(6, glassBangCount));
              spawnGlassShards(finisher.ballX, finisher.ballZ, isMobile ? 7 : 14);
              if (root.PinballAudio) root.PinballAudio.glassCrack(true);
              if (cb.onGlassBang) cb.onGlassBang(glassBangCount, finisher.ballX);
            }
            shakeState.time = 0.25;
            shakeState.strength = 0.75;
          }

          // Spirit Bomb wraps DIRECTLY AROUND THE STEEL BALL'S CENTER (steel ball glows right inside the heart!)
          spiritBombGroup.visible = true;
          const sbScale = 0.22 + Math.pow(u, 0.80) * 1.18;
          const sbPulse = 1 + Math.sin(now * 0.042) * 0.07;
          spiritBombGroup.position.set(finisher.ballX, finisher.ballY, finisher.ballZ);
          spiritBombGroup.scale.setScalar(sbScale * sbPulse);
          sbShellMesh.rotation.y += dt * 4.5;
          sbShellMesh.rotation.x += dt * 2.2;
          sbCoreMat.color.setHex(u > 0.85 ? 0xffffff : 0xbae6fd);

          for (let a = 0; a < sbArcs.length; a++) {
            const arc = sbArcs[a];
            const baseA = now * 0.018 + (a * Math.PI * 2) / 3;
            for (let k = 0; k < 7; k++) {
              const ang = baseA + k * 0.65;
              const rad = 0.44 + (Math.random() - 0.5) * 0.14;
              arc.pos[k * 3] = Math.cos(ang) * rad;
              arc.pos[k * 3 + 1] = Math.sin(ang * 1.6) * 0.36;
              arc.pos[k * 3 + 2] = Math.sin(ang) * rad;
            }
            arc.geo.attributes.position.needsUpdate = true;
          }

          // Stream Spirit Energy particles from all across the playfield directly INTO the steel ball's center!
          spiritStreamPoints.visible = true;
          for (let i = 0; i < SPIRIT_STREAM_N; i++) {
            const sd = spiritStreamData[i];
            sd.phase = (sd.phase + dt * sd.speed) % 1;
            const remain = 1 - sd.phase;
            const r = sd.rad * remain * remain;
            const ang = sd.angle + sd.phase * 3.4;
            spiritStreamPos[i * 3] = finisher.ballX + Math.cos(ang) * r;
            spiritStreamPos[i * 3 + 1] = finisher.ballY + (sd.yOff - finisher.ballY * 0.65) * remain;
            spiritStreamPos[i * 3 + 2] = finisher.ballZ + Math.sin(ang) * r;
          }
          spiritStreamGeo.attributes.position.needsUpdate = true;

          // Dramatic Camera Flip: Swoop DOWN low right near the front deck -> steeply LOOKING UP at the steel ball & Spirit Bomb!
          boardGroup.updateMatrixWorld();
          finTmpWorld.set(finisher.ballX, finisher.ballY, finisher.ballZ);
          boardGroup.localToWorld(finTmpWorld);

          const flipEase = Math.min(1, Math.pow(u * 1.30, 1.15));
          const yaw = finisher.startYaw + 0.72 + 1.55 * (1 - Math.pow(1 - u, 2));
          const camYOff = 2.10 - 3.65 * flipEase;
          const camRad = 4.0 - 0.45 * u;
          finCinePos.set(
            finTmpWorld.x + Math.sin(yaw) * camRad,
            Math.max(0.42, finTmpWorld.y + camYOff),
            finTmpWorld.z + Math.cos(yaw) * camRad
          );
          finCineLook.copy(finTmpWorld);
          camera.position.lerp(finCinePos, 0.20);
          camera.lookAt(finCineLook);

          dynamicPlayLight.color.setHex(0x38bdf8);
          dynamicPlayLight.intensity = 2.6 + u * 2.2;
          dynamicPlayLight.position.set(finisher.ballX, finisher.ballY, finisher.ballZ);
        } else if (ft < 4.65) {
          // ACT 3 (3.05 -> 4.65s): Flash Apex -> Supersonic Crater Slam -> FULL Camera Return Back to High Overhead View BEFORE Kamehameha!
          spiritStreamPoints.visible = false;
          if (ft < 3.25) {
            // 0.20s dramatic flash-white apex pause
            finisher.ballY = baseBallY + 1.88;
            spiritBombGroup.visible = true;
            spiritBombGroup.position.set(finisher.ballX, finisher.ballY, finisher.ballZ);
            spiritBombGroup.scale.setScalar(1.48);
            sbCoreMat.opacity = 0.72;
            sbShellMat.color.setHex(0xffffff);
          } else if (ft < 3.50) {
            // 0.25s supersonic vertical slam straight down onto the wooden board!
            const dU = (ft - 3.25) / 0.25;
            const dropEase = dU * dU * dU;
            finisher.ballY = baseBallY + 1.88 * (1 - dropEase) - 0.035 * dropEase;
            spiritBombGroup.visible = true;
            spiritBombGroup.position.set(finisher.ballX, finisher.ballY, finisher.ballZ);
            spiritBombGroup.scale.setScalar(1.38 * (1 - dropEase * 0.45));
            sbCoreMat.opacity = 0.44;
            sbShellMat.color.setHex(0x38bdf8);
          } else {
            // Impacted at t = 3.50s! Carve persistent 3D wooden crater, then take a FULL 1.15s to return cleanly to HIGH OVERHEAD VIEW!
            finisher.ballY = baseBallY - 0.035;
            spiritBombGroup.visible = false;
            sbCoreMat.opacity = 0.44;
            if (!finisher.flags.slammed) {
              finisher.flags.slammed = true;
              craterGroup.visible = true;
              craterGroup.position.set(finisher.craterX, 0, finisher.craterZ);
              finisher.craterWaveT = 1.0;
              spawnWoodSplinters(finisher.craterX, finisher.craterZ);
              shakeState.time = 0.58;
              shakeState.strength = 1.65;
              if (root.PinballAudio) root.PinballAudio.craterSlam();
              for (const tb of trayBalls) {
                tb.vy += 1.0 + Math.random() * 1.1;
                tb.vx += (Math.random() - 0.5) * 1.4;
              }
            }
          }

          // Smoothly & COMPLETELY return camera to high overhead playfield view (100% settled BEFORE Act 4 Kamehameha starts!)
          boardGroup.updateMatrixWorld();
          finTmpWorld.set(finisher.craterX * 0.45, 0.10, (finisher.craterZ + finisher.targetZ) * 0.5 - 0.45);
          boardGroup.localToWorld(finTmpWorld);
          const overheadDist = isMobile ? 9.6 : 8.4;
          const overheadYaw = -0.10;
          const overheadPitch = 1.06; // Steep overhead top-down angle clearly showing upper playfield, crater & winning lane!
          finCinePos.set(
            finTmpWorld.x + Math.sin(overheadYaw) * Math.cos(overheadPitch) * overheadDist,
            finTmpWorld.y + Math.sin(overheadPitch) * overheadDist,
            finTmpWorld.z + Math.cos(overheadYaw) * Math.cos(overheadPitch) * overheadDist
          );
          finCineLook.copy(finTmpWorld);
          const camBlend = ft >= 3.50 ? 0.14 : 0.08;
          camera.position.lerp(finCinePos, camBlend);
          camera.lookAt(finCineLook);
        } else if (ft < finisher.dur) {
          // ACT 4 (4.65 -> 7.40s): Camera is NOW 100% OVERHEAD -> 0.45s Kamehameha Charge -> FULL 2.05s ROARING KAMEHAMEHA BLAST!!
          finisherBeamGroup.visible = true;
          const beamOriginZ = finisher.craterZ - 2.95;
          const beamEndZ = finisher.targetZ + 0.22;
          const actualLen = Math.max(1.4, beamEndZ - beamOriginZ);
          const midZ = (beamOriginZ + beamEndZ) * 0.5;

          finChargeOrb.position.set(finisher.craterX, 0.22, beamOriginZ);

          if (ft < 5.10) {
            // 4a (4.65 -> 5.10s): Iconic DBZ Kamehameha charge flare at top of playfield!
            if (!finisher.flags.kameChargeAudio) {
              finisher.flags.kameChargeAudio = true;
              if (root.PinballAudio && root.PinballAudio.kameChargeFinisher) {
                root.PinballAudio.kameChargeFinisher();
              }
            }
            const cu = (ft - 4.65) / 0.45;
            const cs = 0.45 + cu * 1.45 + Math.sin(now * 0.08) * 0.12;
            finChargeOrb.scale.set(cs, cs, 1);
            finOuterBeam.visible = false;
            finInnerBeam.visible = false;
            for (const r of finBeamRings) r.mesh.visible = false;
            finisher.ballX = finisher.craterX;
            finisher.ballY = baseBallY - 0.035;
            finisher.ballZ = finisher.craterZ;
            dynamicPlayLight.color.setHex(0x38bdf8);
            dynamicPlayLight.intensity = 1.6 + cu * 2.2;
            dynamicPlayLight.position.set(finisher.craterX, 0.75, beamOriginZ);
          } else if (ft < 7.15) {
            // 4b (5.10 -> 7.15s = FULL 2.05 SECONDS!): Massive Sustained Top-Down Kamehameha Roaring Down the Playfield!!
            if (!finisher.flags.beamFired) {
              finisher.flags.beamFired = true;
              if (root.PinballAudio) root.PinballAudio.kameFinisherBeam(2.05);
            }
            const bu = (ft - 5.10) / 2.05; // 0..1 across full 2.05 seconds!
            const beamFade = bu < 0.06 ? bu / 0.06 : bu > 0.86 ? (1 - bu) / 0.14 : 1.0;
            const pulseB = 0.90 + Math.sin(now * 0.07) * 0.15;

            // Continuous powerful cabinet tremor throughout the 2-second Kamehameha!
            if (shakeState.time <= 0.05) {
              shakeState.time = 0.16;
              shakeState.strength = 0.95 * beamFade;
            }

            finChargeOrb.scale.set(1.75 * beamFade * pulseB, 1.75 * beamFade * pulseB, 1);
            finOuterBeam.visible = true;
            finInnerBeam.visible = true;
            finOuterBeam.position.set(finisher.craterX, 0.20, midZ);
            finInnerBeam.position.set(finisher.craterX, 0.20, midZ);
            finOuterBeam.scale.set(1.30 * pulseB * beamFade, actualLen / finBeamLen, 1.30 * pulseB * beamFade);
            finInnerBeam.scale.set(1.08 * pulseB * beamFade, actualLen / finBeamLen, 1.08 * pulseB * beamFade);
            finOuterBeamMat.opacity = 0.86 * beamFade;
            finInnerBeamMat.opacity = 0.98 * beamFade;

            for (const r of finBeamRings) {
              r.mesh.visible = true;
              const rp = ((bu * 5.5) + r.offset) % 1;
              r.mesh.position.set(finisher.craterX, 0.20, beamOriginZ + rp * actualLen);
              const rs = 0.85 + rp * 1.55;
              r.mesh.scale.set(rs, rs, 1);
              r.mat.opacity = (1 - rp) * beamFade * 0.94;
            }

            // First 0.80s (bu 0..0.39): Beam hammers steel ball vibrating fiercely inside the wooden crater!
            // Next 1.15s (bu 0.39..0.95): Overwhelming Kamehameha blasts steel ball straight out of crater DOWN into winning slot!
            if (bu < 0.39) {
              finisher.ballX = finisher.craterX + (Math.random() - 0.5) * 0.04;
              finisher.ballY = baseBallY - 0.025 + Math.random() * 0.025;
              finisher.ballZ = finisher.craterZ + (Math.random() - 0.5) * 0.03;
            } else {
              const pushU = Math.min(1, (bu - 0.39) / 0.54);
              const pushEase = pushU * pushU * (3 - 2 * pushU);
              finisher.ballX = finisher.craterX;
              finisher.ballY = baseBallY + Math.sin(pushEase * Math.PI) * 0.05;
              finisher.ballZ = finisher.craterZ + (finisher.targetZ - finisher.craterZ) * pushEase;
            }

            if (Math.random() < 0.65) {
              spawnKiBurst(
                (finisher.ballX / SCALE) + B.WIDTH / 2,
                (finisher.ballZ / SCALE) + B.HEIGHT / 2,
                92,
                2
              );
            }

            dynamicPlayLight.color.setHex(0x38bdf8);
            dynamicPlayLight.intensity = 4.4 * beamFade;
            dynamicPlayLight.position.set(finisher.craterX, 0.85, finisher.ballZ);
          } else {
            // 4c (7.15 -> 7.40s): Clean beam dissipate & glide smoothly back to player's saved camera!
            finisherBeamGroup.visible = false;
            finisher.ballX = finisher.craterX;
            finisher.ballY = baseBallY;
            finisher.ballZ = finisher.targetZ;
          }

          // Keep steady heroic overhead framing during the full 2-second Kamehameha, then glide back to saved view!
          if (ft >= 7.05 && finisher.savedCam) {
            Object.assign(camGoal, finisher.savedCam);
            applyCamera();
          } else {
            boardGroup.updateMatrixWorld();
            finTmpWorld.set(finisher.craterX * 0.45, 0.10, (finisher.craterZ + finisher.targetZ) * 0.5 - 0.35);
            boardGroup.localToWorld(finTmpWorld);
            const overheadDist = isMobile ? 9.6 : 8.4;
            const overheadYaw = -0.10;
            const overheadPitch = 1.06;
            finCinePos.set(
              finTmpWorld.x + Math.sin(overheadYaw) * Math.cos(overheadPitch) * overheadDist,
              finTmpWorld.y + Math.sin(overheadPitch) * overheadDist,
              finTmpWorld.z + Math.cos(overheadYaw) * Math.cos(overheadPitch) * overheadDist
            );
            camera.position.lerp(finCinePos, 0.14);
            camera.lookAt(finTmpWorld);
          }
        } else {
          // FINISHER COMPLETE -> restore camera cleanly & hand off to resolveRound(slotIdx)!
          finisher.active = false;
          spiritBombGroup.visible = false;
          spiritStreamPoints.visible = false;
          finisherBeamGroup.visible = false;
          activeMarbleMesh.material.emissiveIntensity = 0;
          activeBallShadow.scale.setScalar(1);
          if (finisher.savedCam) Object.assign(camGoal, finisher.savedCam);
          const doneCb = finisher.onFinish;
          const doneSlot = finisher.slotIdx;
          finisher.onFinish = null;
          if (doneCb) doneCb(doneSlot);
        }

        // Sync steel ball mesh + shadow during active finisher!
        if (finisher.active) {
          activeMarbleMesh.visible = true;
          activeMarbleMesh.position.set(finisher.ballX, finisher.ballY, finisher.ballZ);
          activeMarbleMesh.rotation.x += dt * 16;
          activeBallShadow.visible = true;
          const hScale = Math.max(0.35, 1 - finisher.ballY * 0.35);
          activeBallShadow.position.set(finisher.ballX + 0.02, 0.009, finisher.ballZ + 0.025);
          activeBallShadow.scale.setScalar(hScale);
        }
      }

      // Direct hardware-MSAA ACESFilmic render -> ZERO jaggies, rich deep contrast, silky 60 FPS!
      renderer.render(scene, camera);
    }

    function setMultiplierLamp(activeMult, sweepMult) {
      for (const m of multValues) {
        const mesh = multLampMeshes[m];
        const isOn = m === activeMult || m === sweepMult;
        mesh.material.map = isOn ? lampTexturesOn[m] : lampTexturesOff[m];
        // Moderate emissive keeps the lit multiplier digit (2/4/6/8/10) razor-sharp & never blown out to blank white!
        mesh.material.emissive.setHex(m === sweepMult ? 0x0284c7 : isOn ? 0xea580c : 0x000000);
        mesh.material.emissiveIntensity = isOn ? 0.42 : 0;
        mesh.material.needsUpdate = true;
      }
    }

    function flashPeg(idx) {
      if (idx >= 0 && idx < pegPulse.length) pegPulse[idx] = 1.0;
    }

    function clearTrail() {
      for (const d of trailDots) d.visible = false;
      trailWrite = 0;
    }

    return {
      syncAndRender,
      updateLedDisplay,
      setMultiplierLamp,
      flashPeg,
      clearTrail,
      setCameraPreset,
      spawnTrayPayoutMarbles,
      clearTrayMarbles,
      playRefillAnimation,
      playInsertAnimation,
      animateArcadeButton,
      triggerPlungerSnap,
      triggerKamehamehaBeam,
      spawnKiBurst,
      triggerSuperSaiyanMode,
      triggerWinFinisher,
      clearCrater,
      isFinisherActive: () => finisher.active,
      bangGlass,
      repairGlass,
      getGlassBangCount: () => glassBangCount,
      setPerfMode,
      getPerfMode: () => perfMode,
      isMobileDevice: () => isMobile,
      resize: handleResize,
      isDraggingPlunger: () => isDraggingPlunger,
    };
  }

  return { create };
});
