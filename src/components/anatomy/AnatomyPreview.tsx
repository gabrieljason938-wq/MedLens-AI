import { UiText, ui } from '../../i18n/UiText';
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { Loader2, RotateCw } from 'lucide-react';
import { loadPreviewAtlas, type PreviewAtlas } from './anatomyPreviewModel';
import './AnatomyPreview.css';

interface AnatomyPreviewProps { className?: string; }

// Capability is actually tested; software renderers are supported, not rejected.
function probeRenderer() {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false });
  if (!context) return { supported: false, software: false };
  const extension = context.getExtension('WEBGL_debug_renderer_info');
  const renderer = String(context.getParameter(extension ? extension.UNMASKED_RENDERER_WEBGL : context.RENDERER));
  const software = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(renderer);
  context.getExtension('WEBGL_lose_context')?.loseContext();
  return { supported: true, software };
}

class SceneBoundary extends React.Component<{ children: React.ReactNode; onError: (error: Error) => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error) { this.props.onError(error); }
  render() { return this.state.failed ? null : this.props.children; }
}

function Scene({ atlas, animate, stage, onReady, onContextLost, onContextRestored }: {
  atlas: PreviewAtlas; animate: boolean; stage: React.RefObject<HTMLDivElement | null>;
  onReady: () => void; onContextLost: () => void; onContextRestored: () => void;
}) {
  const group = useRef<THREE.Group>(null);
  const angle = useRef(0);
  const lastTelemetry = useRef(0);
  const firstFrame = useRef(true);
  const { camera, size, invalidate, gl } = useThree();
  // Clone only Object3D state; immutable batched geometry/materials are cached.
  const [model] = useState(() => atlas.model.clone(true));
  useLayoutEffect(() => {
    const orthographic = camera as THREE.OrthographicCamera;
    orthographic.zoom = Math.min(size.height / 3, size.width / 1.8);
    orthographic.updateProjectionMatrix();
    invalidate();
  }, [camera, size.width, size.height, invalidate]);
  useEffect(() => {
    const lost = (event: Event) => { event.preventDefault(); onContextLost(); };
    const restored = () => { onContextRestored(); invalidate(); };
    const canvas = gl.domElement;
    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', restored);
    return () => {
      // Remove before R3F deliberately loses the context during unmount/HMR.
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
    };
  }, [gl, onContextLost, onContextRestored, invalidate]);
  useEffect(() => {
    if (!animate) return;
    const timer = window.setInterval(invalidate, 1000 / 20);
    return () => window.clearInterval(timer);
  }, [animate, invalidate]);
  useFrame((_, delta) => {
    if (firstFrame.current) { firstFrame.current = false; onReady(); }
    if (animate && group.current) {
      angle.current += Math.min(delta, 0.1) * (Math.PI * 2 / 80);
      group.current.rotation.y = angle.current;
      if (angle.current - lastTelemetry.current > 0.04 && stage.current) {
        stage.current.dataset.rotationDegrees = (THREE.MathUtils.radToDeg(angle.current) % 360).toFixed(1);
        lastTelemetry.current = angle.current;
      }
    }
  });
  return <>
    <hemisphereLight args={['#e0f2fe', '#0b1120', 0.72]} />
    <directionalLight position={[2.8, 4.2, 3.2]} intensity={1.8} color="#fff7ed" />
    <directionalLight position={[-3, 1, 4]} intensity={0.85} color="#deebff" />
    <directionalLight position={[-2, 1, -3]} intensity={2} color="#22d3ee" />
    <group ref={group}><primitive object={model} dispose={null} /></group>
  </>;
}

export default function AnatomyPreview({ className = '' }: AnatomyPreviewProps) {
  const stage = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const [reduced, setReduced] = useState(false);
  const [capability, setCapability] = useState<ReturnType<typeof probeRenderer> | null>(null);
  const [atlas, setAtlas] = useState<PreviewAtlas | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const onReady = useCallback(() => setReady(true), []);
  const onContextLost = useCallback(() => setContextLost(true), []);
  const onContextRestored = useCallback(() => setContextLost(false), []);
  const onError = useCallback((reason: Error) => setError(reason.message), []);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { rootMargin: '40px' });
    if (stage.current) observer.observe(stage.current);
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updateMotion = () => setReduced(motion.matches);
    const updatePage = () => setPageVisible(!document.hidden);
    updateMotion(); updatePage();
    motion.addEventListener('change', updateMotion);
    document.addEventListener('visibilitychange', updatePage);
    return () => { observer.disconnect(); motion.removeEventListener('change', updateMotion); document.removeEventListener('visibilitychange', updatePage); };
  }, []);
  useEffect(() => {
    if (!visible || atlas) return;
    let active = true;
    setError(null);
    try {
      const result = probeRenderer();
      setCapability(result);
      if (!result.supported) { setError('WebGL 2 could not be initialized.'); return; }
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Renderer initialization failed.'); return; }
    loadPreviewAtlas().then(result => { if (active) setAtlas(result); }).catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Atlas loading failed.'); });
    return () => { active = false; };
  }, [visible, atlas, attempt]);
  const animate = visible && pageVisible && !reduced && !contextLost;
  const staticMode = !!error || contextLost;
  return (
    <div ref={stage} className={`anatomy-preview relative w-full overflow-hidden ${className}`} role="img" aria-label={ui("Genuine Z-Anatomy full-body anatomical atlas with transparent skin, internal organs, joints and cardiovascular structures")}
      data-preview-state={staticMode ? 'static' : ready ? 'live' : 'loading'} data-renderer={capability?.software ? 'software' : capability?.supported ? 'webgl2' : 'checking'}
      data-motion={animate && ready && !staticMode ? 'true' : 'false'} data-rotation-degrees="0" data-atlas-layers={atlas?.layers.join(',')} data-render-batches={atlas?.drawCalls}>
      <div aria-hidden="true" className="anatomy-preview-grid absolute inset-0" />
      {atlas && capability?.supported && !error && <SceneBoundary key={attempt} onError={onError}>
        <div className={`absolute inset-0 transition-opacity duration-700 ${ready && !staticMode ? 'opacity-100' : 'opacity-0'}`}>
          <Canvas orthographic camera={{ position: [0, 0, 6], near: 0.1, far: 20, zoom: 125 }} frameloop="demand" shadows={false} dpr={capability.software ? 1 : [1, 1.25]}
            gl={{ antialias: !capability.software, alpha: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: false, stencil: false }}
            fallback={<span><UiText value={"Live 3D requires WebGL 2."} /></span>}
            onCreated={({ gl }) => { gl.setClearColor(0x060d1b, 0); gl.outputColorSpace = THREE.SRGBColorSpace; gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.08; }}>
            <Scene atlas={atlas} animate={animate} stage={stage} onReady={onReady} onContextLost={onContextLost} onContextRestored={onContextRestored} />
          </Canvas>
        </div>
      </SceneBoundary>}
      {!ready && !staticMode && <div role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-cyan-200"><Loader2 className="h-5 w-5 motion-safe:animate-spin" /><span className="font-mono text-[10px] tracking-widest"><UiText value={"LOADING ANATOMICAL ATLAS"} /></span></div>}
      {staticMode && <>
        <img src="/models/z-anatomy/preview-poster.jpg" alt={ui("Static render of the same genuine Z-Anatomy atlas")} className="absolute inset-0 h-full w-full object-contain" />
        <div role="status" className="absolute bottom-10 inset-x-4 rounded-lg border border-cyan-500/20 bg-slate-950/90 p-2 text-center text-[10px] text-slate-300">
          <UiText value={"Static anatomical render ·"} /><UiText value={contextLost ? 'Restoring live renderer' : 'Live preview could not start'} />
          {error && <details className="mt-1"><summary className="cursor-pointer"><UiText value={"Technical details"} /></summary><span><UiText value={error} /></span></details>}
          <button type="button" className="mx-auto mt-2 flex items-center gap-1 text-cyan-300" onClick={() => { setError(null); setContextLost(false); setReady(false); setAtlas(null); setAttempt(value => value + 1); }}><RotateCw className="h-3 w-3" /><UiText value={"Retry live preview"} /></button>
        </div>
      </>}
      {ready && !staticMode && <div aria-hidden="true" className="anatomy-preview-scan pointer-events-none absolute inset-x-[18%] top-1/2 h-px" />}
      <div aria-hidden="true" className="anatomy-preview-platform pointer-events-none absolute bottom-[5%] left-1/2 h-[5%] w-[62%] -translate-x-1/2 rounded-[50%] border border-cyan-400/30" />
      <span className="pointer-events-none absolute left-4 bottom-4 font-mono text-[9px] uppercase tracking-wider text-slate-400"><UiText value={staticMode ? 'Static render' : ready ? 'Live 3D · Z-Anatomy' : 'Z-Anatomy atlas'} /></span>
      {ready && !staticMode && <span className="pointer-events-none absolute right-4 bottom-4 font-mono text-[9px] uppercase tracking-wider text-slate-500"><UiText value={reduced ? 'Motion reduced' : '360° anatomy'} /></span>}
    </div>
  );
}
