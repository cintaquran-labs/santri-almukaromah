import * as THREE from 'three';
import { CharacterCustomization, getAccentHex, getRobeHex, VehicleId } from './types';
import {
  createBannerTexture,
  createFabricBumpTexture,
  createGlowSpriteTexture,
  createPlaidSarungTexture,
  createSkinTexture,
  createWoodGrainTexture,
} from './textures';

export interface CharacterRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  shieldMesh: THREE.Mesh;
  boostRing: THREE.Mesh;
  shadowMesh: THREE.Mesh;
  isCustomSprite: boolean;
  spritePivot?: THREE.Group;
}

export interface UstadzRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  shadowMesh: THREE.Mesh;
}

export type ObstacleKind =
  | 'desk'
  | 'books'
  | 'tall_books'
  | 'arch_banner'
  | 'puddle'
  | 'walker_santri';
export type CollectibleKind = 'coin' | 'shield' | 'boost' | 'magnet';

// Shared procedural PBR maps (zero external files)
const _skinTexYouth = createSkinTexture('youth');
const _skinTexElder = createSkinTexture('elder');
const _fabricBumpTex = createFabricBumpTexture(4);
const _woodTex = createWoodGrainTexture('#7d5133', 4);
const _darkWoodTex = createWoodGrainTexture('#472c1a', 4);
const _glowHaloTex = createGlowSpriteTexture();

// Shared cinematic PBR materials for pooled props
const _woodMat = new THREE.MeshStandardMaterial({
  map: _woodTex,
  roughness: 0.54,
  metalness: 0.06,
  bumpMap: _woodTex,
  bumpScale: 0.015,
});
const _darkWoodMat = new THREE.MeshStandardMaterial({
  map: _darkWoodTex,
  roughness: 0.64,
  metalness: 0.08,
  bumpMap: _darkWoodTex,
  bumpScale: 0.018,
});
const _brassMat = new THREE.MeshPhysicalMaterial({
  color: 0xf0c96e,
  roughness: 0.18,
  metalness: 0.94,
  clearcoat: 0.45,
  clearcoatRoughness: 0.14,
});
const _creamPageMat = new THREE.MeshStandardMaterial({
  color: 0xf7f1e3,
  roughness: 0.86,
  metalness: 0.0,
});
// Subsurface-inspired lifelike skin materials
const _skinMat = new THREE.MeshPhysicalMaterial({
  map: _skinTexYouth,
  roughness: 0.56,
  metalness: 0.0,
  clearcoat: 0.16,
  clearcoatRoughness: 0.65,
  sheen: 0.38,
  sheenRoughness: 0.62,
  sheenColor: new THREE.Color(0xffb494),
});
const _elderSkinMat = new THREE.MeshPhysicalMaterial({
  map: _skinTexElder,
  roughness: 0.6,
  metalness: 0.0,
  clearcoat: 0.12,
  clearcoatRoughness: 0.72,
  sheen: 0.32,
  sheenRoughness: 0.68,
  sheenColor: new THREE.Color(0xf2a885),
});
const _shoeMat = new THREE.MeshPhysicalMaterial({
  color: 0x1b2026,
  roughness: 0.34,
  metalness: 0.12,
  clearcoat: 0.35,
  clearcoatRoughness: 0.28,
});
const _puddleMat = new THREE.MeshPhysicalMaterial({
  color: 0x2c7f99,
  roughness: 0.04,
  metalness: 0.32,
  clearcoat: 1.0,
  clearcoatRoughness: 0.05,
  transparent: true,
  opacity: 0.82,
});
const _eyeWhiteMat = new THREE.MeshPhysicalMaterial({
  color: 0xfbfaf6,
  roughness: 0.12,
  clearcoat: 0.9,
  clearcoatRoughness: 0.08,
});
const _irisMat = new THREE.MeshPhysicalMaterial({
  color: 0x261a12,
  roughness: 0.08,
  clearcoat: 1.0,
  clearcoatRoughness: 0.04,
});
const _catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
const _browMatYouth = new THREE.MeshStandardMaterial({ color: 0x2c201a, roughness: 0.85 });
const _browMatElder = new THREE.MeshStandardMaterial({ color: 0x3b3530, roughness: 0.82 });
const _lipMat = new THREE.MeshStandardMaterial({ color: 0xc27a66, roughness: 0.55 });

/**
 * Adds Disney/Pixar-inspired expressive facial anatomy (sclera, glossy iris,
 * bright specular catchlight, sculpted nose, ears, eyebrows, and mouth/beard).
 */
function addExpressiveFace(
  parent: THREE.Group,
  headY: number,
  radius: number,
  facingSign: -1 | 1,
  opts: { isElder?: boolean; isFemale?: boolean; skinMat: THREE.Material },
): void {
  const f = facingSign;
  const eyeZ = f * (radius * 0.85);
  const eyeX = radius * 0.33;
  const eyeY = headY + radius * 0.08;

  // Rounded ears
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.2, 10, 8), opts.skinMat);
    ear.position.set(side * (radius * 0.96), headY - radius * 0.02, -f * (radius * 0.05));
    ear.scale.set(0.55, 0.9, 0.72);
    parent.add(ear);
  });

  // Sculpted button nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.145, 10, 8), opts.skinMat);
  nose.position.set(0, headY - radius * 0.09, f * (radius * 0.99));
  nose.scale.set(0.85, 0.78, 1.05);
  parent.add(nose);

  // Expressive eyes with glossy cornea catchlight
  [-eyeX, eyeX].forEach((ex, idx) => {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.20, 12, 10), _eyeWhiteMat);
    sclera.position.set(ex, eyeY, eyeZ);
    sclera.scale.set(0.95, 1.05, 0.55);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.125, 10, 8), _irisMat);
    iris.position.set(ex, eyeY, eyeZ + f * (radius * 0.09));
    iris.scale.set(0.95, 1.0, 0.5);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.042, 6, 6), _catchlightMat);
    glint.position.set(ex + radius * 0.045, eyeY + radius * 0.045, eyeZ + f * (radius * 0.135));

    // Eyebrows: stern slanted for Ustadz, warm lifted arches for Santri
    const brow = new THREE.Mesh(
      new THREE.BoxGeometry(radius * 0.28, radius * 0.065, radius * 0.06),
      opts.isElder ? _browMatElder : _browMatYouth,
    );
    brow.position.set(ex, eyeY + radius * (opts.isElder ? 0.23 : 0.25), eyeZ + f * (radius * 0.06));
    const sideSign = idx === 0 ? -1 : 1;
    brow.rotation.z = opts.isElder ? -sideSign * f * 0.22 : sideSign * f * 0.06;

    parent.add(sclera, iris, glint, brow);
  });

  // Soft warm smile / stern mouth + neat mustache & goatee for Ustadz
  const mouth = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.16, radius * 0.03, 6, 12, Math.PI),
    _lipMat,
  );
  mouth.position.set(0, headY - radius * 0.28, f * (radius * 0.88));
  mouth.rotation.z = opts.isElder ? 0 : Math.PI;
  mouth.rotation.y = f < 0 ? Math.PI : 0;
  parent.add(mouth);

  if (opts.isElder) {
    const mustache = new THREE.Mesh(
      new THREE.BoxGeometry(radius * 0.52, radius * 0.11, radius * 0.12),
      _browMatElder,
    );
    mustache.position.set(0, headY - radius * 0.22, f * (radius * 0.94));
    const beard = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.28, 12, 10), _browMatElder);
    beard.position.set(0, headY - radius * 0.62, f * (radius * 0.62));
    beard.scale.set(1.05, 1.15, 0.72);
    parent.add(mustache, beard);
  }
}

export function buildCharacterRig(
  customization: CharacterCustomization,
  shadowTex: THREE.CanvasTexture,
  maxAniso: number,
  customTexture?: THREE.Texture | null,
): CharacterRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const shadowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 1.1),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.7,
    }),
  );
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.03;
  root.add(shadowMesh);

  // Shield protective translucent dome
  const shieldMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.28, 18, 14),
    new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.24,
      roughness: 0.18,
      metalness: 0.2,
      depthWrite: false,
    }),
  );
  shieldMesh.position.y = 1.05;
  shieldMesh.visible = false;
  root.add(shieldMesh);

  // Boost golden speed ring
  const boostRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.06, 8, 28),
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.9,
      roughness: 0.2,
      metalness: 0.7,
    }),
  );
  boostRing.rotation.x = Math.PI / 2;
  boostRing.position.y = 0.35;
  boostRing.visible = false;
  root.add(boostRing);

  const leftArm = new THREE.Group();
  const rightArm = new THREE.Group();
  const leftLeg = new THREE.Group();
  const rightLeg = new THREE.Group();

  // Custom Hero photo billboard mode (PRD §5.3)
  if (customization.avatarKind === 'custom' && customTexture) {
    const spritePivot = new THREE.Group();
    spritePivot.position.y = 1.02;

    const frameMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(getRobeHex(customization.robeColorId)),
      roughness: 0.35,
      metalness: 0.55,
    });
    const backDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.08, 32), frameMat);
    backDisc.rotation.x = Math.PI / 2;
    backDisc.castShadow = true;
    spritePivot.add(backDisc);

    const trimRing = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.055, 10, 32), _brassMat);
    trimRing.position.z = 0.03;
    spritePivot.add(trimRing);

    const portraitMat = new THREE.MeshBasicMaterial({
      map: customTexture,
      transparent: true,
    });
    const portraitFront = new THREE.Mesh(new THREE.CircleGeometry(0.71, 32), portraitMat);
    portraitFront.position.z = 0.048;
    spritePivot.add(portraitFront);

    const portraitBack = new THREE.Mesh(new THREE.CircleGeometry(0.71, 32), portraitMat);
    portraitBack.rotation.y = Math.PI;
    portraitBack.position.z = -0.048;
    spritePivot.add(portraitBack);

    // Cute tiny running feet beneath custom avatar so grounding reads cleanly
    const footL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.38), _shoeMat);
    footL.position.set(-0.22, 0.08, 0.02);
    leftLeg.add(footL);
    const footR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.38), _shoeMat);
    footR.position.set(0.22, 0.08, 0.02);
    rightLeg.add(footR);

    bodyGroup.add(spritePivot, leftLeg, rightLeg);

    return {
      root,
      bodyGroup,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      shieldMesh,
      boostRing,
      shadowMesh,
      isCustomSprite: true,
      spritePivot,
    };
  }

  const robeHex = getRobeHex(customization.robeColorId);
  const accentHex = getAccentHex(customization.accentColorId);
  const isFemale = customization.avatarKind === 'santriwati';

  const robeMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(robeHex),
    roughness: 0.72,
    metalness: 0.02,
    sheen: 0.65,
    sheenRoughness: 0.58,
    sheenColor: new THREE.Color(robeHex).lerp(new THREE.Color(0xffffff), 0.35),
    bumpMap: _fabricBumpTex,
    bumpScale: 0.015,
  });
  const sarungTex = createPlaidSarungTexture(accentHex, maxAniso);
  const sarungMat = new THREE.MeshPhysicalMaterial({
    map: sarungTex,
    roughness: 0.8,
    metalness: 0.02,
    sheen: 0.55,
    sheenRoughness: 0.62,
    bumpMap: _fabricBumpTex,
    bumpScale: 0.016,
  });
  const hijabMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(accentHex),
    roughness: 0.66,
    metalness: 0.02,
    sheen: 0.7,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color(accentHex).lerp(new THREE.Color(0xffffff), 0.4),
    bumpMap: _fabricBumpTex,
    bumpScale: 0.012,
  });
  const peciMat = new THREE.MeshPhysicalMaterial({
    color: customization.hatStyle === 'peci_white' ? 0xf5f5f4 : 0x161b22,
    roughness: 0.78,
    metalness: 0.04,
    sheen: 0.6,
    sheenRoughness: 0.55,
    bumpMap: _fabricBumpTex,
    bumpScale: 0.012,
  });

  // Legs (grounded bottom-center pivot at hip y=0.72)
  leftLeg.position.set(-0.16, 0.72, 0);
  rightLeg.position.set(0.16, 0.72, 0);

  const legGeo = isFemale
    ? new THREE.CylinderGeometry(0.11, 0.12, 0.56, 10)
    : new THREE.BoxGeometry(0.21, 0.56, 0.22);
  const legMat = isFemale ? robeMat : sarungMat;

  const legMeshL = new THREE.Mesh(legGeo, legMat);
  legMeshL.position.y = -0.28;
  legMeshL.castShadow = true;
  leftLeg.add(legMeshL);

  const shoeL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.34), _shoeMat);
  shoeL.position.set(0, -0.62, -0.05);
  shoeL.castShadow = true;
  leftLeg.add(shoeL);

  const legMeshR = new THREE.Mesh(legGeo, legMat);
  legMeshR.position.y = -0.28;
  legMeshR.castShadow = true;
  rightLeg.add(legMeshR);

  const shoeR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.34), _shoeMat);
  shoeR.position.set(0, -0.62, -0.05);
  shoeR.castShadow = true;
  rightLeg.add(shoeR);

  // Lower skirt/sarung wrap
  const lowerWrap = new THREE.Mesh(
    isFemale
      ? new THREE.CylinderGeometry(0.32, 0.44, 0.62, 16)
      : new THREE.CylinderGeometry(0.28, 0.34, 0.46, 14),
    isFemale ? robeMat : sarungMat,
  );
  lowerWrap.position.y = isFemale ? 0.68 : 0.76;
  lowerWrap.castShadow = true;

  // Torso (Koko / Gamis upper)
  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.27, 0.32, 0.64, 14),
    robeMat,
  );
  torso.position.y = 1.15;
  torso.castShadow = true;

  // Subtle brass placket/button line on front (negative Z faces track ahead)
  const trim = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.36, 0.05), _brassMat);
  trim.position.set(0, 1.24, -0.28);
  bodyGroup.add(trim);

  // Optional Sorban draped gracefully over shoulders
  if (customization.hatStyle === 'sorban') {
    const sorbanMat = new THREE.MeshStandardMaterial({
      color: 0xf8f4ec,
      roughness: 0.78,
      metalness: 0.02,
    });
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.065, 8, 20), sorbanMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.44;
    const drapeL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.56, 0.06), sorbanMat);
    drapeL.position.set(-0.22, 1.2, -0.25);
    drapeL.rotation.z = 0.08;
    const drapeR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 0.06), sorbanMat);
    drapeR.position.set(0.22, 1.26, -0.25);
    drapeR.rotation.z = -0.08;
    bodyGroup.add(collar, drapeL, drapeR);
  }

  // Arms
  leftArm.position.set(-0.36, 1.38, 0);
  rightArm.position.set(0.36, 1.38, 0);
  const sleeveGeo = new THREE.CylinderGeometry(0.085, 0.095, 0.48, 10);
  const handGeo = new THREE.SphereGeometry(0.085, 10, 8);

  const lSleeve = new THREE.Mesh(sleeveGeo, robeMat);
  lSleeve.position.y = -0.24;
  lSleeve.castShadow = true;
  const lHand = new THREE.Mesh(handGeo, _skinMat);
  lHand.position.y = -0.5;
  leftArm.add(lSleeve, lHand);

  const rSleeve = new THREE.Mesh(sleeveGeo, robeMat);
  rSleeve.position.y = -0.24;
  rSleeve.castShadow = true;
  const rHand = new THREE.Mesh(handGeo, _skinMat);
  rHand.position.y = -0.5;
  rightArm.add(rSleeve, rHand);

  // Head (smooth high-segment silhouette + lifelike SSS-inspired skin & expressive face)
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 24, 20), _skinMat);
  head.position.y = 1.72;
  head.castShadow = true;

  // Rounded neck collar grounding head seamlessly into torso
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.16, 12), _skinMat);
  neck.position.y = 1.5;
  bodyGroup.add(neck);

  // Expressive face oriented forward (-Z faces track ahead & menu/cutscene front camera)
  addExpressiveFace(bodyGroup, 1.72, 0.28, -1, {
    isFemale,
    skinMat: _skinMat,
  });

  // Optional neat glasses
  if (customization.hatStyle === 'glasses') {
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0x1f2937,
      roughness: 0.3,
      metalness: 0.8,
    });
    const lensL = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.015, 6, 14), rimMat);
    lensL.position.set(-0.095, 1.74, -0.27);
    const lensR = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.015, 6, 14), rimMat);
    lensR.position.set(0.095, 1.74, -0.27);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.016, 0.016), rimMat);
    bridge.position.set(0, 1.74, -0.27);
    bodyGroup.add(lensL, lensR, bridge);
  }

  // Headgear: Hijab for Santriwati, Peci for Santri
  if (isFemale) {
    const hijabCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.315, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.72),
      hijabMat,
    );
    hijabCap.position.y = 1.74;
    hijabCap.castShadow = true;

    const hijabDrape = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.42, 0.48, 14),
      hijabMat,
    );
    hijabDrape.position.set(0, 1.48, 0.04);
    hijabDrape.castShadow = true;

    // Subtle gold pin accent on back
    const pin = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), _brassMat);
    pin.position.set(0, 1.56, 0.32);
    bodyGroup.add(hijabCap, hijabDrape, pin);
  } else {
    const peci = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.27, 0.19, 18), peciMat);
    peci.position.y = 1.94;
    peci.scale.set(0.95, 1, 1.12);
    peci.castShadow = true;
    // Slight gold rim stripe on peci
    const peciTrim = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.015, 6, 20), _brassMat);
    peciTrim.rotation.x = Math.PI / 2;
    peciTrim.scale.set(0.95, 1.12, 1);
    peciTrim.position.y = 1.86;
    bodyGroup.add(peci, peciTrim);
  }

  bodyGroup.add(lowerWrap, torso, head, leftArm, rightArm, leftLeg, rightLeg);

  return {
    root,
    bodyGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    shieldMesh,
    boostRing,
    shadowMesh,
    isCustomSprite: false,
  };
}

export function buildUstadzChaser(shadowTex: THREE.CanvasTexture): UstadzRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const shadowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.2),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    }),
  );
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.03;
  root.add(shadowMesh);

  const robeMat = new THREE.MeshPhysicalMaterial({
    color: 0xebe4d8,
    roughness: 0.72,
    metalness: 0.02,
    sheen: 0.65,
    sheenRoughness: 0.56,
    bumpMap: _fabricBumpTex,
    bumpScale: 0.015,
  });
  const vestMat = new THREE.MeshPhysicalMaterial({
    color: 0x2f453e,
    roughness: 0.72,
    metalness: 0.05,
    sheen: 0.7,
    sheenRoughness: 0.52,
    sheenColor: new THREE.Color(0x6ba08f),
    bumpMap: _fabricBumpTex,
    bumpScale: 0.016,
  });
  const turbanMat = new THREE.MeshPhysicalMaterial({
    color: 0xfbf8f1,
    roughness: 0.72,
    metalness: 0.02,
    sheen: 0.55,
    sheenRoughness: 0.58,
    bumpMap: _fabricBumpTex,
    bumpScale: 0.014,
  });

  const leftLeg = new THREE.Group();
  const rightLeg = new THREE.Group();
  leftLeg.position.set(-0.17, 0.76, 0);
  rightLeg.position.set(0.17, 0.76, 0);

  const legGeo = new THREE.CylinderGeometry(0.11, 0.12, 0.62, 10);
  const legL = new THREE.Mesh(legGeo, robeMat);
  legL.position.y = -0.31;
  const legR = new THREE.Mesh(legGeo, robeMat);
  legR.position.y = -0.31;
  const sL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.36), _darkWoodMat);
  sL.position.set(0, -0.68, -0.04);
  const sR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.36), _darkWoodMat);
  sR.position.set(0, -0.68, -0.04);
  leftLeg.add(legL, sL);
  rightLeg.add(legR, sR);

  // Slightly taller dignified Ustadz silhouette
  const lowerRobe = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.41, 0.72, 14), robeMat);
  lowerRobe.position.y = 0.78;
  lowerRobe.castShadow = true;

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.35, 0.72, 14), vestMat);
  torso.position.y = 1.3;
  torso.castShadow = true;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.29, 24, 20), _elderSkinMat);
  head.position.y = 1.9;
  head.castShadow = true;

  const ustadzNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.16, 12), _elderSkinMat);
  ustadzNeck.position.y = 1.66;
  bodyGroup.add(ustadzNeck);

  addExpressiveFace(bodyGroup, 1.9, 0.29, -1, {
    isElder: true,
    skinMat: _elderSkinMat,
  });

  // Classic wrapped white imamah / kopiah sorban
  const turban = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.12, 10, 18), turbanMat);
  turban.rotation.x = Math.PI / 2;
  turban.position.y = 2.08;
  turban.castShadow = true;
  const capTop = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), _darkWoodMat);
  capTop.position.y = 2.1;

  // Arms
  const leftArm = new THREE.Group();
  const rightArm = new THREE.Group();
  leftArm.position.set(-0.4, 1.56, 0);
  rightArm.position.set(0.4, 1.56, 0);

  const lSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.54, 10), robeMat);
  lSleeve.position.y = -0.26;
  const rSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.54, 10), robeMat);
  rSleeve.position.y = -0.26;
  const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), _skinMat);
  lHand.position.y = -0.54;
  const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), _skinMat);
  rHand.position.y = -0.54;

  // Comedic gentle wooden pointer ruler held in right hand
  const ruler = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.78, 0.04), _woodMat);
  ruler.position.set(0.02, -0.78, -0.22);
  ruler.rotation.x = 0.85;
  rightArm.add(rSleeve, rHand, ruler);
  leftArm.add(lSleeve, lHand);

  bodyGroup.add(lowerRobe, torso, head, turban, capTop, leftArm, rightArm, leftLeg, rightLeg);

  return { root, bodyGroup, leftArm, rightArm, leftLeg, rightLeg, shadowMesh };
}

export function buildObstacleMesh(kind: ObstacleKind, maxAniso: number, variant = 0): THREE.Group {
  const g = new THREE.Group();

  if (kind === 'desk') {
    // Minimalist pesantren wooden desk/bangku (height ~0.95 -> jumpable!)
    const top = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 0.95), _woodMat);
    top.position.y = 0.88;
    top.castShadow = true;
    top.receiveShadow = true;
    g.add(top);

    const legPositions = [
      [-0.86, 0.42, -0.34],
      [0.86, 0.42, -0.34],
      [-0.86, 0.42, 0.34],
      [0.86, 0.42, 0.34],
    ];
    legPositions.forEach(([lx, ly, lz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.84, 0.12), _darkWoodMat);
      leg.position.set(lx, ly, lz);
      leg.castShadow = true;
      g.add(leg);
    });

    // Cute tiny open book resting on the desk
    const bookCover = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.06, 0.38),
      new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.7 }),
    );
    bookCover.position.set(-0.35, 0.98, 0);
    g.add(bookCover);

    const pages = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.04, 0.32), _creamPageMat);
    pages.position.set(-0.35, 1.02, 0);
    g.add(pages);
  } else if (kind === 'books') {
    // Low stack of thick colorful kitab (jumpable!)
    const palette = [0x115e59, 0x7c2d3b, 0x1e3a5f, 0x8a6d3b];
    const heights = [0.24, 0.22, 0.22, 0.18];
    let y = 0;
    for (let i = 0; i < 4; i++) {
      const w = 1.68 - i * 0.12;
      const d = 1.0 - i * 0.06;
      const h = heights[i];
      const cover = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshStandardMaterial({ color: palette[i], roughness: 0.65 }),
      );
      cover.position.set((i % 2 === 0 ? 1 : -1) * 0.04, y + h / 2, 0);
      cover.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.06;
      cover.castShadow = true;
      cover.receiveShadow = true;
      g.add(cover);

      const spineTrim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, 0.03, 0.04), _brassMat);
      spineTrim.position.set(cover.position.x, y + h / 2, d / 2 - 0.02);
      g.add(spineTrim);

      y += h;
    }
  } else if (kind === 'tall_books') {
    // Tall bookshelf / kitab cabinet (must change lane!)
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.55, 1.1), _darkWoodMat);
    frame.position.y = 1.275;
    frame.castShadow = true;
    frame.receiveShadow = true;
    g.add(frame);

    const rowColors = [0x10b981, 0xd4a373, 0x3b82f6, 0x881337];
    for (let row = 0; row < 4; row++) {
      const shelfY = 0.42 + row * 0.56;
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.34, 1.16), _woodMat);
      shelf.position.y = shelfY;
      g.add(shelf);
      for (let b = -2; b <= 2; b++) {
        const book = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.38, 0.9),
          new THREE.MeshStandardMaterial({
            color: rowColors[(row + Math.abs(b)) % rowColors.length],
            roughness: 0.72,
          }),
        );
        book.position.set(b * 0.34, shelfY + 0.04, 0.14);
        g.add(book);
      }
    }
    const crown = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.16, 1.24), _brassMat);
    crown.position.y = 2.6;
    g.add(crown);
  } else if (kind === 'arch_banner') {
    // Overhead pesantren banner / jemuran sarung — MUST SLIDE UNDER!
    const poleGeo = new THREE.CylinderGeometry(0.08, 0.1, 3.0, 10);
    const poleL = new THREE.Mesh(poleGeo, _darkWoodMat);
    poleL.position.set(-1.12, 1.5, 0);
    poleL.castShadow = true;
    const poleR = new THREE.Mesh(poleGeo, _darkWoodMat);
    poleR.position.set(1.12, 1.5, 0);
    poleR.castShadow = true;

    const topBeam = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.14, 0.18), _woodMat);
    topBeam.position.set(0, 2.86, 0);
    topBeam.castShadow = true;

    // Gold finials on poles
    const capL = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), _brassMat);
    capL.position.set(-1.12, 3.02, 0);
    const capR = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), _brassMat);
    capR.position.set(1.12, 3.02, 0);

    // Clear gap from y=0 to y=1.32 so slide passes smoothly underneath!
    const bannerTex = createBannerTexture(variant, maxAniso);
    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(2.14, 1.08, 0.08),
      new THREE.MeshStandardMaterial({
        map: bannerTex,
        roughness: 0.72,
        metalness: 0.05,
      }),
    );
    banner.position.set(0, 2.02, 0);
    banner.castShadow = true;

    g.add(poleL, poleR, topBeam, capL, capR, banner);
  } else if (kind === 'walker_santri') {
    // Friendly fellow Santri / Santriwati strolling along the lane carrying a kitab
    const robePalette = [0x10b981, 0xf1f5f9, 0x5c8374, 0x7f2b3f, 0xd4a373];
    const sarungPalette = [0x1f2937, 0x0f766e, 0x3730a3, 0x881337, 0x3b4d46];
    const isFemale = variant % 2 === 1;
    const robeMat = new THREE.MeshPhysicalMaterial({
      color: robePalette[variant % robePalette.length],
      roughness: 0.7,
      metalness: 0.02,
      sheen: 0.6,
      sheenRoughness: 0.56,
      bumpMap: _fabricBumpTex,
      bumpScale: 0.014,
    });
    const accentMat = new THREE.MeshPhysicalMaterial({
      color: sarungPalette[variant % sarungPalette.length],
      roughness: 0.74,
      metalness: 0.02,
      sheen: 0.55,
      sheenRoughness: 0.58,
      bumpMap: _fabricBumpTex,
      bumpScale: 0.014,
    });
    const peciMat = new THREE.MeshPhysicalMaterial({
      color: variant % 3 === 0 ? 0xf3f4f6 : 0x161b22,
      roughness: 0.78,
      sheen: 0.55,
      sheenRoughness: 0.58,
    });

    const leftLeg = new THREE.Group();
    const rightLeg = new THREE.Group();
    leftLeg.position.set(-0.15, 0.7, 0);
    rightLeg.position.set(0.15, 0.7, 0);

    const legGeo = new THREE.CylinderGeometry(0.1, 0.11, 0.56, 10);
    const lLeg = new THREE.Mesh(legGeo, isFemale ? robeMat : accentMat);
    lLeg.position.y = -0.28;
    const rLeg = new THREE.Mesh(legGeo, isFemale ? robeMat : accentMat);
    rLeg.position.y = -0.28;
    const sL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.3), _shoeMat);
    sL.position.set(0, -0.6, 0.04);
    const sR = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.3), _shoeMat);
    sR.position.set(0, -0.6, 0.04);
    leftLeg.add(lLeg, sL);
    rightLeg.add(rLeg, sR);

    const lowerWrap = new THREE.Mesh(
      isFemale
        ? new THREE.CylinderGeometry(0.3, 0.42, 0.62, 14)
        : new THREE.CylinderGeometry(0.27, 0.33, 0.46, 14),
      isFemale ? robeMat : accentMat,
    );
    lowerWrap.position.y = isFemale ? 0.66 : 0.74;
    lowerWrap.castShadow = true;

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.62, 14), robeMat);
    torso.position.y = 1.12;
    torso.castShadow = true;

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 20, 16), _skinMat);
    head.position.y = 1.66;
    head.castShadow = true;

    const body = new THREE.Group();
    body.add(lowerWrap, torso, head);
    // Expressive face oriented toward approaching player (+Z)
    addExpressiveFace(body, 1.66, 0.26, 1, {
      isFemale,
      skinMat: _skinMat,
    });

    const leftArm = new THREE.Group();
    const rightArm = new THREE.Group();
    leftArm.position.set(-0.34, 1.34, 0);
    rightArm.position.set(0.34, 1.34, 0);

    const sleeveGeo = new THREE.CylinderGeometry(0.08, 0.09, 0.46, 8);
    const lS = new THREE.Mesh(sleeveGeo, robeMat);
    lS.position.y = -0.22;
    const rS = new THREE.Mesh(sleeveGeo, robeMat);
    rS.position.y = -0.22;
    leftArm.add(lS);
    rightArm.add(rS);

    // Small kitab/book carried against chest/right side
    const kitab = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.32, 0.1),
      new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.7 }),
    );
    kitab.position.set(0.08, -0.34, 0.16);
    rightArm.add(kitab);

    body.add(leftArm, rightArm, leftLeg, rightLeg);

    if (isFemale) {
      const hijab = new THREE.Mesh(
        new THREE.SphereGeometry(0.295, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.72),
        accentMat,
      );
      hijab.position.y = 1.68;
      const drape = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.39, 0.44, 12), accentMat);
      drape.position.set(0, 1.44, -0.03);
      body.add(hijab, drape);
    } else {
      const peci = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.25, 0.18, 14), peciMat);
      peci.position.y = 1.87;
      peci.scale.set(0.95, 1, 1.1);
      body.add(peci);
    }

    g.add(body);
    g.userData.walkerRig = { body, leftArm, rightArm, leftLeg, rightLeg };
  } else {
    // Gentle courtyard water puddle (light hazard: jump over or ustadz approaches!)
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(1.05, 1.1, 0.03, 20),
      new THREE.MeshStandardMaterial({
        color: 0x1e4e5f,
        roughness: 0.3,
        metalness: 0.2,
        transparent: true,
        opacity: 0.4,
      }),
    );
    rim.position.y = 0.02;
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.04, 20), _puddleMat);
    pool.position.y = 0.03;
    g.add(rim, pool);
  }

  return g;
}

export function buildStageGate(): THREE.Group {
  const g = new THREE.Group();
  const pillarMat = new THREE.MeshStandardMaterial({
    color: 0xede6d8,
    roughness: 0.65,
    metalness: 0.05,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf5c451,
    emissive: 0xd99616,
    emissiveIntensity: 0.45,
    roughness: 0.25,
    metalness: 0.85,
  });
  const stripMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.7,
    roughness: 0.25,
  });

  // Ground lap threshold line across all 3 lanes
  const line = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.05, 0.65), stripMat);
  line.position.y = 0.025;
  g.add(line);

  // Twin ceremonial pillars + overhead golden arch bar
  [-4.4, 4.4].forEach((x) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.65, 5.6, 0.65), pillarMat);
    p.position.set(x, 2.8, 0);
    const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), goldMat);
    cap.position.set(x, 5.95, 0);
    g.add(p, cap);
  });

  const bar = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.48, 0.6), goldMat);
  bar.position.set(0, 5.35, 0);
  g.add(bar);

  return g;
}

export function buildCollectibleMesh(kind: CollectibleKind): THREE.Group {
  const g = new THREE.Group();

  if (kind === 'coin') {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.09, 20), _brassMat);
    disc.rotation.x = Math.PI / 2;
    disc.castShadow = true;
    const inner = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.035, 8, 16),
      new THREE.MeshStandardMaterial({
        color: 0xfff3c4,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.35,
        roughness: 0.18,
        metalness: 0.9,
      }),
    );
    g.add(disc, inner);
  } else if (kind === 'shield') {
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.46, 0),
      new THREE.MeshStandardMaterial({
        color: 0x34d399,
        emissive: 0x10b981,
        emissiveIntensity: 0.7,
        roughness: 0.2,
        metalness: 0.4,
      }),
    );
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.055, 8, 24), _brassMat);
    g.add(core, ring);
  } else if (kind === 'boost') {
    const core = new THREE.Mesh(
      new THREE.ConeGeometry(0.36, 0.85, 6),
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xd97706,
        emissiveIntensity: 0.8,
        roughness: 0.2,
        metalness: 0.75,
      }),
    );
    core.rotation.z = Math.PI / 6;
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.05, 8, 24), _brassMat);
    g.add(core, halo);
  } else {
    // Magnet
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(0.36, 0.11, 10, 18, Math.PI),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.65,
        roughness: 0.25,
        metalness: 0.6,
      }),
    );
    arch.rotation.z = Math.PI;
    const tipL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), _creamPageMat);
    tipL.position.set(-0.36, 0.1, 0);
    const tipR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), _creamPageMat);
    tipR.position.set(0.36, 0.1, 0);
    g.add(arch, tipL, tipR);
  }

  return g;
}

/**
 * Distant iconic Masjid Al-Mukaromah silhouette anchored ahead of the runner
 * so night mode and day mode both showcase a serene, breathtaking pesantren horizon.
 */
export function buildMosqueSkyline(): {
  group: THREE.Group;
  windowMats: THREE.MeshStandardMaterial[];
  crescentMat: THREE.MeshStandardMaterial;
  moonGroup: THREE.Group;
} {
  const group = new THREE.Group();
  const windowMats: THREE.MeshStandardMaterial[] = [];

  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xded9cf,
    roughness: 0.78,
    metalness: 0.05,
  });
  const domeMat = new THREE.MeshStandardMaterial({
    color: 0x1e6b5b,
    roughness: 0.38,
    metalness: 0.32,
  });
  const crescentMat = new THREE.MeshStandardMaterial({
    color: 0xf6d482,
    emissive: 0xe6b44c,
    emissiveIntensity: 0.45,
    roughness: 0.25,
    metalness: 0.85,
  });
  const winMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.85,
    roughness: 0.3,
  });
  windowMats.push(winMat);

  // Main prayer hall facade
  const hall = new THREE.Mesh(new THREE.BoxGeometry(36, 12, 16), wallMat);
  hall.position.set(0, 6, 0);
  group.add(hall);

  // Central grand dome (bulbous silhouette via scaled sphere)
  const dome = new THREE.Mesh(new THREE.SphereGeometry(9.2, 24, 18), domeMat);
  dome.position.set(0, 14.5, 0);
  dome.scale.set(1, 0.88, 1);
  group.add(dome);

  const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 3.6, 8), crescentMat);
  finial.position.set(0, 23.6, 0);
  group.add(finial);

  const miniCrescent = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.16, 8, 16, Math.PI * 1.4), crescentMat);
  miniCrescent.position.set(0, 25.8, 0);
  miniCrescent.rotation.z = Math.PI * 0.25;
  group.add(miniCrescent);

  // Flanking smaller domes
  [-11.5, 11.5].forEach((x) => {
    const subDome = new THREE.Mesh(new THREE.SphereGeometry(4.2, 16, 12), domeMat);
    subDome.position.set(x, 12.6, 0);
    subDome.scale.set(1, 0.85, 1);
    group.add(subDome);
  });

  // Twin graceful minarets
  [-20, 20].forEach((x) => {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.4, 24, 12), wallMat);
    base.position.set(x, 12, 0);
    const balcony = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.2, 1.2, 12), _brassMat);
    balcony.position.set(x, 22, 0);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.6, 9, 12), wallMat);
    upper.position.set(x, 27, 0);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.5, 5.2, 12), domeMat);
    spire.position.set(x, 33.8, 0);
    const spireGlow = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), crescentMat);
    spireGlow.position.set(x, 36.8, 0);
    group.add(base, balcony, upper, spire, spireGlow);
  });

  // Warm illuminated arched windows along facade
  for (let i = -3; i <= 3; i++) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(2.2, 4.4, 0.4), winMat);
    w.position.set(i * 4.4, 5.4, 8.1);
    group.add(w);
  }

  // Glowing crescent moon hovering serenely over the mosque in night mode
  const moonGroup = new THREE.Group();
  moonGroup.position.set(14, 41, -18);
  const moonMain = new THREE.Mesh(
    new THREE.SphereGeometry(4.8, 20, 16),
    new THREE.MeshBasicMaterial({ color: 0xfef3c7 }),
  );
  const moonMask = new THREE.Mesh(
    new THREE.SphereGeometry(4.35, 20, 16),
    new THREE.MeshBasicMaterial({ color: 0x0c1b29 }),
  );
  moonMask.position.set(-2.1, 1.1, 1.6);
  const moonAura = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: _glowHaloTex,
      color: 0xffe49e,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  moonAura.scale.set(28, 28, 1);
  moonAura.position.set(0, 0, -2.5);
  moonGroup.add(moonAura, moonMain, moonMask);
  group.add(moonGroup);

  return { group, windowMats, crescentMat, moonGroup };
}

export function buildLanternPost(
  lanternGlowMat: THREE.MeshStandardMaterial,
  haloMat?: THREE.SpriteMaterial,
): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.36, 10), _brassMat);
  base.position.y = 0.18;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 4.4, 10), _darkWoodMat);
  post.position.y = 2.2;
  post.castShadow = true;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.09, 0.09), _darkWoodMat);
  arm.position.set(0.48, 4.32, 0);
  const scroll = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 8, 14, Math.PI), _brassMat);
  scroll.position.set(0.26, 4.14, 0);
  scroll.rotation.z = -Math.PI / 2;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.3, 8), _brassMat);
  cap.position.set(0.95, 4.04, 0);
  const glass = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 1), lanternGlowMat);
  glass.position.set(0.95, 3.74, 0);
  glass.scale.set(1, 1.28, 1);
  const foot = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.18, 8), _brassMat);
  foot.position.set(0.95, 3.4, 0);
  foot.rotation.x = Math.PI;
  g.add(base, post, arm, scroll, cap, glass, foot);

  if (haloMat) {
    const halo = new THREE.Sprite(haloMat);
    halo.position.set(0.95, 3.74, 0);
    halo.scale.set(2.9, 2.9, 1);
    g.add(halo);
  }
  return g;
}

export function buildMinimalTree(isCypress: boolean): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({
    map: _darkWoodTex,
    roughness: 0.9,
  });
  const leafDarkMat = new THREE.MeshPhysicalMaterial({
    color: isCypress ? 0x174437 : 0x225a41,
    roughness: 0.78,
    sheen: 0.35,
    sheenRoughness: 0.75,
    sheenColor: new THREE.Color(0x6bbf8a),
  });
  const leafLightMat = new THREE.MeshPhysicalMaterial({
    color: isCypress ? 0x24614f : 0x357e58,
    roughness: 0.72,
    sheen: 0.4,
    sheenRoughness: 0.7,
    sheenColor: new THREE.Color(0x9be09e),
  });

  if (isCypress) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 1.8, 10), trunkMat);
    trunk.position.y = 0.9;
    trunk.castShadow = true;
    const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.22, 3.2, 10), leafDarkMat);
    c1.position.y = 2.8;
    c1.castShadow = true;
    const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.96, 2.9, 10), leafLightMat);
    c2.position.y = 4.25;
    c2.castShadow = true;
    const c3 = new THREE.Mesh(new THREE.ConeGeometry(0.62, 2.2, 10), leafLightMat);
    c3.position.y = 5.5;
    g.add(trunk, c1, c2, c3);
  } else {
    // Lush layered courtyard date palm
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.38, 5.2, 10), trunkMat);
    trunk.position.y = 2.6;
    trunk.rotation.z = 0.08;
    trunk.castShadow = true;
    g.add(trunk);
    for (let i = 0; i < 8; i++) {
      const frond = new THREE.Mesh(
        new THREE.ConeGeometry(0.46, 2.9, 6),
        i % 2 === 0 ? leafDarkMat : leafLightMat,
      );
      frond.position.set(-0.2, 5.2, 0);
      const angle = (i / 8) * Math.PI * 2;
      frond.rotation.z = Math.cos(angle) * 1.18;
      frond.rotation.x = Math.sin(angle) * 1.18;
      frond.castShadow = true;
      g.add(frond);
    }
  }
  return g;
}

export function getGlowHaloTexture(): THREE.CanvasTexture {
  return _glowHaloTex;
}

export interface VehicleRig {
  group: THREE.Group;
  id: VehicleId;
  seatY: number;
  isHover: boolean;
  isBackMounted: boolean;
  wheels: THREE.Object3D[];
  legs: THREE.Object3D[];
  tail?: THREE.Object3D;
  flames: THREE.Object3D[];
}

export function buildVehicleMesh(id: VehicleId, level = 1): VehicleRig {
  const group = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const legs: THREE.Object3D[] = [];
  const flames: THREE.Object3D[] = [];

  if (id === 'foot') {
    return { group, id, seatY: 0, isHover: false, isBackMounted: false, wheels, legs, flames };
  }

  const trimColor = level >= 3 ? 0x38bdf8 : level === 2 ? 0xfbbf24 : 0xd9b36c;
  const trimMat = new THREE.MeshPhysicalMaterial({
    color: trimColor,
    emissive: level >= 3 ? 0x0284c7 : level === 2 ? 0xd97706 : 0x000000,
    emissiveIntensity: level >= 3 ? 0.55 : level === 2 ? 0.28 : 0,
    metalness: 0.9,
    roughness: 0.2,
    clearcoat: 0.5,
  });

  if (id === 'bicycle') {
    const frameMat = new THREE.MeshPhysicalMaterial({
      color: 0x0d9488,
      metalness: 0.72,
      roughness: 0.25,
      clearcoat: 0.8,
      clearcoatRoughness: 0.14,
    });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x181c20, roughness: 0.88 });
    const chromeMat = new THREE.MeshPhysicalMaterial({
      color: 0xe5e7eb,
      metalness: 0.95,
      roughness: 0.16,
    });

    // Two spoked wheels aligned along Z axis (facing -Z)
    [-0.78, 0.72].forEach((wz) => {
      const wheel = new THREE.Group();
      wheel.position.set(0, 0.42, wz);
      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.045, 10, 24), tireMat);
      tire.rotation.y = Math.PI / 2;
      tire.castShadow = true;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.02, 8, 20), chromeMat);
      rim.rotation.y = Math.PI / 2;
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 10), trimMat);
      hub.rotation.z = Math.PI / 2;
      wheel.add(tire, rim, hub);
      for (let s = 0; s < 4; s++) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.68, 0.015), chromeMat);
        spoke.rotation.x = (s / 4) * Math.PI;
        wheel.add(spoke);
      }
      group.add(wheel);
      wheels.push(wheel);
    });

    // Classic diamond onthel frame
    const topTube = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.05, 8), frameMat);
    topTube.position.set(0, 0.78, -0.02);
    topTube.rotation.x = Math.PI / 2;
    const downTube = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.95, 8), frameMat);
    downTube.position.set(0, 0.56, -0.32);
    downTube.rotation.x = -0.82;
    const seatPost = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.62, 8), frameMat);
    seatPost.position.set(0, 0.68, 0.34);
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.78, 8), chromeMat);
    fork.position.set(0, 0.72, -0.66);
    fork.rotation.x = 0.25;
    // Handlebars & brass bell
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.72, 8), chromeMat);
    bar.position.set(0, 1.08, -0.56);
    bar.rotation.z = Math.PI / 2;
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), _brassMat);
    bell.position.set(0.22, 1.12, -0.56);
    // Warm front headlight
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfbbf24, emissiveIntensity: 1.4 }),
    );
    lamp.position.set(0, 0.88, -0.78);
    // Leather saddle
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.34), _darkWoodMat);
    saddle.position.set(0, 0.96, 0.32);
    // Level trim ring
    const badge = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.02, 8, 16), trimMat);
    badge.position.set(0, 0.68, -0.02);

    group.add(topTube, downTube, seatPost, fork, bar, bell, lamp, saddle, badge);
    return { group, id, seatY: 0.42, isHover: false, isBackMounted: false, wheels, legs, flames };
  }

  if (id === 'motorcycle') {
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0xb91c1c,
      metalness: 0.75,
      roughness: 0.22,
      clearcoat: 0.95,
      clearcoatRoughness: 0.08,
    });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.86 });
    const chromeMat = new THREE.MeshPhysicalMaterial({
      color: 0xd1d5db,
      metalness: 0.95,
      roughness: 0.14,
    });

    [-0.84, 0.78].forEach((wz) => {
      const wheel = new THREE.Group();
      wheel.position.set(0, 0.4, wz);
      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.11, 12, 24), tireMat);
      tire.rotation.y = Math.PI / 2;
      tire.castShadow = true;
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 14), trimMat);
      rim.rotation.z = Math.PI / 2;
      wheel.add(tire, rim);
      group.add(wheel);
      wheels.push(wheel);
    });

    // Sleek sculpted tank & body chassis
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.38, 1.55), bodyMat);
    chassis.position.set(0, 0.62, -0.02);
    chassis.castShadow = true;
    const tank = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 12), bodyMat);
    tank.scale.set(0.85, 0.75, 1.45);
    tank.position.set(0, 0.88, -0.34);
    tank.castShadow = true;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.72), _shoeMat);
    seat.position.set(0, 0.82, 0.35);
    // Front fairing & bright headlight
    const fairing = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.42, 0.32), bodyMat);
    fairing.position.set(0, 0.92, -0.78);
    fairing.rotation.x = -0.32;
    const headlight = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xfffbeb, emissive: 0xfef08a, emissiveIntensity: 2.2 }),
    );
    headlight.position.set(0, 0.92, -0.94);
    // Twin chrome exhaust pipes
    [-0.31, 0.31].forEach((ex) => {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 1.1, 10), chromeMat);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(ex, 0.42, 0.56);
      group.add(pipe);
    });
    // Handlebars & rear glowing brake light
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.86, 8), chromeMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 1.14, -0.64);
    const tailLight = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.09, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xff4d4d, emissive: 0xef4444, emissiveIntensity: 2.0 }),
    );
    tailLight.position.set(0, 0.78, 0.84);
    // Side speed trim stripes
    const trimBar = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.06, 1.15), trimMat);
    trimBar.position.set(0, 0.72, -0.05);

    group.add(chassis, tank, seat, fairing, headlight, bar, tailLight, trimBar);
    return { group, id, seatY: 0.48, isHover: false, isBackMounted: false, wheels, legs, flames };
  }

  if (id === 'horse') {
    const coatMat = new THREE.MeshPhysicalMaterial({
      color: 0x8b4a26,
      roughness: 0.68,
      sheen: 0.55,
      sheenRoughness: 0.52,
      sheenColor: new THREE.Color(0xc97b49),
    });
    const maneMat = new THREE.MeshStandardMaterial({ color: 0x261710, roughness: 0.88 });
    const saddleMat = new THREE.MeshPhysicalMaterial({
      color: 0x0f766e,
      roughness: 0.62,
      sheen: 0.6,
      sheenRoughness: 0.5,
    });

    // Sculpted horse barrel body
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 1.55, 16), coatMat);
    body.rotation.x = Math.PI / 2;
    body.position.set(0, 1.02, 0.05);
    body.castShadow = true;
    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.4, 14, 12), coatMat);
    chest.position.set(0, 1.02, -0.68);
    const rump = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), coatMat);
    rump.position.set(0, 1.02, 0.78);

    // Ornate pesantren saddle blanket with gold trim
    const blanket = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.34, 0.76), saddleMat);
    blanket.position.set(0, 1.24, 0.08);
    const goldEdge = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.06, 0.8), trimMat);
    goldEdge.position.set(0, 1.08, 0.08);

    // Arched neck & sculpted head facing -Z
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 0.82, 12), coatMat);
    neck.position.set(0, 1.48, -0.78);
    neck.rotation.x = 0.42;
    neck.castShadow = true;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, 0.62), coatMat);
    head.position.set(0, 1.82, -1.12);
    head.rotation.x = 0.32;
    head.castShadow = true;
    const mane = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.75, 0.18), maneMat);
    mane.position.set(0, 1.56, -0.62);
    mane.rotation.x = 0.42;

    // Alert pointed ears & golden bridle
    [-0.09, 0.09].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 8), coatMat);
      ear.position.set(ex, 2.02, -0.94);
      group.add(ear);
    });
    const bridle = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 8, 14), trimMat);
    bridle.position.set(0, 1.76, -1.24);
    bridle.rotation.y = Math.PI / 2;

    // 4 animated galloping legs with dark hooves
    const legPos = [
      [-0.24, 0.76, -0.58],
      [0.24, 0.76, -0.58],
      [-0.24, 0.76, 0.64],
      [0.24, 0.76, 0.64],
    ];
    legPos.forEach(([lx, ly, lz]) => {
      const legPivot = new THREE.Group();
      legPivot.position.set(lx, ly, lz);
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.075, 0.7, 10), coatMat);
      upper.position.y = -0.35;
      upper.castShadow = true;
      const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.095, 0.12, 10), maneMat);
      hoof.position.y = -0.72;
      legPivot.add(upper, hoof);
      group.add(legPivot);
      legs.push(legPivot);
    });

    // Flowing swishing tail
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 1.18, 1.06);
    const tailMesh = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.85, 8), maneMat);
    tailMesh.position.set(0, -0.38, 0.12);
    tailMesh.rotation.x = 0.35;
    tailPivot.add(tailMesh);

    group.add(body, chest, rump, blanket, goldEdge, neck, head, mane, bridle, tailPivot);
    return {
      group,
      id,
      seatY: 0.72,
      isHover: false,
      isBackMounted: false,
      wheels,
      legs,
      tail: tailPivot,
      flames,
    };
  }

  // Rocket Pack (back-mounted gleaming twin-thruster jetpack!)
  const hullMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0,
    metalness: 0.9,
    roughness: 0.2,
    clearcoat: 0.85,
  });
  const flameOuterMat = new THREE.MeshBasicMaterial({
    color: level >= 3 ? 0x38bdf8 : 0xf59e0b,
    transparent: true,
    opacity: 0.82,
  });
  const flameCoreMat = new THREE.MeshBasicMaterial({
    color: 0xfffbeb,
  });

  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.42, 0.22), trimMat);
  bridge.position.set(0, 1.18, 0.38);
  group.add(bridge);

  [-0.24, 0.24].forEach((tx) => {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.78, 14), hullMat);
    tank.position.set(tx, 1.16, 0.48);
    tank.castShadow = true;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.24, 14), trimMat);
    cap.position.set(tx, 1.66, 0.48);
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.16, 12), _shoeMat);
    nozzle.position.set(tx, 0.72, 0.48);

    // Side stabilizer winglet
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.32, 0.05), trimMat);
    fin.position.set(tx + (tx < 0 ? -0.18 : 0.18), 0.98, 0.5);

    // Animated jet exhaust flame cone
    const flameGroup = new THREE.Group();
    flameGroup.position.set(tx, 0.64, 0.48);
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.75, 10), flameOuterMat);
    outer.position.y = -0.36;
    outer.rotation.x = Math.PI;
    const core = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.48, 8), flameCoreMat);
    core.position.y = -0.22;
    core.rotation.x = Math.PI;
    flameGroup.add(outer, core);
    flames.push(flameGroup);

    group.add(tank, cap, nozzle, fin, flameGroup);
  });

  return { group, id, seatY: 0.36, isHover: true, isBackMounted: true, wheels, legs, flames };
}

export interface PesantrenBuildingMaterials {
  facadeMat: THREE.MeshStandardMaterial;
  sideWallMat: THREE.MeshStandardMaterial;
  roofMat: THREE.MeshStandardMaterial;
  trimMat: THREE.MeshStandardMaterial;
  windowGlowMat: THREE.MeshStandardMaterial;
}

/**
 * Builds one rich 3D pesantren flanking building whose front facade faces +Z.
 * Caller rotates +PI/2 on the left side and -PI/2 on the right side so facades face the track.
 * - variant 0: Asrama & Pendopo Kayu Santri (tiered hipped terracotta roof, timber veranda)
 * - variant 1: Masjid Agung & Menara Kubah Emas (emerald/gold dome, slender minaret, merlons)
 * - variant 2: Madrasah & Perpustakaan Kitab (scholar hall, stepped sapphire dome, side wing)
 */
export function buildPesantrenBuildingGroup(
  variant: 0 | 1 | 2,
  mats: PesantrenBuildingMaterials,
  tallAccent = false,
): THREE.Group {
  const g = new THREE.Group();

  // Order for BoxGeometry material array: [+x, -x, +y, -y, +z (front), -z (back)]
  const boxMats = [
    mats.sideWallMat,
    mats.sideWallMat,
    mats.sideWallMat,
    mats.sideWallMat,
    mats.facadeMat,
    mats.sideWallMat,
  ];

  if (variant === 0) {
    // Asrama Santri & Serambi Kayu (wide cozy dormitory)
    const width = tallAccent ? 14.5 : 13.0;
    const height = tallAccent ? 7.8 : 6.6;
    const depth = 6.8;

    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.9, 0.55, depth + 1.2),
      mats.trimMat,
    );
    plinth.position.set(0, 0.275, 0.2);
    plinth.receiveShadow = true;

    const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), boxMats);
    body.position.set(0, 0.55 + height / 2, 0);
    body.receiveShadow = true;
    g.add(plinth, body);

    // Projecting wooden veranda porch awning on +Z front
    const awning = new THREE.Mesh(new THREE.BoxGeometry(width + 0.6, 0.28, 2.1), mats.roofMat);
    awning.position.set(0, 3.65, depth / 2 + 0.72);
    awning.rotation.x = 0.24;
    g.add(awning);

    // Veranda support pillars
    for (let i = -2; i <= 2; i++) {
      const px = i * (width * 0.21);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 3.3, 8), mats.trimMat);
      col.position.set(px, 1.9, depth / 2 + 1.45);
      g.add(col);
    }

    // Two-tier hipped Joglo/terracotta roof
    const lowerRoof = new THREE.Mesh(new THREE.ConeGeometry(width * 0.68, 2.5, 4), mats.roofMat);
    lowerRoof.position.set(0, 0.55 + height + 1.15, 0);
    lowerRoof.rotation.y = Math.PI / 4;
    lowerRoof.scale.set(1.12, 1, 0.68);
    g.add(lowerRoof);

    const upperRoof = new THREE.Mesh(new THREE.ConeGeometry(width * 0.34, 2.1, 4), mats.roofMat);
    upperRoof.position.set(0, 0.55 + height + 2.85, 0);
    upperRoof.rotation.y = Math.PI / 4;
    upperRoof.scale.set(1.05, 1, 0.78);
    g.add(upperRoof);

    // Warm hanging veranda lanterns
    [-width * 0.28, width * 0.28].forEach((lx) => {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), mats.windowGlowMat);
      bulb.position.set(lx, 3.05, depth / 2 + 1.25);
      g.add(bulb);
    });

    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.7, 8), _brassMat);
    finial.position.set(0, 0.55 + height + 4.15, 0);
    g.add(finial);
  } else if (variant === 1) {
    // Masjid Agung & Menara Kubah Emas
    const width = 12.6;
    const height = tallAccent ? 8.2 : 7.0;
    const depth = 7.4;

    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(width + 1.0, 0.65, depth + 1.0),
      mats.trimMat,
    );
    plinth.position.y = 0.325;
    plinth.receiveShadow = true;

    const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), boxMats);
    body.position.set(0, 0.65 + height / 2, 0);
    body.receiveShadow = true;
    g.add(plinth, body);

    // Ornate roof parapet & decorative merlons
    const cornice = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.5, 0.45, depth + 0.5),
      mats.trimMat,
    );
    cornice.position.y = 0.65 + height + 0.22;
    g.add(cornice);

    // Grand emerald ribbed dome + gold crescent finial
    const domeDrum = new THREE.Mesh(
      new THREE.CylinderGeometry(2.75, 2.95, 1.35, 16),
      mats.sideWallMat,
    );
    domeDrum.position.set(0, 0.65 + height + 1.0, 0);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(2.85, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2),
      mats.roofMat,
    );
    dome.position.set(0, 0.65 + height + 1.5, 0);
    dome.scale.set(1, 1.08, 1);
    const domeRing = new THREE.Mesh(new THREE.TorusGeometry(2.82, 0.14, 8, 24), _brassMat);
    domeRing.rotation.x = Math.PI / 2;
    domeRing.position.set(0, 0.65 + height + 1.58, 0);
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 1.8, 8), _brassMat);
    spire.position.set(0, 0.65 + height + 4.9, 0);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), _brassMat);
    orb.position.set(0, 0.65 + height + 5.1, 0);
    g.add(domeDrum, dome, domeRing, spire, orb);

    // Twin smaller corner accent domes or tall slender minaret
    if (tallAccent) {
      const mX = width * 0.46;
      const tower = new THREE.Mesh(
        new THREE.CylinderGeometry(0.75, 1.02, 12.2, 12),
        mats.sideWallMat,
      );
      tower.position.set(mX, 6.1, depth * 0.18);
      const balcony = new THREE.Mesh(
        new THREE.CylinderGeometry(1.18, 0.96, 0.42, 12),
        _brassMat,
      );
      balcony.position.set(mX, 10.6, depth * 0.18);
      const mDome = new THREE.Mesh(new THREE.ConeGeometry(0.86, 2.3, 12), mats.roofMat);
      mDome.position.set(mX, 12.85, depth * 0.18);
      const mGlow = new THREE.Mesh(
        new THREE.CylinderGeometry(0.68, 0.68, 0.85, 12),
        mats.windowGlowMat,
      );
      mGlow.position.set(mX, 11.4, depth * 0.18);
      g.add(tower, balcony, mGlow, mDome);
    } else {
      [-3.8, 3.8].forEach((dx) => {
        const subDome = new THREE.Mesh(
          new THREE.SphereGeometry(1.15, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2),
          mats.roofMat,
        );
        subDome.position.set(dx, 0.65 + height + 0.45, 0.6);
        g.add(subDome);
      });
    }

    // Glowing front entrance portico arch
    const portico = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.8, 1.35), mats.trimMat);
    portico.position.set(0, 2.35, depth / 2 + 0.55);
    const doorGlow = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.8, 0.18), mats.windowGlowMat);
    doorGlow.position.set(0, 2.0, depth / 2 + 1.18);
    g.add(portico, doorGlow);
  } else {
    // Madrasah & Perpustakaan Kitab (scholarly hall with sapphire dome & side arches)
    const width = tallAccent ? 14.0 : 12.8;
    const height = tallAccent ? 7.4 : 6.4;
    const depth = 6.6;

    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.8, 0.5, depth + 0.9),
      mats.trimMat,
    );
    plinth.position.y = 0.25;
    plinth.receiveShadow = true;

    const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), boxMats);
    body.position.set(0, 0.5 + height / 2, 0);
    body.receiveShadow = true;
    g.add(plinth, body);

    // Overhanging cornice molding
    const eave = new THREE.Mesh(new THREE.BoxGeometry(width + 0.9, 0.36, depth + 1.0), mats.roofMat);
    eave.position.y = 0.5 + height + 0.18;
    g.add(eave);

    // Stepped pyramid scholar roof crowned with an octagonal skylight lantern
    const roofBase = new THREE.Mesh(
      new THREE.CylinderGeometry(width * 0.34, width * 0.54, 1.85, 8),
      mats.roofMat,
    );
    roofBase.position.set(0, 0.5 + height + 1.2, 0);
    roofBase.scale.set(1.3, 1, 0.72);
    const skylight = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.25, 1.05, 8),
      mats.windowGlowMat,
    );
    skylight.position.set(0, 0.5 + height + 2.45, 0);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.5, 1.15, 8), mats.roofMat);
    cap.position.set(0, 0.5 + height + 3.45, 0);
    const goldTop = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), _brassMat);
    goldTop.position.set(0, 0.5 + height + 4.18, 0);
    g.add(roofBase, skylight, cap, goldTop);

    // Front glowing study lanterns flanking center door
    [-3.6, 0, 3.6].forEach((lx) => {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.55, 0.22), mats.windowGlowMat);
      lamp.position.set(lx, 3.1, depth / 2 + 0.15);
      g.add(lamp);
    });
  }

  return g;
}


