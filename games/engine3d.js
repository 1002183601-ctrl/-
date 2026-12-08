// מנוע תלת-ממד אמיתי מבוסס Three.js (WebGL) - ללא אימוג'ים!
window.HY3D = {
  createRenderer(container) {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);
    window.addEventListener('resize', () => {
      renderer.setSize(container.clientWidth, container.clientHeight);
    });
    return renderer;
  },

  addLights(scene) {
    const hemi = new THREE.HemisphereLight(0xffffff, 0x334155, 0.85);
    scene.add(hemi);
    const dir = new THREE.DirectionalLight(0xfffbeb, 0.95);
    dir.position.set(18, 32, 22);
    dir.castShadow = true;
    dir.shadow.mapSize.width = 1024;
    dir.shadow.mapSize.height = 1024;
    scene.add(dir);
  },

  // בניין 770 תלת-ממדי אמיתי עם גג משולש, חלונות ודלת
  create770Building() {
    const grp = new THREE.Group();
    const brickMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.7 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.5 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.3, roughness: 0.2 });

    // גוף מרכזי
    const main = new THREE.Mesh(new THREE.BoxGeometry(7, 5, 4.5), brickMat);
    main.position.y = 2.5;
    main.castShadow = true;
    main.receiveShadow = true;
    grp.add(main);

    // גג משולש מרכזי
    const roofGeo = new THREE.ConeGeometry(4.2, 2.2, 4);
    const roof = new THREE.Mesh(roofGeo, trimMat);
    roof.position.y = 6.1;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    grp.add(roof);

    // אגפים צדדיים
    [-4.8, 4.8].forEach(x => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(2.6, 4.2, 4), brickMat);
      wing.position.set(x, 2.1, 0.2);
      wing.castShadow = true;
      grp.add(wing);
    });

    // חלונות
    for (let row = 0; row < 2; row++) {
      for (let col = -2; col <= 2; col++) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.0, 0.15), glassMat);
        win.position.set(col * 1.25, 1.8 + row * 1.8, 2.28);
        grp.add(win);
      }
    }
    return grp;
  },

  // דמות תלת-ממדית (גוף, ראש, כובע חב"די / כיפה, ידיים ורגליים נעות)
  createCharacter(options = {}) {
    const { isChabad = false, shirtColor = 0x1e293b, pantsColor = 0x0f172a } = options;
    const grp = new THREE.Group();

    const skinMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.6 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.7 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.8 });
    const hatMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.5 });

    // רגליים
    const legGeo = new THREE.BoxGeometry(0.32, 1.1, 0.32);
    const leftLeg = new THREE.Mesh(legGeo, pantsMat);
    leftLeg.position.set(-0.24, 0.55, 0);
    leftLeg.castShadow = true;
    const rightLeg = new THREE.Mesh(legGeo, pantsMat);
    rightLeg.position.set(0.24, 0.55, 0);
    rightLeg.castShadow = true;
    grp.add(leftLeg, rightLeg);

    // גוף (חליפה / חולצה)
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.3, 0.52), shirtMat);
    torso.position.y = 1.75;
    torso.castShadow = true;
    grp.add(torso);

    // ראש
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 20), skinMat);
    head.position.y = 2.85;
    head.castShadow = true;
    grp.add(head);

    if (isChabad) {
      // כובע חב"די תלת-ממדי
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.06, 24), hatMat);
      brim.position.y = 3.18;
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.42, 24), hatMat);
      crown.position.y = 3.4;
      grp.add(brim, crown);
    }

    // זרועות
    const armGeo = new THREE.BoxGeometry(0.26, 1.05, 0.26);
    const leftArm = new THREE.Mesh(armGeo, shirtMat);
    leftArm.position.set(-0.65, 1.78, 0);
    const rightArm = new THREE.Mesh(armGeo, shirtMat);
    rightArm.position.set(0.65, 1.78, 0);
    grp.add(leftArm, rightArm);

    grp.userData = { leftLeg, rightLeg, leftArm, rightArm };
    return grp;
  },

  // בית תפילין תלת-ממדי עם רצועות
  createTefillinBox() {
    const grp = new THREE.Group();
    const blackMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.3, metalness: 0.2 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.7, roughness: 0.2 });

    const base = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.22, 1.4), blackMat);
    const cube = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.95), blackMat);
    cube.position.y = 0.55;
    cube.castShadow = true;

    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.06), goldMat);
    shin.position.set(0, 0.55, 0.48);

    grp.add(base, cube, shin);
    return grp;
  },

  // טנק המבצעים תלת-ממדי
  createMitzvahTank() {
    const tank = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.5 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.4, roughness: 0.3 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.5, 4.6), bodyMat);
    chassis.position.y = 1.15;
    chassis.castShadow = true;
    tank.add(chassis);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.35, 4.64), stripeMat);
    stripe.position.y = 1.0;
    tank.add(stripe);

    const topSign = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.45, 3.2), goldMat);
    topSign.position.y = 2.12;
    tank.add(topSign);

    const wheelGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.35, 18);
    wheelGeo.rotateZ(Math.PI / 2);
    [[-1.25, 0.45, 1.4], [1.25, 0.45, 1.4], [-1.25, 0.45, -1.4], [1.25, 0.45, -1.4]].forEach(pos => {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(...pos);
      tank.add(w);
    });

    return tank;
  }
};
