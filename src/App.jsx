import React, { useState, useRef, useEffect } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, PerspectiveCamera, Environment, ContactShadows } from "@react-three/drei";
import * as THREE from "three";

// ==========================================
// 1. THE 3D CHARACTER (MUST BE INSIDE CANVAS)
// ==========================================
function DancingCharacter({ audioData }) {
  const groupRef = useRef();
  const headRef = useRef();
  const bodyRef = useRef();
  const leftArmRef = useRef();
  const rightArmRef = useRef();

  // This hook is safe here because this component is ONLY rendered inside <Canvas>
  useFrame((state, delta) => {
    if (!audioData || !groupRef.current) return;

    // Analyze frequencies
    const bass = audioData.slice(0, 10).reduce((a, b) => a + b, 0) / 10;
    const treble = audioData.slice(40, 80).reduce((a, b) => a + b, 0) / 40;

    const bassIntensity = THREE.MathUtils.clamp(bass / 150, 0, 1); 
    const trebleIntensity = THREE.MathUtils.clamp(treble / 150, 0, 1);

    // Dance Moves
    if (groupRef.current) {
      // Jump
      groupRef.current.position.y = Math.sin(state.clock.elapsedTime * 10) * bassIntensity * 0.8;
      // Spin
      if (bassIntensity > 0.2) groupRef.current.rotation.y += delta * bassIntensity;
    }

    if (bodyRef.current) {
      // Squash
      const scale = 1 + (bassIntensity * 0.3);
      bodyRef.current.scale.set(scale, 1.5 - (bassIntensity * 0.3), scale);
    }

    if (headRef.current) {
      headRef.current.rotation.z = Math.sin(state.clock.elapsedTime * 15) * trebleIntensity;
    }

    if (leftArmRef.current && rightArmRef.current) {
      const wave = Math.sin(state.clock.elapsedTime * 8) * trebleIntensity;
      leftArmRef.current.rotation.x = wave;
      rightArmRef.current.rotation.x = -wave;
    }
  });
  return (
    <group ref={groupRef} position={[0, -1, 0]}>
      <mesh ref={headRef} position={[0, 2.2, 0]} castShadow>
        <boxGeometry args={[0.8, 0.8, 0.8]} />
        <meshStandardMaterial color="#ff6b6b" />
      </mesh>
      <mesh ref={bodyRef} position={[0, 0.5, 0]} castShadow>
        <boxGeometry args={[1, 1.5, 0.8]} />
        <meshStandardMaterial color="#4ecdc4" />
      </mesh>
      <mesh ref={leftArmRef} position={[-0.9, 1.5, 0]} castShadow>
        <boxGeometry args={[0.3, 1.2, 0.3]} />
        <meshStandardMaterial color="#ffe66d" />
      </mesh>
      <mesh ref={rightArmRef} position={[0.9, 1.5, 0]} castShadow>
        <boxGeometry args={[0.3, 1.2, 0.3]} />
        <meshStandardMaterial color="#ffe66d" />
      </mesh>
      <mesh position={[-0.3, -0.8, 0]} castShadow>
        <boxGeometry args={[0.4, 1.2, 0.4]} />
        <meshStandardMaterial color="#1a535c" />
      </mesh>
      <mesh position={[0.3, -0.8, 0]} castShadow>
        <boxGeometry args={[0.4, 1.2, 0.4]} />
        <meshStandardMaterial color="#1a535c" />
      </mesh>
    </group>
  );
}

// ==========================================
// 2. THE SCENE CONTAINER (INSIDE CANVAS)
// ==========================================
function Scene({ audioData }) {
  return (
    <>
      <PerspectiveCamera makeDefault position={[0, 2, 6]} fov={50} />
      <OrbitControls enablePan={false} minPolarAngle={Math.PI / 4} maxPolarAngle={Math.PI / 2} />
      
      <ambientLight intensity={0.5} />
      <spotLight position={[10, 15, 10]} angle={0.3} penumbra={1} intensity={2} castShadow />
      <pointLight position={[-10, -5, -10]} intensity={1} color="purple" />
      
      <Environment preset="city" />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2, 0]} receiveShadow>
        <planeGeometry args={[50, 50]} />
        <meshStandardMaterial color="#111" roughness={0.1} metalness={0.8} />
      </mesh>      
      <ContactShadows resolution={1024} scale={20} blur={2} opacity={0.5} far={10} />

      {/* The Character is rendered HERE, safely inside Canvas */}
      <DancingCharacter audioData={audioData} />
    </>
  );
}

// ==========================================
// 3. MAIN APP (UI + LOGIC - OUTSIDE CANVAS)
// ==========================================
export default function App() {
  const [audioData, setAudioData] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef(null);
  const analyserRef = useRef(null);
  const dataArrayRef = useRef(null);
  const animationFrameRef = useRef(null);

  const initAudio = () => {
    if (!audioRef.current) return;

    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const source = audioContext.createMediaElementSource(audioRef.current);
    const analyser = audioContext.createAnalyser();
    
    analyser.fftSize = 512;
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    source.connect(analyser);
    analyser.connect(audioContext.destination);

    analyserRef.current = analyser;
    dataArrayRef.current = dataArray;

    const updateAudioData = () => {
      if (analyserRef.current && dataArrayRef.current) {
        analyserRef.current.getByteFrequencyData(dataArrayRef.current);
        setAudioData(new Uint8Array(dataArrayRef.current));
      }
      animationFrameRef.current = requestAnimationFrame(updateAudioData);
    };

    updateAudioData();
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];    if (!file) return;

    if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);

    const url = URL.createObjectURL(file);
    audioRef.current.src = url;
    audioRef.current.load();
    
    audioRef.current.play().then(() => {
      setIsPlaying(true);
      initAudio();
    }).catch(err => console.error("Playback failed", err));
  };

  return (
    <div style={{ width: "100vw", height: "100vh", background: "#050505", color: "white", fontFamily: "sans-serif", overflow: 'hidden' }}>
      
      {/* UI OVERLAY (HTML) */}
      <div style={{ position: "absolute", top: 30, left: 30, zIndex: 10, pointerEvents: 'none' }}>
        <h1 style={{ margin: 0, fontSize: "2.5rem", fontWeight: 800 }}>
          Groove<span style={{color: '#4ecdc4'}}>Bot</span>
        </h1>
        <p style={{ margin: "10px 0", opacity: 0.6 }}>Upload an MP3 to start dancing.</p>
        
        <div style={{ pointerEvents: 'auto' }}>
          <label style={{ 
            display: "inline-flex", 
            padding: "12px 24px", 
            background: isPlaying ? "#ff6b6b" : "#ffffff", 
            color: isPlaying ? "white" : "black",
            borderRadius: "50px", 
            cursor: "pointer",
            fontWeight: "bold",
            boxShadow: "0 4px 15px rgba(0,0,0,0.3)"
          }}>
            {isPlaying ? "🎵 Playing..." : "📂 Upload Song"}
            <input 
              type="file" 
              accept="audio/*" 
              onChange={handleFileUpload} 
              style={{ display: "none" }} 
            />
          </label>
        </div>
      </div>

      {/* Hidden Audio Element */}
      <audio ref={audioRef} crossOrigin="anonymous" style={{ display: 'none' }} />

      {/* 3D CANVAS */}      <Canvas shadows dpr={[1, 2]} gl={{ antialias: true }}>
        {/* Everything inside here can use useFrame */}
        <Scene audioData={audioData} />
      </Canvas>
    </div>
  );
}
