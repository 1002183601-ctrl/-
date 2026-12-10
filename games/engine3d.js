// הגדרות ברירת מחדל ותאימות מלאה ל-HY_CONFIG.get() / save()
(function ensureHYConfig() {
  const DEFAULT_CFG = {
    siteTitle: 'הבן יקיר ',
    subtitle: 'עולם המשחקים היהודי בתלת-ממד (WebGL 3D)',
    adminPin: '17701',
    sitePin: '1212',
    pin: '17701',
    defaultPin: '1212',
    mashiachName: 'הרבי שליט״א מלך המשיח',
    yechiName: 'יחי אדוננו מורנו ורבינו מלך המשיח לעולם ועד',
    yechiText: 'יחי אדוננו מורנו ורבינו מלך המשיח לעולם ועד',
    enableMusic: true,
    siteSubtitle: 'עולם המשחקים היהודי בתלת-ממד (WebGL 3D)',
    theme: 'royal', motion: 'full', showHero: true, cardEffects: true, difficulty: 'normal', welcomeMessage: '',
    enabledGames: {}
  };
  if (!window.HY_CONFIG || typeof window.HY_CONFIG.get !== 'function') {
    const existing = window.HY_CONFIG || {};
    window.HY_CONFIG = {
      ...DEFAULT_CFG,
      ...existing,
      get() {
        try {
          const saved = JSON.parse(localStorage.getItem('hy_site_config') || 'null');
          const merged = { ...DEFAULT_CFG, ...existing, ...(saved || {}) };
          // עדכון קודי ברירת המחדל הישנים, בלי לדרוס קודים שהמנהל שינה בעצמו.
          if (saved && saved.sitePin === '770') merged.sitePin = '1212';
          if (saved && saved.defaultPin === '770') merged.defaultPin = '1212';
          if (saved && saved.adminPin === '770') merged.adminPin = '17701';
          if (saved && saved.pin === '770') merged.pin = '17701';
          return merged;
        } catch (e) {
          return { ...DEFAULT_CFG, ...existing };
        }
      },
      save(cfg) {
        try { localStorage.setItem('hy_site_config', JSON.stringify(cfg)); } catch (e) {}
      }
    };
  }
})();

// מנוע גרפי למשחקי הבן יקיר — תאימות מלאה לכל המשחקים באתר + מצבי תצוגה אוניברסליים (מבחוץ / מלמעלה / מבפנים / צד)
window.HY3D = (function() {
  const VIEW_MODES = [
    { id: 'outside', label: '🎥 מבחוץ' },
    { id: 'top',     label: '🦅 מלמעלה' },
    { id: 'inside',  label: '👁️ מבפנים' },
    { id: 'side',    label: '📐 מבט צד' }
  ];

  let activeViewMode = 'outside';
  let customViewTargetFn = null;
  let lastBoundCamera = null;
  let baseCamPos = null;
  let baseCamQuat = null;
  let viewBarInjected = false;
  let explicitCameraManaged = false;
  let lastTargetInfo = null;

  function syncMeshVisibility(info, isInside) {
    if (!info) return;
    if (info.hideMesh) {
      info.hideMesh.visible = !isInside;
    }
    if (info.cockpitMesh) {
      info.cockpitMesh.visible = !!isInside;
      if (isInside && info.pos) {
        info.cockpitMesh.position.copy(info.pos);
        if (info.cockpitMesh.rotation) {
          info.cockpitMesh.rotation.y = info.yaw || 0;
        }
        if (info.cockpitMesh.userData && info.cockpitMesh.userData.steeringWheel) {
          info.cockpitMesh.userData.steeringWheel.rotation.z = -(info.steerAngle || 0) * 1.4;
        }
      }
    }
  }

  function setViewMode(modeId) {
    activeViewMode = modeId;
    document.querySelectorAll('.hy-cam-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mode === modeId);
    });
    const info = typeof customViewTargetFn === 'function' ? customViewTargetFn() : lastTargetInfo;
    if (info) syncMeshVisibility(info, modeId === 'inside');
  }

  function injectCameraModesUI() {
    if (viewBarInjected) return;
    if (document.getElementById('catalogContainer')) return;
    viewBarInjected = true;

    const style = document.createElement('style');
    style.textContent = `
      .hy-cam-dock {
        position: fixed;
        bottom: 12px;
        left: 12px;
        z-index: 9998;
        display: flex;
        gap: 4px;
        background: rgba(15, 23, 42, 0.90);
        backdrop-filter: blur(6px);
        border: 2px solid #38bdf8;
        border-radius: 99px;
        padding: 4px 7px;
        box-shadow: 0 6px 20px rgba(0,0,0,0.55);
        direction: rtl;
      }
      .hy-cam-btn {
        background: transparent;
        color: #e2e8f0;
        border: 1px solid transparent;
        border-radius: 99px;
        padding: 4px 9px;
        font-family: 'Segoe UI', Tahoma, Arial, sans-serif;
        font-size: 11px;
        font-weight: 900;
        cursor: pointer;
        transition: all 0.14s;
        white-space: nowrap;
      }
      .hy-cam-btn:hover { color: #facc15; border-color: #475569; }
      .hy-cam-btn.active {
        background: #0284c7;
        color: #fff;
        border-color: #7dd3fc;
        box-shadow: 0 0 10px rgba(56,189,248,0.5);
      }
      @media (max-width: 640px) {
        .hy-cam-dock { bottom: auto; top: 54px; left: 8px; padding: 3px 5px; }
        .hy-cam-btn { padding: 3px 6px; font-size: 10px; }
      }
    `;
    document.head.appendChild(style);

    const dock = document.createElement('div');
    dock.className = 'hy-cam-dock';
    dock.title = 'מצבי תצוגת מצלמה (קיצור מקלדת: V)';
    dock.innerHTML = VIEW_MODES.map(m =>
      `<button type="button" class="hy-cam-btn ${m.id === activeViewMode ? 'active' : ''}" data-mode="${m.id}">${m.label}</button>`
    ).join('');

    dock.addEventListener('click', (e) => {
      const btn = e.target.closest('.hy-cam-btn');
      if (btn) setViewMode(btn.dataset.mode);
    });

    const attach = () => {
      if (!document.body.contains(dock)) document.body.appendChild(dock);
    };
    if (document.body) attach();
    else window.addEventListener('DOMContentLoaded', attach);

    window.addEventListener('keydown', (e) => {
      if (document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA')) return;
      if (e.key === 'v' || e.key === 'V' || e.key === 'ה') {
        const idx = VIEW_MODES.findIndex(m => m.id === activeViewMode);
        setViewMode(VIEW_MODES[(idx + 1) % VIEW_MODES.length].id);
      }
    });
  }

  // יצירת קוקפיט פנימי תלת-ממדי לכלי רכב (הגה מסתובב, דשבורד ומסגרת שמשה)
  function createVehicleCockpit(accentColor = 0x38bdf8) {
    const grp = new THREE.Group();
    grp.visible = false;

    const dashMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.14,
      roughness: 0.1
    });

    // דשבורד קדמי
    const dash = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.42, 0.72), dashMat);
    dash.position.set(0, 1.38, -1.78);
    grp.add(dash);

    // לוח מחוונים מואר
    const cluster = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.24, 0.12),
      new THREE.MeshBasicMaterial({ color: accentColor })
    );
    cluster.position.set(0.42, 1.63, -1.55);
    cluster.rotation.x = -0.35;
    grp.add(cluster);

    // עמוד הגה והגה מסתובב
    const steeringGroup = new THREE.Group();
    steeringGroup.position.set(0.42, 1.56, -1.32);
    steeringGroup.rotation.x = -0.45;

    const wheelRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.032, 10, 24),
      new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.4 })
    );
    const spokeH = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.04, 0.03), trimMat);
    const spokeV = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.03), trimMat);
    spokeV.position.y = -0.11;
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.065, 0.05, 12),
      new THREE.MeshStandardMaterial({ color: accentColor })
    );
    hub.rotation.x = Math.PI / 2;
    steeringGroup.add(wheelRim, spokeH, spokeV, hub);
    grp.add(steeringGroup);

    // קורות A ומסגרת שמשה קדמית
    const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.95, 0.12), pillarMat);
    pillarL.position.set(-1.02, 2.02, -1.72);
    pillarL.rotation.x = 0.28;
    const pillarR = pillarL.clone();
    pillarR.position.set(1.02, 2.02, -1.72);

    const topFrame = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.1, 0.16), pillarMat);
    topFrame.position.set(0, 2.48, -1.58);

    const windshield = new THREE.Mesh(new THREE.PlaneGeometry(1.96, 0.88), glassMat);
    windshield.position.set(0, 2.02, -1.66);
    windshield.rotation.x = 0.28;

    grp.add(pillarL, pillarR, topFrame, windshield);
    grp.userData.steeringWheel = steeringGroup;
    return grp;
  }

  // רישום היעד של המצלמה בכל משחק (כולל הסתרת דמות/רכב וקוקפיט פנימי)
  function attachCameraModes(targetGetter) {
    customViewTargetFn = targetGetter;
    injectCameraModesUI();
  }

  function applyCameraViewMode(camera, targetObj, dt = 0.016, opts = {}) {
    if (!camera || !targetObj) return;
    explicitCameraManaged = true;

    const p = targetObj.position;
    const yaw = targetObj.rotation ? targetObj.rotation.y : 0;
    const fwdX = -Math.sin(yaw);
    const fwdZ = -Math.cos(yaw);

    const isInside = activeViewMode === 'inside';
    const info = typeof customViewTargetFn === 'function' ? customViewTargetFn() : null;
    if (info) {
      lastTargetInfo = info;
      syncMeshVisibility(info, isInside);
    } else if (opts.hideMesh || opts.cockpitMesh) {
      syncMeshVisibility({
        pos: p,
        yaw,
        hideMesh: opts.hideMesh,
        cockpitMesh: opts.cockpitMesh,
        steerAngle: opts.steerAngle || 0
      }, isInside);
    }

    const outsideDist = opts.outsideDist || 14.5;
    const outsideHeight = opts.outsideHeight || 10.2;
    const lookAhead = opts.lookAhead || 5.5;
    const insideHeight = (info && info.eyeHeight) || opts.insideHeight || 2.15;
    const insideForward = (info && info.insideForward !== undefined) ? info.insideForward : (opts.insideForward || 1.45);
    const topHeight = opts.topHeight || 34;
    const sideDist = opts.sideDist || 14.5;

    if (activeViewMode === 'outside') {
      const desired = new THREE.Vector3(
        p.x - fwdX * outsideDist,
        (p.y || 0) + outsideHeight,
        p.z - fwdZ * outsideDist
      );
      camera.position.lerp(desired, Math.min(1, 6 * dt));
      camera.lookAt(p.x + fwdX * lookAhead, (p.y || 0) + 1.2, p.z + fwdZ * lookAhead);
    } else if (activeViewMode === 'top') {
      camera.position.set(p.x, (p.y || 0) + topHeight, p.z + 4.5);
      camera.lookAt(p.x, p.y || 0, p.z);
    } else if (activeViewMode === 'inside') {
      const sideOffset = (info && info.cockpitMesh) ? 0.42 : 0;
      const rightX = Math.cos(yaw) * sideOffset;
      const rightZ = -Math.sin(yaw) * sideOffset;
      camera.position.set(
        p.x + fwdX * insideForward + rightX,
        (p.y || 0) + insideHeight,
        p.z + fwdZ * insideForward + rightZ
      );
      camera.lookAt(
        p.x + fwdX * 26 + rightX,
        (p.y || 0) + insideHeight * 0.90,
        p.z + fwdZ * 26 + rightZ
      );
    } else if (activeViewMode === 'side') {
      const sideX = Math.cos(yaw) * sideDist;
      const sideZ = -Math.sin(yaw) * sideDist;
      camera.position.set(p.x + sideX, (p.y || 0) + 5.8, p.z + sideZ);
      camera.lookAt(p.x, (p.y || 0) + 1.4, p.z);
    }
  }

  function applyUniversalCameraTransform(camera) {
    const targetInfo = typeof customViewTargetFn === 'function' ? customViewTargetFn() : null;
    if (targetInfo) {
      lastTargetInfo = targetInfo;
      syncMeshVisibility(targetInfo, activeViewMode === 'inside');
    }

    if (explicitCameraManaged) return;
    if (!camera || !camera.isPerspectiveCamera) return;
    if (document.getElementById('catalogContainer')) return;

    if (!baseCamPos) baseCamPos = new THREE.Vector3();
    if (!baseCamQuat) baseCamQuat = new THREE.Quaternion();
    baseCamPos.copy(camera.position);
    baseCamQuat.copy(camera.quaternion);

    if (activeViewMode === 'outside') return;

    if (targetInfo && targetInfo.pos) {
      const p = targetInfo.pos;
      const yaw = targetInfo.yaw || 0;
      const eyeH = targetInfo.eyeHeight || 2.05;
      const fwdX = -Math.sin(yaw);
      const fwdZ = -Math.cos(yaw);

      if (activeViewMode === 'top') {
        camera.position.set(p.x, (p.y || 0) + 28, p.z + 4.5);
        camera.lookAt(p.x, p.y || 0, p.z);
      } else if (activeViewMode === 'inside') {
        const noseOffset = targetInfo.insideForward !== undefined ? targetInfo.insideForward : 0.55;
        const sideOffset = targetInfo.cockpitMesh ? 0.42 : 0;
        const rightX = Math.cos(yaw) * sideOffset;
        const rightZ = -Math.sin(yaw) * sideOffset;
        camera.position.set(
          p.x + fwdX * noseOffset + rightX,
          (p.y || 0) + eyeH,
          p.z + fwdZ * noseOffset + rightZ
        );
        camera.lookAt(
          p.x + fwdX * 24 + rightX,
          (p.y || 0) + eyeH * 0.92,
          p.z + fwdZ * 24 + rightZ
        );
      } else if (activeViewMode === 'side') {
        const sideX = Math.cos(yaw) * 13;
        const sideZ = -Math.sin(yaw) * 13;
        camera.position.set(p.x + sideX, (p.y || 0) + 5.8, p.z + sideZ);
        camera.lookAt(p.x, (p.y || 0) + 1.4, p.z);
      }
      return;
    }

    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(baseCamQuat);
    const estDist = Math.max(8, Math.min(22, Math.abs(baseCamPos.y) * 1.45));
    const focus = baseCamPos.clone().addScaledVector(forward, estDist);
    focus.y = Math.max(0.8, focus.y);

    if (activeViewMode === 'top') {
      camera.position.set(focus.x, focus.y + 24, focus.z + 3.5);
      camera.lookAt(focus.x, 0.5, focus.z);
    } else if (activeViewMode === 'inside') {
      const innerPos = focus.clone().addScaledVector(forward, -3.2);
      camera.position.set(innerPos.x, 2.15, innerPos.z);
      camera.lookAt(focus.x + forward.x * 8, 1.85, focus.z + forward.z * 8);
    } else if (activeViewMode === 'side') {
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(baseCamQuat);
      camera.position.copy(focus).addScaledVector(right, 14).add(new THREE.Vector3(0, 5.5, 0));
      camera.lookAt(focus.x, 1.5, focus.z);
    }
  }

  function restoreCameraAfterRender(camera) {
    if (explicitCameraManaged) return;
    if (!camera || activeViewMode === 'outside' || !baseCamPos) return;
    if (document.getElementById('catalogContainer')) return;
    camera.position.copy(baseCamPos);
    camera.quaternion.copy(baseCamQuat);
  }

  function createRenderer(container) {
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94;
    if (container) container.appendChild(renderer.domElement);

    injectCameraModesUI();

    const origRender = renderer.render.bind(renderer);
    renderer.render = function(scene, camera) {
      lastBoundCamera = camera;
      applyUniversalCameraTransform(camera);
      origRender(scene, camera);
      restoreCameraAfterRender(camera);
    };

    return renderer;
  }

  function bindResize(renderer, camera, container) {
    lastBoundCamera = camera;
    function resize() {
      const w = (container && container.clientWidth) || window.innerWidth;
      const h = (container && container.clientHeight) || 420;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    window.addEventListener('resize', resize);
    resize();
    return resize;
  }

  function setCameraFollowTarget(fn) {
    customViewTargetFn = fn;
  }

  function addLights(scene) {
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x475569, 0.75);
    hemi.position.set(0, 60, 0);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff7ed, 0.92);
    sun.position.set(36, 54, 38);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 200;
    const d = 75;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    scene.add(sun);
    return { hemi, sun };
  }

  function createBrickTexture(basePalette) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#9ca3af';
    g.fillRect(0, 0, 256, 256);

    const colors = basePalette || ['#6b2718', '#5c2013', '#7a301e', '#4f1b10', '#632517'];
    for (let row = 0; row < 16; row++) {
      const y = row * 16;
      const shift = row % 2 === 0 ? 0 : 16;
      for (let col = -1; col < 9; col++) {
        const x = col * 32 + shift;
        g.fillStyle = colors[(row * 3 + col + 8) % colors.length];
        g.fillRect(x + 1, y + 1, 30, 14);
        g.fillStyle = 'rgba(0,0,0,0.16)';
        g.fillRect(x + 1, y + 12, 30, 3);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createCobbleTexture(palette) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#64748b';
    g.fillRect(0, 0, 256, 256);
    const cols = palette || ['#94a3b8', '#cbd5e1', '#78716c', '#a8a29e'];
    for (let r = 0; r < 16; r++) {
      const shift = (r % 2) * 8;
      for (let col = -1; col < 17; col++) {
        g.fillStyle = cols[(r * 5 + col + 16) % cols.length];
        g.fillRect(col * 16 + shift + 1, r * 16 + 1, 14, 14);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createWindowTexture() {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 192;
    const g = c.getContext('2d');
    g.fillStyle = '#d6d3d1';
    g.fillRect(0, 0, 128, 192);
    g.fillStyle = '#292524';
    g.fillRect(10, 10, 108, 172);
    const grad = g.createLinearGradient(0, 14, 0, 178);
    grad.addColorStop(0, '#1e293b');
    grad.addColorStop(0.55, '#334155');
    grad.addColorStop(1, '#475569');
    g.fillStyle = grad;
    g.fillRect(16, 16, 96, 160);
    g.fillStyle = 'rgba(245, 245, 244, 0.28)';
    g.fillRect(16, 16, 96, 46);
    g.fillStyle = '#e7e5e4';
    g.fillRect(62, 16, 4, 160);
    g.fillRect(16, 68, 96, 5);
    g.fillRect(16, 122, 96, 4);

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createSignTexture(text, bg = '#1e3a8a', fg = '#facc15') {
    const c = document.createElement('canvas');
    c.width = 768; c.height = 140;
    const g = c.getContext('2d');
    g.fillStyle = bg;
    g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = fg;
    g.lineWidth = 8;
    g.strokeRect(8, 8, c.width - 16, c.height - 16);
    g.fillStyle = fg;
    g.font = 'bold 34px Arial, Tahoma, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, c.width / 2, c.height / 2 + 2);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createCloud() {
    const grp = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
    [[0, 0, 0, 1.5], [-1.3, -0.2, 0.2, 1.15], [1.35, -0.15, -0.1, 1.2], [0.4, 0.45, 0.3, 1.1]].forEach(([x, y, z, r]) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat);
      m.position.set(x, y, z);
      grp.add(m);
    });
    return grp;
  }

  function create770Building() {
    const grp = new THREE.Group();
    const brickMat = new THREE.MeshStandardMaterial({
      map: createBrickTexture(['#782918', '#682112', '#85311e', '#5a1b0e']),
      roughness: 0.85
    });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.72 });
    const slateRoofMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78 });
    const winTex = createWindowTexture();
    const winMat = new THREE.MeshStandardMaterial({ map: winTex, roughness: 0.35 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.55 });

    const mainBody = new THREE.Mesh(new THREE.BoxGeometry(11.8, 7.8, 5.4), brickMat);
    mainBody.position.set(0, 3.9, 0);
    mainBody.castShadow = true;
    mainBody.receiveShadow = true;
    grp.add(mainBody);

    const stoneBase = new THREE.Mesh(new THREE.BoxGeometry(12.0, 0.75, 5.6), stoneMat);
    stoneBase.position.set(0, 0.38, 0);
    grp.add(stoneBase);

    const roofBase = new THREE.Mesh(new THREE.BoxGeometry(12.0, 1.5, 5.5), slateRoofMat);
    roofBase.position.set(0, 8.4, -0.05);
    grp.add(roofBase);

    function makeGable(xPos, width, height, zPos) {
      const shape = new THREE.Shape();
      shape.moveTo(-width / 2, 0);
      shape.lineTo(width / 2, 0);
      shape.lineTo(0, height);
      shape.closePath();
      const geom = new THREE.ExtrudeGeometry(shape, { depth: 0.45, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 2 });
      const mesh = new THREE.Mesh(geom, brickMat);
      mesh.position.set(xPos, 7.75, zPos);
      mesh.castShadow = true;
      grp.add(mesh);
      const crest = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.55), stoneMat);
      crest.position.set(xPos, 7.75 + height * 0.44, zPos + 0.12);
      grp.add(crest);
    }
    makeGable(-3.9, 3.9, 2.8, 2.35);
    makeGable(0, 3.2, 2.1, 2.45);
    makeGable(3.9, 3.9, 2.8, 2.35);

    [-5.6, 5.6].forEach(cx => {
      const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.68, 2.3, 0.78), brickMat);
      chimney.position.set(cx, 9.4, 0.8);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.24, 0.96), stoneMat);
      cap.position.set(cx, 10.6, 0.8);
      grp.add(chimney, cap);
    });

    const bayBody = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.08, 2.4, 6), slateRoofMat);
    bayBody.position.set(0, 4.95, 2.85);
    bayBody.rotation.y = Math.PI / 6;
    const bayRoof = new THREE.Mesh(new THREE.ConeGeometry(1.28, 0.88, 6), slateRoofMat);
    bayRoof.position.set(0, 6.55, 2.85);
    bayRoof.rotation.y = Math.PI / 6;
    const bayBase = new THREE.Mesh(new THREE.ConeGeometry(1.08, 0.65, 6), stoneMat);
    bayBase.position.set(0, 3.45, 2.85);
    bayBase.rotation.x = Math.PI;
    const bayWin = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.65, 0.15), winMat);
    bayWin.position.set(0, 4.95, 3.82);
    grp.add(bayBody, bayRoof, bayBase, bayWin);

    function addDetailedWindow(wx, wy, w, h) {
      const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.34, 0.16, 0.32), stoneMat);
      sill.position.set(wx, wy - h / 2 - 0.06, 2.74);
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(w + 0.34, 0.22, 0.3), stoneMat);
      lintel.position.set(wx, wy + h / 2 + 0.08, 2.74);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.16), winMat);
      pane.position.set(wx, wy, 2.72);
      grp.add(sill, lintel, pane);
    }
    [-3.9, 3.9].forEach(ax => {
      addDetailedWindow(ax, 5.3, 2.05, 1.95);
      addDetailedWindow(ax, 2.4, 2.05, 2.05);
    });
    addDetailedWindow(-1.7, 2.2, 0.8, 1.55);
    addDetailedWindow(1.7, 2.2, 0.8, 1.55);

    const portalStone = new THREE.Mesh(new THREE.BoxGeometry(2.15, 3.2, 0.38), stoneMat);
    portalStone.position.set(0, 2.1, 2.72);
    const doorWood = new THREE.Mesh(new THREE.BoxGeometry(1.38, 2.45, 0.42), new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.55 }));
    doorWood.position.set(0, 1.9, 2.75);
    grp.add(portalStone, doorWood);

    for (let s = 0; s < 4; s++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.22, 0.44), stoneMat);
      step.position.set(0, 0.11 + s * 0.2, 4.25 - s * 0.36);
      grp.add(step);
    }
    [-1.28, 1.28].forEach(rx => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.0, 1.75), stoneMat);
      rail.position.set(rx, 0.65, 3.55);
      grp.add(rail);
    });
    [-3.7, 3.7].forEach(fx => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.55, 0.32), brickMat);
      wall.position.set(fx, 0.28, 4.45);
      const bars = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.78, 0.08), ironMat);
      bars.position.set(fx, 0.86, 4.45);
      grp.add(wall, bars);
    });
    [-2.05, 2.05].forEach(bx => {
      const bush = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.5, 9), new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.85 }));
      bush.position.set(bx, 0.88, 3.6);
      grp.add(bush);
    });

    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(4.5, 0.58, 0.16),
      new THREE.MeshStandardMaterial({ map: createSignTexture('יחי אדוננו מורנו ורבינו מלך המשיח לעולם ועד', '#fef3c7', '#7c2d12') })
    );
    banner.position.set(-3.8, 3.65, 2.86);
    grp.add(banner);
    return grp;
  }

  function createCharacter(opts = {}) {
    const isChabad = opts.isChabad !== false;
    const isFemale = !!opts.isFemale;
    const isChild = !!opts.isChild;
    const skinMat = new THREE.MeshStandardMaterial({ color: opts.skin || 0xf5d0a9, roughness: 0.65 });
    const suitColor = isChabad ? 0x111827 : (opts.shirtColor || 0x1d4ed8);
    const bodyMat = new THREE.MeshStandardMaterial({ color: suitColor, roughness: 0.6 });
    const skirtMat = new THREE.MeshStandardMaterial({ color: opts.skirtColor || (isChabad ? 0x1e293b : 0x3b0764), roughness: 0.7 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc });
    const hairMat = new THREE.MeshStandardMaterial({ color: opts.hairColor || 0x29180e });

    const root = new THREE.Group();
    if (isChild) root.scale.set(0.74, 0.74, 0.74);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.0, 0.44), bodyMat);
    torso.position.y = 1.38;
    torso.castShadow = true;
    root.add(torso);

    if (isChabad && !isFemale) {
      const shirt = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.62, 0.46), whiteMat);
      shirt.position.set(0, 1.54, 0.01);
      root.add(shirt);
    }

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 16), skinMat);
    head.position.y = 2.22;
    head.castShadow = true;
    root.add(head);

    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), eyeMat);
    const eyeR = eyeL.clone();
    eyeL.position.set(-0.11, 2.26, 0.31);
    eyeR.position.set(0.11, 2.26, 0.31);
    root.add(eyeL, eyeR);

    if (isFemale) {
      const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.65, 0.35), hairMat);
      hairBack.position.set(0, 2.08, -0.14);
      const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.62, 0.92, 16), skirtMat);
      skirt.position.y = 0.66;
      skirt.castShadow = true;
      root.add(hairBack, skirt);
    } else if (isChabad) {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.05, 18), bodyMat);
      brim.position.y = 2.48;
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.37, 0.34, 18), bodyMat);
      crown.position.y = 2.66;
      const beard = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 12), hairMat);
      beard.scale.set(0.95, 1.25, 0.72);
      beard.position.set(0, 1.98, 0.19);
      root.add(brim, crown, beard);
    } else {
      const kippah = new THREE.Mesh(
        new THREE.SphereGeometry(0.21, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: 0x1e3a8a })
      );
      kippah.position.set(0, 2.48, -0.04);
      root.add(kippah);
    }

    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.85, 0.21), bodyMat);
    armL.position.set(-0.52, 1.38, 0);
    const armR = armL.clone();
    armR.position.set(0.52, 1.38, 0);
    root.add(armL, armR);

    const legH = isFemale ? 0.35 : 0.86;
    const legY = isFemale ? 0.18 : 0.45;
    const legMat = isFemale ? skinMat : (opts.pantsColor ? new THREE.MeshStandardMaterial({ color: opts.pantsColor }) : bodyMat);
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.24, legH, 0.24), legMat);
    legL.position.set(-0.2, legY, 0);
    const legR = legL.clone();
    legR.position.set(0.2, legY, 0);
    root.add(legL, legR);

    root.userData = { armL, armR, legL, legR, leftLeg: legL, rightLeg: legR, head, isFemale };
    return root;
  }

  function animateCharacter(char, t, mode = 'idle', phase = 0) {
    const u = char && char.userData;
    if (!u || !u.armL) return;
    if (mode === 'walk') {
      const s = Math.sin(phase) * 0.55;
      u.armL.rotation.x = s;
      u.armR.rotation.x = -s;
      u.legL.rotation.x = -s * (u.isFemale ? 0.45 : 1);
      u.legR.rotation.x = s * (u.isFemale ? 0.45 : 1);
    } else if (mode === 'wave') {
      u.armR.rotation.x = -2.4 + Math.sin(t * 7) * 0.35;
      u.armL.rotation.x = 0;
      u.legL.rotation.x = 0;
      u.legR.rotation.x = 0;
    } else if (mode === 'celebrate') {
      u.armL.rotation.x = -2.7 + Math.sin(t * 9) * 0.3;
      u.armR.rotation.x = -2.7 - Math.sin(t * 9) * 0.3;
    } else {
      u.armL.rotation.x = Math.sin(t * 2) * 0.06;
      u.armR.rotation.x = -Math.sin(t * 2) * 0.06;
      u.legL.rotation.x = 0;
      u.legR.rotation.x = 0;
    }
  }

  function createMitzvahSceneProps(type) {
    const grp = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c2d16, roughness: 0.75 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.55, roughness: 0.3 });
    const blueMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.45 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc });

    if (type === 'tefillin') {
      const table = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.95, 0.9), woodMat);
      table.position.set(0.95, 0.48, 0.4);
      const cloth = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.1, 0.94), blueMat);
      cloth.position.set(0.95, 0.96, 0.4);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.45), new THREE.MeshStandardMaterial({ color: 0x090d16 }));
      box.position.set(0.75, 1.22, 0.4);
      const shin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.04), goldMat);
      shin.position.set(0.75, 1.22, 0.64);
      grp.add(table, cloth, box, shin);
    } else if (type === 'neshek') {
      const table = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.95, 0.95), whiteMat);
      table.position.set(0.9, 0.48, 0.4);
      [-0.25, 0.25].forEach(ox => {
        const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 0.45, 10), goldMat);
        stick.position.set(0.9 + ox, 1.18, 0.4);
        const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.35, 8), whiteMat);
        candle.position.set(0.9 + ox, 1.55, 0.4);
        const flame = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
        flame.position.set(0.9 + ox, 1.78, 0.4);
        grp.add(stick, candle, flame);
      });
      grp.add(table);
    } else if (type === 'mezuzah') {
      const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.8, 0.3), woodMat);
      frameL.position.set(1.25, 1.4, 0);
      const frameTop = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.22, 0.3), woodMat);
      frameTop.position.set(0.55, 2.75, 0);
      const mezuzahCase = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.55, 0.14), goldMat);
      mezuzahCase.position.set(1.18, 1.85, 0.18);
      mezuzahCase.rotation.z = -0.35;
      grp.add(frameL, frameTop, mezuzahCase);
    } else if (type === 'tzedakah') {
      const table = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.95, 0.9), woodMat);
      table.position.set(0.9, 0.48, 0.35);
      const pushka = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.65, 16), blueMat);
      pushka.position.set(0.9, 1.28, 0.35);
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.08), goldMat);
      slot.position.set(0.9, 1.62, 0.35);
      grp.add(table, pushka, slot);
    } else if (type === 'torah') {
      const stander = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.2, 0.65), woodMat);
      stander.position.set(0.85, 0.6, 0.45);
      const pageL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 0.55), whiteMat);
      pageL.position.set(0.64, 1.25, 0.45);
      pageL.rotation.z = 0.18;
      const pageR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 0.55), whiteMat);
      pageR.position.set(1.06, 1.25, 0.45);
      pageR.rotation.z = -0.18;
      grp.add(stander, pageL, pageR);
    } else if (type === 'ahavat') {
      const suitcase = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.85, 0.35), new THREE.MeshStandardMaterial({ color: 0x7f1d1d }));
      suitcase.position.set(0.85, 0.43, 0.2);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.3, 0.08), woodMat);
      handle.position.set(0.85, 0.95, 0.2);
      grp.add(suitcase, handle);
    } else if (type === 'sefarim') {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.2, 0.5), woodMat);
      shelf.position.set(1.1, 1.1, 0);
      grp.add(shelf);
      const bookCols = [0x1e3a8a, 0x5c2013, 0x14532d, 0x3b0764, 0x78350f];
      for (let r = 0; r < 3; r++) {
        for (let b = 0; b < 5; b++) {
          const bk = new THREE.Mesh(
            new THREE.BoxGeometry(0.18, 0.45, 0.38),
            new THREE.MeshStandardMaterial({ color: bookCols[(r + b) % bookCols.length] })
          );
          bk.position.set(0.65 + b * 0.22, 0.55 + r * 0.62, 0.12);
          grp.add(bk);
        }
      }
    } else if (type === 'kashrut') {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.95, 0.9), woodMat);
      stand.position.set(0.95, 0.48, 0.35);
      const challah = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), new THREE.MeshStandardMaterial({ color: 0xb45309 }));
      challah.scale.set(1.5, 0.65, 0.9);
      challah.position.set(0.95, 1.1, 0.35);
      grp.add(stand, challah);
    } else if (type === 'chinuch') {
      const board = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.2, 0.14), blueMat);
      board.position.set(1.05, 1.45, 0.2);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.5, 8), woodMat);
      post.position.set(1.05, 0.75, 0.2);
      grp.add(board, post);
    } else if (type === 'tahara') {
      const podium = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.15, 0.6), new THREE.MeshStandardMaterial({ color: 0x0369a1 }));
      podium.position.set(0.9, 0.58, 0.35);
      const brochure = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 0.35), goldMat);
      brochure.position.set(0.9, 1.2, 0.35);
      grp.add(podium, brochure);
    }

    return grp;
  }

  function createTefillinBox() {
    const grp = new THREE.Group();
    const blackMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.35, metalness: 0.2 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3, metalness: 0.6 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.28, 1.4), blackMat);
    base.position.y = 0.14;
    const cube = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.92, 0.92), blackMat);
    cube.position.y = 0.72;
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.06), goldMat);
    shin.position.set(0, 0.75, 0.48);
    grp.add(base, cube, shin);
    return grp;
  }

  function createTree(scale = 1) {
    const grp = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24 * scale, 0.36 * scale, 2.6 * scale, 10),
      new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.92 })
    );
    trunk.position.y = 1.3 * scale;
    trunk.castShadow = true;
    grp.add(trunk);

    const foliage = new THREE.Group();
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.82 });
    const leafDark = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.85 });
    [[0, 3.3, 0, 1.55, leafMat], [-0.75, 2.85, 0.4, 1.1, leafDark], [0.8, 2.9, -0.35, 1.15, leafMat]].forEach(([x, y, z, r, m]) => {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r * scale, 12, 12), m);
      puff.position.set(x * scale, y * scale, z * scale);
      puff.castShadow = true;
      foliage.add(puff);
    });
    grp.add(foliage);
    grp.userData.foliage = foliage;
    return grp;
  }

  function createMitzvahTank() {
    const grp = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.85, 5.2), new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45 }));
    body.position.set(0, 1.25, 0);
    body.castShadow = true;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.66, 0.36, 5.24), new THREE.MeshStandardMaterial({ color: 0x1e3a8a }));
    stripe.position.set(0, 1.05, 0);
    const roofSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.65, 3.8),
      new THREE.MeshStandardMaterial({ map: createSignTexture('יחי המלך המשיח — טנק המבצעים', '#1e3a8a', '#facc15') })
    );
    roofSign.position.set(0, 2.45, 0);
    grp.add(body, stripe, roofSign);

    const wheels = [];
    const wheelGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.35, 16);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a });
    [[-1.35, 0.45, 1.6], [1.35, 0.45, 1.6], [-1.35, 0.45, -1.6], [1.35, 0.45, -1.6]].forEach(([x, y, z]) => {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(x, y, z);
      grp.add(w);
      wheels.push(w);
    });
    grp.userData.wheels = wheels;
    return grp;
  }

  function createRescueVehicle() {
    const grp = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.65, 4.7), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.32 }));
    body.position.set(0, 1.15, 0);
    body.castShadow = true;
    const orangeStripe = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.44, 4.74), new THREE.MeshStandardMaterial({ color: 0xf97316 }));
    orangeStripe.position.set(0, 0.92, 0);
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.68, 0.14), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.7 }));
    windshield.position.set(0, 1.52, -2.32);

    const sirenMat1 = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xf97316 });
    const sirenMat2 = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444 });
    const siren = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.24, 0.36), sirenMat1);
    siren.position.set(-0.42, 2.08, -1.3);
    const siren2 = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.24, 0.36), sirenMat2);
    siren2.position.set(0.42, 2.08, -1.3);

    const signTex = createSignTexture('איחוד הצלה — 1221', '#f97316', '#ffffff');
    const sideSign = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.42, 2.6), new THREE.MeshStandardMaterial({ map: signTex }));
    sideSign.position.set(0, 1.48, 0.3);

    grp.add(body, orangeStripe, windshield, siren, siren2, sideSign);

    const wheels = [];
    const wheelGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.34, 16);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x090d16 });
    [[-1.2, 0.44, 1.45], [1.2, 0.44, 1.45], [-1.2, 0.44, -1.45], [1.2, 0.44, -1.45]].forEach(([x, y, z]) => {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(x, y, z);
      grp.add(w);
      wheels.push(w);
    });
    grp.userData = { wheels, siren, siren2 };
    return grp;
  }

  function createGuardVehicle() {
    const grp = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.95, 4.5), new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.3, metalness: 0.25 }));
    body.position.set(0, 0.78, 0);
    body.castShadow = true;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.72, 2.2), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }));
    cabin.position.set(0, 1.55, 0.1);
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.56, 0.14), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.7 }));
    windshield.position.set(0, 1.54, -0.98);

    const sirenMat1 = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8 });
    const sirenMat2 = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444 });
    const siren = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.22, 0.32), sirenMat1);
    siren.position.set(-0.38, 2.02, 0.1);
    const siren2 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.22, 0.32), sirenMat2);
    siren2.position.set(0.38, 2.02, 0.1);

    grp.add(body, cabin, windshield, siren, siren2);

    const wheels = [];
    const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.32, 16);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x090d16 });
    [[-1.12, 0.42, 1.4], [1.12, 0.42, 1.4], [-1.12, 0.42, -1.4], [1.12, 0.42, -1.4]].forEach(([x, y, z]) => {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(x, y, z);
      grp.add(w);
      wheels.push(w);
    });
    grp.userData = { wheels, siren, siren2 };
    return grp;
  }

  function createParkedCar(color = 0x1e293b) {
    const grp = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.78, 4.2), new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.3 }));
    body.position.y = 0.62;
    body.castShadow = true;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.65, 2.2), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 }));
    cabin.position.set(0, 1.28, -0.15);
    grp.add(body, cabin);

    const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.28, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x090d16 });
    [[-1.02, 0.36, 1.3], [1.02, 0.36, 1.3], [-1.02, 0.36, -1.3], [1.02, 0.36, -1.3]].forEach(([x, y, z]) => {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(x, y, z);
      grp.add(w);
    });
    return grp;
  }

  function createShoppingCart() {
    const grp = new THREE.Group();
    const wireMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.25 });
    const basket = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.65, 1.5), wireMat);
    basket.position.set(0, 0.85, 0);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.1, 0.1), new THREE.MeshStandardMaterial({ color: 0x1d4ed8 }));
    handle.position.set(0, 1.25, -0.78);
    const itemsAnchor = new THREE.Group();
    itemsAnchor.position.set(0, 0.85, 0);
    grp.add(basket, handle, itemsAnchor);
    grp.userData.itemsAnchor = itemsAnchor;
    return grp;
  }

  function createGround(w = 200, d = 200, color = 0x475569) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ color, roughness: 0.9 }));
    m.rotation.x = -Math.PI / 2;
    m.receiveShadow = true;
    return m;
  }

  function createBuilding(w = 6, h = 8, d = 6, color = 0x782918) {
    const grp = new THREE.Group();
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ map: createBrickTexture(), color, roughness: 0.85 }));
    b.position.y = h / 2;
    b.castShadow = true;
    grp.add(b);
    return grp;
  }

  function createCoin(color = 0xfacc15) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.12, 16), new THREE.MeshStandardMaterial({ color, metalness: 0.6, roughness: 0.25 }));
    m.rotation.x = Math.PI / 2;
    return m;
  }

  function createParticleSystem(scene) {
    const list = [];
    const geo = new THREE.SphereGeometry(0.16, 8, 8);
    function burst(pos, colors = [0xfacc15, 0x38bdf8, 0x4ade80, 0xf472b6], count = 24) {
      for (let i = 0; i < count; i++) {
        const mat = new THREE.MeshBasicMaterial({ color: colors[i % colors.length] });
        const m = new THREE.Mesh(geo, mat);
        m.position.copy(pos);
        const angle = Math.random() * Math.PI * 2;
        const speed = 2.5 + Math.random() * 5.5;
        list.push({ mesh: m, vx: Math.cos(angle) * speed, vy: 3.5 + Math.random() * 5.5, vz: Math.sin(angle) * speed, life: 0.9 + Math.random() * 0.45 });
        scene.add(m);
      }
    }
    function emitSteam(pos) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.6 });
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(pos);
      list.push({ mesh: m, vx: (Math.random() - 0.5) * 0.8, vy: 1.8 + Math.random(), vz: (Math.random() - 0.5) * 0.8, life: 0.85 });
      scene.add(m);
    }
    function update(dt) {
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.life -= dt;
        p.vy -= 14 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mesh.scale.setScalar(Math.max(0.01, p.life));
        if (p.life <= 0) { scene.remove(p.mesh); list.splice(i, 1); }
      }
    }
    return { burst, emitSteam, update };
  }

  const baseApi = {
    createRenderer,
    bindResize,
    attachCameraModes,
    setCameraFollowTarget,
    applyCameraViewMode,
    setViewMode,
    createVehicleCockpit,
    addLights,
    createBrickTexture,
    createCobbleTexture,
    createAsphaltTexture: createCobbleTexture,
    createSidewalkTexture: createCobbleTexture,
    createGrassTexture: () => createCobbleTexture(['#15803d', '#166534', '#14532d']),
    createWoodTexture: () => createBrickTexture(['#78350f', '#92400e', '#5c2d16']),
    createWindowTexture,
    createSignTexture,
    createCloud,
    create770Building,
    createCharacter,
    createPerson: createCharacter,
    createNPC: createCharacter,
    createPlayer: createCharacter,
    animateCharacter,
    createMitzvahSceneProps,
    createTefillinBox,
    createTree,
    createMitzvahTank,
    createRescueVehicle,
    createGuardVehicle,
    createAmbulance: createRescueVehicle,
    createPoliceCar: createGuardVehicle,
    createParkedCar,
    createCar: createParkedCar,
    createShoppingCart,
    createParticleSystem,
    createGround,
    createBuilding,
    createHouse: createBuilding,
    createCoin,
    createStar: createCoin
  };

  if (typeof Proxy !== 'undefined') {
    return new Proxy(baseApi, {
      get(target, prop) {
        if (prop in target) return target[prop];
        if (typeof prop === 'string' && prop.toLowerCase().includes('texture')) {
          return function() { return createCobbleTexture(); };
        }
        return function() { return new THREE.Group(); };
      }
    });
  }
  return baseApi;
})();