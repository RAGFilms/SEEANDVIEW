import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import { OrbitControls, ContactShadows, PerformanceMonitor, Environment } from "@react-three/drei";
import { Suspense, ReactNode, useRef, useImperativeHandle, forwardRef, useState } from "react";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";

interface SceneProps {
  children: ReactNode;
  showGrid?: boolean;
}

export interface SceneRef {
  resetCamera: () => void;
}

export const Scene = forwardRef<SceneRef, SceneProps>(({ children, showGrid = true }, ref) => {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const [dpr, setDpr] = useState(2);

  useImperativeHandle(ref, () => ({
    resetCamera: () => {
      if (controlsRef.current) {
        controlsRef.current.reset();
        controlsRef.current.target.set(0, 0, 0);
        controlsRef.current.update();
      }
    }
  }));

  return (
    <Canvas
      shadows={{ type: THREE.PCFSoftShadowMap }}
      dpr={dpr}
      camera={{ position: [12, 10, 12], fov: 45 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
    >
      <PerformanceMonitor onDecline={() => setDpr(1)} />
      <color attach="background" args={['#050505']} />

      {/* Lights and controls are outside Suspense — always visible */}
      <ambientLight intensity={0.5} />
      <directionalLight
        position={[10, 10, 10]}
        intensity={1.5}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
      />
      <directionalLight position={[-10, 5, -10]} intensity={0.5} />

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enableDamping
        dampingFactor={0.05}
        minPolarAngle={0}
        maxPolarAngle={Math.PI}
      />

      {showGrid && <gridHelper args={[100, 100, 0x333333, 0x111111]} />}

      {/* Environment in its own Suspense so HDR loading never blacks out the scene */}
      <Suspense fallback={null}>
        <Environment preset="city" />
      </Suspense>

      {/* Model + contact shadows inside Suspense — hidden while loading */}
      <Suspense fallback={null}>
        {children}
        <ContactShadows opacity={0.4} scale={20} blur={2.4} far={20} resolution={1024} color="#000000" />
      </Suspense>
    </Canvas>
  );
});
