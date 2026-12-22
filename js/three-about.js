import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';

/**
 * Interactive 3D Character Stage for About Me (Walking.fbx)
 */
function initAboutWalkingStage() {
    const container = document.getElementById('walking-3d-stage');
    if (!container) return;

    const canvas = document.getElementById('walking-3d-canvas');
    const loaderEl = document.getElementById('walking-3d-loader');
    const progressEl = document.getElementById('walking-3d-progress');
    const togglePlayBtn = document.getElementById('walking-toggle-play');
    const resetCamBtn = document.getElementById('walking-reset-cam');
    const speedBtn = document.getElementById('walking-speed-btn');

    const renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(
        42,
        container.clientWidth / (container.clientHeight || 1),
        0.1,
        1000
    );
    const defaultCamPos = new THREE.Vector3(-2.6, 1.55, 3.15);
    camera.position.copy(defaultCamPos);

    const controls = new OrbitControls(camera, canvas);
    controls.target.set(0, 0.95, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 2.2;
    controls.maxDistance = 7.5;
    controls.maxPolarAngle = Math.PI / 2 + 0.05;
    controls.update();

    // Studio Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.2);
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x3a4a6b, 1.4);
    hemiLight.position.set(0, 10, 0);
    scene.add(hemiLight);

    const frontLight = new THREE.DirectionalLight(0xffffff, 1.8);
    frontLight.position.set(0, 2.5, 5);
    scene.add(frontLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.0);
    keyLight.position.set(3.5, 6, 4);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 20;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x4c8dff, 1.1);
    rimLight.position.set(-4, 3, -3);
    scene.add(rimLight);

    const accentLight = new THREE.PointLight(0x2be6ae, 0.9, 10);
    accentLight.position.set(2, 1.2, -2);
    scene.add(accentLight);

    // Subtle ground plane + tech grid
    const groundGeo = new THREE.CircleGeometry(2.6, 48);
    const groundMat = new THREE.MeshStandardMaterial({
        color: 0x161e30,
        roughness: 0.85,
        metalness: 0.1,
        transparent: true,
        opacity: 0.45
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const grid = new THREE.GridHelper(5.2, 16, 0x4c8dff, 0x232c40);
    grid.position.y = 0.005;
    grid.material.opacity = 0.28;
    grid.material.transparent = true;
    scene.add(grid);

    // Load Walking.fbx
    let mixer = null;
    let action = null;
    let isPlaying = true;
    let speedMultiplier = 1.0;

    if (window.location.protocol === 'file:') {
        if (loaderEl) {
            loaderEl.innerHTML = '<span class="loader-error">3D model requires a local/web server (blocked on file://).</span>';
        }
        return;
    }

    const fbxLoader = new FBXLoader();
    fbxLoader.load(
        'assets/models/Walking.fbx',
        (fbx) => {
            try {
                // Normalize scale to ~1.85m tall
                const box = new THREE.Box3().setFromObject(fbx);
                const size = new THREE.Vector3();
                box.getSize(size);
                const maxDim = Math.max(size.x, size.y, size.z) || 1;
                const scale = 1.85 / maxDim;
                fbx.scale.setScalar(scale);

                // Recompute bounding box after scaling to place feet on y = 0
                box.setFromObject(fbx);
                const center = new THREE.Vector3();
                box.getCenter(center);
                fbx.position.x -= center.x;
                fbx.position.z -= center.z;
                fbx.position.y -= box.min.y;

                fbx.traverse((child) => {
                    if (child.isMesh) {
                        child.castShadow = true;
                        child.receiveShadow = true;
                    }
                });

                scene.add(fbx);

                if (fbx.animations && fbx.animations.length > 0) {
                    mixer = new THREE.AnimationMixer(fbx);
                    action = mixer.clipAction(fbx.animations[0]);
                    action.play();
                    mixer.update(0);
                }

                // Ground the model using actual skinned vertex positions
                fbx.updateMatrixWorld(true);
                let minY = Infinity;
                const tempVec = new THREE.Vector3();
                fbx.traverse((child) => {
                    if (child.isSkinnedMesh && child.geometry) {
                        const posAttr = child.geometry.attributes.position;
                        const step = Math.max(1, Math.floor(posAttr.count / 1500));
                        for (let i = 0; i < posAttr.count; i += step) {
                            tempVec.fromBufferAttribute(posAttr, i);
                            child.boneTransform(i, tempVec);
                            tempVec.applyMatrix4(child.matrixWorld);
                            if (tempVec.y < minY) minY = tempVec.y;
                        }
                    } else if (child.isMesh && !child.isSkinnedMesh) {
                        const meshBox = new THREE.Box3().setFromObject(child);
                        if (meshBox.min.y < minY) minY = meshBox.min.y;
                    }
                });
                if (Number.isFinite(minY)) {
                    fbx.position.y -= minY;
                }

                if (loaderEl) {
                    loaderEl.classList.add('is-hidden');
                }
            } catch (err) {
                console.error('Error initializing Walking.fbx:', err);
                if (loaderEl) {
                    loaderEl.innerHTML = `<span class="loader-error">3D init error: ${err.message}</span>`;
                }
            }
        },
        (xhr) => {
            if (progressEl) {
                if (xhr.lengthComputable && xhr.total > 0) {
                    const pct = Math.round((xhr.loaded / xhr.total) * 100);
                    progressEl.textContent = `${pct}%`;
                } else if (xhr.loaded > 0) {
                    const mb = (xhr.loaded / (1024 * 1024)).toFixed(1);
                    progressEl.textContent = `${mb} MB`;
                }
            }
        },
        (err) => {
            console.error('Error loading Walking.fbx:', err);
            if (loaderEl) {
                loaderEl.innerHTML = '<span class="loader-error">3D Model could not be loaded. Check console for details.</span>';
            }
        }
    );

    // Controls
    if (togglePlayBtn) {
        togglePlayBtn.addEventListener('click', () => {
            isPlaying = !isPlaying;
            if (action) {
                action.paused = !isPlaying;
            }
            togglePlayBtn.textContent = isPlaying ? 'Pause' : 'Play';
            togglePlayBtn.setAttribute('aria-pressed', String(!isPlaying));
        });
    }

    if (resetCamBtn) {
        resetCamBtn.addEventListener('click', () => {
            camera.position.copy(defaultCamPos);
            controls.target.set(0, 0.95, 0);
            controls.update();
        });
    }

    if (speedBtn) {
        const speeds = [1.0, 1.5, 0.6];
        let idx = 0;
        speedBtn.addEventListener('click', () => {
            idx = (idx + 1) % speeds.length;
            speedMultiplier = speeds[idx];
            if (mixer) {
                mixer.timeScale = speedMultiplier;
            }
            speedBtn.textContent = `${speedMultiplier}x`;
        });
    }

    // Resize
    function resize() {
        const w = container.clientWidth;
        const h = container.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
    }
    resize();
    window.addEventListener('resize', resize);

    // Animation loop
    const clock = new THREE.Clock();
    function animate() {
        requestAnimationFrame(animate);
        const delta = clock.getDelta();
        if (mixer && isPlaying) {
            mixer.update(delta);
        }
        controls.update();
        renderer.render(scene, camera);
    }
    animate();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAboutWalkingStage);
} else {
    initAboutWalkingStage();
}
