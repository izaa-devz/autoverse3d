import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import ScrollTrigger from 'gsap/ScrollTrigger';

// Register GSAP Plugin
gsap.registerPlugin(ScrollTrigger);

// --- State ---
const state = {
    car: null,
    materials: {
        body: null,
        glass: null,
        headlights: null,
        wheels: null
    },
    isLoaded: false
};

// --- Initialization ---
const canvas = document.getElementById('webgl-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#020202');

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 100);
// Initial cinematic angle (Hero)
camera.position.set(4, 1.5, 4);

// Controls (Inertia dragging)
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.enablePan = false;
controls.enableZoom = false; // Disable global zoom so scroll works exclusively for sections
controls.minDistance = 2;
controls.maxDistance = 10;
controls.target.set(0, 0.5, 0);

// --- Environment & Lighting (Studio) ---
const pmremGenerator = new THREE.PMREMGenerator(renderer);
pmremGenerator.compileEquirectangularShader();
const envMap = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environment = envMap;

// Add subtle studio spots for aggressive highlights
const spotLight1 = new THREE.SpotLight(0xffffff, 50);
spotLight1.position.set(0, 5, 0);
spotLight1.angle = Math.PI / 4;
spotLight1.penumbra = 0.5;
spotLight1.castShadow = true;
scene.add(spotLight1);

const blueLight = new THREE.DirectionalLight(0x4040ff, 2);
blueLight.position.set(-5, 0, -5);
scene.add(blueLight);

// Floor Shadow Catcher
const planeGeometry = new THREE.PlaneGeometry(20, 20);
const planeMaterial = new THREE.ShadowMaterial({ opacity: 0.5 });
const plane = new THREE.Mesh(planeGeometry, planeMaterial);
plane.rotation.x = -Math.PI / 2;
plane.receiveShadow = true;
scene.add(plane);

// --- Asset Loading ---
const manager = new THREE.LoadingManager();
const progressBar = document.getElementById('progress-bar');
const loadingText = document.getElementById('loading-text');

manager.onProgress = function (url, itemsLoaded, itemsTotal) {
    const min = (itemsLoaded / itemsTotal) * 100;
    progressBar.style.width = min + '%';
    loadingText.innerText = `Preparing Premium Experience... ${Math.round(min)}%`;
};

manager.onLoad = function () {
    setTimeout(() => {
        document.getElementById('loading-screen').classList.add('fade-out');
        state.isLoaded = true;
        initScrollAnimations();
    }, 800);
};

manager.onError = function (url) {
    console.error('There was an error loading ' + url);
};

const loader = new GLTFLoader(manager);

// Use a known raw github URL for a realistic high-quality car (From three.js examples)
// If you place a local file at './models/car.glb', replace this URL.
const CAR_URL = 'https://raw.githubusercontent.com/mrdoob/three.js/master/examples/models/gltf/ferrari.glb';

loader.load(
    CAR_URL,
    function (gltf) {
        const model = gltf.scene;
        state.car = model;

        // The Ferrari model uses specific names/materials. We can override them to match our Configurator.
        // We traverse the geometry to find body panels, glass, etc., to apply our luxury finishes.
        
        // Premium Materials
        const bodyMaterial = new THREE.MeshPhysicalMaterial({
            color: 0x0a0a0a, metalness: 0.8, roughness: 0.2, clearcoat: 1.0, clearcoatRoughness: 0.1
        });
        
        const glassMaterial = new THREE.MeshPhysicalMaterial({
            color: 0xffffff, metalness: 0.25, roughness: 0, transmission: 1.0, transparent: true
        });

        const emissiveMaterial = new THREE.MeshStandardMaterial({
            color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 5.0
        });

        model.traverse((child) => {
            if (child.isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;

                // Typical names in these standard gltf car models
                const name = child.name.toLowerCase();
                
                if (name.includes('body')) {
                    child.material = bodyMaterial;
                    state.materials.body = bodyMaterial;
                }
                
                if (name.includes('glass')) {
                    child.material = glassMaterial;
                    state.materials.glass = glassMaterial;
                }
                
                if (name.includes('light_front') || name.includes('headlight')) {
                    child.material = emissiveMaterial;
                    state.materials.headlights = emissiveMaterial;
                }
            }
        });

        // Add to scene with initial intro animation
        model.position.set(0, 0, 0);
        
        // Intro Drop Animation
        model.scale.set(0.01, 0.01, 0.01);
        model.rotation.y = Math.PI;
        scene.add(model);

        gsap.to(model.scale, {
            x: 1, y: 1, z: 1,
            duration: 2,
            ease: "power3.out"
        });
        
        gsap.to(model.rotation, {
            y: 0,
            duration: 3,
            ease: "power2.out"
        });
        
    },
    undefined,
    function (error) {
        console.error('GLTF Load Error:', error);
        document.getElementById('model-warning').classList.remove('hidden');
        // Finish loader anyway to show UI
        document.getElementById('loading-screen').classList.add('fade-out');
        initScrollAnimations();
    }
);

// --- Window Resize ---
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// --- Configurator Logic ---
const configToggle = document.getElementById('configToggle');
const configContent = document.getElementById('configContent');
const colorBtns = document.querySelectorAll('.color-btn');
const headlightToggle = document.getElementById('headlightToggle');

configToggle.addEventListener('click', () => {
    configContent.classList.toggle('hidden');
});

// Color Switcher
colorBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
        colorBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        
        const hex = btn.getAttribute('data-color');
        if (state.materials.body) {
            gsap.to(state.materials.body.color, {
                r: new THREE.Color(hex).r,
                g: new THREE.Color(hex).g,
                b: new THREE.Color(hex).b,
                duration: 0.5,
                ease: 'power2.inOut'
            });
        }
    });
});

// Headlight Toggle
headlightToggle.addEventListener('change', (e) => {
    if (state.materials.headlights) {
        const intensity = e.target.checked ? 5.0 : 0.0;
        gsap.to(state.materials.headlights, {
            emissiveIntensity: intensity,
            duration: 0.3
        });
    }
});

// --- Scroll Animations (Cinematic Camera) ---
function initScrollAnimations() {
    
    // We animate the Camera position and controls.target based on sections
    const tl = gsap.timeline({
        scrollTrigger: {
            trigger: '.scroll-container',
            start: 'top top',
            end: 'bottom bottom',
            scrub: 1 // Smooth scrubbing
        }
    });

    // 1. Performance Section -> Move to Side/Rear low angle
    tl.to(camera.position, {
        x: -3.5,
        y: 0.8,
        z: -3.5,
        ease: "power1.inOut"
    }, 0);
    
    tl.to(controls.target, {
        x: 0,
        y: 0.3,
        z: -1,
        ease: "power1.inOut"
    }, 0);

    // 2. Interior Section -> Move Top Down / Closer
    tl.to(camera.position, {
        x: 1,
        y: 3,
        z: 0.5,
        ease: "power1.inOut"
    }, 1);

    tl.to(controls.target, {
        x: 0,
        y: 0.8,
        z: 0.2,
        ease: "power1.inOut"
    }, 1);

    // 3. Technology Section -> Move to Front tracking headlights
    tl.to(camera.position, {
        x: 3,
        y: 0.5,
        z: 3,
        ease: "power1.inOut"
    }, 2);
    
    tl.to(controls.target, {
        x: 0,
        y: 0.3,
        z: 1,
        ease: "power1.inOut"
    }, 2);
}

// --- Render Loop ---
const clock = new THREE.Clock();

function animate() {
    requestAnimationFrame(animate);

    // Auto slow-rotation for presentation if hero section is active and user isn't dragging
    if (state.car && state.isLoaded && window.scrollY < 50) {
        // Very subtle rotation
        state.car.rotation.y += 0.002;
    }

    controls.update(); // necessary if damping is enabled
    renderer.render(scene, camera);
}

animate();
