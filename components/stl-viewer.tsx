"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { nl } from "@/lib/i18n/nl";

/**
 * In-browser STL preview using three.js.
 *
 * How it works (commented so it can be explained to non-web folks):
 *  1. Create a scene, a perspective camera, and a WebGL renderer in a <div>.
 *  2. STLLoader downloads the .stl from its public URL and gives us geometry.
 *  3. We center the model and pull the camera back so it fits in view.
 *  4. OrbitControls lets the user drag to rotate and scroll to zoom.
 *  5. A render loop draws each frame; we clean everything up on unmount.
 */
export function StlViewer({ url }: { url: string }) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const width = mount.clientWidth;
    const height = mount.clientHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf4f1ea); // warm off-white

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(width, height);
    // Soft shadows + filmic tone mapping give the ceramic a realistic look.
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    mount.appendChild(renderer.domElement);

    // Lighting — sky/ground hemisphere for soft fill, a key light that casts a
    // shadow, and a gentle fill from the opposite side.
    scene.add(new THREE.HemisphereLight(0xffffff, 0xb9b2a2, 0.85));
    const key = new THREE.DirectionalLight(0xfff6e6, 1.4);
    key.position.set(6, 12, 8);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 0.5;
    key.shadow.camera.far = 80;
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xffffff, 0.35);
    fill.position.set(-8, -2, -6);
    scene.add(fill);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 1.2;

    let mesh: THREE.Mesh | null = null;
    let frame = 0;

    const loader = new STLLoader();
    loader.load(
      url,
      (geometry) => {
        geometry.computeVertexNormals();
        geometry.center(); // move model to origin

        // Creamy dental-ceramic material: ivory base with a subtle clearcoat
        // sheen, like a polished crown/model.
        const material = new THREE.MeshPhysicalMaterial({
          color: 0xeae0cf, // ivory / bone
          roughness: 0.55,
          metalness: 0.0,
          clearcoat: 0.35,
          clearcoatRoughness: 0.45,
          sheen: 0.3,
          sheenColor: new THREE.Color(0xfff4e0),
        });
        mesh = new THREE.Mesh(geometry, material);
        mesh.castShadow = true;
        scene.add(mesh);

        // Frame the camera around the model's bounding sphere.
        geometry.computeBoundingSphere();
        geometry.computeBoundingBox();
        const radius = geometry.boundingSphere?.radius ?? 10;
        const minY = geometry.boundingBox?.min.y ?? -radius;

        // Ground plane to catch a soft contact shadow under the model.
        const ground = new THREE.Mesh(
          new THREE.PlaneGeometry(radius * 12, radius * 12),
          new THREE.ShadowMaterial({ opacity: 0.22 }),
        );
        ground.rotation.x = -Math.PI / 2;
        ground.position.y = minY - radius * 0.05;
        ground.receiveShadow = true;
        scene.add(ground);

        const dist = radius / Math.sin((camera.fov * Math.PI) / 360);
        camera.position.set(0, radius * 0.4, dist * 1.2);
        camera.lookAt(0, 0, 0);
        controls.update();

        setLoading(false);
      },
      undefined,
      () => setError(true),
    );

    function animate() {
      frame = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    }
    animate();

    // Keep the canvas sized to its container.
    function onResize() {
      if (!mount) return;
      const w = mount.clientWidth;
      const h = mount.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }
    window.addEventListener("resize", onResize);

    // Cleanup — important to avoid WebGL context leaks.
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
      controls.dispose();
      mesh?.geometry.dispose();
      if (mesh?.material instanceof THREE.Material) mesh.material.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [url]);

  return (
    <div className="relative h-[60vh] w-full overflow-hidden rounded-lg">
      <div ref={mountRef} className="size-full" />
      {loading && !error && (
        <div className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
          {nl.attachments.viewerLoading}
        </div>
      )}
      {error && (
        <div className="absolute inset-0 flex items-center justify-center text-sm text-red-600">
          {nl.attachments.viewerError}
        </div>
      )}
      {!loading && !error && (
        <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-background/80 px-3 py-1 text-xs text-muted-foreground">
          {nl.attachments.viewerHint}
        </div>
      )}
    </div>
  );
}
