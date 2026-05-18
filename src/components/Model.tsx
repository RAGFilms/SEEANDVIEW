import { useGLTF, useAnimations, useFBX, Helper, Center } from "@react-three/drei";
import React, { useEffect, useMemo, Suspense, useRef, useState, ReactNode } from "react";
import { useLoader } from "@react-three/fiber";
import { OBJLoader } from "three-stdlib";
import { USDZLoader } from "three/examples/jsm/loaders/USDZLoader.js";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";
import * as THREE from "three";

// Pre-configure loaders for maximum performance
if (typeof window !== 'undefined') {
  useGLTF.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
}

export type DisplayMode = 'realistic' | 'shaded' | 'wireframe' | 'boundingBox';

interface ModelProps {
  url: string;
  extension: 'glb' | 'gltf' | 'fbx' | 'obj' | 'usdz' | 'stl';
  displayMode?: DisplayMode;
  onLoad?: (metadata: any) => void;
  activeAnimation?: string;
  isPlaying?: boolean;
}

const normalMaterial = new THREE.MeshNormalMaterial();

function useModelEffects(object: THREE.Object3D, displayMode: DisplayMode, onLoad?: (metadata: any) => void, names: string[] = []) {
  const materialCache = useRef<Map<THREE.Mesh, any>>(new Map());

  // Scale, center, and collect metadata — runs once when the object changes
  useEffect(() => {
    if (!object) return;

    materialCache.current.clear();
    object.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(object);
    const size = new THREE.Vector3();
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z);

    if (maxDim > 0) {
      const scaleFactor = 5 / maxDim;
      object.scale.set(scaleFactor, scaleFactor, scaleFactor);
      object.updateMatrixWorld(true);

      // Re-compute after scaling to get accurate world-space bounds
      const scaledBox = new THREE.Box3().setFromObject(object);
      const scaledCenter = new THREE.Vector3();
      scaledBox.getCenter(scaledCenter);

      // Center on X/Z, place bottom edge exactly at y=0 (on the grid)
      object.position.x -= scaledCenter.x;
      object.position.z -= scaledCenter.z;
      object.position.y -= scaledBox.min.y;
      object.updateMatrixWorld(true);
    }

    let triangleCount = 0;
    object.traverse((child) => {
      if ((child as any).isSkinnedMesh) {
        (child as any).skeleton.update();
      }
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.frustumCulled = true;
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        if (mesh.material) {
          const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const mat of materials) {
            if (mat && (mat as any).map) {
              (mat as any).map.anisotropy = 16;
            }
          }
        }

        materialCache.current.set(mesh, mesh.material);

        if (mesh.geometry) {
          const index = mesh.geometry.index;
          const pos = mesh.geometry.attributes.position;
          if (index) triangleCount += index.count / 3;
          else if (pos) triangleCount += pos.count / 3;
        }
      }
    });

    onLoad?.({
      triangles: Math.round(triangleCount),
      animations: Array.isArray(names) ? names : [],
      objects: Array.isArray(object.children) ? object.children.length : 0,
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [object]);

  // Apply display mode — re-runs only when mode changes
  useEffect(() => {
    if (!object) return;

    object.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        const original = materialCache.current.get(mesh);

        if (displayMode === 'shaded') {
          mesh.material = normalMaterial;
        } else {
          if (original) mesh.material = original;
          if (mesh.material) {
            const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const mat of materials) {
              if (mat && (mat as any).isMaterial) {
                (mat as any).wireframe = displayMode === 'wireframe';
                (mat as any).needsUpdate = true;
              }
            }
          }
        }
      }
    });
  }, [object, displayMode]);
}

function LoadingPlaceholder() {
  return (
    <Center top>
      <mesh>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color="#333" wireframe />
      </mesh>
    </Center>
  );
}

function ModelLoader({ url, extension, displayMode, onLoad, activeAnimation, isPlaying }: ModelProps) {
  try {
    if (extension === 'fbx') return <FbxModel url={url} displayMode={displayMode} onLoad={onLoad} activeAnimation={activeAnimation} isPlaying={isPlaying} />;
    if (extension === 'obj') return <ObjModel url={url} displayMode={displayMode} onLoad={onLoad} />;
    if (extension === 'usdz') return <UsdzModel url={url} displayMode={displayMode} onLoad={onLoad} />;
    if (extension === 'stl') return <StlModel url={url} displayMode={displayMode} onLoad={onLoad} />;
    return <GltfModel url={url} displayMode={displayMode} onLoad={onLoad} activeAnimation={activeAnimation} isPlaying={isPlaying} />;
  } catch (error) {
    console.error("Model Error:", error);
    return null;
  }
}

function GltfModel({ url, displayMode = 'realistic', onLoad, activeAnimation, isPlaying = true }: Omit<ModelProps, 'extension'>) {
  // Use useGLTF with Draco and Meshopt decoders
  const gltf = useGLTF(url, true, true);
  
  const safeAnimations = useMemo(() => {
    if (!gltf || !gltf.animations || !Array.isArray(gltf.animations)) return [];
    return [...gltf.animations];
  }, [gltf?.animations]);

  const scene = gltf?.scene;
  const { actions, names } = useAnimations(safeAnimations, scene);

  useEffect(() => {
    if (!actions) return;
    
    // Stop all current animations
    Object.values(actions).forEach(action => action?.stop());

    const animToPlay = activeAnimation || names[0];
    if (animToPlay && actions[animToPlay]) {
      const action = actions[animToPlay];
      if (isPlaying) {
        action.reset().fadeIn(0.5).play();
      } else {
        action.play().paused = true;
      }
    }
  }, [actions, names, activeAnimation, isPlaying]);

  useModelEffects(scene, displayMode, onLoad, names);

  if (!scene) return null;

  return (
    <group dispose={null}>
      <primitive object={scene} />
      {displayMode === 'boundingBox' && <Helper type={THREE.BoxHelper} args={['cyan']} />}
    </group>
  );
}

function FbxModel({ url, displayMode = 'realistic', onLoad, activeAnimation, isPlaying = true }: Omit<ModelProps, 'extension'>) {
  const fbx = useFBX(url);
  
  const safeAnimations = useMemo(() => {
    if (!fbx || !fbx.animations || !Array.isArray(fbx.animations)) return [];
    return [...fbx.animations]; // Shallow copy to be safe
  }, [fbx]);

  const { actions, names } = useAnimations(safeAnimations, fbx);

  useEffect(() => {
    if (!actions) return;
    
    // Stop all current animations
    Object.values(actions).forEach(action => action?.stop());

    const animToPlay = activeAnimation || names[0];
    if (animToPlay && actions[animToPlay]) {
      const action = actions[animToPlay];
      if (isPlaying) {
        action.reset().fadeIn(0.5).play();
      } else {
        action.play().paused = true;
      }
    }
  }, [actions, names, activeAnimation, isPlaying]);

  useModelEffects(fbx, displayMode, onLoad, names);

  return (
    <group dispose={null}>
      <primitive object={fbx} />
      {displayMode === 'boundingBox' && <Helper type={THREE.BoxHelper} args={['cyan']} />}
    </group>
  );
}

function ObjModel({ url, displayMode = 'realistic', onLoad }: Omit<ModelProps, 'extension'>) {
  const obj = useLoader(OBJLoader, url);
  useModelEffects(obj, displayMode, onLoad);
  return (
    <group dispose={null}>
      <primitive object={obj} />
      {displayMode === 'boundingBox' && <Helper type={THREE.BoxHelper} args={['cyan']} />}
    </group>
  );
}

function UsdzModel({ url, displayMode = 'realistic', onLoad }: Omit<ModelProps, 'extension'>) {
  const usdz = useLoader(USDZLoader as any, url);
  useModelEffects(usdz, displayMode, onLoad);
  return (
    <group dispose={null}>
      <primitive object={usdz} />
      {displayMode === 'boundingBox' && <Helper type={THREE.BoxHelper} args={['cyan']} />}
    </group>
  );
}

function StlModel({ url, displayMode = 'realistic', onLoad }: Omit<ModelProps, 'extension'>) {
  const geometry = useLoader(STLLoader, url);
  
  // Center geometry immediately to avoid precision issues with massive STL coords
  useEffect(() => {
    if (geometry) {
      geometry.center();
    }
  }, [geometry]);

  const material = useMemo(() => new THREE.MeshStandardMaterial({ color: 0x808080 }), []);
  const mesh = useMemo(() => new THREE.Mesh(geometry, material), [geometry, material]);

  useModelEffects(mesh, displayMode, onLoad);

  return (
    <group dispose={null}>
      <primitive object={mesh} />
      {displayMode === 'boundingBox' && <Helper type={THREE.BoxHelper} args={['cyan']} />}
    </group>
  );
}

// Error boundary for model loading
class ModelErrorBoundary extends React.Component<{ children: React.ReactNode; onCatch: (error: Error) => void }, { hasError: boolean }> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    this.props.onCatch(error);
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

export function Model({ url, extension, displayMode = 'realistic', onLoad, activeAnimation, isPlaying }: ModelProps) {
  const [error, setError] = useState<string | null>(null);

  if (error) {
    return (
      <Center top>
        <mesh>
          <boxGeometry args={[1, 1, 1]} />
          <meshBasicMaterial color="red" wireframe />
        </mesh>
      </Center>
    );
  }

  return (
    <Suspense fallback={<LoadingPlaceholder />}>
      <ModelErrorBoundary onCatch={(err) => setError(err.message)}>
        <ModelLoader 
          url={url} 
          extension={extension} 
          displayMode={displayMode} 
          onLoad={onLoad} 
          activeAnimation={activeAnimation}
          isPlaying={isPlaying}
        />
      </ModelErrorBoundary>
    </Suspense>
  );
}

// Clear cache when changing models if needed, though useGLTF handles it mostly
// useGLTF.preload(url) could be used if we know the URL in advance
