import * as THREE from 'three';

// --- Configuration ---
const CONFIG = {
    moveSpeed: 0.5,
    rotationSpeed: 0.05,
    cameraLerp: 0.1,
    laserSpeed: 2.0,
    enemySpawnRate: 0.02,
    trenchWidth: 40,
    trenchHeight: 20
};

// --- Game State ---
const State = {
    running: false,
    viewMode: 'rear', // 'rear' or 'cockpit'
    health: 100,
    waveGuns: 3,
    lasers: [],
    enemies: [],
    keys: {}
};

// --- Scene Setup ---
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x000000, 0.015);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({
    canvas: document.getElementById('game-canvas'),
    antialias: true
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);

// --- Lights ---
const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
scene.add(ambientLight);

const directionalLight = new THREE.DirectionalLight(0x00ffff, 1);
directionalLight.position.set(5, 5, 5);
scene.add(directionalLight);

// --- Player Ship (Provisional) ---
// Using a group to manage ship parts (Body + 4 Wings)
const playerGroup = new THREE.Group();
const shipBody = new THREE.Mesh(
    new THREE.BoxGeometry(1, 0.5, 3),
    new THREE.MeshPhongMaterial({ color: 0xcccccc })
);
playerGroup.add(shipBody);

// Wingtips for lasers
const wingRadius = 2;
const wingPoints = [
    { x: wingRadius, y: wingRadius },   // Top Right
    { x: -wingRadius, y: wingRadius },  // Top Left
    { x: wingRadius, y: -wingRadius },  // Bottom Right
    { x: -wingRadius, y: -wingRadius }  // Bottom Left
];

wingPoints.forEach(p => {
    const wing = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.1, 2),
        new THREE.MeshPhongMaterial({ color: 0x888888 })
    );
    wing.position.set(p.x, p.y, 0);
    playerGroup.add(wing);
});

scene.add(playerGroup);
playerGroup.position.z = -5;

// --- Trench / Environment ---
const trenchGroup = new THREE.Group();
scene.add(trenchGroup);

function createTrenchSection(z) {
    const geometry = new THREE.BoxGeometry(CONFIG.trenchWidth, 1, 10);
    const material = new THREE.MeshPhongMaterial({ color: 0x222222 });
    
    // Floor
    const floor = new THREE.Mesh(geometry, material);
    floor.position.set(0, -CONFIG.trenchHeight / 2, z);
    
    // Left Wall
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(1, CONFIG.trenchHeight, 10), material);
    leftWall.position.set(-CONFIG.trenchWidth / 2, 0, z);
    
    // Right Wall
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(1, CONFIG.trenchHeight, 10), material);
    rightWall.position.set(CONFIG.trenchWidth / 2, 0, z);

    trenchGroup.add(floor, leftWall, rightWall);
}

// Initial trench
for (let i = 0; i < 20; i++) {
    createTrenchSection(-i * 10);
}

// --- Logic Functions ---

// --- Wingmen ---
const wingmen = [];
function createWingman(offsetX, offsetY) {
    const wm = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 1.5), new THREE.MeshPhongMaterial({ color: 0xaa00ff }));
    wm.add(body);
    scene.add(wm);
    wingmen.push({ mesh: wm, offset: new THREE.Vector2(offsetX, offsetY), lastFire: 0 });
}

// Create 2 wingmen
createWingman(5, 2);
createWingman(-5, 2);

// --- Enemy Spawning ---
function spawnEnemy() {
    if (Math.random() > CONFIG.enemySpawnRate) return;
    
    const enemyGeo = new THREE.BoxGeometry(2, 1, 1);
    const enemyMat = new THREE.MeshPhongMaterial({ color: 0xff3300 });
    const enemy = new THREE.Mesh(enemyGeo, enemyMat);
    
    enemy.position.set(
        (Math.random() - 0.5) * CONFIG.trenchWidth,
        (Math.random() - 0.5) * CONFIG.trenchHeight,
        playerGroup.position.z - 100
    );
    
    scene.add(enemy);
    State.enemies.push(enemy);
}

// --- Logic Functions ---

function fireLaser(source) {
    const fireFrom = source || playerGroup;
    const points = source ? [{x:0, y:0}] : wingPoints;
    
    points.forEach(p => {
        const laserGeo = new THREE.BoxGeometry(0.1, 0.1, 1);
        const laserMat = new THREE.MeshBasicMaterial({ color: source ? 0x00ffff : 0xff0000 });
        const laser = new THREE.Mesh(laserGeo, laserMat);
        
        laser.position.copy(fireFrom.position);
        laser.position.x += p.x || 0;
        laser.position.y += p.y || 0;
        
        scene.add(laser);
        State.lasers.push({ mesh: laser, isPlayer: !source });
    });
}

function activateWaveGun() {
    if (State.waveGuns <= 0) return;
    
    State.waveGuns--;
    updateUI();
    
    const overlay = document.getElementById('animation-overlay');
    overlay.classList.remove('hidden');
    
    // Pause game logic simulation
    const originalRunning = State.running;
    State.running = false;
    
    setTimeout(() => {
        overlay.classList.add('hidden');
        State.running = originalRunning;
        
        // Destroy all active enemies
        State.enemies.forEach(e => {
            scene.remove(e);
        });
        State.enemies = [];
        
        showMessage("波動砲発射：目標全滅");
    }, 2500);
}

function updateUI() {
    document.getElementById('health-fill').style.width = `${State.health}%`;
    document.getElementById('wave-gun-status').innerText = `WAVE GUN: ${State.waveGuns}/3`;
}

function showMessage(text) {
    const container = document.getElementById('message-container');
    container.innerText = text;
    setTimeout(() => container.innerText = "", 3000);
}

// --- Input Handling ---
window.addEventListener('keydown', (e) => {
    State.keys[e.code] = true;
    
    if (e.code === 'Space' && !State.running) {
        State.running = true;
        document.getElementById('start-screen').style.display = 'none';
        showMessage("MISSION START");
    }
    
    if (e.code === 'KeyV') {
        State.viewMode = State.viewMode === 'rear' ? 'cockpit' : 'rear';
    }
    
    if (e.code === 'KeyJ') fireLaser();
    if (e.code === 'KeyL') activateWaveGun();

    // Emergency Escape
    if (e.code === 'KeyE' && State.health <= 0) {
        State.health = 100;
        updateUI();
        showMessage("REPLACEMENT SHIP DOCKED - MISSION CONTINUES");
        playerGroup.position.set(0, 0, -5);
    }
});

window.addEventListener('keyup', (e) => {
    State.keys[e.code] = false;
});

// --- Main Loop ---
function animate() {
    requestAnimationFrame(animate);
    
    if (State.running) {
        // Player Movement
        if (State.keys['KeyW']) playerGroup.position.y += CONFIG.moveSpeed;
        if (State.keys['KeyS']) playerGroup.position.y -= CONFIG.moveSpeed;
        if (State.keys['KeyA']) playerGroup.position.x -= CONFIG.moveSpeed;
        if (State.keys['KeyD']) playerGroup.position.x += CONFIG.moveSpeed;
        
        // Constraints
        playerGroup.position.x = Math.max(-15, Math.min(15, playerGroup.position.x));
        playerGroup.position.y = Math.max(-8, Math.min(8, playerGroup.position.y));
        
        // Wingmen Follow
        wingmen.forEach(wm => {
            const targetPos = new THREE.Vector3(
                playerGroup.position.x + wm.offset.x,
                playerGroup.position.y + wm.offset.y,
                playerGroup.position.z + 2
            );
            wm.mesh.position.lerp(targetPos, 0.1);
            
            // Occasional firing
            if (Date.now() - wm.lastFire > 1000) {
                fireLaser(wm.mesh);
                wm.lastFire = Date.now();
            }
        });

        // Constant forward velocity (simulated by moving environment)
        trenchGroup.position.z += 1.5;
        if (trenchGroup.position.z > 10) {
            trenchGroup.position.z = 0;
        }

        // Enemies
        spawnEnemy();
        State.enemies.forEach((e, i) => {
            e.position.z += 1.0; // Moving towards player
            if (e.position.z > playerGroup.position.z + 10) {
                scene.remove(e);
                State.enemies.splice(i, 1);
            }
            
            // Collision with Player
            if (e.position.distanceTo(playerGroup.position) < 2) {
                State.health -= 10;
                updateUI();
                scene.remove(e);
                State.enemies.splice(i, 1);
                if (State.health <= 0) {
                    showMessage("SYSTEM CRITICAL - ESCAPE!!!");
                    // Escape logic would trigger here
                }
            }
        });

        // Lasers movement and collision
        State.lasers.forEach((l, index) => {
            l.mesh.position.z -= CONFIG.laserSpeed;
            
            // Check collision with enemies (only for player/wingman lasers)
            State.enemies.forEach((e, ei) => {
                if (l.mesh.position.distanceTo(e.position) < 2) {
                    scene.remove(e);
                    State.enemies.splice(ei, 1);
                    scene.remove(l.mesh);
                    State.lasers.splice(index, 1);
                }
            });

            if (l.mesh.position.z < -150) {
                scene.remove(l.mesh);
                State.lasers.splice(index, 1);
            }
        });

        // Camera Follow
        if (State.viewMode === 'rear') {
            const targetCamPos = new THREE.Vector3(
                playerGroup.position.x,
                playerGroup.position.y + 3,
                playerGroup.position.z + 15
            );
            camera.position.lerp(targetCamPos, CONFIG.cameraLerp);
            camera.lookAt(playerGroup.position.x, playerGroup.position.y, playerGroup.position.z - 10);
        } else {
            camera.position.copy(playerGroup.position);
            camera.position.y += 0.2;
            camera.position.z -= 0.5;
            camera.lookAt(playerGroup.position.x, playerGroup.position.y, playerGroup.position.z - 50);
        }
    }

    renderer.render(scene, camera);
}

// Window Resize
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

animate();
updateUI();
