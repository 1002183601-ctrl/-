// מנוע אנימציה ותלת-ממד מתקדם מבוסס Three.js (WebGL) — הבן יקיר 3D
window.HY3D = {
  createRenderer(container) {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    const w = Math.max(container.clientWidth || window.innerWidth || 800, 320);
    const h = Math.max(container.clientHeight || window.innerHeight || 500, 240);
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);
    return renderer;
  },

  bindResize(renderer, camera, container) {
    const updateSize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      if (w > 10 && h > 10) {
        renderer.setSize(w, h);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      }
    };
    updateSize();
    setTimeout(updateSize, 80);
    setTimeout(updateSize, 320);
    window.addEventListener('resize', updateSize);
    if (window.ResizeObserver) {
      new ResizeObserver(updateSize).observe(container);
    }
  },

  addLights(scene) {
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x334155, 0.85);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfffbeb, 1.15);
    sun.position.set(18, 34, 22);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 90;
    const d = 28;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    scene.add(sun);

    const rim = new THREE.DirectionalLight(0x93c5fd, 0.35);
    rim.position.set(-16, 12, -18);
    scene.add(rim);
  },

  // ==================== טקסטורות פרוצדורליות עשירות ====================
  _texCache: {},
  getTexture(key, drawFn, size = 256) {
    if (this._texCache[key]) return this._texCache[key];
    const cvs = document.createElement('canvas');
    cvs.width = size;
    cvs.height = size;
    const ctx = cvs.getContext('2d');
    drawFn(ctx, size);
    const tex = new THREE.CanvasTexture(cvs);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    this._texCache[key] = tex;
    return tex;
  },

  createBrickTexture() {
    return this.getTexture('brick770', (ctx, s) => {
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(0, 0, s, s);
      const rows = 8, cols = 4;
      const rh = s / rows, cw = s / cols;
      for (let r = 0; r < rows; r++) {
        const offset = (r % 2) * (cw / 2);
        for (let c = -1; c <= cols; c++) {
          ctx.fillStyle = (r + c) % 3 === 0 ? '#7f1d1d' : ((r + c) % 2 === 0 ? '#b91c1c' : '#991b1b');
          ctx.fillRect(c * cw + offset + 2, r * rh + 2, cw - 4, rh - 4);
        }
      }
    });
  },

  createSignTexture(text, bg = '#1e3a8a', fg = '#facc15') {
    const key = `sign_${text}_${bg}_${fg}`;
    return this.getTexture(key, (ctx, s) => {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = fg;
      ctx.lineWidth = 12;
      ctx.strokeRect(10, 10, s - 20, s - 20);
      ctx.fillStyle = fg;
      ctx.font = '900 44px Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, s / 2, s / 2);
    }, 512);
  },

  createCobbleTexture() {
    return this.getTexture('cobble', (ctx, s) => {
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 32) {
        for (let x = 0; x < s; x += 32) {
          ctx.fillStyle = ((x + y) / 32) % 2 === 0 ? '#cbd5e1' : '#e2e8f0';
          ctx.beginPath();
          ctx.roundRect(x + 2, y + 2, 28, 28, 6);
          ctx.fill();
        }
      }
    });
  },

  // ==================== סביבה: עצים, פנסי רחוב, עננים ====================
  createTree(scale = 1) {
    const grp = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.38, 2.2, 10),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 })
    );
    trunk.position.y = 1.1;
    trunk.castShadow = true;
    grp.add(trunk);

    const foliage = new THREE.Group();
    foliage.position.y = 2.5;
    const leafColors = [0x15803d, 0x16a34a, 0x22c55e];
    [[0, 0.4, 0, 1.35], [-0.75, -0.1, 0.4, 0.95], [0.75, -0.1, -0.3, 0.95], [0, 0.1, 0.7, 0.9]].forEach(([x, y, z, r], i) => {
      const puff = new THREE.Mesh(
        new THREE.DodecahedronGeometry(r, 1),
        new THREE.MeshStandardMaterial({ color: leafColors[i % leafColors.length], roughness: 0.75 })
      );
      puff.position.set(x, y, z);
      puff.castShadow = true;
      foliage.add(puff);
    });
    grp.add(foliage);
    grp.scale.setScalar(scale);
    grp.userData.foliage = foliage;
    return grp;
  },

  createCloud() {
    const grp = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
    [[0, 0, 0, 1.3], [-1.1, -0.2, 0.2, 0.95], [1.1, -0.15, -0.1, 1.0], [0.3, 0.35, 0.4, 0.85]].forEach(([x, y, z, r]) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 14), mat);
      m.position.set(x, y, z);
      grp.add(m);
    });
    return grp;
  },

  // ==================== בניין 770 בית חיינו מפואר בתלת-ממד ====================
  create770Building() {
    const grp = new THREE.Group();
    const brickTex = this.createBrickTexture();
    brickTex.repeat.set(3, 2);
    const brickMat = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.72 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.45 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.45, roughness: 0.2 });

    // מבנה מרכזי
    const main = new THREE.Mesh(new THREE.BoxGeometry(7.2, 5.4, 4.6), brickMat);
    main.position.y = 2.7;
    main.castShadow = true;
    main.receiveShadow = true;
    grp.add(main);

    // גג משולש גותי + עיטורי אבן
    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.4, 2.5, 4), brickMat);
    roof.position.y = 6.6;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    grp.add(roof);

    const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.28, 4.9), trimMat);
    roofTrim.position.y = 5.4;
    grp.add(roofTrim);

    // אגפים צדדיים
    [-4.9, 4.9].forEach(x => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(2.7, 4.5, 4.1), brickMat);
      wing.position.set(x, 2.25, 0.2);
      wing.castShadow = true;
      grp.add(wing);
      const wCap = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.24, 4.3), trimMat);
      wCap.position.set(x, 4.55, 0.2);
      grp.add(wCap);
    });

    // שלט 770 מוזהב בחזית
    const signMesh = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.75, 0.2),
      new THREE.MeshStandardMaterial({ map: this.createSignTexture('770 בית חיינו', '#1e3a8a', '#facc15') })
    );
    signMesh.position.set(0, 4.75, 2.38);
    grp.add(signMesh);

    // כניסה ראשית ומדרגות
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.1, 0.25), new THREE.MeshStandardMaterial({ color: 0x451a03 }));
    door.position.set(0, 1.05, 2.32);
    const steps = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.28, 1.1), trimMat);
    steps.position.set(0, 0.14, 2.75);
    grp.add(door, steps);

    // חלונות מוארים
    for (let row = 0; row < 2; row++) {
      for (let col = -2; col <= 2; col++) {
        if (row === 0 && col === 0) continue;
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.05, 0.16), glassMat);
        win.position.set(col * 1.28, 1.85 + row * 1.85, 2.32);
        grp.add(win);
      }
    }
    return grp;
  },

  // ==================== דמות תלת-ממדית מפרקית עם פנים, עיניים, מפרקי ברכיים ומרפקים ====================
  createCharacter(options = {}) {
    const { isChabad = false, isGrandma = false, shirtColor = 0x1e293b, pantsColor = 0x0f172a } = options;
    const grp = new THREE.Group();

    const skinMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.55 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.65 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.75 });
    const hatMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.45 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.4 });

    // שורש גוף להקפצת הליכה ונשימה
    const bodyRoot = new THREE.Group();
    grp.add(bodyRoot);

    // רגליים מפרקיות (ירך + ברך + נעל)
    function makeLeg(xPos) {
      const hip = new THREE.Group();
      hip.position.set(xPos, 1.15, 0);
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.56, 12), pantsMat);
      thigh.position.y = -0.28;
      thigh.castShadow = true;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.set(0, -0.56, 0);
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.52, 12), pantsMat);
      shin.position.y = -0.26;
      shin.castShadow = true;
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.18, 0.48), shoeMat);
      shoe.position.set(0, -0.5, 0.08);
      knee.add(shin, shoe);
      hip.add(knee);
      return { hip, knee };
    }

    const leftLegRig = makeLeg(-0.23);
    const rightLegRig = makeLeg(0.23);
    grp.add(leftLegRig.hip, rightLegRig.hip);

    // פלג גוף עליון מעוגל
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 1.25, 16), shirtMat);
    torso.position.y = 1.75;
    torso.scale.set(1.08, 1, 0.65);
    torso.castShadow = true;
    bodyRoot.add(torso);

    // צווארון חולצה לבנה + ציציות מתנפנפות לחסיד
    if (isChabad) {
      const whiteV = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.55, 0.08), new THREE.MeshStandardMaterial({ color: 0xffffff }));
      whiteV.position.set(0, 2.08, 0.28);
      bodyRoot.add(whiteV);

      [-0.36, 0.36].forEach(tx => {
        const tzitzit = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.52, 6), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
        tzitzit.position.set(tx, 1.15, 0.24);
        bodyRoot.add(tzitzit);
      });
    }

    // ראש מפרקי + עיניים ממצמצות + אף + חיוך
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 2.82, 0);
    bodyRoot.add(headGroup);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.43, 22, 22), skinMat);
    head.castShadow = true;
    headGroup.add(head);

    // עיניים ואישונים + עפעפיים למצמוץ
    const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
    const pupilMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1 });
    const eyelids = [];
    [-0.15, 0.15].forEach(ex => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 12), eyeWhiteMat);
      eye.position.set(ex, 0.06, 0.37);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), pupilMat);
      pupil.position.set(ex, 0.06, 0.43);
      const lid = new THREE.Mesh(new THREE.SphereGeometry(0.092, 12, 12), skinMat);
      lid.position.set(ex, 0.06, 0.37);
      lid.scale.y = 0.05;
      eyelids.push(lid);
      headGroup.add(eye, pupil, lid);
    });

    // אף וחיוך
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), skinMat);
    nose.position.set(0, -0.02, 0.44);
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 8, 16, Math.PI), new THREE.MeshStandardMaterial({ color: 0xbe123c }));
    smile.rotation.x = Math.PI;
    smile.position.set(0, -0.12, 0.39);
    headGroup.add(nose, smile);

    if (isChabad) {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.06, 24), hatMat);
      brim.position.y = 0.33;
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.44, 24), hatMat);
      crown.position.y = 0.56;
      const beard = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 16), new THREE.MeshStandardMaterial({ color: 0x3f2e21, roughness: 0.9 }));
      beard.scale.set(1.05, 1.25, 0.75);
      beard.position.set(0, -0.26, 0.22);
      headGroup.add(brim, crown, beard);
    } else if (isGrandma) {
      const scarf = new THREE.Mesh(
        new THREE.SphereGeometry(0.47, 20, 20, 0, Math.PI * 2, 0, Math.PI * 0.68),
        new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.55 })
      );
      scarf.position.y = 0.08;
      // משקפיים לסבתא שושנה
      [-0.15, 0.15].forEach(gx => {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.015, 8, 18), new THREE.MeshStandardMaterial({ color: 0x92400e }));
        rim.position.set(gx, 0.06, 0.43);
        headGroup.add(rim);
      });
      const apron = new THREE.Mesh(
        new THREE.BoxGeometry(0.84, 1.08, 0.08),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 })
      );
      apron.position.set(0, 1.65, 0.31);
      bodyRoot.add(apron);
      headGroup.add(scarf);
    } else {
      // שיער מסוגנן לעוברים ושבים
      const hair = new THREE.Mesh(
        new THREE.SphereGeometry(0.445, 18, 18, 0, Math.PI * 2, 0, Math.PI * 0.52),
        new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.85 })
      );
      hair.position.y = 0.06;
      headGroup.add(hair);
    }

    // ידיים מפרקיות (כתף + מרפק + כף יד)
    function makeArm(xPos) {
      const shoulder = new THREE.Group();
      shoulder.position.set(xPos, 2.25, 0);
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.11, 0.48, 10), shirtMat);
      upper.position.y = -0.24;
      upper.castShadow = true;
      shoulder.add(upper);

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.48, 0);
      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.095, 0.44, 10), skinMat);
      forearm.position.y = -0.22;
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), skinMat);
      hand.position.y = -0.46;
      elbow.add(forearm, hand);
      shoulder.add(elbow);
      return { shoulder, elbow };
    }

    const leftArmRig = makeArm(-0.56);
    const rightArmRig = makeArm(0.56);
    bodyRoot.add(leftArmRig.shoulder, rightArmRig.shoulder);

    // אזור לחיצה שקוף מוגדל
    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 3.9, 1.75),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitBox.position.y = 1.9;
    grp.add(hitBox);

    grp.userData = {
      bodyRoot,
      headGroup,
      eyelids,
      leftLeg: leftLegRig.hip,
      leftKnee: leftLegRig.knee,
      rightLeg: rightLegRig.hip,
      rightKnee: rightLegRig.knee,
      leftArm: leftArmRig.shoulder,
      leftElbow: leftArmRig.elbow,
      rightArm: rightArmRig.shoulder,
      rightElbow: rightArmRig.elbow,
      blinkOffset: Math.random() * 6
    };
    return grp;
  },

  // אנימציה מפרקית עשירה לכל דמות (הליכה, נשימה, מצמוץ, נפנוף, חגיגה)
  animateCharacter(char, timeSec, mode = 'idle', phase = 0) {
    const d = char.userData;
    if (!d || !d.bodyRoot) return;

    // מצמוץ טבעי כל ~3.5 שניות
    const blinkCycle = (timeSec + d.blinkOffset) % 3.6;
    const lidScale = blinkCycle < 0.14 ? 1.05 : 0.05;
    if (d.eyelids) d.eyelids.forEach(l => { l.scale.y = lidScale; });

    if (mode === 'walk') {
      const s = Math.sin(phase);
      const c = Math.cos(phase);
      d.bodyRoot.position.y = Math.abs(c) * 0.11;
      d.bodyRoot.rotation.z = s * 0.04;
      d.headGroup.rotation.y = Math.sin(phase * 0.5) * 0.12;

      d.leftLeg.rotation.x = s * 0.62;
      d.leftKnee.rotation.x = Math.max(0, -s) * 0.75;
      d.rightLeg.rotation.x = -s * 0.62;
      d.rightKnee.rotation.x = Math.max(0, s) * 0.75;

      d.leftArm.rotation.x = -s * 0.55;
      d.leftElbow.rotation.x = -0.35 - Math.max(0, s) * 0.35;
      d.rightArm.rotation.x = s * 0.55;
      d.rightElbow.rotation.x = -0.35 - Math.max(0, -s) * 0.35;
    } else if (mode === 'wave') {
      d.bodyRoot.position.y = Math.sin(timeSec * 3) * 0.04;
      d.headGroup.rotation.y = Math.sin(timeSec * 1.8) * 0.25;
      d.leftLeg.rotation.x = 0; d.leftKnee.rotation.x = 0;
      d.rightLeg.rotation.x = 0; d.rightKnee.rotation.x = 0;
      d.rightArm.rotation.z = -2.4 + Math.sin(timeSec * 9) * 0.35;
      d.rightArm.rotation.x = -0.2;
      d.rightElbow.rotation.x = -0.4;
      d.leftArm.rotation.z = 0.12;
      d.leftArm.rotation.x = 0;
    } else if (mode === 'celebrate') {
      const jump = Math.abs(Math.sin(timeSec * 7.5)) * 0.55;
      d.bodyRoot.position.y = jump;
      d.leftArm.rotation.z = 2.6 + Math.sin(timeSec * 10) * 0.2;
      d.rightArm.rotation.z = -2.6 - Math.sin(timeSec * 10) * 0.2;
      d.leftLeg.rotation.x = Math.sin(timeSec * 7.5) * 0.25;
      d.rightLeg.rotation.x = -Math.sin(timeSec * 7.5) * 0.25;
    } else {
      // idle breathing & gentle look around
      d.bodyRoot.position.y = Math.sin(timeSec * 2.6 + d.blinkOffset) * 0.035;
      d.bodyRoot.rotation.z = 0;
      d.headGroup.rotation.y = Math.sin(timeSec * 1.3 + d.blinkOffset) * 0.22;
      d.leftLeg.rotation.x = 0; d.leftKnee.rotation.x = 0;
      d.rightLeg.rotation.x = 0; d.rightKnee.rotation.x = 0;
      d.leftArm.rotation.x = 0; d.leftArm.rotation.z = 0.08; d.leftElbow.rotation.x = -0.15;
      d.rightArm.rotation.x = 0; d.rightArm.rotation.z = -0.08; d.rightElbow.rotation.x = -0.15;
    }
  },

  // ==================== מערכת חלקיקים תלת-ממדית (ניצוצות, קונפטי, אדים) ====================
  createParticleSystem(scene) {
    const particles = [];
    const geo = new THREE.OctahedronGeometry(0.14, 0);
    return {
      burst(pos, colors = [0xfacc15, 0x38bdf8, 0x4ade80, 0xf97316], count = 26) {
        for (let i = 0; i < count; i++) {
          const mat = new THREE.MeshBasicMaterial({ color: colors[i % colors.length] });
          const m = new THREE.Mesh(geo, mat);
          m.position.copy(pos);
          const angle = Math.random() * Math.PI * 2;
          const spd = 2.5 + Math.random() * 5.5;
          m.userData = {
            vx: Math.cos(angle) * spd,
            vy: 3.5 + Math.random() * 6.0,
            vz: Math.sin(angle) * spd,
            life: 1.0,
            decay: 0.9 + Math.random() * 0.6,
            gravity: 11.5
          };
          scene.add(m);
          particles.push(m);
        }
      },
      emitSteam(pos) {
        const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 });
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.2 + Math.random() * 0.15, 8, 8), mat);
        m.position.set(pos.x + (Math.random() - 0.5) * 0.8, pos.y, pos.z + (Math.random() - 0.5) * 0.8);
        m.userData = {
          vx: (Math.random() - 0.5) * 0.4,
          vy: 1.4 + Math.random() * 0.9,
          vz: (Math.random() - 0.5) * 0.4,
          life: 1.0,
          decay: 0.75,
          gravity: -0.3,
          isSteam: true
        };
        scene.add(m);
        particles.push(m);
      },
      update(dt) {
        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i];
          const u = p.userData;
          u.vy -= u.gravity * dt;
          p.position.x += u.vx * dt;
          p.position.y += u.vy * dt;
          p.position.z += u.vz * dt;
          p.rotation.x += 5 * dt;
          p.rotation.y += 4 * dt;
          u.life -= u.decay * dt;
          if (u.isSteam) {
            p.scale.addScalar(0.9 * dt);
            p.material.opacity = Math.max(0, u.life * 0.5);
          } else {
            p.scale.setScalar(Math.max(0.01, u.life));
          }
          if (u.life <= 0) {
            scene.remove(p);
            particles.splice(i, 1);
          }
        }
      }
    };
  },

  // ==================== בית תפילין תלת-ממדי מפואר ====================
  createTefillinBox() {
    const grp = new THREE.Group();
    const blackMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.25, metalness: 0.25 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.75, roughness: 0.2, emissive: 0x713f12, emissiveIntensity: 0.25 });

    const base = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.22, 1.45), blackMat);
    const cube = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.98, 0.98), blackMat);
    cube.position.y = 0.58;
    cube.castShadow = true;

    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.07), goldMat);
    shin.position.set(0, 0.58, 0.5);

    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.04, 10, 32), goldMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.15;

    grp.add(base, cube, shin, halo);
    return grp;
  },

  // ==================== טנק המבצעים 3D עם גלגלים מסתובבים ופנסים ====================
  createMitzvahTank() {
    const tank = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.6, roughness: 0.15 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8, roughness: 0.2 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.45, 1.55, 4.7), bodyMat);
    chassis.position.y = 1.18;
    chassis.castShadow = true;
    tank.add(chassis);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.65, 0.15), glassMat);
    windshield.position.set(0, 1.45, 2.34);
    tank.add(windshield);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.36, 4.74), stripeMat);
    stripe.position.y = 1.02;
    tank.add(stripe);

    const topSign = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.55, 3.3),
      new THREE.MeshStandardMaterial({ map: this.createSignTexture('טנק המבצעים', '#1e3a8a', '#facc15') })
    );
    topSign.position.y = 2.22;
    tank.add(topSign);

    const wheels = [];
    const wheelGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.36, 18);
    wheelGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.38, 12);
    rimGeo.rotateZ(Math.PI / 2);
    [[-1.26, 0.46, 1.45], [1.26, 0.46, 1.45], [-1.26, 0.46, -1.45], [1.26, 0.46, -1.45]].forEach(pos => {
      const wGrp = new THREE.Group();
      wGrp.add(new THREE.Mesh(wheelGeo, wheelMat), new THREE.Mesh(rimGeo, rimMat));
      wGrp.position.set(...pos);
      tank.add(wGrp);
      wheels.push(wGrp);
    });
    tank.userData.wheels = wheels;
    return tank;
  },

  // ==================== רכב איחוד הצלה / אמבולנס חסד 3D ====================
  createRescueVehicle() {
    const grp = new THREE.Group();
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 });
    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7, roughness: 0.15 });
    const redBeaconMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.8 });
    const orangeBeaconMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.8 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.6, 4.6), whiteMat);
    body.position.y = 1.18;
    body.castShadow = true;
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.65, 0.12), glassMat);
    windshield.position.set(0, 1.48, -2.28);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.42, 4.64), orangeMat);
    stripe.position.y = 1.05;
    const cross1 = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.68, 0.24), orangeMat);
    cross1.position.set(0, 1.4, 0.4);
    const cross2 = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.24, 0.68), orangeMat);
    cross2.position.set(0, 1.4, 0.4);

    // גשר תאורה דו-צבעי מהבהב
    const beaconLeft = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.26, 0.42), redBeaconMat);
    beaconLeft.position.set(-0.45, 2.1, -0.9);
    const beaconRight = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.26, 0.42), orangeBeaconMat);
    beaconRight.position.set(0.45, 2.1, -0.9);

    // פנסי חזית מאירים
    const hlMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    [-0.78, 0.78].forEach(hx => {
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), hlMat);
      hl.position.set(hx, 0.85, -2.32);
      grp.add(hl);
    });

    grp.add(body, windshield, stripe, cross1, cross2, beaconLeft, beaconRight);
    grp.userData.siren = beaconLeft;
    grp.userData.siren2 = beaconRight;

    const wheels = [];
    const wheelGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.35, 18);
    wheelGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.37, 12);
    rimGeo.rotateZ(Math.PI / 2);
    [[-1.22, 0.45, 1.4], [1.22, 0.45, 1.4], [-1.22, 0.45, -1.4], [1.22, 0.45, -1.4]].forEach(pos => {
      const w = new THREE.Group();
      w.add(new THREE.Mesh(wheelGeo, new THREE.MeshStandardMaterial({ color: 0x0f172a })), new THREE.Mesh(rimGeo, new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8 })));
      w.position.set(...pos);
      grp.add(w);
      wheels.push(w);
    });
    grp.userData.wheels = wheels;
    return grp;
  },

  // ==================== ניידת השומרים / שמירה קהילתית 3D ====================
  createGuardVehicle() {
    const grp = new THREE.Group();
    const navyMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.3, metalness: 0.2 });
    const neonMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0x854d0e, emissiveIntensity: 0.4 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.55, roughness: 0.15 });
    const blueBeaconMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x2563eb, emissiveIntensity: 0.9 });
    const goldBeaconMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.9 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.02, 4.5), navyMat);
    chassis.position.y = 0.86;
    chassis.castShadow = true;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.8, 2.35), glassMat);
    cabin.position.set(0, 1.68, 0.15);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.14, 2.4), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    roof.position.set(0, 2.12, 0.15);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.26, 4.55), neonMat);
    stripe.position.y = 0.92;

    const beaconLeft = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.24, 0.38), blueBeaconMat);
    beaconLeft.position.set(-0.45, 2.3, 0.15);
    const beaconRight = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.24, 0.38), goldBeaconMat);
    beaconRight.position.set(0.45, 2.3, 0.15);

    // אלומת זרקור קדמית
    const beam = new THREE.Mesh(
      new THREE.ConeGeometry(1.4, 5.5, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.16, side: THREE.DoubleSide })
    );
    beam.rotation.x = Math.PI / 2;
    beam.position.set(0, 0.85, -4.9);

    grp.add(chassis, cabin, roof, stripe, beaconLeft, beaconRight, beam);
    grp.userData.siren = beaconLeft;
    grp.userData.siren2 = beaconRight;

    const wheels = [];
    const wheelGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.35, 18);
    wheelGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.37, 12);
    rimGeo.rotateZ(Math.PI / 2);
    [[-1.2, 0.45, 1.4], [1.2, 0.45, 1.4], [-1.2, 0.45, -1.4], [1.2, 0.45, -1.4]].forEach(pos => {
      const w = new THREE.Group();
      w.add(new THREE.Mesh(wheelGeo, new THREE.MeshStandardMaterial({ color: 0x0f172a })), new THREE.Mesh(rimGeo, new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.8 })));
      w.position.set(...pos);
      grp.add(w);
      wheels.push(w);
    });
    grp.userData.wheels = wheels;
    return grp;
  },

  // עגלת קניות תלת-ממדית לסופרמרקט
  createShoppingCart() {
    const cart = new THREE.Group();
    const metalMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.8, roughness: 0.2 });
    const handleMat = new THREE.MeshStandardMaterial({ color: 0xdc2626 });

    const basket = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.78, 1.52), metalMat);
    basket.position.set(0, 0.86, 0);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.18, 12), handleMat);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0, 1.35, -0.8);
    cart.add(basket, handle);

    const wheels = [];
    const wGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.08, 12);
    wGeo.rotateZ(Math.PI / 2);
    [[-0.45, 0.14, 0.55], [0.45, 0.14, 0.55], [-0.45, 0.14, -0.55], [0.45, 0.14, -0.55]].forEach(p => {
      const w = new THREE.Mesh(wGeo, new THREE.MeshStandardMaterial({ color: 0x0f172a }));
      w.position.set(...p);
      cart.add(w);
      wheels.push(w);
    });
    cart.userData.wheels = wheels;

    const itemsAnchor = new THREE.Group();
    itemsAnchor.position.set(0, 1.18, 0);
    cart.add(itemsAnchor);
    cart.userData.itemsAnchor = itemsAnchor;
    return cart;
  }
};
