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
    scene.background = new THREE.Color(0xf1f5f9); // slate-100

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(width, height);
    mount.appendChild(renderer.domElement);

    // Lighting — a key light + soft ambient so the mesh has shape.
    scene.add(new THREE.AmbientLight(0xffffff, 0.6));
    const key = new THREE.DirectionalLight(0xffffff, 0.9);
    key.position.set(1, 1, 1);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xffffff, 0.4);
    fill.position.set(-1, -0.5, -1);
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

        const material = new THREE.MeshStandardMaterial({
          color: 0x6366f1, // indigo-500
          metalness: 0.1,
          roughness: 0.6,
        });
        mesh = new THREE.Mesh(geometry, material);
        scene.add(mesh);

        // Frame the camera around the model's bounding sphere.
        geometry.computeBoundingSphere();
        const radius = geometry.boundingSphere?.radius ?? 10;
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
