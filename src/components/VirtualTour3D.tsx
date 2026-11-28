import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  Layers,
  Sparkles,
  X,
} from 'lucide-react';
import type { Property } from '../types/domain';

interface VirtualTour3DProps {
  property: Property;
  onClose: () => void;
}

interface TourNarrationItem {
  ambiente: string;
  destaque: string;
  falaGuia: string;
}

const _vec3 = new THREE.Vector3();

export function VirtualTour3D({ property, onClose }: VirtualTour3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const scenes = property.gallery.length > 0 ? property.gallery : [property.coverImage];
  const [activeSceneIndex, setActiveSceneIndex] = useState(0);
  const [viewMode, setViewMode] = useState<'360' | 'maquete'>('360');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [narration, setNarration] = useState<TourNarrationItem[]>([]);
  const [narrationLoading, setNarrationLoading] = useState(false);

  const modeRef = useRef(viewMode);
  const sceneIndexRef = useRef(activeSceneIndex);
  const requestRenderRef = useRef<() => void>(() => {});
  const updateTextureRef = useRef<(url: string) => void>(() => {});
  const switchModeRef = useRef<(mode: '360' | 'maquete') => void>(() => {});

  useEffect(() => {
    modeRef.current = viewMode;
    switchModeRef.current(viewMode);
  }, [viewMode]);

  useEffect(() => {
    sceneIndexRef.current = activeSceneIndex;
    const url = scenes[activeSceneIndex] || property.coverImage;
    if (url) updateTextureRef.current(url);
  }, [activeSceneIndex, scenes, property.coverImage]);

  useEffect(() => {
    let active = true;
    async function loadNarration() {
      setNarrationLoading(true);
      try {
        const resp = await fetch('/api/ai/tour-narration', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            propertyTitle: property.title,
            scenesCount: scenes.length,
            notes: property.shortDescription || property.description,
          }),
        });
        if (resp.ok && active) {
          const data = await resp.json();
          if (Array.isArray(data.narration)) {
            setNarration(data.narration);
          }
        }
      } catch {
        // narration is optional enhancement
      } finally {
        if (active) setNarrationLoading(false);
      }
    }
    loadNarration();
    return () => {
      active = false;
    };
  }, [property.title, property.shortDescription, property.description, scenes.length]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0d10);
    scene.fog = new THREE.FogExp2(0x0b0d10, 0.018);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(62, width / height, 0.1, 200);
    camera.position.set(0, 0, 0.1);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.rotateSpeed = -0.45;
    controls.minDistance = 0.05;
    controls.maxDistance = 42;

    // 3-Point Studio Lighting for Architectural Maquete
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1c1917, 0.65);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.2);
    keyLight.position.set(14, 18, 12);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.camera.left = -16;
    keyLight.shadow.camera.right = 16;
    keyLight.shadow.camera.top = 16;
    keyLight.shadow.camera.bottom = -16;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.9);
    rimLight.position.set(-14, 10, -12);
    scene.add(rimLight);

    // Mode 1: 360 Panoramic Sphere / Curved Architectural Gallery
    const panoGroup = new THREE.Group();
    const panoGeo = new THREE.SphereGeometry(28, 48, 32);
    panoGeo.scale(-1, 1, 1);
    const panoMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const panoMesh = new THREE.Mesh(panoGeo, panoMat);
    panoGroup.add(panoMesh);
    scene.add(panoGroup);

    // Mode 2: Multi-part Composite Architectural 3D Maquete (THREE.Group with 8 distinct parts)
    const maqueteGroup = new THREE.Group();
    maqueteGroup.visible = false;

    const concreteMat = new THREE.MeshStandardMaterial({
      color: 0xd6d3cd,
      roughness: 0.78,
      metalness: 0.08,
    });
    const darkSlateMat = new THREE.MeshStandardMaterial({
      color: 0x26292e,
      roughness: 0.55,
      metalness: 0.25,
    });
    const timberMat = new THREE.MeshStandardMaterial({
      color: 0x8b5e3c,
      roughness: 0.68,
      metalness: 0.05,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x9ec5e6,
      roughness: 0.08,
      metalness: 0.1,
      transmission: isSoftwareGl ? 0 : 0.72,
      transparent: true,
      opacity: isSoftwareGl ? 0.45 : 1,
      ior: 1.5,
      thickness: 0.4,
      clearcoat: 1.0,
    });
    const waterMat = new THREE.MeshPhysicalMaterial({
      color: 0x164e63,
      roughness: 0.12,
      metalness: 0.2,
      clearcoat: 0.9,
    });
    const bronzeMat = new THREE.MeshStandardMaterial({
      color: 0xb68d54,
      roughness: 0.28,
      metalness: 0.88,
    });

    // 1. Ground plinth
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(22, 0.4, 16), darkSlateMat);
    plinth.position.y = -0.2;
    plinth.receiveShadow = true;
    maqueteGroup.add(plinth);

    // 2. Main lower pavilion volume
    const lowerVolume = new THREE.Mesh(new THREE.BoxGeometry(12, 3.2, 7.5), concreteMat);
    lowerVolume.position.set(-1.5, 1.6, -1.2);
    lowerVolume.castShadow = true;
    lowerVolume.receiveShadow = true;
    maqueteGroup.add(lowerVolume);

    // 3. Cantilevered upper floor volume
    const upperVolume = new THREE.Mesh(new THREE.BoxGeometry(13.5, 2.8, 6.2), concreteMat);
    upperVolume.position.set(0.5, 4.6, -1.0);
    upperVolume.castShadow = true;
    upperVolume.receiveShadow = true;
    maqueteGroup.add(upperVolume);

    // 4. Glazed living facade
    const glassFacade = new THREE.Mesh(new THREE.BoxGeometry(9.2, 2.9, 0.2), glassMat);
    glassFacade.position.set(-1.0, 1.65, 2.55);
    maqueteGroup.add(glassFacade);

    // 5. Upper terrace glass balustrade
    const upperGlass = new THREE.Mesh(new THREE.BoxGeometry(10.8, 2.4, 0.2), glassMat);
    upperGlass.position.set(0.5, 4.6, 2.15);
    maqueteGroup.add(upperGlass);

    // 6. Timber pergola deck
    const deck = new THREE.Mesh(new THREE.BoxGeometry(14, 0.18, 4.5), timberMat);
    deck.position.set(0, 0.09, 4.4);
    deck.receiveShadow = true;
    maqueteGroup.add(deck);

    // 7. Infinity pool water plane
    const pool = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.12, 3.4), waterMat);
    pool.position.set(1.2, 0.16, 4.8);
    maqueteGroup.add(pool);

    // 8. Architectural bronze mullions
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.18, 6.0, 0.24), bronzeMat);
    mullion.position.set(3.2, 3.0, 2.58);
    maqueteGroup.add(mullion);

    // Contact shadow plane
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 36),
      new THREE.MeshBasicMaterial({ color: 0x050608, transparent: true, opacity: 0.55 })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = -0.41;
    maqueteGroup.add(contactShadow);

    scene.add(maqueteGroup);

    const textureLoader = new THREE.TextureLoader();
    let activeTexture: THREE.Texture | null = null;
    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    function loadSceneTexture(url: string) {
      textureLoader.load(
        url,
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = maxAniso;
          tex.wrapS = THREE.RepeatWrapping;
          tex.repeat.x = 1;
          if (activeTexture) activeTexture.dispose();
          activeTexture = tex;
          panoMat.map = tex;
          panoMat.needsUpdate = true;
          requestRender();
        },
        undefined,
        () => {
          requestRender();
        }
      );
    }

    updateTextureRef.current = loadSceneTexture;
    loadSceneTexture(scenes[0] || property.coverImage);

    let targetCamPos = new THREE.Vector3(0, 0, 0.1);
    let transitioning = false;

    switchModeRef.current = (mode: '360' | 'maquete') => {
      if (mode === '360') {
        panoGroup.visible = true;
        maqueteGroup.visible = false;
        controls.rotateSpeed = -0.45;
        controls.minDistance = 0.05;
        controls.maxDistance = 12;
        controls.target.set(0, 0, 0);
        targetCamPos.set(0, 0, 0.1);
      } else {
        panoGroup.visible = false;
        maqueteGroup.visible = true;
        controls.rotateSpeed = 0.65;
        controls.minDistance = 8;
        controls.maxDistance = 36;
        controls.target.set(0, 1.8, 0);
        targetCamPos.set(14, 10, 16);
      }
      transitioning = true;
      requestRender();
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        renderDirty = false;
        const delta = Math.min(clock.getDelta(), 0.1);
        if (transitioning) {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamPos.x, 6, delta);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamPos.y, 6, delta);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamPos.z, 6, delta);
          if (_vec3.copy(camera.position).distanceTo(targetCamPos) < 0.08) {
            camera.position.copy(targetCamPos);
            transitioning = false;
          } else {
            renderDirty = true;
          }
        }
        controls.update();
        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (renderDirty) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    requestRenderRef.current = requestRender;

    const handleControlStart = () => {
      transitioning = false;
    };
    const handleControlChange = () => {
      requestRender();
    };
    controls.addEventListener('start', handleControlStart);
    controls.addEventListener('change', handleControlChange);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', handleResize);

    requestRender();

    return () => {
      window.removeEventListener('resize', handleResize);
      controls.removeEventListener('start', handleControlStart);
      controls.removeEventListener('change', handleControlChange);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      controls.dispose();
      panoGeo.dispose();
      panoMat.dispose();
      activeTexture?.dispose();
      envTexture.dispose();
      [
        concreteMat,
        darkSlateMat,
        timberMat,
        glassMat,
        waterMat,
        bronzeMat,
      ].forEach((m) => m.dispose());
      maqueteGroup.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
      renderer.dispose();
    };
  }, []);

  const currentNarration = narration[activeSceneIndex % Math.max(1, narration.length)];

  return (
    <div className="fixed inset-0 z-50 bg-[#0b0d10] text-white flex flex-col">
      {/* Top Minimal Header */}
      <div className="absolute top-0 left-0 right-0 z-20 flex items-center justify-between px-6 py-4 bg-gradient-to-b from-black/80 to-transparent pointer-events-none">
        <div className="pointer-events-auto">
          <p className="text-xs tracking-wider text-white/70">
            Visita Virtual Interativa · {viewMode === '360' ? 'Ambiente 360°' : 'Maquete Espacial 3D'}
          </p>
          <h2 className="font-display text-xl sm:text-2xl font-medium text-white">
            {property.title}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="pointer-events-auto inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#141619] border border-white/20 text-white hover:bg-white hover:text-[#141619] transition-colors whitespace-nowrap shrink-0"
        >
          <X className="w-4 h-4" />
          Fechar Tour
        </button>
      </div>

      {/* Unobstructed 3D Viewport */}
      <div className="relative flex-1 w-full h-full">
        <div ref={mountRef} className="w-full h-full" />

        {contextLost && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#0b0d10]/90 z-20">
            <p className="text-sm text-white/80">
              Contexto 3D restaurando automaticamente...
            </p>
          </div>
        )}
      </div>

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-20 w-[min(920px,94vw)] flex flex-col items-center">
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          className="mb-2 inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium bg-[#141619] border border-white/15 text-white/85 hover:text-white transition-colors whitespace-nowrap"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              Mostrar Controles
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              Ocultar Controles
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="w-full bg-[#12151a]/95 border border-white/15 p-4 flex flex-col gap-3">
            {/* AI Architectural Narration Line */}
            {(narrationLoading || currentNarration) && (
              <div className="flex items-start gap-2.5 text-xs text-white/80 border-b border-white/10 pb-3">
                <Sparkles className="w-4 h-4 text-[#c7a36b] shrink-0 mt-0.5" />
                <div>
                  {narrationLoading ? (
                    <span>Preparando curadoria arquitetônica deste ambiente...</span>
                  ) : (
                    <span>
                      <strong className="text-white font-medium">
                        {currentNarration.ambiente}:
                      </strong>{' '}
                      {currentNarration.falaGuia}
                    </span>
                  )}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* View Mode Switcher */}
              <div className="flex items-center gap-1.5 bg-[#0b0d10] p-1 border border-white/10">
                <button
                  type="button"
                  onClick={() => setViewMode('360')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    viewMode === '360'
                      ? 'bg-white text-[#141619]'
                      : 'text-white/75 hover:text-white'
                  }`}
                >
                  <Compass className="w-3.5 h-3.5" />
                  Panorâmica 360°
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('maquete')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    viewMode === 'maquete'
                      ? 'bg-white text-[#141619]'
                      : 'text-white/75 hover:text-white'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  Maquete Espacial 3D
                </button>
              </div>

              {/* Scene Selector */}
              {viewMode === '360' && (
                <div className="flex items-center gap-2 overflow-x-auto">
                  {scenes.map((url, idx) => (
                    <button
                      key={`${url}-${idx}`}
                      type="button"
                      onClick={() => setActiveSceneIndex(idx)}
                      className={`px-3 py-1.5 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                        activeSceneIndex === idx
                          ? 'border-[#c7a36b] bg-[#c7a36b] text-[#0b0d10]'
                          : 'border-white/15 text-white/80 hover:border-white/40'
                      }`}
                    >
                      Ambiente {idx + 1}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
