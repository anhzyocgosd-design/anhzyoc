import * as THREE from 'three';
import type { AnimalKind } from './types';

export interface BirdRig {
  root: THREE.Group;
  wingL: THREE.Group;
  wingR: THREE.Group;
  setCoastalSeagull: (enabled: boolean) => void;
  dispose: () => void;
}

export interface CrossingAnimalRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  head: THREE.Group;
  tail: THREE.Group;
  wingL?: THREE.Group;
  wingR?: THREE.Group;
  legs: THREE.Group[];
  dispose: () => void;
}

export function buildBirdRig(variant: number): BirdRig {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const bodyColors = [0xf8fafc, 0x38bdf8, 0xfbbf24];
  const wingColors = [0xe2e8f0, 0x0284c7, 0x92400e];
  const baseBodyHex = bodyColors[variant % bodyColors.length];
  const baseWingHex = wingColors[variant % wingColors.length];

  const bodyMat = track(
    new THREE.MeshStandardMaterial({
      color: baseBodyHex,
      roughness: 0.72,
      flatShading: true,
    })
  );
  const wingMat = track(
    new THREE.MeshStandardMaterial({
      color: baseWingHex,
      roughness: 0.78,
      flatShading: true,
      side: THREE.DoubleSide,
    })
  );
  const beakMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      roughness: 0.45,
      flatShading: true,
    })
  );
  const eyeMat = track(new THREE.MeshBasicMaterial({ color: 0x0f172a }));

  // Streamlined body pointing along +Z forward in local bird space
  const body = new THREE.Mesh(track(new THREE.ConeGeometry(0.16, 0.72, 6)).rotateX(Math.PI / 2), bodyMat);
  const head = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.14, 0)), bodyMat);
  head.position.set(0, 0.06, 0.34);

  const beak = new THREE.Mesh(track(new THREE.ConeGeometry(0.06, 0.22, 5)).rotateX(Math.PI / 2), beakMat);
  beak.position.set(0, 0.04, 0.52);

  const eyeGeo = track(new THREE.BoxGeometry(0.04, 0.04, 0.04));
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.09, 0.1, 0.38);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.09, 0.1, 0.38);

  const tail = new THREE.Mesh(track(new THREE.BoxGeometry(0.26, 0.04, 0.32)), wingMat);
  tail.position.set(0, 0.04, -0.38);
  tail.rotation.x = 0.18;

  // Articulated flapping wings
  const wingL = new THREE.Group();
  wingL.position.set(-0.1, 0.05, 0.05);
  const wingGeo = track(new THREE.BoxGeometry(0.68, 0.04, 0.26));
  const wingLMesh = new THREE.Mesh(wingGeo, wingMat);
  wingLMesh.position.set(-0.34, 0, 0);
  wingL.add(wingLMesh);

  const wingR = new THREE.Group();
  wingR.position.set(0.1, 0.05, 0.05);
  const wingRMesh = new THREE.Mesh(wingGeo, wingMat);
  wingRMesh.position.set(0.34, 0, 0);
  wingR.add(wingRMesh);

  root.add(body, head, beak, eyeL, eyeR, tail, wingL, wingR);

  return {
    root,
    wingL,
    wingR,
    setCoastalSeagull: (enabled: boolean) => {
      bodyMat.color.setHex(enabled ? 0xffffff : baseBodyHex);
      wingMat.color.setHex(enabled ? 0x94a3b8 : baseWingHex);
      beakMat.color.setHex(enabled ? 0xfacc15 : 0xf97316);
    },
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

export function buildCrossingAnimalRig(
  species: AnimalKind,
  shadowTex?: THREE.Texture
): CrossingAnimalRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  const head = new THREE.Group();
  const tail = new THREE.Group();
  const legs: THREE.Group[] = [];
  let wingL: THREE.Group | undefined;
  let wingR: THREE.Group | undefined;

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Ground contact shadow disc (skipped when mounted on Tuk-Tuk)
  if (shadowTex) {
    const shadow = new THREE.Mesh(
      track(new THREE.CircleGeometry(0.7, 12)).rotateX(-Math.PI / 2),
      track(
        new THREE.MeshBasicMaterial({
          map: shadowTex,
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
        })
      )
    );
    shadow.position.y = 0.03;
    root.add(shadow);
  }
  root.add(bodyPivot);

  const eyeMat = track(new THREE.MeshBasicMaterial({ color: 0x0f172a }));
  const pinkMat = track(new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.72, flatShading: true }));
  const orangeBeakMat = track(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.42, flatShading: true }));
  const redCombMat = track(new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.45, flatShading: true }));

  const addEyes = (xOffset: number, y: number, z: number) => {
    const eGeo = track(new THREE.BoxGeometry(0.06, 0.06, 0.06));
    const eL = new THREE.Mesh(eGeo, eyeMat);
    eL.position.set(-xOffset, y, z);
    const eR = new THREE.Mesh(eGeo, eyeMat);
    eR.position.set(xOffset, y, z);
    head.add(eL, eR);
  };

  const makeLeg = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const m = new THREE.Mesh(geo, mat);
    m.position.y = -y * 0.48;
    m.castShadow = true;
    g.add(m);
    bodyPivot.add(g);
    legs.push(g);
    return g;
  };

  // Forward direction in local space is +Z
  if (species === 'rabbit') {
    const furMat = track(new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.85, flatShading: true }));
    const body = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.36, 0)), furMat);
    body.scale.set(0.92, 0.9, 1.3);
    body.position.set(0, 0.42, 0);
    body.castShadow = true;

    head.position.set(0, 0.66, 0.34);
    const cranium = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.24, 0)), furMat);
    const nose = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.06, 0.06)), pinkMat);
    nose.position.set(0, -0.02, 0.22);
    const earGeo = track(new THREE.BoxGeometry(0.1, 0.44, 0.08));
    const earInnerGeo = track(new THREE.BoxGeometry(0.06, 0.3, 0.04));
    for (const sx of [-0.1, 0.1]) {
      const ear = new THREE.Mesh(earGeo, furMat);
      ear.position.set(sx, 0.32, -0.04);
      ear.rotation.x = -0.18;
      ear.rotation.z = sx * -1.4;
      const inner = new THREE.Mesh(earInnerGeo, pinkMat);
      inner.position.set(sx, 0.31, 0.01);
      inner.rotation.x = -0.18;
      inner.rotation.z = sx * -1.4;
      head.add(ear, inner);
    }
    addEyes(0.13, 0.04, 0.16);
    head.add(cranium, nose);

    tail.position.set(0, 0.42, -0.46);
    tail.add(new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.14, 0)), furMat));

    const pawGeo = track(new THREE.BoxGeometry(0.12, 0.26, 0.14));
    makeLeg(pawGeo, furMat, -0.16, 0.24, 0.24);
    makeLeg(pawGeo, furMat, 0.16, 0.24, 0.24);
    makeLeg(pawGeo, furMat, -0.18, 0.26, -0.24);
    makeLeg(pawGeo, furMat, 0.18, 0.26, -0.24);
    bodyPivot.add(body, head, tail);
  } else if (species === 'cat') {
    const coatMat = track(new THREE.MeshStandardMaterial({ color: 0xfb923c, roughness: 0.78, flatShading: true }));
    const bellyMat = track(new THREE.MeshStandardMaterial({ color: 0xfff7ed, roughness: 0.85, flatShading: true }));
    const body = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.38, 0.84)), coatMat);
    body.position.set(0, 0.48, 0);
    body.castShadow = true;
    const chest = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.28, 0.22)), bellyMat);
    chest.position.set(0, 0.44, 0.38);

    head.position.set(0, 0.74, 0.42);
    const cranium = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.32, 0.34)), coatMat);
    const earGeo = track(new THREE.ConeGeometry(0.09, 0.18, 4));
    for (const sx of [-0.12, 0.12]) {
      const ear = new THREE.Mesh(earGeo, coatMat);
      ear.position.set(sx, 0.22, 0);
      head.add(ear);
    }
    const nose = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.06, 0.05)), pinkMat);
    nose.position.set(0, -0.02, 0.18);
    addEyes(0.1, 0.04, 0.17);
    head.add(cranium, nose);

    tail.position.set(0, 0.56, -0.4);
    const tailSeg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.045, 0.055, 0.58, 6)), coatMat);
    tailSeg.position.set(0, 0.26, -0.14);
    tailSeg.rotation.x = -0.55;
    tail.add(tailSeg);

    const legGeo = track(new THREE.BoxGeometry(0.1, 0.36, 0.1));
    makeLeg(legGeo, coatMat, -0.14, 0.34, 0.28);
    makeLeg(legGeo, coatMat, 0.14, 0.34, 0.28);
    makeLeg(legGeo, coatMat, -0.14, 0.34, -0.28);
    makeLeg(legGeo, coatMat, 0.14, 0.34, -0.28);
    bodyPivot.add(body, chest, head, tail);
  } else if (species === 'dog') {
    const furMat = track(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.78, flatShading: true }));
    const snoutMat = track(new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.82, flatShading: true }));
    const collarMat = track(new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.4 }));
    const body = new THREE.Mesh(track(new THREE.BoxGeometry(0.5, 0.44, 0.98)), furMat);
    body.position.set(0, 0.56, 0);
    body.castShadow = true;
    const collar = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.14, 0.16)), collarMat);
    collar.position.set(0, 0.68, 0.42);

    head.position.set(0, 0.84, 0.52);
    const cranium = new THREE.Mesh(track(new THREE.BoxGeometry(0.4, 0.36, 0.38)), furMat);
    const snout = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.18, 0.24)), snoutMat);
    snout.position.set(0, -0.05, 0.24);
    const nose = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 0.08, 0.06)), eyeMat);
    nose.position.set(0, 0.01, 0.36);
    const earGeo = track(new THREE.BoxGeometry(0.1, 0.24, 0.14));
    for (const sx of [-0.21, 0.21]) {
      const ear = new THREE.Mesh(earGeo, furMat);
      ear.position.set(sx, 0.06, -0.04);
      ear.rotation.z = sx * 0.6;
      head.add(ear);
    }
    addEyes(0.12, 0.07, 0.19);
    head.add(cranium, snout, nose);

    tail.position.set(0, 0.66, -0.48);
    const tailSeg = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 0.42, 0.1)), furMat);
    tailSeg.position.set(0, 0.2, -0.1);
    tailSeg.rotation.x = -0.5;
    tail.add(tailSeg);

    const legGeo = track(new THREE.BoxGeometry(0.13, 0.4, 0.13));
    makeLeg(legGeo, furMat, -0.17, 0.38, 0.34);
    makeLeg(legGeo, furMat, 0.17, 0.38, 0.34);
    makeLeg(legGeo, furMat, -0.17, 0.38, -0.34);
    makeLeg(legGeo, furMat, 0.17, 0.38, -0.34);
    bodyPivot.add(body, collar, head, tail);
  } else if (species === 'chicken') {
    const featherMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, flatShading: true }));
    const body = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.36, 0)), featherMat);
    body.scale.set(0.95, 0.92, 1.15);
    body.position.set(0, 0.48, 0);
    body.castShadow = true;

    head.position.set(0, 0.82, 0.26);
    const headMesh = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.26, 0.26)), featherMat);
    const comb = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.16, 0.2)), redCombMat);
    comb.position.set(0, 0.18, 0);
    const wattle = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.1, 0.08)), redCombMat);
    wattle.position.set(0, -0.12, 0.14);
    const beak = new THREE.Mesh(track(new THREE.ConeGeometry(0.07, 0.18, 4)).rotateX(Math.PI / 2), orangeBeakMat);
    beak.position.set(0, -0.02, 0.2);
    addEyes(0.12, 0.04, 0.08);
    head.add(headMesh, comb, wattle, beak);

    tail.position.set(0, 0.62, -0.36);
    const tailPlume = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.32, 0.22)), featherMat);
    tailPlume.rotation.x = 0.4;
    tail.add(tailPlume);

    wingL = new THREE.Group();
    wingL.position.set(-0.32, 0.52, 0);
    wingL.add(new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 0.24, 0.38)), featherMat));
    wingR = new THREE.Group();
    wingR.position.set(0.32, 0.52, 0);
    wingR.add(new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 0.24, 0.38)), featherMat));

    const legGeo = track(new THREE.BoxGeometry(0.07, 0.26, 0.09));
    makeLeg(legGeo, orangeBeakMat, -0.12, 0.24, 0);
    makeLeg(legGeo, orangeBeakMat, 0.12, 0.24, 0);
    bodyPivot.add(body, head, tail, wingL, wingR);
  } else if (species === 'duck') {
    const duckMat = track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72, flatShading: true }));
    const mallardHeadMat = track(new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.65, flatShading: true }));
    const body = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.36, 0)), duckMat);
    body.scale.set(0.95, 0.78, 1.32);
    body.position.set(0, 0.4, 0);
    body.castShadow = true;

    head.position.set(0, 0.74, 0.36);
    const neck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.14, 0.26, 7)), duckMat);
    neck.position.set(0, -0.12, -0.04);
    const cranium = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.17, 0)), mallardHeadMat);
    const bill = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.07, 0.24)), orangeBeakMat);
    bill.position.set(0, -0.03, 0.2);
    addEyes(0.11, 0.04, 0.1);
    head.add(neck, cranium, bill);

    tail.position.set(0, 0.46, -0.44);
    const tailTip = new THREE.Mesh(track(new THREE.ConeGeometry(0.14, 0.26, 5)).rotateX(-Math.PI / 2), duckMat);
    tail.add(tailTip);

    wingL = new THREE.Group();
    wingL.position.set(-0.32, 0.44, 0);
    wingL.add(new THREE.Mesh(track(new THREE.BoxGeometry(0.09, 0.2, 0.44)), duckMat));
    wingR = new THREE.Group();
    wingR.position.set(0.32, 0.44, 0);
    wingR.add(new THREE.Mesh(track(new THREE.BoxGeometry(0.09, 0.2, 0.44)), duckMat));

    const footGeo = track(new THREE.BoxGeometry(0.12, 0.22, 0.16));
    makeLeg(footGeo, orangeBeakMat, -0.13, 0.2, 0.04);
    makeLeg(footGeo, orangeBeakMat, 0.13, 0.2, 0.04);
    bodyPivot.add(body, head, tail, wingL, wingR);
  } else if (species === 'squirrel') {
    // Squirrel: russet-brown agile woodland body + huge curled bushy tail!
    const furMat = track(new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.78, flatShading: true }));
    const creamMat = track(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.85, flatShading: true }));
    const body = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.28, 0)), furMat);
    body.scale.set(0.85, 0.85, 1.35);
    body.position.set(0, 0.34, 0);
    body.castShadow = true;

    head.position.set(0, 0.52, 0.32);
    const cranium = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.18, 0)), furMat);
    const cheeks = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.12, 0.14)), creamMat);
    cheeks.position.set(0, -0.04, 0.08);
    const earGeo = track(new THREE.ConeGeometry(0.06, 0.14, 4));
    for (const sx of [-0.1, 0.1]) {
      const ear = new THREE.Mesh(earGeo, furMat);
      ear.position.set(sx, 0.18, -0.02);
      head.add(ear);
    }
    addEyes(0.1, 0.04, 0.13);
    head.add(cranium, cheeks);

    // Big signature bushy curled tail!
    tail.position.set(0, 0.38, -0.34);
    const tailBase = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.22, 0)), furMat);
    tailBase.scale.set(0.75, 1.45, 0.9);
    tailBase.position.set(0, 0.24, -0.14);
    tailBase.rotation.x = -0.35;
    const tailTip = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.2, 0)), furMat);
    tailTip.position.set(0, 0.56, -0.02);
    tail.add(tailBase, tailTip);

    const legGeo = track(new THREE.BoxGeometry(0.09, 0.22, 0.1));
    makeLeg(legGeo, furMat, -0.12, 0.2, 0.2);
    makeLeg(legGeo, furMat, 0.12, 0.2, 0.2);
    makeLeg(legGeo, furMat, -0.12, 0.2, -0.2);
    makeLeg(legGeo, furMat, 0.12, 0.2, -0.2);
    bodyPivot.add(body, head, tail);
  } else if (species === 'camel') {
    // Desert Dromedary Camel (Stage 2 rare obstacle)
    const coatMat = track(new THREE.MeshStandardMaterial({ color: 0xd9a45b, roughness: 0.84, flatShading: true }));
    const creamMat = track(new THREE.MeshStandardMaterial({ color: 0xf4ddb2, roughness: 0.86, flatShading: true }));
    const hoofMat = track(new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.85, flatShading: true }));

    const legGeo = track(new THREE.CylinderGeometry(0.12, 0.1, 1.35, 6));
    makeLeg(legGeo, coatMat, -0.36, 1.32, 0.58);
    makeLeg(legGeo, coatMat, 0.36, 1.32, 0.58);
    makeLeg(legGeo, coatMat, -0.36, 1.32, -0.58);
    makeLeg(legGeo, coatMat, 0.36, 1.32, -0.58);

    const body = new THREE.Mesh(track(new THREE.BoxGeometry(0.88, 0.72, 1.62)), coatMat);
    body.position.set(0, 1.56, 0);
    body.castShadow = true;

    const hump = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.56, 0)), coatMat);
    hump.scale.set(0.85, 1.12, 1.15);
    hump.position.set(0, 2.15, -0.05);
    hump.castShadow = true;

    head.position.set(0, 1.68, 0.76);
    const neckLower = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.28, 0.68, 7)), coatMat);
    neckLower.position.set(0, 0.08, 0.22);
    neckLower.rotation.x = 0.78;
    const neckUpper = new THREE.Mesh(track(new THREE.CylinderGeometry(0.15, 0.2, 0.72, 7)), coatMat);
    neckUpper.position.set(0, 0.52, 0.44);
    neckUpper.rotation.x = 0.08;
    const cranium = new THREE.Mesh(track(new THREE.BoxGeometry(0.34, 0.3, 0.58)), coatMat);
    cranium.position.set(0, 0.9, 0.62);
    const muzzle = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.22, 0.26)), creamMat);
    muzzle.position.set(0, 0.85, 0.95);
    const earGeo = track(new THREE.BoxGeometry(0.08, 0.14, 0.08));
    for (const sx of [-0.15, 0.15]) {
      const ear = new THREE.Mesh(earGeo, coatMat);
      ear.position.set(sx, 1.08, 0.42);
      head.add(ear);
    }
    addEyes(0.18, 0.95, 0.72);
    head.add(neckLower, neckUpper, cranium, muzzle);

    tail.position.set(0, 1.62, -0.84);
    const tailSeg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.04, 0.03, 0.62, 5)), coatMat);
    tailSeg.position.set(0, -0.28, -0.1);
    tailSeg.rotation.x = 0.3;
    const tuft = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.09, 0)), hoofMat);
    tuft.position.set(0, -0.56, -0.2);
    tail.add(tailSeg, tuft);

    bodyPivot.add(body, hump, head, tail);
  } else if (species === 'lion') {
    // Savanna Lion (Stage 3 rare obstacle)
    const coatMat = track(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.78, flatShading: true }));
    const maneMat = track(new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.88, flatShading: true }));
    const muzzleMat = track(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.85, flatShading: true }));
    const darkMat = track(new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.85, flatShading: true }));

    const legGeo = track(new THREE.BoxGeometry(0.22, 0.76, 0.22));
    makeLeg(legGeo, coatMat, -0.32, 0.74, 0.54);
    makeLeg(legGeo, coatMat, 0.32, 0.74, 0.54);
    makeLeg(legGeo, coatMat, -0.32, 0.74, -0.54);
    makeLeg(legGeo, coatMat, 0.32, 0.74, -0.54);

    const body = new THREE.Mesh(track(new THREE.BoxGeometry(0.84, 0.66, 1.48)), coatMat);
    body.position.set(0, 0.98, 0);
    body.castShadow = true;

    head.position.set(0, 1.24, 0.78);
    const mane = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.68, 0)), maneMat);
    mane.scale.set(1.04, 1.06, 0.85);
    mane.castShadow = true;
    const face = new THREE.Mesh(track(new THREE.BoxGeometry(0.5, 0.46, 0.5)), coatMat);
    face.position.set(0, 0, 0.24);
    const muzzle = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.2, 0.22)), muzzleMat);
    muzzle.position.set(0, -0.09, 0.48);
    const nose = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.08, 0.07)), darkMat);
    nose.position.set(0, -0.02, 0.59);
    const earGeo = track(new THREE.BoxGeometry(0.13, 0.14, 0.09));
    for (const sx of [-0.24, 0.24]) {
      const ear = new THREE.Mesh(earGeo, coatMat);
      ear.position.set(sx, 0.3, 0.14);
      head.add(ear);
    }
    addEyes(0.16, 0.07, 0.48);
    head.add(mane, face, muzzle, nose);

    tail.position.set(0, 1.06, -0.76);
    const tailSeg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.04, 0.04, 0.7, 5)), coatMat);
    tailSeg.position.set(0, -0.2, -0.25);
    tailSeg.rotation.x = 0.85;
    const tuft = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.11, 0)), maneMat);
    tuft.position.set(0, -0.4, -0.52);
    tail.add(tailSeg, tuft);

    bodyPivot.add(body, head, tail);
  } else if (species === 'giraffe') {
    // Tall Savanna Giraffe (Stage 3 rare obstacle)
    const coatMat = track(new THREE.MeshStandardMaterial({ color: 0xf4b942, roughness: 0.82, flatShading: true }));
    const spotMat = track(new THREE.MeshStandardMaterial({ color: 0x854d0e, roughness: 0.84, flatShading: true }));

    const legGeo = track(new THREE.CylinderGeometry(0.11, 0.09, 1.68, 6));
    makeLeg(legGeo, coatMat, -0.34, 1.62, 0.52);
    makeLeg(legGeo, coatMat, 0.34, 1.62, 0.52);
    makeLeg(legGeo, coatMat, -0.32, 1.62, -0.54);
    makeLeg(legGeo, coatMat, 0.32, 1.62, -0.54);

    const body = new THREE.Mesh(track(new THREE.BoxGeometry(0.86, 0.76, 1.48)), coatMat);
    body.position.set(0, 1.92, -0.04);
    body.rotation.x = -0.12;
    body.castShadow = true;

    const spotGeo = track(new THREE.BoxGeometry(0.24, 0.24, 0.28));
    for (const [sx, sy, sz] of [
      [-0.4, 2.02, 0.25],
      [0.4, 1.98, -0.2],
      [-0.4, 1.8, -0.36],
      [0.4, 1.86, 0.32],
    ]) {
      const sp = new THREE.Mesh(spotGeo, spotMat);
      sp.position.set(sx, sy, sz);
      bodyPivot.add(sp);
    }

    head.position.set(0, 2.22, 0.58);
    const neck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.32, 1.88, 7)), coatMat);
    neck.position.set(0, 0.9, 0.26);
    neck.rotation.x = 0.24;
    neck.castShadow = true;
    head.add(neck);
    for (const [ny, nz, sx] of [
      [0.52, 0.14, -0.18],
      [1.02, 0.28, 0.16],
      [1.48, 0.38, -0.14],
    ]) {
      const nSpot = new THREE.Mesh(track(new THREE.BoxGeometry(0.2, 0.22, 0.22)), spotMat);
      nSpot.position.set(sx, ny, nz);
      head.add(nSpot);
    }
    const cranium = new THREE.Mesh(track(new THREE.BoxGeometry(0.34, 0.34, 0.62)), coatMat);
    cranium.position.set(0, 1.84, 0.62);
    const hornGeo = track(new THREE.CylinderGeometry(0.035, 0.045, 0.24, 5));
    for (const sx of [-0.1, 0.1]) {
      const horn = new THREE.Mesh(hornGeo, spotMat);
      horn.position.set(sx, 2.08, 0.46);
      head.add(horn);
    }
    addEyes(0.18, 1.88, 0.68);
    head.add(cranium);

    tail.position.set(0, 1.82, -0.78);
    const tailSeg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.045, 0.03, 0.72, 5)), spotMat);
    tailSeg.position.set(0, -0.32, -0.08);
    tailSeg.rotation.x = 0.22;
    tail.add(tailSeg);

    bodyPivot.add(body, head, tail);
  } else if (species === 'elephant') {
    // Low-Poly African Elephant (collectible savanna wildlife)
    const skinMat = track(new THREE.MeshStandardMaterial({ color: 0x7c8594, roughness: 0.88, flatShading: true }));
    const earInnerMat = track(new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.88, flatShading: true }));
    const ivoryMat = track(new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.35, flatShading: true }));

    const legGeo = track(new THREE.CylinderGeometry(0.22, 0.25, 1.15, 7));
    makeLeg(legGeo, skinMat, -0.5, 1.12, 0.68);
    makeLeg(legGeo, skinMat, 0.5, 1.12, 0.68);
    makeLeg(legGeo, skinMat, -0.5, 1.12, -0.68);
    makeLeg(legGeo, skinMat, 0.5, 1.12, -0.68);

    const body = new THREE.Mesh(track(new THREE.DodecahedronGeometry(1.06, 0)), skinMat);
    body.scale.set(0.95, 0.92, 1.3);
    body.position.set(0, 1.46, 0);
    body.castShadow = true;

    head.position.set(0, 1.84, 1.04);
    const cranium = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.66, 0)), skinMat);
    cranium.castShadow = true;
    head.add(cranium);

    const earGeo = track(new THREE.BoxGeometry(0.11, 1.04, 0.82));
    wingL = new THREE.Group();
    wingL.position.set(-0.62, 0.08, -0.1);
    const eMeshL = new THREE.Mesh(earGeo, earInnerMat);
    eMeshL.position.set(-0.22, 0, -0.16);
    eMeshL.rotation.y = 0.42;
    wingL.add(eMeshL);

    wingR = new THREE.Group();
    wingR.position.set(0.62, 0.08, -0.1);
    const eMeshR = new THREE.Mesh(earGeo, earInnerMat);
    eMeshR.position.set(0.22, 0, -0.16);
    eMeshR.rotation.y = -0.42;
    wingR.add(eMeshR);
    head.add(wingL, wingR);

    const trunkUpper = new THREE.Mesh(track(new THREE.CylinderGeometry(0.19, 0.15, 0.82, 7)), skinMat);
    trunkUpper.position.set(0, -0.36, 0.6);
    trunkUpper.rotation.x = -0.42;
    const trunkLower = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.1, 0.72, 7)), skinMat);
    trunkLower.position.set(0, -0.92, 0.82);
    trunkLower.rotation.x = 0.25;
    head.add(trunkUpper, trunkLower);

    const tuskGeo = track(new THREE.ConeGeometry(0.075, 0.58, 6));
    for (const sx of [-0.26, 0.26]) {
      const tusk = new THREE.Mesh(tuskGeo, ivoryMat);
      tusk.position.set(sx, -0.32, 0.66);
      tusk.rotation.x = 1.15;
      tusk.rotation.z = sx * -0.35;
      head.add(tusk);
    }
    addEyes(0.42, 0.12, 0.44);

    tail.position.set(0, 1.56, -1.28);
    const tailSeg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.035, 0.72, 5)), skinMat);
    tailSeg.position.set(0, -0.32, -0.14);
    tailSeg.rotation.x = 0.35;
    tail.add(tailSeg);

    bodyPivot.add(body, head, tail);
  } else if (species === 'zebra') {
    // Low-Poly African Zebra (collectible savanna wildlife)
    const whiteCoatMat = track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.76, flatShading: true }));
    const stripeMat = track(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.82, flatShading: true }));

    const legGeo = track(new THREE.CylinderGeometry(0.1, 0.085, 0.96, 6));
    makeLeg(legGeo, whiteCoatMat, -0.32, 0.96, 0.56);
    makeLeg(legGeo, whiteCoatMat, 0.32, 0.96, 0.56);
    makeLeg(legGeo, whiteCoatMat, -0.32, 0.96, -0.56);
    makeLeg(legGeo, whiteCoatMat, 0.32, 0.96, -0.56);

    const body = new THREE.Mesh(track(new THREE.BoxGeometry(0.8, 0.7, 1.48)), whiteCoatMat);
    body.position.set(0, 1.2, 0);
    body.castShadow = true;
    bodyPivot.add(body);

    const stripeGeo = track(new THREE.BoxGeometry(0.84, 0.62, 0.12));
    for (const sz of [-0.5, -0.2, 0.1, 0.38]) {
      const st = new THREE.Mesh(stripeGeo, stripeMat);
      st.position.set(0, 1.22, sz);
      bodyPivot.add(st);
    }

    head.position.set(0, 1.42, 0.68);
    const neck = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.7, 0.42)), whiteCoatMat);
    neck.position.set(0, 0.3, 0.16);
    neck.rotation.x = 0.42;
    const mane = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.66, 0.14)), stripeMat);
    mane.position.set(0, 0.4, -0.02);
    mane.rotation.x = 0.42;
    const cranium = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.36, 0.68)), whiteCoatMat);
    cranium.position.set(0, 0.64, 0.44);
    const muzzle = new THREE.Mesh(track(new THREE.BoxGeometry(0.3, 0.26, 0.2)), stripeMat);
    muzzle.position.set(0, 0.6, 0.8);
    const earGeo = track(new THREE.ConeGeometry(0.07, 0.22, 4));
    for (const sx of [-0.12, 0.12]) {
      const ear = new THREE.Mesh(earGeo, whiteCoatMat);
      ear.position.set(sx, 0.88, 0.24);
      head.add(ear);
    }
    addEyes(0.18, 0.7, 0.5);
    head.add(neck, mane, cranium, muzzle);

    tail.position.set(0, 1.32, -0.76);
    const tailSeg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.045, 0.03, 0.66, 5)), stripeMat);
    tailSeg.position.set(0, -0.28, -0.12);
    tailSeg.rotation.x = 0.38;
    tail.add(tailSeg);

    bodyPivot.add(head, tail);
  } else if (species === 'tiger') {
    // Low-Poly Striped Tiger (collectible savanna wildlife)
    const coatMat = track(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.75, flatShading: true }));
    const stripeMat = track(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85, flatShading: true }));
    const whiteMat = track(new THREE.MeshStandardMaterial({ color: 0xfff7ed, roughness: 0.85, flatShading: true }));

    const legGeo = track(new THREE.BoxGeometry(0.2, 0.72, 0.2));
    makeLeg(legGeo, coatMat, -0.32, 0.72, 0.52);
    makeLeg(legGeo, coatMat, 0.32, 0.72, 0.52);
    makeLeg(legGeo, coatMat, -0.32, 0.72, -0.52);
    makeLeg(legGeo, coatMat, 0.32, 0.72, -0.52);

    const body = new THREE.Mesh(track(new THREE.BoxGeometry(0.8, 0.64, 1.48)), coatMat);
    body.position.set(0, 0.94, 0);
    body.castShadow = true;
    bodyPivot.add(body);

    const stripeGeo = track(new THREE.BoxGeometry(0.84, 0.54, 0.13));
    for (const sz of [-0.46, -0.18, 0.1, 0.4]) {
      const st = new THREE.Mesh(stripeGeo, stripeMat);
      st.position.set(0, 0.96, sz);
      bodyPivot.add(st);
    }

    head.position.set(0, 1.22, 0.8);
    const cranium = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.48, 0.52)), coatMat);
    cranium.castShadow = true;
    const cheeks = new THREE.Mesh(track(new THREE.BoxGeometry(0.64, 0.22, 0.22)), whiteMat);
    cheeks.position.set(0, -0.07, 0.12);
    const nose = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.09, 0.07)), stripeMat);
    nose.position.set(0, -0.02, 0.28);
    const earGeo = track(new THREE.BoxGeometry(0.13, 0.14, 0.09));
    for (const sx of [-0.22, 0.22]) {
      const ear = new THREE.Mesh(earGeo, coatMat);
      ear.position.set(sx, 0.29, 0);
      head.add(ear);
    }
    addEyes(0.16, 0.07, 0.27);
    head.add(cranium, cheeks, nose);

    tail.position.set(0, 1.0, -0.74);
    const tailSeg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.045, 0.035, 0.74, 5)), coatMat);
    tailSeg.position.set(0, -0.16, -0.28);
    tailSeg.rotation.x = 0.9;
    const tailTip = new THREE.Mesh(track(new THREE.CylinderGeometry(0.048, 0.038, 0.18, 5)), stripeMat);
    tailTip.position.set(0, -0.32, -0.54);
    tailTip.rotation.x = 0.9;
    tail.add(tailSeg, tailTip);

    bodyPivot.add(head, tail);
  } else if (species === 'gazelle') {
    // Graceful African Gazelle (collectible savanna wildlife)
    const tanMat = track(new THREE.MeshStandardMaterial({ color: 0xd99b52, roughness: 0.78, flatShading: true }));
    const whiteBellyMat = track(new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.82, flatShading: true }));
    const hornMat = track(new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.65, flatShading: true }));

    const legGeo = track(new THREE.CylinderGeometry(0.07, 0.05, 0.88, 6));
    makeLeg(legGeo, tanMat, -0.24, 0.88, 0.46);
    makeLeg(legGeo, tanMat, 0.24, 0.88, 0.46);
    makeLeg(legGeo, tanMat, -0.24, 0.88, -0.46);
    makeLeg(legGeo, tanMat, 0.24, 0.88, -0.46);

    const body = new THREE.Mesh(track(new THREE.BoxGeometry(0.58, 0.5, 1.2)), tanMat);
    body.position.set(0, 1.04, 0);
    body.castShadow = true;
    const belly = new THREE.Mesh(track(new THREE.BoxGeometry(0.6, 0.18, 1.0)), whiteBellyMat);
    belly.position.set(0, 0.88, 0);

    head.position.set(0, 1.24, 0.52);
    const neck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.13, 0.18, 0.62, 6)), tanMat);
    neck.position.set(0, 0.26, 0.12);
    neck.rotation.x = 0.28;
    const cranium = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.26, 0.5)), tanMat);
    cranium.position.set(0, 0.58, 0.3);
    const hornGeo = track(new THREE.CylinderGeometry(0.024, 0.036, 0.52, 5));
    for (const sx of [-0.08, 0.08]) {
      const horn = new THREE.Mesh(hornGeo, hornMat);
      horn.position.set(sx, 0.88, 0.1);
      horn.rotation.x = -0.35;
      head.add(horn);
    }
    addEyes(0.13, 0.62, 0.4);
    head.add(neck, cranium);

    tail.position.set(0, 1.12, -0.62);
    const tailSeg = new THREE.Mesh(track(new THREE.ConeGeometry(0.055, 0.24, 5)), hornMat);
    tailSeg.rotation.x = -2.4;
    tail.add(tailSeg);

    bodyPivot.add(body, belly, head, tail);
  } else if (species === 'penguin') {
    // Alpine Emperor Penguin (Stage 4 rare obstacle)
    const darkMat = track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.68, flatShading: true }));
    const bellyMat = track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.75, flatShading: true }));
    const yellowMat = track(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55, flatShading: true }));

    const torso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.36, 0.84, 8)), darkMat);
    torso.position.set(0, 0.54, 0);
    torso.castShadow = true;
    const belly = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.29, 0.72, 8)), bellyMat);
    belly.position.set(0, 0.5, 0.1);

    head.position.set(0, 1.04, 0.04);
    const cranium = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.26, 0)), darkMat);
    const neckPatch = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.14, 0.18)), yellowMat);
    neckPatch.position.set(0, -0.16, 0.14);
    const beak = new THREE.Mesh(track(new THREE.ConeGeometry(0.08, 0.24, 4)).rotateX(Math.PI / 2), orangeBeakMat);
    beak.position.set(0, -0.02, 0.28);
    addEyes(0.13, 0.04, 0.18);
    head.add(cranium, neckPatch, beak);

    wingL = new THREE.Group();
    wingL.position.set(-0.34, 0.74, 0);
    const flipperGeo = track(new THREE.BoxGeometry(0.08, 0.44, 0.2));
    const flL = new THREE.Mesh(flipperGeo, darkMat);
    flL.position.set(-0.04, -0.18, 0);
    flL.rotation.z = 0.22;
    wingL.add(flL);

    wingR = new THREE.Group();
    wingR.position.set(0.34, 0.74, 0);
    const flR = new THREE.Mesh(flipperGeo, darkMat);
    flR.position.set(0.04, -0.18, 0);
    flR.rotation.z = -0.22;
    wingR.add(flR);

    tail.position.set(0, 0.2, -0.32);
    tail.add(new THREE.Mesh(track(new THREE.BoxGeometry(0.2, 0.1, 0.22)), darkMat));

    const footGeo = track(new THREE.BoxGeometry(0.16, 0.12, 0.26));
    makeLeg(footGeo, orangeBeakMat, -0.16, 0.12, 0.08);
    makeLeg(footGeo, orangeBeakMat, 0.16, 0.12, 0.08);

    bodyPivot.add(torso, belly, head, tail, wingL, wingR);
  } else if (species === 'seal') {
    // Sea Lion / Seal (Stage 4 rare obstacle)
    const coatMat = track(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.56, flatShading: true }));
    const chestMat = track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.65, flatShading: true }));

    const body = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.4, 1.15, 8)), coatMat);
    body.rotation.x = Math.PI / 2 - 0.18;
    body.position.set(0, 0.36, 0);
    body.castShadow = true;

    const chest = new THREE.Mesh(track(new THREE.SphereGeometry(0.32, 8, 7)), chestMat);
    chest.scale.set(0.9, 1.1, 0.85);
    chest.position.set(0, 0.54, 0.36);

    head.position.set(0, 0.84, 0.54);
    const neck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.2, 0.28, 0.46, 7)), coatMat);
    neck.position.set(0, -0.16, -0.06);
    neck.rotation.x = 0.22;
    const cranium = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.23, 0)), coatMat);
    const snout = new THREE.Mesh(track(new THREE.BoxGeometry(0.2, 0.14, 0.22)), chestMat);
    snout.position.set(0, -0.05, 0.2);
    const nose = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.06, 0.06)), eyeMat);
    nose.position.set(0, -0.01, 0.31);
    addEyes(0.12, 0.05, 0.15);
    head.add(neck, cranium, snout, nose);

    wingL = new THREE.Group();
    wingL.position.set(-0.32, 0.2, 0.22);
    const flipGeo = track(new THREE.BoxGeometry(0.42, 0.07, 0.22));
    const fL = new THREE.Mesh(flipGeo, coatMat);
    fL.position.set(-0.18, -0.05, 0.04);
    wingL.add(fL);

    wingR = new THREE.Group();
    wingR.position.set(0.32, 0.2, 0.22);
    const fR = new THREE.Mesh(flipGeo, coatMat);
    fR.position.set(0.18, -0.05, 0.04);
    wingR.add(fR);

    tail.position.set(0, 0.18, -0.58);
    const flukeL = new THREE.Mesh(track(new THREE.BoxGeometry(0.2, 0.06, 0.34)), coatMat);
    flukeL.position.set(-0.1, 0, -0.14);
    flukeL.rotation.y = 0.3;
    const flukeR = new THREE.Mesh(track(new THREE.BoxGeometry(0.2, 0.06, 0.34)), coatMat);
    flukeR.position.set(0.1, 0, -0.14);
    flukeR.rotation.y = -0.3;
    tail.add(flukeL, flukeR);

    bodyPivot.add(body, chest, head, tail, wingL, wingR);
  } else if (species === 'crab') {
    // Coastal Beach Crab (Stage 6 Rainy Beach obstacle)
    const shellMat = track(new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.42, flatShading: true }));
    const clawMat = track(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45, flatShading: true }));
    const underMat = track(new THREE.MeshStandardMaterial({ color: 0xfca5a5, roughness: 0.65, flatShading: true }));

    const shell = new THREE.Mesh(track(new THREE.CylinderGeometry(0.42, 0.46, 0.26, 8)), shellMat);
    shell.scale.set(1.25, 0.85, 0.92);
    shell.position.set(0, 0.32, 0);
    shell.castShadow = true;

    const belly = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 0.12, 0.56)), underMat);
    belly.position.set(0, 0.22, 0);

    head.position.set(0, 0.46, 0.28);
    const stalkGeo = track(new THREE.CylinderGeometry(0.03, 0.03, 0.16, 5));
    for (const sx of [-0.14, 0.14]) {
      const stalk = new THREE.Mesh(stalkGeo, shellMat);
      stalk.position.set(sx, 0.06, 0.05);
      head.add(stalk);
    }
    addEyes(0.14, 0.14, 0.06);

    // Big raised pincer claws (wingL / wingR flap happily)
    wingL = new THREE.Group();
    wingL.position.set(-0.46, 0.38, 0.26);
    const armL = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.1, 0.18)), clawMat);
    armL.position.set(-0.1, 0.06, 0.12);
    const pincerL = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.18, 0)), clawMat);
    pincerL.scale.set(0.9, 0.75, 1.3);
    pincerL.position.set(-0.18, 0.14, 0.28);
    wingL.add(armL, pincerL);

    wingR = new THREE.Group();
    wingR.position.set(0.46, 0.38, 0.26);
    const armR = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.1, 0.18)), clawMat);
    armR.position.set(0.1, 0.06, 0.12);
    const pincerR = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.18, 0)), clawMat);
    pincerR.scale.set(0.9, 0.75, 1.3);
    pincerR.position.set(0.18, 0.14, 0.28);
    wingR.add(armR, pincerR);

    tail.position.set(0, 0.24, -0.38);

    const crabLegGeo = track(new THREE.BoxGeometry(0.28, 0.08, 0.08));
    for (const lz of [-0.2, 0, 0.2]) {
      const lLeg = makeLeg(crabLegGeo, shellMat, -0.48, 0.22, lz);
      lLeg.children[0].position.set(-0.12, -0.1, 0);
      lLeg.children[0].rotation.z = 0.55;
      const rLeg = makeLeg(crabLegGeo, shellMat, 0.48, 0.22, lz);
      rLeg.children[0].position.set(0.12, -0.1, 0);
      rLeg.children[0].rotation.z = -0.55;
    }

    bodyPivot.add(shell, belly, head, tail, wingL, wingR);
  } else if (species === 'turtle') {
    // Tropical Coastal Turtle (Stage 6 Sunny Beach obstacle)
    const shellMat = track(new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.48, flatShading: true }));
    const scuteMat = track(new THREE.MeshStandardMaterial({ color: 0xca8a04, roughness: 0.52, flatShading: true }));
    const skinMat = track(new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.65, flatShading: true }));
    const bellyMat = track(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.72, flatShading: true }));

    const dome = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.56, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.52)),
      shellMat
    );
    dome.scale.set(0.95, 0.85, 1.15);
    dome.position.set(0, 0.24, 0);
    dome.castShadow = true;

    const rim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.55, 0.58, 0.1, 10)), scuteMat);
    rim.scale.set(0.96, 1, 1.16);
    rim.position.set(0, 0.24, 0);

    const scuteTop = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.3, 0.08, 6)), scuteMat);
    scuteTop.position.set(0, 0.66, 0);

    const plastron = new THREE.Mesh(track(new THREE.BoxGeometry(0.76, 0.1, 0.94)), bellyMat);
    plastron.position.set(0, 0.18, 0);

    head.position.set(0, 0.34, 0.66);
    const neck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.14, 0.26, 7)).rotateX(Math.PI / 2), skinMat);
    neck.position.set(0, -0.02, -0.06);
    const cranium = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.17, 0)), skinMat);
    cranium.position.set(0, 0.04, 0.08);
    addEyes(0.1, 0.06, 0.17);
    head.add(neck, cranium);

    tail.position.set(0, 0.22, -0.62);
    const tTip = new THREE.Mesh(track(new THREE.ConeGeometry(0.06, 0.22, 5)).rotateX(-Math.PI / 2), skinMat);
    tail.add(tTip);

    const flipperGeo = track(new THREE.BoxGeometry(0.32, 0.08, 0.2));
    for (const [fx, fz, rot] of [
      [-0.48, 0.28, 0.35],
      [0.48, 0.28, -0.35],
      [-0.44, -0.32, -0.3],
      [0.44, -0.32, 0.3],
    ] as Array<[number, number, number]>) {
      const fLeg = makeLeg(flipperGeo, skinMat, fx, 0.18, fz);
      fLeg.children[0].position.set(fx < 0 ? -0.1 : 0.1, -0.08, 0.04);
      fLeg.children[0].rotation.y = rot;
    }

    bodyPivot.add(dome, rim, scuteTop, plastron, head, tail);
  } else if (species === 'reindeer') {
    // Festive Red-Nosed Reindeer (Stage 7 Christmas obstacle)
    const coatMat = track(new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.78, flatShading: true }));
    const chestMat = track(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.85, flatShading: true }));
    const antlerMat = track(new THREE.MeshStandardMaterial({ color: 0xd6b88d, roughness: 0.72, flatShading: true }));
    const collarMat = track(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45, flatShading: true }));
    const bellMat = track(new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.4, metalness: 0.75, roughness: 0.22 }));
    const rudolphNoseMat = track(new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.2, roughness: 0.25 }));
    const darkHoofMat = track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, flatShading: true }));

    const legGeo = track(new THREE.CylinderGeometry(0.085, 0.065, 0.92, 6));
    for (const [lx, lz] of [
      [-0.28, 0.54],
      [0.28, 0.54],
      [-0.28, -0.54],
      [0.28, -0.54],
    ]) {
      const leg = makeLeg(legGeo, coatMat, lx, 0.92, lz);
      const hoof = new THREE.Mesh(track(new THREE.CylinderGeometry(0.072, 0.08, 0.12, 6)), darkHoofMat);
      hoof.position.set(0, -0.86, 0);
      leg.add(hoof);
    }

    const body = new THREE.Mesh(track(new THREE.BoxGeometry(0.78, 0.64, 1.48)), coatMat);
    body.position.set(0, 1.18, 0);
    body.castShadow = true;
    const chestFluff = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.38, 0)), chestMat);
    chestFluff.position.set(0, 1.24, 0.68);
    const collar = new THREE.Mesh(track(new THREE.TorusGeometry(0.26, 0.06, 6, 12)).rotateX(Math.PI / 2 - 0.3), collarMat);
    collar.position.set(0, 1.42, 0.64);
    const bell = new THREE.Mesh(track(new THREE.SphereGeometry(0.09, 8, 6)), bellMat);
    bell.position.set(0, 1.32, 0.9);

    head.position.set(0, 1.56, 0.74);
    const neck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.25, 0.56, 7)), coatMat);
    neck.position.set(0, 0.14, -0.02);
    neck.rotation.x = 0.22;
    const cranium = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.36, 0.58)), coatMat);
    cranium.position.set(0, 0.44, 0.18);
    cranium.castShadow = true;
    const rudolphNose = new THREE.Mesh(track(new THREE.SphereGeometry(0.1, 8, 6)), rudolphNoseMat);
    rudolphNose.position.set(0, 0.42, 0.52);

    // Branching Antlers!
    for (const sx of [-1, 1]) {
      const mainStem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.042, 0.68, 5)), antlerMat);
      mainStem.position.set(sx * 0.18, 0.88, 0.08);
      mainStem.rotation.set(-0.22, 0, -sx * 0.36);
      const tineA = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.028, 0.34, 5)), antlerMat);
      tineA.position.set(sx * 0.28, 0.98, 0.22);
      tineA.rotation.set(0.55, 0, -sx * 0.2);
      const tineB = new THREE.Mesh(track(new THREE.CylinderGeometry(0.02, 0.025, 0.28, 5)), antlerMat);
      tineB.position.set(sx * 0.34, 1.12, 0.04);
      tineB.rotation.set(-0.15, 0, -sx * 0.7);
      head.add(mainStem, tineA, tineB);
    }
    addEyes(0.19, 0.5, 0.26);
    head.add(neck, cranium, rudolphNose);

    tail.position.set(0, 1.36, -0.76);
    tail.add(new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.13, 0)), chestMat));

    bodyPivot.add(body, chestFluff, collar, bell, head, tail);
  } else if (species === 'snowman') {
    // Cheerful Winter Snowman (Stage 7 Christmas obstacle)
    const snowMat = track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72, flatShading: true }));
    const scarfRedMat = track(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.65, flatShading: true }));
    const carrotMat = track(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5, flatShading: true }));
    const hatBlackMat = track(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6, flatShading: true }));
    const twigMat = track(new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9, flatShading: true }));

    const baseBall = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.64, 1)), snowMat);
    baseBall.scale.set(1.06, 0.88, 1.06);
    baseBall.position.set(0, 0.52, 0);
    baseBall.castShadow = true;

    const midBall = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.46, 1)), snowMat);
    midBall.position.set(0, 1.24, 0);
    midBall.castShadow = true;

    const buttonGeo = track(new THREE.SphereGeometry(0.055, 6, 6));
    for (const by of [1.14, 1.32]) {
      const btn = new THREE.Mesh(buttonGeo, hatBlackMat);
      btn.position.set(0, by, 0.44);
      bodyPivot.add(btn);
    }

    const scarfRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.32, 0.085, 6, 12)).rotateX(Math.PI / 2), scarfRedMat);
    scarfRing.position.set(0, 1.58, 0);
    const scarfTail = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.48, 0.08)), scarfRedMat);
    scarfTail.position.set(0.2, 1.34, 0.34);
    scarfTail.rotation.z = -0.18;

    head.position.set(0, 1.88, 0);
    const headBall = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.34, 1)), snowMat);
    headBall.castShadow = true;
    const carrot = new THREE.Mesh(track(new THREE.ConeGeometry(0.065, 0.36, 7)).rotateX(Math.PI / 2), carrotMat);
    carrot.position.set(0, 0.0, 0.42);
    addEyes(0.13, 0.1, 0.28);

    // Classic Black Top Hat with Red Ribbon
    const brim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.38, 0.38, 0.05, 12)), hatBlackMat);
    brim.position.set(0, 0.28, 0);
    const ribbon = new THREE.Mesh(track(new THREE.CylinderGeometry(0.245, 0.245, 0.09, 12)), scarfRedMat);
    ribbon.position.set(0, 0.34, 0);
    const crown = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.24, 0.36, 12)), hatBlackMat);
    crown.position.set(0, 0.52, 0);
    head.add(headBall, carrot, brim, ribbon, crown);

    // Twig arms (wingL / wingR)
    const twigGeo = track(new THREE.CylinderGeometry(0.032, 0.045, 0.62, 5));
    wingL = new THREE.Group();
    wingL.position.set(-0.42, 1.32, 0);
    const twL = new THREE.Mesh(twigGeo, twigMat);
    twL.position.set(-0.24, 0.08, 0);
    twL.rotation.z = 1.15;
    wingL.add(twL);

    wingR = new THREE.Group();
    wingR.position.set(0.42, 1.32, 0);
    const twR = new THREE.Mesh(twigGeo, twigMat);
    twR.position.set(0.24, 0.08, 0);
    twR.rotation.z = -1.15;
    wingR.add(twR);

    tail.position.set(0, 0.5, -0.5);
    bodyPivot.add(baseBall, midBall, scarfRing, scarfTail, head, tail, wingL, wingR);
  } else if (species === 'ninja') {
    // Dashing Shinobi Ninja (Stage 8 Japanese Sakura obstacle)
    const giMat = track(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.72, flatShading: true }));
    const clothTrimMat = track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78, flatShading: true }));
    const sashRedMat = track(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55, flatShading: true }));
    const skinMat = track(new THREE.MeshStandardMaterial({ color: 0xf5cba7, roughness: 0.76, flatShading: true }));
    const bladeMat = track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.75, roughness: 0.25 }));

    const legGeo = track(new THREE.BoxGeometry(0.18, 0.68, 0.2));
    makeLeg(legGeo, giMat, -0.14, 0.68, 0);
    makeLeg(legGeo, giMat, 0.14, 0.68, 0);

    const torso = new THREE.Mesh(track(new THREE.BoxGeometry(0.5, 0.62, 0.28)), giMat);
    torso.position.set(0, 1.0, 0);
    torso.castShadow = true;
    const sash = new THREE.Mesh(track(new THREE.BoxGeometry(0.52, 0.14, 0.3)), sashRedMat);
    sash.position.set(0, 0.78, 0);

    // Katana scabbard angled across back
    const scabbard = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.96, 0.08)), clothTrimMat);
    scabbard.position.set(-0.04, 1.18, -0.19);
    scabbard.rotation.z = -0.58;
    const hilt = new THREE.Mesh(track(new THREE.BoxGeometry(0.09, 0.24, 0.09)), bladeMat);
    hilt.position.set(-0.34, 1.62, -0.19);
    hilt.rotation.z = -0.58;

    head.position.set(0, 1.5, 0);
    const hood = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.36, 0.36)), giMat);
    hood.castShadow = true;
    const eyeSlit = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.1, 0.04)), skinMat);
    eyeSlit.position.set(0, 0.04, 0.17);
    const headband = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.09, 0.38)), sashRedMat);
    headband.position.set(0, 0.14, 0);
    const bandTail = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 0.07, 0.42)), sashRedMat);
    bandTail.position.set(0.06, 0.11, -0.34);
    bandTail.rotation.x = 0.22;
    addEyes(0.08, 0.04, 0.19);
    head.add(hood, eyeSlit, headband, bandTail);

    const armGeo = track(new THREE.BoxGeometry(0.14, 0.5, 0.16));
    wingL = new THREE.Group();
    wingL.position.set(-0.33, 1.24, 0);
    const armL = new THREE.Mesh(armGeo, clothTrimMat);
    armL.position.set(0, -0.22, 0);
    wingL.add(armL);

    wingR = new THREE.Group();
    wingR.position.set(0.33, 1.24, 0);
    const armR = new THREE.Mesh(armGeo, clothTrimMat);
    armR.position.set(0, -0.22, 0);
    wingR.add(armR);

    tail.position.set(0, 0.9, -0.15);
    bodyPivot.add(torso, sash, scabbard, hilt, head, tail, wingL, wingR);
  } else {
    // 5 Distinct Village Pedestrians (person1..person5) — Stage 5 rare obstacle
    const styles: Record<string, { shirt: number; pants: number; hair: number; acc: number; hat: 'sunhat' | 'none' | 'cap' | 'tote' | 'beanie' }> = {
      person1: { shirt: 0x38bdf8, pants: 0xd6b88d, hair: 0x451a03, acc: 0xfbbf24, hat: 'sunhat' },
      person2: { shirt: 0xf8fafc, pants: 0x1e293b, hair: 0x111827, acc: 0x78350f, hat: 'none' },
      person3: { shirt: 0xf97316, pants: 0x334155, hair: 0x292524, acc: 0xef4444, hat: 'cap' },
      person4: { shirt: 0x10b981, pants: 0xfef3c7, hair: 0xd97706, acc: 0xfacc15, hat: 'tote' },
      person5: { shirt: 0x14b8a6, pants: 0x1d4ed8, hair: 0x3f2e21, acc: 0xeab308, hat: 'beanie' },
    };
    const cfg = styles[species] ?? styles.person1;
    const skinMat = track(new THREE.MeshStandardMaterial({ color: 0xf5cba7, roughness: 0.76, flatShading: true }));
    const shirtMat = track(new THREE.MeshStandardMaterial({ color: cfg.shirt, roughness: 0.72, flatShading: true }));
    const pantsMat = track(new THREE.MeshStandardMaterial({ color: cfg.pants, roughness: 0.8, flatShading: true }));
    const hairMat = track(new THREE.MeshStandardMaterial({ color: cfg.hair, roughness: 0.85, flatShading: true }));
    const accMat = track(new THREE.MeshStandardMaterial({ color: cfg.acc, roughness: 0.65, flatShading: true }));
    const shoeMat = track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8, flatShading: true }));

    // Two walking legs (height ~0.72)
    const legGeo = track(new THREE.BoxGeometry(0.18, 0.72, 0.2));
    const lLeg = makeLeg(legGeo, pantsMat, -0.13, 0.72, 0);
    const rLeg = makeLeg(legGeo, pantsMat, 0.13, 0.72, 0);
    const shoeGeo = track(new THREE.BoxGeometry(0.19, 0.1, 0.26));
    const shoeL = new THREE.Mesh(shoeGeo, shoeMat);
    shoeL.position.set(0, -0.66, 0.04);
    lLeg.add(shoeL);
    const shoeR = new THREE.Mesh(shoeGeo, shoeMat);
    shoeR.position.set(0, -0.66, 0.04);
    rLeg.add(shoeR);

    // Torso
    const torso = new THREE.Mesh(track(new THREE.BoxGeometry(0.48, 0.62, 0.28)), shirtMat);
    torso.position.set(0, 1.04, 0);
    torso.castShadow = true;

    // Head + hair + accessories
    head.position.set(0, 1.54, 0);
    const cranium = new THREE.Mesh(track(new THREE.BoxGeometry(0.34, 0.34, 0.34)), skinMat);
    cranium.castShadow = true;
    const hairCap = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.14, 0.36)), hairMat);
    hairCap.position.set(0, 0.14, -0.02);
    addEyes(0.08, 0.02, 0.175);
    head.add(cranium, hairCap);

    if (cfg.hat === 'sunhat') {
      const brim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.34, 0.34, 0.04, 10)), accMat);
      brim.position.set(0, 0.2, 0);
      const crown = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.2, 0.14, 10)), accMat);
      crown.position.set(0, 0.28, 0);
      head.add(brim, crown);
      const backpack = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.42, 0.18)), accMat);
      backpack.position.set(0, 1.06, -0.22);
      bodyPivot.add(backpack);
    } else if (cfg.hat === 'cap') {
      const crown = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.12, 0.36)), accMat);
      crown.position.set(0, 0.18, 0);
      const visor = new THREE.Mesh(track(new THREE.BoxGeometry(0.34, 0.04, 0.18)), accMat);
      visor.position.set(0, 0.14, 0.22);
      head.add(crown, visor);
    } else if (cfg.hat === 'beanie') {
      const beanie = new THREE.Mesh(track(new THREE.SphereGeometry(0.21, 8, 6)), accMat);
      beanie.scale.set(1.0, 0.85, 1.0);
      beanie.position.set(0, 0.18, 0);
      head.add(beanie);
    }

    // Swinging Arms (wingL / wingR)
    const armGeo = track(new THREE.BoxGeometry(0.14, 0.52, 0.16));
    wingL = new THREE.Group();
    wingL.position.set(-0.32, 1.28, 0);
    const armLMesh = new THREE.Mesh(armGeo, shirtMat);
    armLMesh.position.set(0, -0.22, 0);
    wingL.add(armLMesh);

    wingR = new THREE.Group();
    wingR.position.set(0.32, 1.28, 0);
    const armRMesh = new THREE.Mesh(armGeo, shirtMat);
    armRMesh.position.set(0, -0.22, 0);
    wingR.add(armRMesh);

    if (cfg.hat === 'none') {
      // Briefcase in right hand
      const briefcase = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.26, 0.36)), accMat);
      briefcase.position.set(0.06, -0.56, 0.02);
      wingR.add(briefcase);
    } else if (cfg.hat === 'tote') {
      // Shopping tote in left hand
      const tote = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.32, 0.3)), accMat);
      tote.position.set(-0.06, -0.54, 0.02);
      wingL.add(tote);
    }

    tail.position.set(0, 0.9, -0.15);
    bodyPivot.add(torso, head, tail, wingL, wingR);
  }

  return {
    root,
    bodyPivot,
    head,
    tail,
    wingL,
    wingR,
    legs,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

export interface MarineAnimalRig {
  root: THREE.Group;
  kind: 'dolphin' | 'shark';
  tail: THREE.Group;
  dispose: () => void;
}

export function buildMarineAnimalRig(kind: 'dolphin' | 'shark'): MarineAnimalRig {
  const root = new THREE.Group();
  const tail = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  if (kind === 'dolphin') {
    // Sleek glossy wet dolphin skin with smooth per-vertex oceanic countershading
    const skinMat = track(
      new THREE.MeshPhysicalMaterial({
        vertexColors: true,
        roughness: 0.12,
        metalness: 0.04,
        clearcoat: 0.96,
        clearcoatRoughness: 0.06,
      })
    );
    const finMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0x1d6ea8,
        roughness: 0.14,
        metalness: 0.04,
        clearcoat: 0.92,
        clearcoatRoughness: 0.08,
      })
    );
    const eyeWhiteMat = track(new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
    const eyeDarkMat = track(new THREE.MeshBasicMaterial({ color: 0x09131f }));

    // Helper: smooth countershaded vertex color by vertical angle
    const backCol = new THREE.Color(0x165f99);
    const flankCol = new THREE.Color(0x3a9ad9);
    const bellyCol = new THREE.Color(0xf0f8ff);
    const tmpCol = new THREE.Color();

    const buildLoftedGeo = (
      rings: Array<{ z: number; cy: number; rx: number; ry: number }>,
      radialSegs: number,
      capFront = true
    ): THREE.BufferGeometry => {
      const positions: number[] = [];
      const colors: number[] = [];
      const indices: number[] = [];
      const ringStride = radialSegs + 1;

      for (let r = 0; r < rings.length; r++) {
        const ring = rings[r];
        for (let s = 0; s <= radialSegs; s++) {
          const theta = (s / radialSegs) * Math.PI * 2;
          const cosT = Math.cos(theta);
          const sinT = Math.sin(theta);
          const x = cosT * ring.rx;
          const y = ring.cy + sinT * ring.ry;
          positions.push(x, y, ring.z);

          // Countershading: sinT > 0 is dorsal back, sinT < 0 is white belly
          if (sinT >= 0.08) {
            const k = Math.min(1, (sinT - 0.08) / 0.72);
            tmpCol.copy(flankCol).lerp(backCol, k);
          } else if (sinT <= -0.18) {
            const k = Math.min(1, (-sinT - 0.18) / 0.45);
            tmpCol.copy(flankCol).lerp(bellyCol, k);
          } else {
            tmpCol.copy(flankCol);
          }
          colors.push(tmpCol.r, tmpCol.g, tmpCol.b);
        }
      }

      for (let r = 0; r < rings.length - 1; r++) {
        for (let s = 0; s < radialSegs; s++) {
          const a = r * ringStride + s;
          const b = a + 1;
          const c = a + ringStride;
          const d = c + 1;
          indices.push(a, c, b, b, c, d);
        }
      }

      if (capFront) {
        const tipIdx = positions.length / 3;
        const first = rings[0];
        positions.push(0, first.cy, first.z + 0.04);
        colors.push(flankCol.r, flankCol.g, flankCol.b);
        for (let s = 0; s < radialSegs; s++) {
          indices.push(tipIdx, 0 + s + 1, 0 + s);
        }
      }

      const geo = track(new THREE.BufferGeometry());
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    };

    // Anatomical bottlenose dolphin fuselage (+Z rostrum/beak -> melon -> torso -> tapered peduncle)
    const bodyRings = [
      { z: 1.56, cy: -0.095, rx: 0.032, ry: 0.024 },
      { z: 1.46, cy: -0.095, rx: 0.072, ry: 0.052 },
      { z: 1.30, cy: -0.090, rx: 0.115, ry: 0.078 },
      { z: 1.15, cy: -0.065, rx: 0.155, ry: 0.115 },
      { z: 1.00, cy: -0.015, rx: 0.245, ry: 0.235 }, // Bulbous melon forehead rise
      { z: 0.80, cy: 0.018, rx: 0.315, ry: 0.320 },
      { z: 0.52, cy: 0.030, rx: 0.355, ry: 0.385 },
      { z: 0.18, cy: 0.035, rx: 0.365, ry: 0.405 }, // Peak dorsal girth
      { z: -0.18, cy: 0.025, rx: 0.325, ry: 0.360 },
      { z: -0.52, cy: 0.015, rx: 0.235, ry: 0.265 },
      { z: -0.92, cy: 0.008, rx: 0.135, ry: 0.165 },
    ];
    const bodyMesh = new THREE.Mesh(buildLoftedGeo(bodyRings, 18, true), skinMat);
    bodyMesh.castShadow = true;

    // Falcate (sickle-curved) dorsal fin
    const dorsalShape = new THREE.Shape();
    dorsalShape.moveTo(0.28, 0);
    dorsalShape.quadraticCurveTo(0.06, 0.34, -0.26, 0.56);
    dorsalShape.quadraticCurveTo(-0.14, 0.25, -0.22, 0);
    dorsalShape.closePath();
    const dorsalGeo = track(
      new THREE.ExtrudeGeometry(dorsalShape, {
        depth: 0.055,
        bevelEnabled: true,
        bevelThickness: 0.022,
        bevelSize: 0.018,
        bevelSegments: 2,
        curveSegments: 12,
      })
    );
    dorsalGeo.translate(0, 0, -0.0275);
    dorsalGeo.rotateY(-Math.PI / 2);
    const dorsalMesh = new THREE.Mesh(dorsalGeo, finMat);
    dorsalMesh.position.set(0, 0.35, -0.06);
    dorsalMesh.castShadow = true;

    // Swept curved pectoral flippers (left & right)
    const flipperShape = new THREE.Shape();
    flipperShape.moveTo(0, 0.11);
    flipperShape.quadraticCurveTo(0.32, 0.06, 0.58, -0.26);
    flipperShape.quadraticCurveTo(0.36, -0.22, 0.10, -0.11);
    flipperShape.closePath();
    const flipperGeo = track(
      new THREE.ExtrudeGeometry(flipperShape, {
        depth: 0.036,
        bevelEnabled: true,
        bevelThickness: 0.014,
        bevelSize: 0.012,
        bevelSegments: 2,
        curveSegments: 10,
      })
    );
    flipperGeo.translate(0, 0, -0.018);
    flipperGeo.rotateX(Math.PI / 2);

    const finR = new THREE.Mesh(flipperGeo, finMat);
    finR.position.set(0.28, -0.17, 0.32);
    finR.rotation.set(0.18, -0.28, -0.42);
    const finL = new THREE.Mesh(flipperGeo, finMat);
    finL.scale.x = -1;
    finL.position.set(-0.28, -0.17, 0.32);
    finL.rotation.set(0.18, 0.28, 0.42);

    // Glossy eyes above the rostrum crease
    const eyeGeo = track(new THREE.SphereGeometry(0.044, 10, 8));
    const pupilGeo = track(new THREE.SphereGeometry(0.032, 8, 6));
    for (const sx of [-1, 1]) {
      const eyeRing = new THREE.Mesh(eyeGeo, eyeWhiteMat);
      eyeRing.scale.set(0.65, 1, 1);
      eyeRing.position.set(sx * 0.225, -0.01, 0.96);
      const pupil = new THREE.Mesh(pupilGeo, eyeDarkMat);
      pupil.position.set(sx * 0.242, -0.01, 0.965);
      root.add(eyeRing, pupil);
    }

    // Articulated tail peduncle + horizontal crescent notched tail flukes (flaps vertically via rotation.x)
    tail.position.set(0, 0.008, -0.90);
    const tailRings = [
      { z: 0.0, cy: 0, rx: 0.135, ry: 0.165 },
      { z: -0.28, cy: 0, rx: 0.09, ry: 0.12 },
      { z: -0.56, cy: 0, rx: 0.055, ry: 0.068 },
    ];
    const tailStem = new THREE.Mesh(buildLoftedGeo(tailRings, 14, false), skinMat);

    const flukeShape = new THREE.Shape();
    flukeShape.moveTo(0, 0.12);
    flukeShape.quadraticCurveTo(0.26, 0.08, 0.56, -0.18);
    flukeShape.quadraticCurveTo(0.32, -0.16, 0.05, -0.07);
    flukeShape.lineTo(0, -0.01);
    flukeShape.lineTo(-0.05, -0.07);
    flukeShape.quadraticCurveTo(-0.32, -0.16, -0.56, -0.18);
    flukeShape.quadraticCurveTo(-0.26, 0.08, 0, 0.12);
    flukeShape.closePath();
    const flukeGeo = track(
      new THREE.ExtrudeGeometry(flukeShape, {
        depth: 0.034,
        bevelEnabled: true,
        bevelThickness: 0.012,
        bevelSize: 0.01,
        bevelSegments: 2,
        curveSegments: 10,
      })
    );
    flukeGeo.translate(0, 0, -0.017);
    flukeGeo.rotateX(Math.PI / 2);
    const flukeMesh = new THREE.Mesh(flukeGeo, finMat);
    flukeMesh.position.set(0, 0, -0.56);
    tail.add(tailStem, flukeMesh);

    root.add(bodyMesh, dorsalMesh, finL, finR, tail);
  } else {
    const sharkMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0x475569,
        roughness: 0.34,
        clearcoat: 0.45,
        flatShading: true,
      })
    );
    const bellyMat = track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5, flatShading: true }));
    const eyeMat = track(new THREE.MeshBasicMaterial({ color: 0x0f172a }));

    const body = new THREE.Mesh(track(new THREE.SphereGeometry(0.54, 10, 8)), sharkMat);
    body.scale.set(0.88, 0.92, 2.75);
    body.castShadow = true;

    const belly = new THREE.Mesh(track(new THREE.SphereGeometry(0.48, 8, 7)), bellyMat);
    belly.scale.set(0.8, 0.6, 2.45);
    belly.position.set(0, -0.2, 0.05);

    const snout = new THREE.Mesh(track(new THREE.ConeGeometry(0.32, 0.72, 7)).rotateX(Math.PI / 2), sharkMat);
    snout.position.set(0, 0.02, 1.45);

    // Tall unmistakable shark dorsal fin
    const dorsal = new THREE.Mesh(track(new THREE.ConeGeometry(0.28, 0.92, 4)), sharkMat);
    dorsal.scale.set(0.26, 1.0, 1.25);
    dorsal.position.set(0, 0.72, 0.05);
    dorsal.rotation.x = -0.35;

    const finGeo = track(new THREE.BoxGeometry(0.76, 0.07, 0.34));
    const finL = new THREE.Mesh(finGeo, sharkMat);
    finL.position.set(-0.56, -0.18, 0.34);
    finL.rotation.set(0, 0.42, -0.28);
    const finR = new THREE.Mesh(finGeo, sharkMat);
    finR.position.set(0.56, -0.18, 0.34);
    finR.rotation.set(0, -0.42, 0.28);

    const eyeGeo = track(new THREE.BoxGeometry(0.08, 0.08, 0.08));
    for (const sx of [-0.28, 0.28]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(sx, 0.08, 1.15);
      root.add(eye);
    }

    tail.position.set(0, 0, -1.3);
    const tailStem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.28, 0.72, 6)).rotateX(Math.PI / 2), sharkMat);
    tailStem.position.set(0, 0, -0.3);
    const upperFin = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.74, 0.34)), sharkMat);
    upperFin.position.set(0, 0.28, -0.68);
    upperFin.rotation.x = -0.42;
    const lowerFin = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.42, 0.24)), sharkMat);
    lowerFin.position.set(0, -0.18, -0.64);
    lowerFin.rotation.x = 0.42;
    tail.add(tailStem, upperFin, lowerFin);

    root.add(body, belly, snout, dorsal, finL, finR, tail);
  }

  return {
    root,
    kind,
    tail,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

export type SavannaAnimalKind = 'elephant' | 'giraffe' | 'zebra' | 'lion' | 'tiger' | 'gazelle';

export interface SavannaAnimalRig {
  root: THREE.Group;
  species: SavannaAnimalKind;
  head: THREE.Group;
  tail: THREE.Group;
  earL?: THREE.Group;
  earR?: THREE.Group;
  dispose: () => void;
}

export function buildSavannaAnimalRig(
  species: SavannaAnimalKind,
  shadowTex: THREE.Texture
): SavannaAnimalRig {
  const root = new THREE.Group();
  const head = new THREE.Group();
  const tail = new THREE.Group();
  let earL: THREE.Group | undefined;
  let earR: THREE.Group | undefined;

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const shadowScale =
    species === 'elephant' ? 2.4 : species === 'giraffe' ? 1.85 : 1.45;
  const shadow = new THREE.Mesh(
    track(new THREE.CircleGeometry(shadowScale, 14)).rotateX(-Math.PI / 2),
    track(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
      })
    )
  );
  shadow.position.y = 0.03;
  root.add(shadow);

  const eyeMat = track(new THREE.MeshBasicMaterial({ color: 0x0f172a }));
  const ivoryMat = track(new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.35, flatShading: true }));
  const darkHoofMat = track(new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.85, flatShading: true }));

  if (species === 'elephant') {
    const skinMat = track(new THREE.MeshStandardMaterial({ color: 0x7c8594, roughness: 0.88, flatShading: true }));
    const earInnerMat = track(new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.88, flatShading: true }));

    // Massive barrel body
    const body = new THREE.Mesh(track(new THREE.DodecahedronGeometry(1.35, 0)), skinMat);
    body.scale.set(0.95, 0.92, 1.32);
    body.position.set(0, 1.85, 0);
    body.castShadow = true;
    root.add(body);

    // 4 thick pillar legs
    const legGeo = track(new THREE.CylinderGeometry(0.28, 0.32, 1.45, 7));
    for (const [lx, lz] of [
      [-0.64, 0.9],
      [0.64, 0.9],
      [-0.64, -0.9],
      [0.64, -0.9],
    ]) {
      const leg = new THREE.Mesh(legGeo, skinMat);
      leg.position.set(lx, 0.72, lz);
      leg.castShadow = true;
      root.add(leg);
    }

    // Large head, flapping ears, curved trunk & tusks (+Z forward)
    head.position.set(0, 2.35, 1.35);
    const cranium = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.84, 0)), skinMat);
    cranium.castShadow = true;
    head.add(cranium);

    const earGeo = track(new THREE.BoxGeometry(0.14, 1.35, 1.05));
    earL = new THREE.Group();
    earL.position.set(-0.78, 0.1, -0.15);
    const earLMesh = new THREE.Mesh(earGeo, earInnerMat);
    earLMesh.position.set(-0.28, 0, -0.2);
    earLMesh.rotation.y = 0.45;
    earL.add(earLMesh);

    earR = new THREE.Group();
    earR.position.set(0.78, 0.1, -0.15);
    const earRMesh = new THREE.Mesh(earGeo, earInnerMat);
    earRMesh.position.set(0.28, 0, -0.2);
    earRMesh.rotation.y = -0.45;
    earR.add(earRMesh);
    head.add(earL, earR);

    // Sculpted curved trunk
    const trunkUpper = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.19, 1.05, 7)), skinMat);
    trunkUpper.position.set(0, -0.48, 0.78);
    trunkUpper.rotation.x = -0.42;
    const trunkLower = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.13, 0.9, 7)), skinMat);
    trunkLower.position.set(0, -1.2, 1.05);
    trunkLower.rotation.x = 0.25;
    head.add(trunkUpper, trunkLower);

    // Ivory tusks
    const tuskGeo = track(new THREE.ConeGeometry(0.09, 0.72, 6));
    for (const sx of [-0.34, 0.34]) {
      const tusk = new THREE.Mesh(tuskGeo, ivoryMat);
      tusk.position.set(sx, -0.42, 0.84);
      tusk.rotation.x = 1.15;
      tusk.rotation.z = sx * -0.35;
      head.add(tusk);
    }

    const eyeGeo = track(new THREE.BoxGeometry(0.1, 0.1, 0.1));
    for (const sx of [-0.56, 0.56]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(sx, 0.16, 0.55);
      head.add(eye);
    }

    tail.position.set(0, 2.05, -1.65);
    const tailSeg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.04, 0.95, 5)), skinMat);
    tailSeg.position.set(0, -0.42, -0.18);
    tailSeg.rotation.x = 0.35;
    tail.add(tailSeg);

    root.add(head, tail);
  } else if (species === 'giraffe') {
    const coatMat = track(new THREE.MeshStandardMaterial({ color: 0xf4b942, roughness: 0.82, flatShading: true }));
    const spotMat = track(new THREE.MeshStandardMaterial({ color: 0x854d0e, roughness: 0.84, flatShading: true }));

    // Slender long legs
    const legGeo = track(new THREE.CylinderGeometry(0.13, 0.1, 2.15, 6));
    for (const [lx, lz] of [
      [-0.42, 0.65],
      [0.42, 0.65],
      [-0.4, -0.7],
      [0.4, -0.7],
    ]) {
      const leg = new THREE.Mesh(legGeo, coatMat);
      leg.position.set(lx, 1.08, lz);
      leg.castShadow = true;
      root.add(leg);
    }

    // Sloped giraffe torso
    const body = new THREE.Mesh(track(new THREE.BoxGeometry(1.05, 0.92, 1.85)), coatMat);
    body.position.set(0, 2.38, -0.05);
    body.rotation.x = -0.12;
    body.castShadow = true;
    root.add(body);

    // Distinct dark brown giraffe spot patches along torso
    const spotGeo = track(new THREE.BoxGeometry(0.28, 0.28, 0.34));
    const torsoSpots: Array<[number, number, number]> = [
      [-0.5, 2.52, 0.32],
      [0.5, 2.48, -0.25],
      [-0.5, 2.25, -0.45],
      [0.5, 2.32, 0.42],
      [0, 2.86, 0.1],
    ];
    for (const [sx, sy, sz] of torsoSpots) {
      const sp = new THREE.Mesh(spotGeo, spotMat);
      sp.position.set(sx, sy, sz);
      root.add(sp);
    }

    // Towering articulated giraffe neck + head
    head.position.set(0, 2.75, 0.72);
    const neck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.38, 2.35, 7)), coatMat);
    neck.position.set(0, 1.12, 0.32);
    neck.rotation.x = 0.24;
    neck.castShadow = true;
    head.add(neck);

    for (const [ny, nz, sx] of [
      [0.65, 0.18, -0.22],
      [1.25, 0.34, 0.2],
      [1.82, 0.46, -0.18],
    ]) {
      const nSpot = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.26, 0.26)), spotMat);
      nSpot.position.set(sx, ny, nz);
      head.add(nSpot);
    }

    const cranium = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.42, 0.76)), coatMat);
    cranium.position.set(0, 2.28, 0.76);
    head.add(cranium);

    const hornGeo = track(new THREE.CylinderGeometry(0.04, 0.05, 0.28, 5));
    for (const sx of [-0.12, 0.12]) {
      const horn = new THREE.Mesh(hornGeo, spotMat);
      horn.position.set(sx, 2.58, 0.56);
      head.add(horn);
    }
    const eyeGeo = track(new THREE.BoxGeometry(0.08, 0.08, 0.08));
    for (const sx of [-0.21, 0.21]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(sx, 2.34, 0.84);
      head.add(eye);
    }

    tail.position.set(0, 2.25, -0.98);
    const tailSeg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.03, 0.85, 5)), spotMat);
    tailSeg.position.set(0, -0.38, -0.1);
    tailSeg.rotation.x = 0.22;
    tail.add(tailSeg);

    root.add(head, tail);
  } else if (species === 'zebra') {
    const whiteCoatMat = track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.76, flatShading: true }));
    const stripeMat = track(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.82, flatShading: true }));

    const legGeo = track(new THREE.CylinderGeometry(0.11, 0.09, 1.05, 6));
    for (const [lx, lz] of [
      [-0.36, 0.62],
      [0.36, 0.62],
      [-0.36, -0.62],
      [0.36, -0.62],
    ]) {
      const leg = new THREE.Mesh(legGeo, whiteCoatMat);
      leg.position.set(lx, 0.52, lz);
      leg.castShadow = true;
      root.add(leg);
      const band = new THREE.Mesh(track(new THREE.CylinderGeometry(0.115, 0.115, 0.16, 6)), stripeMat);
      band.position.set(lx, 0.62, lz);
      root.add(band);
    }

    const body = new THREE.Mesh(track(new THREE.BoxGeometry(0.88, 0.78, 1.65)), whiteCoatMat);
    body.position.set(0, 1.32, 0);
    body.castShadow = true;
    root.add(body);

    // Bold black zebra stripes along flanks & back
    const stripeGeo = track(new THREE.BoxGeometry(0.92, 0.68, 0.14));
    for (const sz of [-0.56, -0.24, 0.08, 0.4]) {
      const st = new THREE.Mesh(stripeGeo, stripeMat);
      st.position.set(0, 1.34, sz);
      root.add(st);
    }

    head.position.set(0, 1.56, 0.75);
    const neck = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.78, 0.48)), whiteCoatMat);
    neck.position.set(0, 0.34, 0.18);
    neck.rotation.x = 0.42;
    const mane = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.72, 0.16)), stripeMat);
    mane.position.set(0, 0.44, -0.02);
    mane.rotation.x = 0.42;
    const cranium = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.4, 0.76)), whiteCoatMat);
    cranium.position.set(0, 0.72, 0.48);
    const muzzle = new THREE.Mesh(track(new THREE.BoxGeometry(0.34, 0.3, 0.24)), darkHoofMat);
    muzzle.position.set(0, 0.68, 0.88);
    const earGeo = track(new THREE.ConeGeometry(0.08, 0.24, 4));
    for (const sx of [-0.14, 0.14]) {
      const ear = new THREE.Mesh(earGeo, whiteCoatMat);
      ear.position.set(sx, 0.98, 0.26);
      head.add(ear);
    }
    const eyeGeo = track(new THREE.BoxGeometry(0.07, 0.07, 0.07));
    for (const sx of [-0.21, 0.21]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(sx, 0.78, 0.56);
      head.add(eye);
    }
    head.add(neck, mane, cranium, muzzle);

    tail.position.set(0, 1.45, -0.84);
    const tailSeg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.03, 0.72, 5)), stripeMat);
    tailSeg.position.set(0, -0.32, -0.14);
    tailSeg.rotation.x = 0.38;
    tail.add(tailSeg);

    root.add(head, tail);
  } else if (species === 'lion') {
    const coatMat = track(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.78, flatShading: true }));
    const maneMat = track(new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.88, flatShading: true }));
    const bellyMat = track(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.85, flatShading: true }));

    const legGeo = track(new THREE.BoxGeometry(0.24, 0.82, 0.24));
    for (const [lx, lz] of [
      [-0.36, 0.6],
      [0.36, 0.6],
      [-0.36, -0.6],
      [0.36, -0.6],
    ]) {
      const leg = new THREE.Mesh(legGeo, coatMat);
      leg.position.set(lx, 0.41, lz);
      leg.castShadow = true;
      root.add(leg);
    }

    const body = new THREE.Mesh(track(new THREE.BoxGeometry(0.92, 0.72, 1.65)), coatMat);
    body.position.set(0, 1.08, 0);
    body.castShadow = true;
    root.add(body);

    head.position.set(0, 1.38, 0.88);
    // Shaggy dark brown lion mane!
    const mane = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.76, 0)), maneMat);
    mane.scale.set(1.05, 1.08, 0.85);
    mane.castShadow = true;
    const face = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.52, 0.56)), coatMat);
    face.position.set(0, 0, 0.28);
    const muzzle = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.22, 0.24)), bellyMat);
    muzzle.position.set(0, -0.1, 0.56);
    const nose = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.1, 0.08)), darkHoofMat);
    nose.position.set(0, -0.02, 0.68);
    const earGeo = track(new THREE.BoxGeometry(0.14, 0.16, 0.1));
    for (const sx of [-0.26, 0.26]) {
      const ear = new THREE.Mesh(earGeo, coatMat);
      ear.position.set(sx, 0.34, 0.16);
      head.add(ear);
    }
    const eyeGeo = track(new THREE.BoxGeometry(0.08, 0.08, 0.08));
    for (const sx of [-0.18, 0.18]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(sx, 0.08, 0.54);
      head.add(eye);
    }
    head.add(mane, face, muzzle, nose);

    tail.position.set(0, 1.18, -0.84);
    const tailSeg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.045, 0.045, 0.78, 5)), coatMat);
    tailSeg.position.set(0, -0.22, -0.28);
    tailSeg.rotation.x = 0.85;
    const tuft = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.12, 0)), maneMat);
    tuft.position.set(0, -0.45, -0.58);
    tail.add(tailSeg, tuft);

    root.add(head, tail);
  } else if (species === 'tiger') {
    const coatMat = track(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.75, flatShading: true }));
    const stripeMat = track(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85, flatShading: true }));
    const whiteMat = track(new THREE.MeshStandardMaterial({ color: 0xfff7ed, roughness: 0.85, flatShading: true }));

    const legGeo = track(new THREE.BoxGeometry(0.22, 0.78, 0.22));
    for (const [lx, lz] of [
      [-0.36, 0.58],
      [0.36, 0.58],
      [-0.36, -0.58],
      [0.36, -0.58],
    ]) {
      const leg = new THREE.Mesh(legGeo, coatMat);
      leg.position.set(lx, 0.39, lz);
      leg.castShadow = true;
      root.add(leg);
    }

    const body = new THREE.Mesh(track(new THREE.BoxGeometry(0.88, 0.7, 1.62)), coatMat);
    body.position.set(0, 1.02, 0);
    body.castShadow = true;
    root.add(body);

    const stripeGeo = track(new THREE.BoxGeometry(0.92, 0.6, 0.14));
    for (const sz of [-0.52, -0.2, 0.12, 0.44]) {
      const st = new THREE.Mesh(stripeGeo, stripeMat);
      st.position.set(0, 1.04, sz);
      root.add(st);
    }

    head.position.set(0, 1.32, 0.88);
    const cranium = new THREE.Mesh(track(new THREE.BoxGeometry(0.62, 0.54, 0.58)), coatMat);
    cranium.castShadow = true;
    const cheeks = new THREE.Mesh(track(new THREE.BoxGeometry(0.7, 0.24, 0.24)), whiteMat);
    cheeks.position.set(0, -0.08, 0.14);
    const nose = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.1, 0.08)), darkHoofMat);
    nose.position.set(0, -0.02, 0.32);
    const earGeo = track(new THREE.BoxGeometry(0.14, 0.16, 0.1));
    for (const sx of [-0.24, 0.24]) {
      const ear = new THREE.Mesh(earGeo, coatMat);
      ear.position.set(sx, 0.32, 0);
      head.add(ear);
    }
    const eyeGeo = track(new THREE.BoxGeometry(0.08, 0.08, 0.08));
    for (const sx of [-0.18, 0.18]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(sx, 0.08, 0.29);
      head.add(eye);
    }
    head.add(cranium, cheeks, nose);

    tail.position.set(0, 1.1, -0.82);
    const tailSeg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.04, 0.82, 5)), coatMat);
    tailSeg.position.set(0, -0.18, -0.32);
    tailSeg.rotation.x = 0.9;
    const tailTip = new THREE.Mesh(track(new THREE.CylinderGeometry(0.052, 0.042, 0.2, 5)), stripeMat);
    tailTip.position.set(0, -0.36, -0.6);
    tailTip.rotation.x = 0.9;
    tail.add(tailSeg, tailTip);

    root.add(head, tail);
  } else {
    // Graceful African Gazelle / Antelope
    const tanMat = track(new THREE.MeshStandardMaterial({ color: 0xd99b52, roughness: 0.78, flatShading: true }));
    const whiteBellyMat = track(new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.82, flatShading: true }));
    const hornMat = track(new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.65, flatShading: true }));

    const legGeo = track(new THREE.CylinderGeometry(0.075, 0.055, 0.95, 6));
    for (const [lx, lz] of [
      [-0.26, 0.5],
      [0.26, 0.5],
      [-0.26, -0.5],
      [0.26, -0.5],
    ]) {
      const leg = new THREE.Mesh(legGeo, tanMat);
      leg.position.set(lx, 0.48, lz);
      leg.castShadow = true;
      root.add(leg);
    }

    const body = new THREE.Mesh(track(new THREE.BoxGeometry(0.64, 0.56, 1.32)), tanMat);
    body.position.set(0, 1.12, 0);
    body.castShadow = true;
    const belly = new THREE.Mesh(track(new THREE.BoxGeometry(0.66, 0.2, 1.1)), whiteBellyMat);
    belly.position.set(0, 0.94, 0);
    root.add(body, belly);

    head.position.set(0, 1.32, 0.58);
    const neck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.2, 0.68, 6)), tanMat);
    neck.position.set(0, 0.28, 0.14);
    neck.rotation.x = 0.28;
    const cranium = new THREE.Mesh(track(new THREE.BoxGeometry(0.3, 0.28, 0.56)), tanMat);
    cranium.position.set(0, 0.64, 0.34);
    const hornGeo = track(new THREE.CylinderGeometry(0.025, 0.04, 0.58, 5));
    for (const sx of [-0.09, 0.09]) {
      const horn = new THREE.Mesh(hornGeo, hornMat);
      horn.position.set(sx, 0.96, 0.12);
      horn.rotation.x = -0.35;
      head.add(horn);
    }
    const eyeGeo = track(new THREE.BoxGeometry(0.06, 0.06, 0.06));
    for (const sx of [-0.15, 0.15]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(sx, 0.68, 0.44);
      head.add(eye);
    }
    head.add(neck, cranium);

    tail.position.set(0, 1.2, -0.68);
    const tailSeg = new THREE.Mesh(track(new THREE.ConeGeometry(0.06, 0.28, 5)), hornMat);
    tailSeg.rotation.x = -2.4;
    tail.add(tailSeg);

    root.add(head, tail);
  }

  return {
    root,
    species,
    head,
    tail,
    earL,
    earR,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

