import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import './firebase-config.js';

// ---- UI Interaction & Animations ----
document.addEventListener('DOMContentLoaded', () => {
    // Navbar scroll effect
    const navbar = document.getElementById('main-nav');
    window.addEventListener('scroll', () => {
        if (window.scrollY > 50) {
            navbar.classList.add('scrolled');
        } else {
            navbar.classList.remove('scrolled');
        }
    });

    // Mobile Menu Toggle logic
    const btnMobileMenu = document.getElementById('btn-mobile-menu');
    const navLinks = document.querySelector('.nav-links');
    if (btnMobileMenu && navLinks) {
        btnMobileMenu.addEventListener('click', () => {
            navLinks.classList.toggle('active');
        });
    }

    // ---- Hide current page navigation button ----
    let activeSectionId = window.location.hash;

    function hideCurrentPageNavButton() {
        const path = window.location.pathname;
        let currentPage = path.split('/').pop() || 'index.html';

        // Handle empty path or "/" as index.html
        if (currentPage === '' || currentPage === '/') currentPage = 'index.html';

        // Handle variants of index
        if (currentPage === 'index' || currentPage === 'index.php') currentPage = 'index.html';

        let activeNav = 'home'; // default active route category

        if (currentPage === 'ingredients.html') {
            activeNav = 'ingredients';
        } else if (currentPage === 'shop.html') {
            activeNav = 'shop';
        } else if (currentPage === 'story.html') {
            activeNav = 'story';
        } else if (currentPage === 'science.html') {
            activeNav = 'science';
        } else if (currentPage === 'contact.html') {
            activeNav = 'contact';
        } else if (currentPage === 'index.html') {
            // Home page logic
            const currentHash = activeSectionId || window.location.hash;
            if (currentHash === '#science') {
                activeNav = 'science';
            } else if (currentHash === '#story') {
                activeNav = 'story';
            } else {
                activeNav = 'home';
            }
        }

        const navItems = document.querySelectorAll('.nav-links .nav-item');

        navItems.forEach(item => {
            if (item.getAttribute('data-nav-item') === activeNav) {
                // Hide it using CSS class only (preserves layout stability)
                item.classList.add('hidden');
                item.style.display = '';
            } else {
                // Ensure it's shown
                item.classList.remove('hidden');
                item.style.display = '';
            }
        });
    }

    // Run the hiding function
    hideCurrentPageNavButton();

    // Re-check on hash changes (scrolling between anchors on index)
    window.addEventListener('hashchange', () => {
        activeSectionId = window.location.hash;
        hideCurrentPageNavButton();
    });

    // Optional: Re-check on clicks to catch same-page anchor jumps quickly
    navLinks && navLinks.addEventListener('click', () => {
        setTimeout(() => {
            activeSectionId = window.location.hash;
            hideCurrentPageNavButton();
        }, 10);
    });

    // Intersection Observer for scroll sections to dynamically update active route
    const sections = Array.from(document.querySelectorAll('section[id]'));
    if (sections.length > 0) {
        const sectionObserver = new IntersectionObserver((entries) => {
            let foundSection = false;
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    activeSectionId = '#' + entry.target.id;
                    foundSection = true;
                }
            });
            if (foundSection) hideCurrentPageNavButton();
        }, {
            rootMargin: '-50% 0px -50% 0px'
        });

        sections.forEach(sec => sectionObserver.observe(sec));
    }

    // ---- Hair Comparison Slider Logic ----
    const sliderInput = document.getElementById('hair-comparison-slider');
    const imageBefore = document.querySelector('.image-before');
    const sliderHandle = document.querySelector('.slider-handle');

    if (sliderInput && imageBefore && sliderHandle) {
        sliderInput.addEventListener('input', (e) => {
            const value = e.target.value;
            // Use clip-path to avoid image stretching/misalignment
            imageBefore.style.clipPath = `inset(0 ${100 - value}% 0 0)`;
            sliderHandle.style.left = `${value}%`;
        });
    }

    // ---- Intersection Observer for fade-in animations ----
    const observerOptions = {
        root: null,
        rootMargin: '0px',
        threshold: 0.15
    };

    const observer = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                // Special handling for slider reveal
                if (entry.target.classList.contains('slider-container')) {
                    entry.target.style.transform = 'scale(1)';
                    entry.target.style.opacity = '1';
                }
                observer.unobserve(entry.target);
            }
        });
    }, observerOptions);

    document.querySelectorAll('.fade-in-up').forEach(el => {
        observer.observe(el);
    });

    // ---- Three.js Setup ----
    init3D();
});

// Update the CSS for slider container animation since it's used as .fade-in-up but we want scale too
// Actually let's just use GSAP for the reveal in initGSAP if we want more control, but IntersectionObserver is fine for now.

function init3D() {
    // ... (rest of init3D code preserved)
    const container = document.getElementById('canvas-container');
    const loadingIndicator = document.getElementById('loading-indicator');

    if (!container) return;

    // Scene setup
    const scene = new THREE.Scene();

    // Camera
    const camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 1000);
    camera.position.set(0, 0, 8);

    // Renderer
    const renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
        precision: "highp",
        logarithmicDepthBuffer: true,
        stencil: false
    });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    
    // Renderer optimizations
    renderer.shadowMap.enabled = false;
    renderer.useLegacyLights = false;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    
    container.appendChild(renderer.domElement);

    const bottleGroup = new THREE.Group();
    scene.add(bottleGroup);

    // Lights - Optimized for performance
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
    scene.add(ambientLight);

    const mainLight = new THREE.DirectionalLight(0xffffff, 2);
    mainLight.position.set(5, 10, 7);
    // Disable shadows to boost scroll performance significantly
    mainLight.castShadow = false;
    scene.add(mainLight);

    const fillLight = new THREE.DirectionalLight(0x11d493, 1);
    fillLight.position.set(-5, 0, -5);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xd4af37, 1.5);
    rimLight.position.set(0, 5, -10);
    scene.add(rimLight);

    const loader = new GLTFLoader();
    let currentModel = null;

    function loadModel(modelUrl) {
        if (loadingIndicator) {
            loadingIndicator.style.display = 'flex';
            loadingIndicator.style.opacity = '1';
        }

        loader.load(
            modelUrl,
            (gltf) => {
                if (currentModel) {
                    bottleGroup.remove(currentModel);
                }

                const model = gltf.scene;
                currentModel = model;

                const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
                model.traverse((child) => {
                    if (child.isMesh) {
                        child.castShadow = false;
                        child.receiveShadow = false;
                        
                        // Fix Z-Fighting / Black Lines
                        if (child.material) {
                            child.material.polygonOffset = true;
                            child.material.polygonOffsetFactor = 2; // Stronger
                            child.material.polygonOffsetUnits = 2; // Stronger
                            child.material.depthWrite = true;
                            child.material.depthTest = true;
                            child.material.side = THREE.FrontSide; // Prevent backfaces showing through
                            
                            // Texture Optimizations
                            if (child.material.map) {
                                child.material.map.anisotropy = Math.min(maxAnisotropy, 4);
                                child.material.map.minFilter = THREE.LinearFilter;
                                child.material.map.magFilter = THREE.LinearFilter;
                                child.material.map.generateMipmaps = false;
                                child.material.map.needsUpdate = true;
                            }
                        }
                    }
                });

                let box = new THREE.Box3().setFromObject(model);
                let size = box.getSize(new THREE.Vector3());
                let center = box.getCenter(new THREE.Vector3());

                const targetHeight = 10;
                const scale = targetHeight / (size.y === 0 ? 1 : size.y);
                model.scale.set(scale, scale, scale);

                box.setFromObject(model);
                size = box.getSize(new THREE.Vector3());
                center = box.getCenter(new THREE.Vector3());

                model.position.x += (model.position.x - center.x);
                model.position.y += (model.position.y - center.y);
                model.position.z += (model.position.z - center.z);
                model.rotation.set(0, (Math.PI / 2) * -1, 0);

                bottleGroup.add(model);

                const maxDim = Math.max(size.x, size.y, size.z);
                const fov = camera.fov * (Math.PI / 180);
                let cameraZ = Math.abs(maxDim / 2 / Math.tan(fov / 2));

                const isMobileScreen = window.innerWidth <= 1024;
                // Move camera slightly farther on smaller screens for stability
                cameraZ *= isMobileScreen ? 2.1 : 1.15;

                camera.position.set(0, 0, cameraZ);
                camera.updateProjectionMatrix();

                if (!window.gsapInitialized) {
                    window.gsapInitialized = true;
                    initGSAP();
                }

                if (loadingIndicator) {
                    loadingIndicator.style.opacity = '0';
                    setTimeout(() => loadingIndicator.style.display = 'none', 300);
                }
            }
        );
    }

    function initGSAP() {
        if (typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') {
            setTimeout(initGSAP, 100);
            return;
        }

        gsap.registerPlugin(ScrollTrigger);

        const isMobile = window.innerWidth <= 1024;

        // Positions
        const heroPos = { x: isMobile ? 0 : 3, y: isMobile ? 1.5 : -1, rotation: -0.4 };
        const problemPos = { x: isMobile ? 0 : -3, y: isMobile ? 1.5 : 0, rotation: 0.8 };
        const ingredientsPos = { x: isMobile ? 0 : 3, y: isMobile ? 1.5 : 0.5, rotation: Math.PI * 1.5 };
        const sciencePos = { x: isMobile ? 0 : -3, y: isMobile ? 1.5 : 0, rotation: Math.PI * 3 };
        const testimonialsPos = { x: isMobile ? 0 : 3, y: isMobile ? 1.5 : -0.5, rotation: Math.PI * 4.5 };
        const ctaPos = { x: isMobile ? 0 : -6, y: isMobile ? 1.5 : 0, z: isMobile ? -5 : 0, rotation: Math.PI * 6 };

        bottleGroup.position.set(heroPos.x, heroPos.y, 0);
        bottleGroup.rotation.set(0.1, heroPos.rotation, -0.1);

        const tl = gsap.timeline({
            defaults: { force3D: true },
            scrollTrigger: {
                trigger: "body",
                start: "top top",
                end: "bottom bottom",
                scrub: 1.5, // Silkier momentum for better bidirectional smoothness
                anticipatePin: 1
            }
        });

        // 1. Hero -> Problem
        tl.to(bottleGroup.position, {
            x: problemPos.x,
            y: problemPos.y,
            z: isMobile ? -5 : 0,
            ease: "none" // Linear ease for direct scroll-to-animation mapping
        }, 0);

        tl.to(bottleGroup.rotation, {
            y: problemPos.rotation,
            ease: "none"
        }, 0);

        // 2. Problem -> Ingredients
        tl.to(bottleGroup.position, {
            x: ingredientsPos.x,
            y: ingredientsPos.y,
            ease: "none"
        }, 0.2);

        tl.to(bottleGroup.rotation, {
            y: ingredientsPos.rotation,
            ease: "none"
        }, 0.2);

        // 3. Ingredients -> Science
        tl.to(bottleGroup.position, {
            x: sciencePos.x,
            y: sciencePos.y,
            ease: "none"
        }, 0.4);

        tl.to(bottleGroup.rotation, {
            y: sciencePos.rotation,
            ease: "none"
        }, 0.4);

        // 4. Science -> Testimonials
        tl.to(bottleGroup.position, {
            x: testimonialsPos.x,
            y: testimonialsPos.y,
            ease: "none"
        }, 0.6);

        tl.to(bottleGroup.rotation, {
            y: testimonialsPos.rotation,
            ease: "none"
        }, 0.6);

        // 5. Testimonials -> Final CTA (Center & Pull back)
        tl.to(bottleGroup.position, {
            x: ctaPos.x,
            y: ctaPos.y,
            z: ctaPos.z,
            ease: "none"
        }, 0.85);

        tl.to(bottleGroup.rotation, {
            y: ctaPos.rotation,
            ease: "none"
        }, 0.85);
    }

    loadModel('assets/black_bottle.glb');

    const btnBlack = document.getElementById('btn-black-bottle');
    const btnWhite = document.getElementById('btn-white-bottle');

    if (btnBlack && btnWhite) {
        btnBlack.addEventListener('click', () => {
            if (!btnBlack.classList.contains('active')) {
                btnBlack.classList.add('active');
                btnWhite.classList.remove('active');
                loadModel('assets/black_bottle.glb');
            }
        });

        btnWhite.addEventListener('click', () => {
            if (!btnWhite.classList.contains('active')) {
                btnWhite.classList.add('active');
                btnBlack.classList.remove('active');
                loadModel('assets/white_bottle.glb');
            }
        });
    }

    const clock = new THREE.Clock();

    // Synchronize rendering with GSAP's ticker for ultra-smooth updates
    gsap.ticker.add(() => {
        const elapsedTime = clock.getElapsedTime();
        // Subtle floating animation
        if (bottleGroup) {
            bottleGroup.position.y += Math.sin(elapsedTime * 1.5) * 0.003;
        }
        renderer.render(scene, camera);
    });

    // Make renderer responsive
    window.addEventListener('resize', () => {
        if (!container) return;
        const width = container.clientWidth;
        const height = container.clientHeight;

        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height);
    });
}


// Cart logic has been moved to cart.js (loaded as a regular script on every page).
// main.js now handles only the Three.js 3D visualization.
