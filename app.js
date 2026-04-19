const videoElement = document.querySelector('.input_video');
const canvasElement = document.querySelector('.output_canvas');
const canvasCtx = canvasElement.getContext('2d', { willReadFrequently: true });
const loadingScreen = document.getElementById('loading');
const handsCountEl = document.getElementById('hands-count');
const velocityEl = document.getElementById('velocity-val');

let prevTime = performance.now();
let prevLandmarks = null;
let currentSpeed = 0;
let isInitialized = false;

// Calculate speed based on landmark displacement over time
function calculateSpeed(currentHands, prevHands, timeDiff) {
  if (!prevHands || currentHands.length === 0 || prevHands.length === 0) return 0;
  if (timeDiff === 0) return 0;
  
  let totalDist = 0;
  let pointsCount = 0;
  
  for (let i = 0; i < Math.min(currentHands.length, prevHands.length); i++) {
    const hand1 = currentHands[i];
    const hand2 = prevHands[i];
    for (let j = 0; j < hand1.length; j++) {
      const dx = hand1[j].x - hand2[j].x;
      const dy = hand1[j].y - hand2[j].y;
      totalDist += Math.sqrt(dx * dx + dy * dy);
      pointsCount++;
    }
  }
  return pointsCount > 0 ? (totalDist / pointsCount) / (timeDiff / 1000) : 0;
}

// Draw a single glowing landmark dot
function drawGlowingDot(p, radius, glow, alpha, hueOffset) {
  const time = performance.now();
  const hue = (time * 0.05 + hueOffset) % 360;
  
  canvasCtx.beginPath();
  canvasCtx.arc(p.x, p.y, radius, 0, 2 * Math.PI);
  canvasCtx.fillStyle = `hsla(${hue}, 100%, 70%, ${alpha})`;
  canvasCtx.shadowColor = `hsla(${hue}, 100%, 50%, ${alpha})`;
  canvasCtx.shadowBlur = glow;
  canvasCtx.fill();
  
  // Bright inner core
  canvasCtx.beginPath();
  canvasCtx.arc(p.x, p.y, radius * 0.4, 0, 2 * Math.PI);
  canvasCtx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
  canvasCtx.shadowBlur = 0;
  canvasCtx.fill();
}

// Draw a neon gradient line between two points
function drawNeonLine(p1, p2, hueOffset, glow, alpha, baseWidth) {
  const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
  if (dist < 1) return;

  const gradient = canvasCtx.createLinearGradient(p1.x, p1.y, p2.x, p2.y);
  const time = performance.now() * 0.05;
  const hue1 = (time + hueOffset) % 360;
  // Gradient stretches along the line based on distance
  const hue2 = (time + hueOffset + dist * 0.3) % 360; 
  
  gradient.addColorStop(0, `hsla(${hue1}, 100%, 60%, ${alpha})`);
  gradient.addColorStop(1, `hsla(${hue2}, 100%, 60%, ${alpha})`);

  // Thicken lines based on hand speed
  const speedRatio = Math.min(currentSpeed / AR_CONFIG.physics.maxSpeedCap, 1.0);
  const currentLineWidth = baseWidth + speedRatio * baseWidth * 1.5;

  // Outer neon glow
  canvasCtx.beginPath();
  canvasCtx.moveTo(p1.x, p1.y);
  canvasCtx.lineTo(p2.x, p2.y);
  canvasCtx.strokeStyle = gradient;
  canvasCtx.lineWidth = currentLineWidth * 2;
  canvasCtx.shadowColor = `hsla(${hue1}, 100%, 50%, ${alpha})`;
  canvasCtx.shadowBlur = glow;
  canvasCtx.lineCap = 'round';
  canvasCtx.stroke();
  
  // Inner white core
  canvasCtx.beginPath();
  canvasCtx.moveTo(p1.x, p1.y);
  canvasCtx.lineTo(p2.x, p2.y);
  canvasCtx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.9})`;
  canvasCtx.lineWidth = currentLineWidth * 0.5;
  canvasCtx.shadowBlur = glow * 0.5;
  canvasCtx.stroke();
}

// Main render loop triggered by MediaPipe
function onResults(results) {
  if (!isInitialized) {
    loadingScreen.classList.add('hidden');
    isInitialized = true;
  }

  const currentTime = performance.now();
  const timeDiff = currentTime - prevTime;
  
  canvasCtx.save();
  canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);
  
  // 1. Draw darkened background video
  canvasCtx.globalCompositeOperation = 'source-over';
  canvasCtx.drawImage(results.image, 0, 0, canvasElement.width, canvasElement.height);
  canvasCtx.fillStyle = AR_CONFIG.colors.background;
  canvasCtx.fillRect(0, 0, canvasElement.width, canvasElement.height);

  let numHands = 0;

  if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
    numHands = results.multiHandLandmarks.length;
    
    // Scale landmarks to canvas coordinates
    const hands = results.multiHandLandmarks.map(hand => 
      hand.map(lm => ({
        x: lm.x * canvasElement.width,
        y: lm.y * canvasElement.height
      }))
    );

    // Speed calculation & smoothing
    const rawSpeed = calculateSpeed(results.multiHandLandmarks, prevLandmarks, timeDiff);
    currentSpeed += (rawSpeed - currentSpeed) * AR_CONFIG.physics.speedSmoothing;
    
    // Scale visual intensity based on speed
    const speedRatio = Math.min(currentSpeed / AR_CONFIG.physics.maxSpeedCap, 1.0);
    const intensity = AR_CONFIG.glow.minIntensity + speedRatio * (AR_CONFIG.glow.maxIntensity - AR_CONFIG.glow.minIntensity);
    const currentGlow = AR_CONFIG.glow.baseBlur + speedRatio * AR_CONFIG.glow.speedMultiplier;

    velocityEl.innerText = currentSpeed.toFixed(2);

    // Switch to additive blending for super bright neon effect
    canvasCtx.globalCompositeOperation = 'screen';
    
    const { palmId, tipIds, fingerJoints, skeleton } = AR_CONFIG.landmarks;

    // --- A. INTRA-HAND CONNECTIONS ---
    hands.forEach((hand, hIdx) => {
      // 1. Faint standard skeleton
      skeleton.forEach(([i, j]) => {
        drawNeonLine(hand[i], hand[j], hIdx * 180 + i * 5, currentGlow * 0.5, intensity * 0.25, 1.5);
      });

      // 2. Bright lines: Palm center to each fingertip
      tipIds.forEach((tipId, i) => {
        drawNeonLine(hand[palmId], hand[tipId], hIdx * 180 + i * 30, currentGlow, intensity * 0.85, 3);
      });

      // 3. Draw landmarks
      hand.forEach((lm, lmIdx) => {
        const isTip = tipIds.includes(lmIdx);
        drawGlowingDot(lm, isTip ? 6 : 3, currentGlow, intensity, lmIdx * 15);
      });
    });

    // --- B. INTER-HAND CONNECTIONS (If 2 hands visible) ---
    if (hands.length >= 2) {
      const h1 = hands[0];
      const h2 = hands[1];
      
      // 1. Fingertip to fingertip across both hands (mesh all-to-all)
      tipIds.forEach((t1, idx1) => {
        tipIds.forEach((t2, idx2) => {
          if (t1 !== t2) { // Skip direct corresponding fingers to draw them thicker later
            drawNeonLine(h1[t1], h2[t2], (idx1+idx2)*40, currentGlow * 0.4, intensity * 0.35, 1.5);
          }
        });
      });

      // 2. Between corresponding fingers of both hands
      fingerJoints.forEach((joints, fingerIdx) => {
        joints.forEach(jointId => {
          const isTip = tipIds.includes(jointId);
          const width = isTip ? 4 : 2;
          const alphaMulti = isTip ? 1.0 : 0.6;
          drawNeonLine(h1[jointId], h2[jointId], fingerIdx * 60, currentGlow * 1.5, intensity * alphaMulti, width);
        });
      });
      
      // Connect palms across hands
      drawNeonLine(h1[0], h2[0], 0, currentGlow, intensity * 0.7, 3);
      drawNeonLine(h1[palmId], h2[palmId], 180, currentGlow, intensity * 0.7, 3);
    }
    
    prevLandmarks = results.multiHandLandmarks;
  } else {
    // Decay speed when hands are lost
    currentSpeed *= 0.85;
    if(currentSpeed < 0.01) currentSpeed = 0;
    velocityEl.innerText = "0.00";
    prevLandmarks = null;
  }
  
  handsCountEl.innerText = numHands;
  
  canvasCtx.restore();
  prevTime = currentTime;
}

// Initialize MediaPipe Hands
const hands = new Hands({locateFile: (file) => {
  return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
}});

hands.setOptions({
  maxNumHands: 2,
  modelComplexity: 1, 
  minDetectionConfidence: 0.6,
  minTrackingConfidence: 0.6
});

hands.onResults(onResults);

// Initialize Camera feed
const camera = new Camera(videoElement, {
  onFrame: async () => {
    await hands.send({image: videoElement});
  },
  width: 1280,
  height: 720
});

// Start tracking
camera.start().catch(err => {
  console.error("Camera error:", err);
  loadingScreen.innerHTML = `
    <div style="text-align:center;">
      <h2 style="color:#ff007f;">CAMERA ACCESS DENIED</h2>
      <p>Please grant webcam permissions and reload to initialize system.</p>
    </div>`;
});
