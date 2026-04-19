// Global Configuration for Neon Air Draw
const AR_CONFIG = {
  colors: {
    // Dark transparent background to make neon pop
    background: 'rgba(2, 3, 7, 0.88)', 
  },
  glow: {
    baseBlur: 15,
    speedMultiplier: 35, // Added to blur when hands move fast
    minIntensity: 0.5,
    maxIntensity: 1.0,
  },
  physics: {
    maxSpeedCap: 2.0,
    speedSmoothing: 0.15 // Higher = faster adjustment
  },
  landmarks: {
    palmId: 9, // Middle finger MCP used as palm center
    tipIds: [4, 8, 12, 16, 20],
    fingerJoints: [
      [1, 2, 3, 4],    // Thumb
      [5, 6, 7, 8],    // Index
      [9, 10, 11, 12], // Middle
      [13, 14, 15, 16],// Ring
      [17, 18, 19, 20] // Pinky
    ],
    skeleton: [
      [0,1],[1,2],[2,3],[3,4],
      [0,5],[5,6],[6,7],[7,8],
      [5,9],[9,10],[10,11],[11,12],
      [9,13],[13,14],[14,15],[15,16],
      [13,17],[17,18],[18,19],[19,20],
      [0,17]
    ]
  }
};
