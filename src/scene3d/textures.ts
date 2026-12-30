import * as THREE from 'three';
import type { NpcExpression, NpcGender } from '../core/types';

/**
 * Lightweight procedural Canvas texture factory.
 * Generates high-craft Song-dynasty architectural, silk brocade, calligraphy,
 * and stylized porcelain face textures at runtime — 0 KB external asset downloads.
 */

export function createStonePavingTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1d2433';
  ctx.fillRect(0, 0, 512, 512);

  const size = 64;
  for (let row = 0; row < 8; row++) {
    const offset = (row % 2) * 32;
    for (let col = -1; col < 9; col++) {
      const x = col * size + offset;
      const y = row * size;
      const hash = Math.abs(Math.sin(row * 17.3 + col * 31.7) * 43758.5453) % 1;
      const base = 36 + Math.floor(hash * 16);
      const grad = ctx.createLinearGradient(x, y, x + size, y + size);
      grad.addColorStop(0, `rgb(${base + 4}, ${base + 9}, ${base + 19})`);
      grad.addColorStop(1, `rgb(${base - 3}, ${base + 2}, ${base + 11})`);
      ctx.fillStyle = grad;
      ctx.fillRect(x + 2, y + 2, size - 4, size - 4);

      // Subtle weathered marble speckle
      ctx.fillStyle = 'rgba(210, 224, 245, 0.035)';
      ctx.fillRect(x + 6 + (hash * 22), y + 8, 16, 4);

      // Fine carved stone seam highlight
      ctx.strokeStyle = 'rgba(196, 184, 156, 0.11)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 2.5, y + 2.5, size - 5, size - 5);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBrocadeCarpetTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Deep imperial lacquer crimson base
  const grad = ctx.createRadialGradient(256, 256, 40, 256, 256, 360);
  grad.addColorStop(0, '#6e1e2b');
  grad.addColorStop(0.7, '#4f1520');
  grad.addColorStop(1, '#360e16');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Outer & inner golden fretwork borders (回纹金边)
  ctx.strokeStyle = 'rgba(226, 186, 112, 0.72)';
  ctx.lineWidth = 7;
  ctx.strokeRect(18, 18, 476, 476);
  ctx.lineWidth = 2.5;
  ctx.strokeRect(32, 32, 448, 448);

  // Repeating key-fret border motif
  ctx.strokeStyle = 'rgba(226, 186, 112, 0.42)';
  ctx.lineWidth = 2;
  for (let i = 44; i < 468; i += 28) {
    ctx.strokeRect(i, 42, 16, 12);
    ctx.strokeRect(i, 458, 16, 12);
    ctx.strokeRect(42, i, 12, 16);
    ctx.strokeRect(458, i, 12, 16);
  }

  // Central lotus & cloud medallion
  ctx.save();
  ctx.translate(256, 256);
  ctx.strokeStyle = 'rgba(236, 200, 126, 0.52)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, 108, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 92, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 12; i++) {
    ctx.save();
    ctx.rotate((i / 12) * Math.PI * 2);
    ctx.beginPath();
    ctx.ellipse(0, -56, 14, 34, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.fillStyle = 'rgba(235, 198, 125, 0.25)';
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPlaqueTexture(text: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 160);
  grad.addColorStop(0, '#1e1312');
  grad.addColorStop(0.5, '#140c0c');
  grad.addColorStop(1, '#221412');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 160);

  // Gilded double border
  ctx.strokeStyle = '#d9b164';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 144);
  ctx.strokeStyle = 'rgba(235, 200, 131, 0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, 476, 124);

  // Small vermilion seal on left
  ctx.fillStyle = '#b42c2c';
  ctx.fillRect(36, 56, 26, 48);
  ctx.fillStyle = '#f8e6c1';
  ctx.font = 'bold 16px "Noto Serif SC", "Songti SC", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('墨', 49, 71);
  ctx.fillText('印', 49, 91);

  // Main gilded calligraphy plaque text
  ctx.fillStyle = '#f4d38c';
  ctx.shadowColor = 'rgba(255, 214, 122, 0.45)';
  ctx.shadowBlur = 10;
  ctx.font = 'bold 62px "Noto Serif SC", "Songti SC", "STSong", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 272, 84);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createInkScreenTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Aged silk Xuan paper gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#eee2c9');
  grad.addColorStop(0.55, '#dac7a3');
  grad.addColorStop(1, '#baa37d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle silk weave texture
  ctx.strokeStyle = 'rgba(120, 92, 52, 0.05)';
  ctx.lineWidth = 1;
  for (let y = 0; y < 512; y += 6) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Far misty mountains (Song shanshui wash)
  const drawRange = (yBase: number, peakH: number, color: string, shift: number) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, yBase);
    ctx.quadraticCurveTo(110 + shift, yBase - peakH, 230, yBase - peakH * 0.42);
    ctx.quadraticCurveTo(360 - shift, yBase - peakH * 1.12, 512, yBase - peakH * 0.35);
    ctx.lineTo(512, 512);
    ctx.lineTo(0, 512);
    ctx.closePath();
    ctx.fill();
  };
  drawRange(310, 120, 'rgba(42, 54, 70, 0.22)', 18);
  drawRange(370, 115, 'rgba(28, 36, 48, 0.38)', -15);
  drawRange(435, 92, 'rgba(18, 24, 34, 0.52)', 24);

  // Golden harvest moon
  const moonGrad = ctx.createRadialGradient(382, 112, 6, 382, 112, 54);
  moonGrad.addColorStop(0, 'rgba(255, 243, 200, 0.92)');
  moonGrad.addColorStop(0.55, 'rgba(228, 186, 108, 0.45)');
  moonGrad.addColorStop(1, 'rgba(228, 186, 108, 0)');
  ctx.fillStyle = moonGrad;
  ctx.beginPath();
  ctx.arc(382, 112, 54, 0, Math.PI * 2);
  ctx.fill();

  // Expressive gnarled ink plum branch
  ctx.strokeStyle = 'rgba(44, 28, 22, 0.82)';
  ctx.lineCap = 'round';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(22, 246);
  ctx.bezierCurveTo(95, 215, 165, 198, 244, 134);
  ctx.stroke();

  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(126, 202);
  ctx.quadraticCurveTo(182, 142, 265, 108);
  ctx.stroke();

  // Delicate crimson plum blossoms
  const blossoms = [
    [98, 212], [122, 196], [148, 182], [176, 166], [202, 148],
    [232, 132], [192, 128], [218, 114], [250, 108], [164, 196],
    [136, 168], [214, 162], [82, 226], [268, 118],
  ];
  for (const [bx, by] of blossoms) {
    ctx.fillStyle = 'rgba(186, 54, 78, 0.85)';
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(bx + Math.cos(a) * 4, by + Math.sin(a) * 4, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f6d68e';
    ctx.beginPath();
    ctx.arc(bx, by, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Vermilion calligraphy seal
  ctx.fillStyle = 'rgba(176, 40, 40, 0.78)';
  ctx.fillRect(434, 422, 28, 28);

  // Lacquer border frame
  ctx.strokeStyle = 'rgba(116, 82, 42, 0.72)';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 496);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Delicate silk damask brocade pattern for character Hanfu robes */
export function createSilkBrocadeTexture(baseHex: string, accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, baseHex);
  grad.addColorStop(1, '#11131b');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle vertical silk sheen gradient
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  ctx.globalAlpha = 1;

  // Fine cloud scroll damask motif
  ctx.strokeStyle = accentHex;
  ctx.globalAlpha = 0.22;
  ctx.lineWidth = 1.6;
  for (let y = 24; y < 256; y += 48) {
    for (let x = 24; x < 256; x += 64) {
      const ox = (y % 96 === 24 ? 0 : 32) + x;
      ctx.beginPath();
      ctx.arc(ox, y, 10, Math.PI, Math.PI * 2);
      ctx.arc(ox + 12, y, 7, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Ornate lower hem gold trim
  ctx.globalAlpha = 0.58;
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 232, 256, 5);
  ctx.globalAlpha = 0.34;
  ctx.fillRect(0, 222, 256, 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Stylized Guofeng porcelain character face texture mapped cleanly to head sphere */
export function createCharacterFaceTexture(
  expression: NpcExpression = 'gentle',
  gender: NpcGender = 'female'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Warm porcelain skin tone
  const skinGrad = ctx.createRadialGradient(128, 128, 20, 128, 128, 140);
  skinGrad.addColorStop(0, gender === 'female' ? '#fae6d6' : '#f3d8c2');
  skinGrad.addColorStop(1, gender === 'female' ? '#e7c6b0' : '#dab79d');
  ctx.fillStyle = skinGrad;
  ctx.fillRect(0, 0, 256, 256);

  // Soft blush on cheeks (front face sits around U=0.5 -> x=128 in SphereGeometry rotated -PI/2)
  const drawBlush = (cx: number, cy: number) => {
    const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, 16);
    g.addColorStop(0, gender === 'female' ? 'rgba(226, 122, 134, 0.36)' : 'rgba(204, 124, 114, 0.14)');
    g.addColorStop(1, 'rgba(226, 122, 134, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, 16, 0, Math.PI * 2);
    ctx.fill();
  };
  drawBlush(96, 144);
  drawBlush(160, 144);

  // Eyebrows (willow brows for female, sword brows for male)
  ctx.strokeStyle = '#241c20';
  ctx.lineCap = 'round';
  ctx.lineWidth = gender === 'male' ? 3.2 : 2.1;

  const browLift = expression === 'timid' ? 4 : expression === 'stoic' ? -3 : 0;
  // Left brow
  ctx.beginPath();
  ctx.moveTo(88, 114 + browLift);
  ctx.quadraticCurveTo(104, 107 - (expression === 'regal' ? 2 : 0), 118, 113 - browLift * 0.5);
  ctx.stroke();
  // Right brow
  ctx.beginPath();
  ctx.moveTo(168, 114 + browLift);
  ctx.quadraticCurveTo(152, 107 - (expression === 'regal' ? 2 : 0), 138, 113 - browLift * 0.5);
  ctx.stroke();

  // Stylized ink-wash phoenix / almond eyes with luminous catchlights
  const drawEye = (cx: number, flip: number) => {
    // Upper lash curve
    ctx.strokeStyle = '#19141d';
    ctx.lineWidth = gender === 'female' ? 2.8 : 2.5;
    ctx.beginPath();
    ctx.moveTo(cx - 11 * flip, 128);
    ctx.quadraticCurveTo(cx, 121, cx + 11 * flip, 127 - (expression === 'regal' ? 2 : 0));
    ctx.stroke();

    // Subtle crimson outer eyeliner accent for female characters
    if (gender === 'female') {
      ctx.strokeStyle = 'rgba(186, 68, 86, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx + 7 * flip, 126);
      ctx.lineTo(cx + 13 * flip, 124);
      ctx.stroke();
    }

    // Iris
    ctx.fillStyle = '#1b1a26';
    ctx.beginPath();
    ctx.ellipse(cx, 129, 5.2, 5.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Warm iris depth
    ctx.fillStyle = '#3b3752';
    ctx.beginPath();
    ctx.arc(cx, 130.5, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Bright pearl highlight catchlight
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx - 1.8, 127.2, 1.7, 0, Math.PI * 2);
    ctx.fill();
  };
  drawEye(104, -1);
  drawEye(152, 1);

  // Subtle nose bridge shadow
  ctx.strokeStyle = 'rgba(160, 114, 92, 0.35)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(128, 134);
  ctx.lineTo(127, 146);
  ctx.stroke();

  // Delicate lips
  ctx.fillStyle = gender === 'female' ? '#c85263' : '#b8766a';
  ctx.beginPath();
  if (expression === 'gentle') {
    ctx.ellipse(128, 160, 7.5, 3.4, 0, 0, Math.PI * 2);
  } else if (expression === 'timid') {
    ctx.ellipse(128, 161, 5.2, 3.2, 0, 0, Math.PI * 2);
  } else {
    ctx.ellipse(128, 160, 8.2, 2.4, 0, 0, Math.PI * 2);
  }
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Ethereal cyan-jade lotus rune ring texture for unlocked Mind-Read vision */
export function createRuneCircleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  ctx.translate(128, 128);
  ctx.strokeStyle = 'rgba(103, 232, 249, 0.9)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 114, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(94, 234, 212, 0.65)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, 96, 0, Math.PI * 2);
  ctx.stroke();

  // 8-petal lotus geometry
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.rotate((i / 8) * Math.PI * 2);
    ctx.strokeStyle = 'rgba(165, 243, 252, 0.72)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -96);
    ctx.quadraticCurveTo(18, -106, 0, -116);
    ctx.quadraticCurveTo(-18, -106, 0, -96);
    ctx.stroke();

    // Small radial tick
    ctx.beginPath();
    ctx.moveTo(0, -76);
    ctx.lineTo(0, -92);
    ctx.stroke();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Calligraphy scroll / ledger texture for clue props */
export function createCalligraphyPaperTexture(withRedAnnotations = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#efe0be';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle vertical ruled ledger columns
  ctx.strokeStyle = 'rgba(164, 92, 68, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(14, 14, 228, 228);
  for (let x = 42; x < 230; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, 14);
    ctx.lineTo(x, 242);
    ctx.stroke();
  }

  // Stylized vertical ink brush strokes
  ctx.fillStyle = 'rgba(26, 24, 22, 0.78)';
  for (let col = 0; col < 7; col++) {
    const cx = 28 + col * 28;
    for (let row = 0; row < 8; row++) {
      const cy = 32 + row * 24;
      const w = 6 + ((col * 7 + row * 11) % 7);
      const h = 8 + ((col * 5 + row * 13) % 7);
      ctx.fillRect(cx - w / 2, cy, w, h);
    }
  }

  if (withRedAnnotations) {
    ctx.strokeStyle = 'rgba(205, 42, 42, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(196, 178, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(196, 38, 38, 0.75)';
    ctx.fillRect(42, 186, 22, 22);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Curved blossom petal particle sprite */
export function createPetalSprite(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 64, 64);

  ctx.save();
  ctx.translate(32, 32);
  ctx.rotate(-0.4);
  const grad = ctx.createRadialGradient(0, -4, 2, 0, 0, 26);
  grad.addColorStop(0, 'rgba(255, 240, 246, 0.98)');
  grad.addColorStop(0.55, 'rgba(255, 178, 202, 0.88)');
  grad.addColorStop(1, 'rgba(230, 108, 146, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.bezierCurveTo(18, -16, 16, 12, 0, 24);
  ctx.bezierCurveTo(-16, 12, -18, -16, 0, -24);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Soft luminous glow sprite for stars, fireflies, and spirit motes */
export function createSoftGlowSprite(innerColor: string, outerColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.42, outerColor);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
