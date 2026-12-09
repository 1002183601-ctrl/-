// מנוע גרפי למשחקי הבן יקיר — חזית 770 האמיתית, דמויות (כולל חצאיות לנשים), אביזרי מצוות וחלקיקים
window.HY3D = (function() {
  function createRenderer(container) {
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);
    return renderer;
  }

  function bindResize(renderer, camera, container) {
    function resize() {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || 420;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    window.addEventListener('resize', resize);
    resize();
    return resize;
  }

  function addLights(scene) {
    const hemi = new THREE.HemisphereLight(0xf0f9ff, 0x94a3b8, 0.92);
    hemi.position.set(0, 50, 0);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfffbeb, 1.05);
    sun.position.set(28, 46, 32);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 160;
    const d = 55;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    scene.add(sun);
    return { hemi, sun };
  }

  function createBrickTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#9a3412';
    g.fillRect(0, 0, 256, 256);
    const colors = ['#7c2d12', '#9a3412', '#b45309', '#881337', '#a13d22'];
    for (let y = 0; y < 256; y += 16) {
      const shift = (y / 16) % 2 === 0 ? 0 : 16;
      for (let x = -16; x < 272; x += 32) {
        g.fillStyle = colors[(x + y) % colors.length];
        g.fillRect(x + shift + 1, y + 1, 30, 14);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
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
    return new THREE.CanvasTexture(c);
  }

  // ==================== בניין 770 בית חיינו האמיתי (שלושת הגמלונים + חלון מפרץ + מדרגות אבן) ====================
  function create770Building() {
    const grp = new THREE.Group();
    const brickMat = new THREE.MeshStandardMaterial({ map: createBrickTexture(), roughness: 0.78 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.65 });
    const darkRoofMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 });
    const winGlassMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.22,
      roughness: 0.25
    });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 });

    // גוף הבניין הראשי (3 אגפים: שמאל, מרכז, ימין)
    const mainBody = new THREE.Mesh(new THREE.BoxGeometry(11.6, 7.6, 5.2), brickMat);
    mainBody.position.set(0, 3.8, 0);
    mainBody.castShadow = true;
    mainBody.receiveShadow = true;
    grp.add(mainBody);

    // גג רעפים כהה
    const roofBase = new THREE.Mesh(new THREE.BoxGeometry(11.8, 1.4, 5.3), darkRoofMat);
    roofBase.position.set(0, 8.2, -0.05);
    grp.add(roofBase);

    // פונקציה לבניית גמלון משולש (Gable) עם מסגרת אבן כמו במציאות
    function makeGable(xPos, width, height, zPos) {
      const shape = new THREE.Shape();
      shape.moveTo(-width / 2, 0);
      shape.lineTo(width / 2, 0);
      shape.lineTo(0, height);
      shape.closePath();

      const extrudeSettings = { depth: 0.45, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 2 };
      const geom = new THREE.ExtrudeGeometry(shape, extrudeSettings);
      const mesh = new THREE.Mesh(geom, brickMat);
      mesh.position.set(xPos, 7.55, zPos);
      mesh.castShadow = true;
      grp.add(mesh);

      // סמל אבן מרובע במרכז הגמלון
      const crest = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.65, 0.55), stoneMat);
      crest.position.set(xPos, 7.55 + height * 0.45, zPos + 0.1);
      grp.add(crest);
    }

    // שלושת הגמלונים המפורסמים של 770!
    makeGable(-3.8, 3.8, 2.7, 2.25); // גמלון שמאלי גדול
    makeGable(0, 3.2, 2.0, 2.35);    // גמלון מרכזי
    makeGable(3.8, 3.8, 2.7, 2.25);  // גמלון ימני גדול

    // ארובות לבנים בקצוות הגג
    [-5.5, 5.5].forEach(cx => {
      const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.2, 0.75), brickMat);
      chimney.position.set(cx, 9.2, 0.8);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.22, 0.92), stoneMat);
      cap.position.set(cx, 10.35, 0.8);
      grp.add(chimney, cap);
    });

    // החלון הבולט המשושה במרכז הקומה השנייה (Oriel / Bay Window)
    const bayBody = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.05, 2.35, 6), darkRoofMat);
    bayBody.position.set(0, 4.85, 2.75);
    bayBody.rotation.y = Math.PI / 6;
    const bayRoof = new THREE.Mesh(new THREE.ConeGeometry(1.25, 0.85, 6), darkRoofMat);
    bayRoof.position.set(0, 6.42, 2.75);
    bayRoof.rotation.y = Math.PI / 6;
    const bayBase = new THREE.Mesh(new THREE.ConeGeometry(1.05, 0.6, 6), stoneMat);
    bayBase.position.set(0, 3.4, 2.75);
    bayBase.rotation.x = Math.PI;
    const bayGlass = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.5, 0.2), winGlassMat);
    bayGlass.position.set(0, 4.85, 3.68);
    grp.add(bayBody, bayRoof, bayBase, bayGlass);

    // חלונות אבן מחולקים באגף שמאל ואגף ימין (קומה 1 וקומה 2)
    function addStoneWindow(wx, wy, w, h) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.28, h + 0.28, 0.22), stoneMat);
      frame.position.set(wx, wy, 2.58);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.25), winGlassMat);
      glass.position.set(wx, wy, 2.6);
      const barV = new THREE.Mesh(new THREE.BoxGeometry(0.08, h, 0.28), stoneMat);
      barV.position.set(wx, wy, 2.62);
      const barH = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, 0.28), stoneMat);
      barH.position.set(wx, wy, 2.62);
      grp.add(frame, glass, barV, barH);
    }

    [-3.8, 3.8].forEach(ax => {
      addStoneWindow(ax, 5.2, 1.9, 1.85); // קומה שנייה
      addStoneWindow(ax, 2.3, 1.9, 1.95); // קומה ראשונה
    });
    // חלונות קטנים משני צידי דלת הכניסה
    addStoneWindow(-1.65, 2.1, 0.75, 1.45);
    addStoneWindow(1.65, 2.1, 0.75, 1.45);

    // מסגרת אבן מפוארת ודלת הכניסה המרכזית של 770
    const portalStone = new THREE.Mesh(new THREE.BoxGeometry(2.1, 3.1, 0.35), stoneMat);
    portalStone.position.set(0, 2.05, 2.62);
    const doorWood = new THREE.Mesh(
      new THREE.BoxGeometry(1.35, 2.35, 0.4),
      new THREE.MeshStandardMaterial({ color: 0x5c2d16, roughness: 0.5 })
    );
    doorWood.position.set(0, 1.85, 2.65);
    grp.add(portalStone, doorWood);

    // מדרגות הכניסה המפורסמות של 770 + מעקות אבן וברזל
    for (let s = 0; s < 4; s++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.22, 0.42), stoneMat);
      step.position.set(0, 0.11 + s * 0.2, 4.1 - s * 0.35);
      grp.add(step);
    }
    [-1.25, 1.25].forEach(rx => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.0, 1.7), stoneMat);
      rail.position.set(rx, 0.65, 3.45);
      grp.add(rail);
    });

    // גדר לבנים וברזל בחזית + שיחים ירוקים משני צידי המדרגות (כמו בתמונה!)
    const fenceWallL = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.55, 0.3), brickMat);
    fenceWallL.position.set(-3.6, 0.28, 4.3);
    const fenceWallR = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.55, 0.3), brickMat);
    fenceWallR.position.set(3.6, 0.28, 4.3);
    const fenceBarsL = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.75, 0.08), ironMat);
    fenceBarsL.position.set(-3.6, 0.85, 4.3);
    const fenceBarsR = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.75, 0.08), ironMat);
    fenceBarsR.position.set(3.6, 0.85, 4.3);
    grp.add(fenceWallL, fenceWallR, fenceBarsL, fenceBarsR);

    [-2.0, 2.0].forEach(bx => {
      const bush = new THREE.Mesh(
        new THREE.ConeGeometry(0.55, 1.45, 8),
        new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 })
      );
      bush.position.set(bx, 0.85, 3.5);
      grp.add(bush);
    });

    // שלט "יחי אדוננו מורנו ורבינו מלך המשיח לעולם ועד" בחזית
    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.58, 0.16),
      new THREE.MeshStandardMaterial({ map: createSignTexture('יחי אדוננו מורנו ורבינו מלך המשיח לעולם ועד', '#fef3c7', '#7c2d12') })
    );
    banner.position.set(-3.6, 3.55, 2.75);
    grp.add(banner);

    return grp;
  }

  // ==================== דמויות (גברים, נשים וילדות עם חצאית צנועה!) ====================
  function createCharacter(opts = {}) {
    const isChabad = opts.isChabad !== false;
    const isFemale = !!opts.isFemale;
    const isChild = !!opts.isChild;
    const skinMat = new THREE.MeshStandardMaterial({ color: opts.skin || 0xfde2c4, roughness: 0.6 });
    const suitColor = isChabad ? 0x0f172a : (opts.shirtColor || 0x0284c7);
    const bodyMat = new THREE.MeshStandardMaterial({ color: suitColor, roughness: 0.55 });
    const skirtColor = opts.skirtColor || (isChabad ? 0x1e293b : 0x4c1d95);
    const skirtMat = new THREE.MeshStandardMaterial({ color: skirtColor, roughness: 0.65 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
    const hairMat = new THREE.MeshStandardMaterial({ color: opts.hairColor || 0x3b2314 });

    const root = new THREE.Group();
    if (isChild) root.scale.set(0.74, 0.74, 0.74);

    // פלג גוף עליון
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.0, 0.44), bodyMat);
    torso.position.y = 1.38;
    torso.castShadow = true;
    root.add(torso);

    if (isChabad && !isFemale) {
      const shirt = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.62, 0.46), whiteMat);
      shirt.position.set(0, 1.54, 0.01);
      root.add(shirt);
    }

    // ראש
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 16), skinMat);
    head.position.y = 2.22;
    head.castShadow = true;
    root.add(head);

    // עיניים
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), eyeMat);
    const eyeR = eyeL.clone();
    eyeL.position.set(-0.11, 2.26, 0.31);
    eyeR.position.set(0.11, 2.26, 0.31);
    root.add(eyeL, eyeR);

    if (isFemale) {
      // שיער / כיסוי ראש צנוע לאישה ולילדה
      const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.65, 0.35), hairMat);
      hairBack.position.set(0, 2.08, -0.14);
      root.add(hairBack);

      if (!isChild) {
        const beret = new THREE.Mesh(
          new THREE.SphereGeometry(0.37, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
          new THREE.MeshStandardMaterial({ color: 0x7c2d12 })
        );
        beret.position.set(0, 2.28, -0.02);
        root.add(beret);
      }

      // חצאית ארוכה וברורה לאישה ולילדה!
      const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.62, 0.92, 16), skirtMat);
      skirt.position.y = 0.66;
      skirt.castShadow = true;
      root.add(skirt);
    } else if (isChabad) {
      // כובע חב"ד וזקן
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.05, 18), bodyMat);
      brim.position.y = 2.48;
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.37, 0.34, 18), bodyMat);
      crown.position.y = 2.66;
      const beard = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 12), hairMat);
      beard.scale.set(0.95, 1.25, 0.72);
      beard.position.set(0, 1.98, 0.19);
      root.add(brim, crown, beard);
    } else {
      // כיפה
      const kippah = new THREE.Mesh(
        new THREE.SphereGeometry(0.21, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: 0x1d4ed8 })
      );
      kippah.position.set(0, 2.48, -0.04);
      root.add(kippah);
    }

    // ידיים
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.85, 0.21), bodyMat);
    armL.position.set(-0.52, 1.38, 0);
    const armR = armL.clone();
    armR.position.set(0.52, 1.38, 0);
    root.add(armL, armR);

    // רגליים / נעליים (מתחת לחצאית אצל אישה, או מכנסיים אצל גבר)
    const legH = isFemale ? 0.35 : 0.86;
    const legY = isFemale ? 0.18 : 0.45;
    const legMat = isFemale ? skinMat : bodyMat;
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.24, legH, 0.24), legMat);
    legL.position.set(-0.2, legY, 0);
    const legR = legL.clone();
    legR.position.set(0.2, legY, 0);
    root.add(legL, legR);

    root.userData = { armL, armR, legL, legR, head, isFemale };
    return root;
  }

  function animateCharacter(char, t, mode = 'idle', phase = 0) {
    const u = char.userData;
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
    } else {
      u.armL.rotation.x = Math.sin(t * 2) * 0.06;
      u.armR.rotation.x = -Math.sin(t * 2) * 0.06;
      u.legL.rotation.x = 0;
      u.legR.rotation.x = 0;
    }
  }

  // ==================== אביזרים חזותיים ייחודיים לכל אחד מעשרת המבצעים ====================
  function createMitzvahSceneProps(type) {
    const grp = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.7 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.5, roughness: 0.3 });
    const blueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff });

    if (type === 'tefillin') {
      // שולחן מבצעים + קופסת תפילין גדולה וברורה + סידור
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
      // שולחן שבת לבן + זוג פמוטים כסופים + נרות שבת דולקים!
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
      // משקוף דלת + סולם + בית מזוזה מוזהב בולט!
      const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.8, 0.3), woodMat);
      frameL.position.set(1.25, 1.4, 0);
      const frameTop = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.22, 0.3), woodMat);
      frameTop.position.set(0.55, 2.75, 0);
      const mezuzahCase = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.55, 0.14), goldMat);
      mezuzahCase.position.set(1.18, 1.85, 0.18);
      mezuzahCase.rotation.z = -0.35;
      grp.add(frameL, frameTop, mezuzahCase);
    } else if (type === 'tzedakah') {
      // שולחן עם קופת צדקה כחולה גדולה + ערימת מטבעות זהב
      const table = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.95, 0.9), woodMat);
      table.position.set(0.9, 0.48, 0.35);
      const pushka = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.65, 16), blueMat);
      pushka.position.set(0.9, 1.28, 0.35);
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.08), goldMat);
      slot.position.set(0.9, 1.62, 0.35);
      grp.add(table, pushka, slot);
    } else if (type === 'torah') {
      // סטנדר לימוד + ספר תניא / גמרא פתוח גדול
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
      // מזוודת אורח + שלט קבלת פנים חמה ליד 770
      const suitcase = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.85, 0.35), new THREE.MeshStandardMaterial({ color: 0xb91c1c }));
      suitcase.position.set(0.85, 0.43, 0.2);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.3, 0.08), woodMat);
      handle.position.set(0.85, 0.95, 0.2);
      grp.add(suitcase, handle);
    } else if (type === 'sefarim') {
      // ארון ספרי קודש מלא ספרים צבעוניים
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.2, 0.5), woodMat);
      shelf.position.set(1.1, 1.1, 0);
      grp.add(shelf);
      const bookCols = [0x1e3a8a, 0x7c2d12, 0x14532d, 0x581c87, 0xb45309];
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
      // דוכן מזון כשר עם סלסלת לחם/חלות ותעודת כשרות
      const stand = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.95, 0.9), woodMat);
      stand.position.set(0.95, 0.48, 0.35);
      const challah = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), new THREE.MeshStandardMaterial({ color: 0xd97706 }));
      challah.scale.set(1.5, 0.65, 0.9);
      challah.position.set(0.95, 1.1, 0.35);
      grp.add(stand, challah);
    } else if (type === 'chinuch') {
      // לוח י"ב הפסוקים וצבאות השם
      const board = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.2, 0.14), blueMat);
      board.position.set(1.05, 1.45, 0.2);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.5, 8), woodMat);
      post.position.set(1.05, 0.75, 0.2);
      grp.add(board, post);
    } else if (type === 'tahara') {
      // מעמד הדרכה מהודר בצבעי תכלת וזהב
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
      new THREE.CylinderGeometry(0.24 * scale, 0.34 * scale, 2.4 * scale, 10),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 })
    );
    trunk.position.y = 1.2 * scale;
    trunk.castShadow = true;
    grp.add(trunk);

    const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.75 });
    [[0, 3.1, 0, 1.45], [-0.7, 2.7, 0.4, 1.05], [0.75, 2.75, -0.3, 1.05]].forEach(([x, y, z, r]) => {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r * scale, 12, 12), leafMat);
      puff.position.set(x * scale, y * scale, z * scale);
      puff.castShadow = true;
      grp.add(puff);
    });
    return grp;
  }

  function createMitzvahTank() {
    const grp = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.85, 5.2), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }));
    body.position.set(0, 1.25, 0);
    body.castShadow = true;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.66, 0.36, 5.24), new THREE.MeshStandardMaterial({ color: 0x1d4ed8 }));
    stripe.position.set(0, 1.05, 0);
    const roofSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.65, 3.8),
      new THREE.MeshStandardMaterial({ map: createSignTexture('יחי המלך המשיח — טנק המבצעים', '#1e3a8a', '#facc15') })
    );
    roofSign.position.set(0, 2.45, 0);
    grp.add(body, stripe, roofSign);

    const wheelGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.35, 16);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a });
    [[-1.35, 0.45, 1.6], [1.35, 0.45, 1.6], [-1.35, 0.45, -1.6], [1.35, 0.45, -1.6]].forEach(([x, y, z]) => {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(x, y, z);
      grp.add(w);
    });
    return grp;
  }

  function createAmbulance() {
    const grp = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.8, 4.8), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 }));
    body.position.set(0, 1.2, 0);
    const orangeStripe = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.42, 4.84), new THREE.MeshStandardMaterial({ color: 0xf97316 }));
    orangeStripe.position.set(0, 0.95, 0);
    grp.add(body, orangeStripe);
    return grp;
  }

  function createPoliceCar() {
    const grp = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.05, 4.4), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3 }));
    body.position.set(0, 0.85, 0);
    grp.add(body);
    return grp;
  }

  function createShoppingCart() {
    const grp = new THREE.Group();
    const wireMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.25 });
    const basket = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.65, 1.5), wireMat);
    basket.position.set(0, 0.85, 0);
    grp.add(basket);
    return grp;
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
        list.push({
          mesh: m,
          vx: Math.cos(angle) * speed,
          vy: 3.5 + Math.random() * 5.5,
          vz: Math.sin(angle) * speed,
          life: 0.9 + Math.random() * 0.45
        });
        scene.add(m);
      }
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
        if (p.life <= 0) {
          scene.remove(p.mesh);
          list.splice(i, 1);
        }
      }
    }
    return { burst, update };
  }

  return {
    createRenderer,
    bindResize,
    addLights,
    create770Building,
    createCharacter,
    animateCharacter,
    createMitzvahSceneProps,
    createTefillinBox,
    createTree,
    createMitzvahTank,
    createAmbulance,
    createPoliceCar,
    createShoppingCart,
    createSignTexture,
    createParticleSystem
  };
})();