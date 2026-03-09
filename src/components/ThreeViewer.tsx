import React, { useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Stage, Grid } from '@react-three/drei';
import * as THREE from 'three';

interface BoxData {
  id: string;
  position: { x: number; y: number; z: number };
  dimensions: { width: number; height: number; depth: number };
  color?: string;
}

interface ThreeViewerProps {
  data: BoxData[];
}

const Box = ({ data }: { data: BoxData }) => {
  return (
    <mesh position={[data.position.x, data.position.y, data.position.z]}>
      <boxGeometry args={[data.dimensions.width, data.dimensions.height, data.dimensions.depth]} />
      <meshLambertMaterial color={data.color || "#cbd5e1"} />
      <lineSegments>
        <edgesGeometry args={[new THREE.BoxGeometry(data.dimensions.width, data.dimensions.height, data.dimensions.depth)]} />
        <lineBasicMaterial color="#334155" linewidth={1} />
      </lineSegments>
    </mesh>
  );
};

export const ThreeViewer: React.FC<ThreeViewerProps> = ({ data }) => {
  const boxes = useMemo(() => {
    return (data || []).map((item) => <Box key={item.id} data={item} />);
  }, [data]);

  const hasData = data && data.length > 0;

  return (
    <div className="w-full h-full bg-slate-50 rounded-xl overflow-hidden border border-slate-200 relative">
      <div className="absolute top-4 left-4 z-10 bg-white/80 backdrop-blur px-3 py-1 rounded-md text-xs font-mono text-slate-500 border border-slate-200">
        Interactive 3D View
      </div>
      
      {!hasData && (
        <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none">
          <div className="bg-white/90 backdrop-blur px-6 py-4 rounded-xl border border-slate-200 shadow-lg text-center">
            <div className="text-slate-900 font-bold mb-1">Waiting for Rhino/Packrat Data...</div>
            <div className="text-xs text-slate-500 font-mono">Connect GH Engine to visualize structure</div>
          </div>
        </div>
      )}

      <Canvas shadows camera={{ position: [5, 5, 5], fov: 50 }}>
        <color attach="background" args={['#f8fafc']} />
        <ambientLight intensity={0.5} />
        <directionalLight position={[10, 10, 5]} intensity={1} castShadow />
        <group position={[0, -2, 0]}>
          {boxes}
          <Grid infiniteGrid fadeDistance={30} sectionColor="#cbd5e1" cellColor="#e2e8f0" />
          <axesHelper args={[5]} />
        </group>
        <OrbitControls autoRotate={hasData} autoRotateSpeed={0.5} makeDefault />
      </Canvas>
    </div>
  );
};
