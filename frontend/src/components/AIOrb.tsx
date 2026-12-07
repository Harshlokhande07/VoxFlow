import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { OrbState } from '../types/assistant';

interface AIOrbProps {
  state: OrbState;
  /** Normalized microphone volume in [0, 1] for LISTENING state */
  micVolume?: number;
  /** Incrementing counter or timestamp from speechSynthesis onboundary for SPEAKING pulse */
  speechPulse?: number;
}

const VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uDistortion;
  uniform float uPulse;
  varying vec3 vNormal;
  varying vec3 vViewPosition;
  varying float vDisplacement;

  // Simple 3D wave displacement for smooth holographic surface motion
  void main() {
    vec3 pos = position;
    float wave1 = sin(pos.x * 2.5 + uTime * 1.6) * cos(pos.y * 2.5 + uTime * 1.3);
    float wave2 = sin(pos.z * 3.0 - uTime * 1.9) * 0.5;
    float displacement = (wave1 + wave2) * (uDistortion + uPulse * 0.12);

    pos += normal * displacement;
    vDisplacement = displacement;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewPosition = -mvPosition.xyz;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uGlowIntensity;
  uniform float uPulse;
  uniform vec3 uColorPrimary;
  uniform vec3 uColorSecondary;
  uniform vec3 uColorAccent;
  varying vec3 vNormal;
  varying vec3 vViewPosition;
  varying float vDisplacement;

  void main() {
    vec3 normal = normalize(vNormal);
    vec3 viewDir = normalize(vViewPosition);

    // Fresnel rim lighting for holographic 3D depth
    float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 2.4);

    // Blend electric blue, cyan, and subtle purple across surface & rim
    float colorMix = 0.5 + 0.5 * sin(uTime * 0.7 + vDisplacement * 8.0);
    vec3 baseColor = mix(uColorPrimary, uColorSecondary, colorMix);
    vec3 finalColor = mix(baseColor, uColorAccent, fresnel * 0.55);

    // Brighten rim and pulse highlights
    float glow = (0.35 + fresnel * 1.25) * (uGlowIntensity + uPulse * 0.45);
    gl_FragColor = vec4(finalColor * glow, 0.92);
  }
`;

function OrbScene({ state, micVolume = 0, speechPulse = 0 }: AIOrbProps) {
  const groupRef = useRef<THREE.Group>(null);
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);

  // Track smooth interpolated values without allocating in useFrame
  const smoothScale = useRef(1);
  const smoothDistortion = useRef(0.03);
  const smoothGlow = useRef(1.0);
  const pulseDecay = useRef(0);
  const lastSpeechPulse = useRef(speechPulse);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uDistortion: { value: 0.03 },
      uPulse: { value: 0 },
      uGlowIntensity: { value: 1.0 },
      uColorPrimary: { value: new THREE.Color('#0066ff') }, // Electric blue
      uColorSecondary: { value: new THREE.Color('#00f0ff') }, // Cyan
      uColorAccent: { value: new THREE.Color('#7c3aed') }, // Subtle purple
    }),
    []
  );

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    uniforms.uTime.value = t;

    // Trigger a smooth decaying pulse when a new speech boundary event arrives
    if (speechPulse !== lastSpeechPulse.current) {
      lastSpeechPulse.current = speechPulse;
      pulseDecay.current = 1.0;
    }
    pulseDecay.current = Math.max(0, pulseDecay.current - delta * 3.5);
    uniforms.uPulse.value = pulseDecay.current;

    // Determine target parameters based on the current state
    let targetScale = 1.0;
    let targetDistortion = 0.03;
    let targetGlow = 1.0;
    let ringSpeed = 0.25;

    if (state === 'IDLE') {
      // Slow breathing glow
      targetScale = 1.0 + Math.sin(t * 1.2) * 0.035;
      targetDistortion = 0.025;
      targetGlow = 0.85 + Math.sin(t * 1.2) * 0.15;
      ringSpeed = 0.2;
    } else if (state === 'LISTENING') {
      // Reacts to real mic volume (0..1)
      const clampedVol = Math.min(1, Math.max(0, micVolume));
      targetScale = 1.04 + clampedVol * 0.22;
      targetDistortion = 0.04 + clampedVol * 0.14;
      targetGlow = 1.15 + clampedVol * 0.65;
      ringSpeed = 0.45 + clampedVol * 0.8;
    } else if (state === 'PROCESSING') {
      // Rotating energy rings
      targetScale = 0.96 + Math.sin(t * 3.5) * 0.02;
      targetDistortion = 0.055;
      targetGlow = 1.25;
      ringSpeed = 2.4;
    } else if (state === 'SPEAKING') {
      // Pulse driven by real speechSynthesis events
      targetScale = 1.02 + pulseDecay.current * 0.14;
      targetDistortion = 0.035 + pulseDecay.current * 0.09;
      targetGlow = 1.1 + pulseDecay.current * 0.5;
      ringSpeed = 0.7;
    }

    const lerpFactor = Math.min(1, delta * 6);
    smoothScale.current = THREE.MathUtils.lerp(smoothScale.current, targetScale, lerpFactor);
    smoothDistortion.current = THREE.MathUtils.lerp(
      smoothDistortion.current,
      targetDistortion,
      lerpFactor
    );
    smoothGlow.current = THREE.MathUtils.lerp(smoothGlow.current, targetGlow, lerpFactor);

    uniforms.uDistortion.value = smoothDistortion.current;
    uniforms.uGlowIntensity.value = smoothGlow.current;

    if (groupRef.current) {
      groupRef.current.scale.setScalar(smoothScale.current);
      groupRef.current.rotation.y += delta * 0.18;
    }

    if (ring1Ref.current) {
      ring1Ref.current.rotation.z += delta * ringSpeed;
      ring1Ref.current.rotation.x = Math.PI / 3 + Math.sin(t * 0.5) * 0.15;
    }

    if (ring2Ref.current) {
      ring2Ref.current.rotation.z -= delta * ringSpeed * 1.25;
      ring2Ref.current.rotation.y = Math.PI / 4 + Math.cos(t * 0.4) * 0.15;
    }
  });

  return (
    <group ref={groupRef}>
      {/* Core holographic sphere */}
      <mesh>
        <sphereGeometry args={[1.25, 64, 64]} />
        <shaderMaterial
          vertexShader={VERTEX_SHADER}
          fragmentShader={FRAGMENT_SHADER}
          uniforms={uniforms}
          transparent
        />
      </mesh>

      {/* Subtle outer holographic wireframe shell for 3D depth */}
      <mesh scale={1.06}>
        <icosahedronGeometry args={[1.25, 3]} />
        <meshBasicMaterial
          color="#00f0ff"
          wireframe
          transparent
          opacity={state === 'PROCESSING' ? 0.18 : 0.08}
        />
      </mesh>

      {/* Rotating energy ring 1 */}
      <mesh ref={ring1Ref}>
        <torusGeometry args={[1.72, 0.015, 16, 100]} />
        <meshBasicMaterial
          color="#00f0ff"
          transparent
          opacity={state === 'PROCESSING' ? 0.85 : 0.28}
        />
      </mesh>

      {/* Rotating energy ring 2 */}
      <mesh ref={ring2Ref}>
        <torusGeometry args={[1.95, 0.012, 16, 100]} />
        <meshBasicMaterial
          color="#7c3aed"
          transparent
          opacity={state === 'PROCESSING' ? 0.75 : 0.22}
        />
      </mesh>
    </group>
  );
}

export function AIOrb({ state, micVolume = 0, speechPulse = 0 }: AIOrbProps) {
  return (
    <div className="orb-container">
      <Canvas camera={{ position: [0, 0, 5.2], fov: 45 }} dpr={[1, 2]}>
        <color attach="background" args={['#05070e']} />
        <ambientLight intensity={0.4} />
        <pointLight position={[3, 3, 4]} intensity={1.5} color="#00f0ff" />
        <pointLight position={[-3, -2, 2]} intensity={1.0} color="#7c3aed" />
        <OrbScene state={state} micVolume={micVolume} speechPulse={speechPulse} />
      </Canvas>
    </div>
  );
}
