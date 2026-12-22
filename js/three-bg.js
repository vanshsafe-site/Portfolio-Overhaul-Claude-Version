import * as THREE from 'three';

/**
 * Subtle ambient 3D particle & geometric wireframe background
 * Adapts automatically to light/dark theme and mouse movement.
 */
function initHero3DBackground() {
    const canvas = document.getElementById('hero-3d-canvas');
    if (!canvas) return;

    const renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
        55,
        canvas.clientWidth / (canvas.clientHeight || 1),
        0.1,
        100
    );
    camera.position.z = 14;

    // Theme-aware colors
    const getThemeColors = () => {
        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
        return {
            primary: isDark ? 0x4c8dff : 0x2f6fed,
            accent: isDark ? 0x2be6ae : 0x0fb88a,
            opacity: isDark ? 0.55 : 0.38
        };
    };

    let colors = getThemeColors();

    // Floating wireframe icosahedron
    const geo = new THREE.IcosahedronGeometry(3.6, 1);
    const wireMat = new THREE.MeshBasicMaterial({
        color: colors.primary,
        wireframe: true,
        transparent: true,
        opacity: 0.14
    });
    const icosahedron = new THREE.Mesh(geo, wireMat);
    icosahedron.position.set(4.5, 0.5, -2);
    scene.add(icosahedron);

    // Particle field
    const particleCount = window.innerWidth < 768 ? 55 : 110;
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
        positions[i * 3] = (Math.random() - 0.5) * 28;
        positions[i * 3 + 1] = (Math.random() - 0.5) * 16;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 12;
    }

    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const particleMat = new THREE.PointsMaterial({
        color: colors.accent,
        size: 0.085,
        transparent: true,
        opacity: colors.opacity
    });

    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    // Resize handler
    function resize() {
        const parent = canvas.parentElement;
        if (!parent) return;
        const w = parent.clientWidth;
        const h = parent.clientHeight;
        renderer.setSize(w, h, false);
        camera.aspect = w / (h || 1);
        camera.updateProjectionMatrix();
    }
    resize();
    window.addEventListener('resize', resize);

    // Mouse parallax
    let targetX = 0;
    let targetY = 0;
    window.addEventListener('mousemove', (e) => {
        targetX = (e.clientX / window.innerWidth - 0.5) * 1.4;
        targetY = (e.clientY / window.innerHeight - 0.5) * 1.0;
    }, { passive: true });

    // Watch theme changes
    const observer = new MutationObserver(() => {
        colors = getThemeColors();
        wireMat.color.setHex(colors.primary);
        particleMat.color.setHex(colors.accent);
        particleMat.opacity = colors.opacity;
    });
    observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-theme']
    });

    // Animation loop
    const clock = new THREE.Clock();
    function animate() {
        requestAnimationFrame(animate);
        const elapsed = clock.getElapsedTime();

        icosahedron.rotation.x = elapsed * 0.12 + targetY * 0.3;
        icosahedron.rotation.y = elapsed * 0.18 + targetX * 0.3;

        particles.rotation.y = elapsed * 0.03 + targetX * 0.15;
        particles.rotation.x = -targetY * 0.1;

        renderer.render(scene, camera);
    }
    animate();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initHero3DBackground);
} else {
    initHero3DBackground();
}
