// Author: Emirhan Odabaşoğlu
// i2i Academy - 3D Game Project

import * as THREE from 'three';

// --- 1. SAHNE VE ALTYAPI ---
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x1a1a1a, 0.015);

const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 15, 15); 
camera.lookAt(0, 0, -20);       

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); 
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 0.6);
hemiLight.position.set(0, 20, 0);
scene.add(hemiLight);

const directionalLight = new THREE.DirectionalLight(0xffffff, 1.2); 
directionalLight.position.set(10, 25, 10);
directionalLight.castShadow = true;
directionalLight.shadow.mapSize.width = 2048; 
directionalLight.shadow.mapSize.height = 2048;
directionalLight.shadow.camera.near = 0.5;
directionalLight.shadow.camera.far = 100;
directionalLight.shadow.camera.left = -20;
directionalLight.shadow.camera.right = 20;
directionalLight.shadow.camera.top = 20;
directionalLight.shadow.camera.bottom = -20;
directionalLight.shadow.bias = -0.0005; 
scene.add(directionalLight);

// --- 2. OYUN KURALLARI VE DİNAMİK ZORLUK ---
let isGameStarted = false; 
let isGameOver = false;
let score = 0;
let level = 1;
let spawnIntervalId;

let currentSpawnRate = 1200; 
let obstacleSpeed = 0.35;      
const maxObstacleSpeed = 0.9;
const minSpawnRate = 350;

const baseY = 1.0; 
let playerYVelocity = 0;
const gravity = 0.018; 
const jumpStrength = 0.45; 
let isJumping = false;

const gameConfig = {
    1: { theme: "Lav", icon: "🌋", c1: 0xff4d4d, c2: 0x990000, obstacle: "Küp", uiColor: "#ff4d4d", fogColor: 0x220000 },
    2: { theme: "Su", icon: "🌊", c1: 0x4da6ff, c2: 0x004080, obstacle: "Küre", uiColor: "#4da6ff", fogColor: 0x001133 },
    3: { theme: "Doğa", icon: "🌿", c1: 0x66ff66, c2: 0x006600, obstacle: "Piramit", uiColor: "#66ff66", fogColor: 0x87CEEB },
    4: { theme: "Çöl", icon: "🌵", c1: 0xffff4d, c2: 0x808000, obstacle: "Silindir", uiColor: "#ffff4d", fogColor: 0xFF6600 },
    5: { theme: "Zehir", icon: "☠️", c1: 0xff99ff, c2: 0x800080, obstacle: "Halka", uiColor: "#ff99ff", fogColor: 0x220022 },
    6: { theme: "Karanlık", icon: "🌑", c1: 0xffffff, c2: 0x444444, obstacle: "Yıldız", uiColor: "#ffffff", fogColor: 0x000000 }
};
let currentDiceValue = 2;

// YENİ: Zar Geçiş Animasyonu Durum Objesi
const diceAnim = {
    active: false,
    progress: 0,
    targetValue: 1,
    speed: 0.04
};

// --- 3. UI (KULLANICI ARAYÜZÜ) OLUŞTURMA ---
const uiContainer = document.createElement('div');
uiContainer.style.position = 'absolute';
uiContainer.style.top = '20px';
uiContainer.style.left = '20px';
uiContainer.style.color = 'white';
uiContainer.style.fontFamily = 'Arial, sans-serif';
uiContainer.style.backgroundColor = 'rgba(0, 0, 0, 0.7)'; 
uiContainer.style.backdropFilter = 'blur(10px)'; 
uiContainer.style.padding = '15px';
uiContainer.style.borderRadius = '10px';
uiContainer.style.border = '1px solid rgba(255, 255, 255, 0.2)';
uiContainer.style.pointerEvents = 'none';
document.body.appendChild(uiContainer);

const levelDisplay = document.createElement('h2');
levelDisplay.style.margin = '0 0 5px 0';
levelDisplay.style.textAlign = 'center';
levelDisplay.style.color = '#ffcc00';
levelDisplay.innerText = 'Level: 1';
uiContainer.appendChild(levelDisplay);

const scoreDisplay = document.createElement('h1');
scoreDisplay.style.margin = '0 0 15px 0';
scoreDisplay.style.textAlign = 'center';
scoreDisplay.style.color = '#00ff88';
scoreDisplay.innerText = 'Skor: 0';
uiContainer.appendChild(scoreDisplay);

const currentDiceDisplay = document.createElement('h2');
currentDiceDisplay.style.margin = '0 0 15px 0';
currentDiceDisplay.style.textAlign = 'center';
uiContainer.appendChild(currentDiceDisplay);

const legendTable = document.createElement('table');
legendTable.style.borderCollapse = 'collapse';
legendTable.style.width = '100%';
legendTable.style.fontSize = '14px';
uiContainer.appendChild(legendTable);

const thead = document.createElement('tr');
thead.innerHTML = '<th style="padding: 5px; border-bottom: 1px solid #666;">Zar</th><th style="padding: 5px; border-bottom: 1px solid #666;">Tema</th><th style="padding: 5px; border-bottom: 1px solid #666;">Engel</th>';
legendTable.appendChild(thead);

const tableRows = {};
for (let i = 1; i <= 6; i++) {
    const tr = document.createElement('tr');
    const conf = gameConfig[i];
    tr.innerHTML = `
        <td style="padding: 5px; text-align: center; color: ${conf.uiColor}; font-weight: bold;">${i}</td>
        <td style="padding: 5px; text-align: center; font-size: 16px;">${conf.icon} ${conf.theme}</td>
        <td style="padding: 5px; text-align: center;">${conf.obstacle}</td>
    `;
    legendTable.appendChild(tr);
    tableRows[i] = tr;
}

const startScreen = document.createElement('div');
startScreen.style.position = 'absolute';
startScreen.style.top = '0';
startScreen.style.left = '0';
startScreen.style.width = '100vw';
startScreen.style.height = '100vh';
startScreen.style.backgroundColor = 'rgba(0, 0, 0, 0.85)';
startScreen.style.display = 'flex';
startScreen.style.flexDirection = 'column';
startScreen.style.justifyContent = 'center';
startScreen.style.alignItems = 'center';
startScreen.style.color = 'white';
startScreen.style.fontFamily = 'Arial, sans-serif';
startScreen.style.zIndex = '10'; 
document.body.appendChild(startScreen);

startScreen.innerHTML = `
    <h1 style="font-size: 70px; margin-bottom: 10px; color: #00ff88; text-shadow: 0 0 30px #00ff88;">ZAR KOŞUSU 3D</h1>
    <h3 style="margin-bottom: 30px; font-weight: normal; letter-spacing: 2px;">i2i Academy Project</h3>
    <div style="background: rgba(255,255,255,0.1); padding: 25px; border-radius: 15px; text-align: center; line-height: 1.8; backdrop-filter: blur(5px);">
        <p><b>[A] / [D]</b> veya <b>[Ok Tuşları]</b> : Sağa/Sola Hareket</p>
        <p><b>[W]</b> veya <b>[Yukarı Ok]</b> : Zıpla</p>
        <p><b>[BOŞLUK]</b> : Zarı Yeniden At (Çevreyi Değiştir)</p>
    </div>
    <h2 style="margin-top: 50px; animation: pulse 1.5s infinite; color: #fff;">BAŞLAMAK İÇİN [ENTER] TUŞUNA BAS</h2>
    <style>@keyframes pulse { 0% { opacity: 0.3; } 50% { opacity: 1; transform: scale(1.05); } 100% { opacity: 0.3; } }</style>
`;

const levelUpPopup = document.createElement('div');
levelUpPopup.style.position = 'absolute';
levelUpPopup.style.top = '30%';
levelUpPopup.style.left = '50%';
levelUpPopup.style.transform = 'translate(-50%, -50%) scale(0.5)';
levelUpPopup.style.fontSize = '80px';
levelUpPopup.style.fontWeight = 'bold';
levelUpPopup.style.color = '#ffcc00';
levelUpPopup.style.textShadow = '0 0 40px #ff0000, 0 0 15px #ffffff';
levelUpPopup.style.opacity = '0'; 
levelUpPopup.style.transition = 'all 0.6s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
levelUpPopup.style.pointerEvents = 'none';
document.body.appendChild(levelUpPopup);

function showLevelUpNotification(newLevel) {
    levelUpPopup.innerText = `LEVEL ${newLevel}!`;
    levelUpPopup.style.opacity = '1';
    levelUpPopup.style.transform = 'translate(-50%, -50%) scale(1)';
    
    setTimeout(() => {
        levelUpPopup.style.opacity = '0';
        levelUpPopup.style.transform = 'translate(-50%, -50%) scale(0.5)';
    }, 2000);
}

const gameOverScreen = document.createElement('div');
gameOverScreen.style.position = 'absolute';
gameOverScreen.style.top = '0';
gameOverScreen.style.left = '0';
gameOverScreen.style.width = '100vw';
gameOverScreen.style.height = '100vh';
gameOverScreen.style.backgroundColor = 'rgba(0, 0, 0, 0.9)';
gameOverScreen.style.display = 'none';
gameOverScreen.style.flexDirection = 'column';
gameOverScreen.style.justifyContent = 'center';
gameOverScreen.style.alignItems = 'center';
gameOverScreen.style.color = 'white';
gameOverScreen.style.fontFamily = 'Arial, sans-serif';
gameOverScreen.style.zIndex = '10';
document.body.appendChild(gameOverScreen);

const gameOverText = document.createElement('h1');
gameOverText.innerText = 'OYUN BİTTİ';
gameOverText.style.fontSize = '60px';
gameOverText.style.margin = '0 0 20px 0';
gameOverText.style.color = '#ff4d4d';
gameOverScreen.appendChild(gameOverText);

const finalScoreText = document.createElement('h2');
finalScoreText.style.marginBottom = '20px';
gameOverScreen.appendChild(finalScoreText);

const restartHintText = document.createElement('p');
restartHintText.innerText = 'Yeniden Başlamak İçin [ENTER] Tuşuna Bas';
restartHintText.style.color = '#aaaaaa';
gameOverScreen.appendChild(restartHintText);

// --- 4. ZEMİN VE TEMATİK ARKA PLAN OLUŞTURMA ---
const platforms = [];
const cols = 5; 
const rows = 20; 
const tileWidth = 3; 
const tileDepth = 4;

for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
        const platformGeometry = new THREE.BoxGeometry(tileWidth - 0.1, 0.5, tileDepth - 0.1); 
        const platformMaterial = new THREE.MeshPhysicalMaterial({ 
            color: 0x333333, metalness: 0.1, roughness: 0.2, clearcoat: 0.8, clearcoatRoughness: 0.1
        });
        const platform = new THREE.Mesh(platformGeometry, platformMaterial);
        
        const xPos = (c - Math.floor(cols / 2)) * tileWidth; 
        const zPos = -r * tileDepth;
        
        platform.position.set(xPos, 0, zPos);
        platform.receiveShadow = true;
        platform.castShadow = true; 
        
        scene.add(platform);
        platforms.push({ mesh: platform, row: r, col: c });
    }
}

function createThemePicture(theme) {
    const canvas = document.createElement('canvas');
    canvas.width = 1024; 
    canvas.height = 1024;
    const ctx = canvas.getContext('2d');

    if (theme === "Lav") {
        const gr = ctx.createLinearGradient(0,0,0,1024);
        gr.addColorStop(0, "#220000"); gr.addColorStop(1, "#880000");
        ctx.fillStyle = gr; ctx.fillRect(0,0,1024,1024);
        ctx.fillStyle = '#ff4d4d';
        for(let i=0; i<10; i++) {
            ctx.beginPath();
            ctx.moveTo(i*120, 1024); ctx.lineTo(i*120+60, 600 + Math.random()*200); ctx.lineTo(i*120+120, 1024);
            ctx.fill();
        }
    } 
    else if (theme === "Su") {
        const gr = ctx.createLinearGradient(0,0,0,1024);
        gr.addColorStop(0, "#001133"); gr.addColorStop(1, "#004080");
        ctx.fillStyle = gr; ctx.fillRect(0,0,1024,1024);
        ctx.fillStyle = 'rgba(77, 166, 255, 0.3)';
        for(let i=0; i<25; i++) {
            ctx.beginPath();
            ctx.arc(Math.random()*1024, 600 + Math.random()*400, 50 + Math.random()*150, 0, Math.PI*2); ctx.fill();
        }
    } 
    else if (theme === "Doğa") {
        const gr = ctx.createLinearGradient(0,0,0,1024);
        gr.addColorStop(0, "#4DA6FF"); gr.addColorStop(1, "#87CEEB"); 
        ctx.fillStyle = gr; ctx.fillRect(0,0,1024,1024);
        
        // YENİ: Gökkuşağı Çizimi
        const rainbowColors = ['#FF0000', '#FF7F00', '#FFFF00', '#00FF00', '#0000FF', '#4B0082', '#9400D3'];
        ctx.lineWidth = 20;
        for (let i = 0; i < rainbowColors.length; i++) {
            ctx.strokeStyle = rainbowColors[i];
            ctx.beginPath();
            ctx.arc(512, 600, 400 - (i * 20), Math.PI, Math.PI * 2);
            ctx.stroke();
        }

        ctx.fillStyle = '#FFFF00'; 
        ctx.beginPath(); ctx.arc(800, 200, 80, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = '#005500'; 
        for(let i=0; i<15; i++) {
            ctx.beginPath();
            ctx.moveTo(i*80, 1024); ctx.lineTo(i*80+40, 500 + Math.random()*200); ctx.lineTo(i*80+80, 1024);
            ctx.fill();
        }
    } 
    else if (theme === "Çöl") {
        const gr = ctx.createLinearGradient(0,0,0,1024);
        gr.addColorStop(0, "#FF6600"); gr.addColorStop(1, "#FFCC00"); 
        ctx.fillStyle = gr; ctx.fillRect(0,0,1024,1024);
        ctx.fillStyle = '#FFEE00'; 
        ctx.beginPath(); ctx.arc(512, 600, 150, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = '#CC6600'; 
        for(let i=0; i<5; i++) {
            ctx.beginPath();
            ctx.arc(i*250, 1024, 300 + Math.random()*100, 0, Math.PI*2); ctx.fill();
        }
    } 
    else if (theme === "Zehir") {
        const gr = ctx.createLinearGradient(0,0,0,1024);
        gr.addColorStop(0, "#110011"); gr.addColorStop(1, "#330033");
        ctx.fillStyle = gr; ctx.fillRect(0,0,1024,1024);
        ctx.fillStyle = 'rgba(102, 255, 102, 0.4)'; 
        for(let i=0; i<40; i++) {
            ctx.beginPath();
            ctx.arc(Math.random()*1024, Math.random()*1024, 10 + Math.random()*40, 0, Math.PI*2); ctx.fill();
        }
    } 
    else if (theme === "Karanlık") {
        ctx.fillStyle = '#050505'; ctx.fillRect(0,0,1024,1024);
        ctx.fillStyle = '#ffffff'; 
        for(let i=0; i<200; i++) {
            ctx.beginPath();
            ctx.arc(Math.random()*1024, Math.random()*1024, Math.random()*2.5, 0, Math.PI*2); ctx.fill();
        }
        ctx.fillStyle = '#cccccc'; 
        ctx.beginPath(); ctx.arc(800, 250, 100, 0, Math.PI*2); ctx.fill();
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
}

// --- 5. OYUNCU (ZAR) OLUŞTURMA ---
function createDiceFace(number) {
    const canvas = document.createElement('canvas');
    canvas.width = 256; 
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#222222';
    ctx.lineWidth = 16;
    ctx.lineJoin = "round";
    ctx.strokeRect(8, 8, 240, 240);
    ctx.fillStyle = '#000000';
    ctx.font = 'bold 140px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(number, 128, 140);
    
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
}

// Tüm yüzey dokularını önceden oluşturup saklıyoruz
const diceTextures = {};
for (let i = 1; i <= 6; i++) {
    diceTextures[i] = createDiceFace(i);
}

// YENİ: Zarın Ön Yüzünü Güncelleyen Fonksiyon
function updateDiceFaces(activeValue) {
    const mats = [];
    for (let i = 0; i < 6; i++) {
        // Three.js BoxGeometry'de index 4 (+Z yönü), kameraya bakan ön yüzdür
        let faceValue = (i === 4) ? activeValue : (Math.floor(Math.random() * 6) + 1);
        mats.push(new THREE.MeshStandardMaterial({ 
            map: diceTextures[faceValue], 
            roughness: 0.4, 
            metalness: 0.1 
        }));
    }
    playerMesh.material = mats;
}

const geometry = new THREE.BoxGeometry(1.2, 1.2, 1.2); 
const playerMesh = new THREE.Mesh(geometry); // Materyali updateDiceFaces ile atayacağız
updateDiceFaces(currentDiceValue);
playerMesh.position.set(0, baseY, 0); 
playerMesh.castShadow = true;
scene.add(playerMesh);

// --- 6. ÇEVRE VE ARAYÜZ GÜNCELLEME ---
function updateEnvironment(diceValue) {
    const config = gameConfig[diceValue];
    
    platforms.forEach(p => {
        if ((p.row + p.col) % 2 === 0) {
            p.mesh.material.color.setHex(config.c1);
        } else {
            p.mesh.material.color.setHex(config.c2);
        }
    });

    scene.background = createThemePicture(config.theme);
    scene.fog.color.setHex(config.fogColor); 

    currentDiceDisplay.innerHTML = `${config.icon} Zar: <span style="color: ${config.uiColor}; font-size: 32px;">${diceValue}</span>`;

    for (let i = 1; i <= 6; i++) {
        if (i === diceValue) {
            tableRows[i].style.backgroundColor = 'rgba(255, 255, 255, 0.2)';
            tableRows[i].style.border = `1px solid ${config.uiColor}`;
        } else {
            tableRows[i].style.backgroundColor = 'transparent';
            tableRows[i].style.border = 'none';
        }
    }
}

updateEnvironment(currentDiceValue);

function rollDice() {
    if (!isGameStarted || isGameOver || diceAnim.active) return; 
    
    // Anında çevreyi değiştirmek yerine animasyon durumunu tetikliyoruz
    diceAnim.active = true;
    diceAnim.progress = 0;
    diceAnim.targetValue = Math.floor(Math.random() * 6) + 1;
}

// --- 7. OYUNU BAŞLATMA VE ENGEL ÜRETİMİ ---
let obstacles = [];

function spawnObstacle() {
    if (!isGameStarted || isGameOver) return;

    const config = gameConfig[currentDiceValue];
    let obsGeometry;

    switch (config.obstacle) {
        case "Küp": obsGeometry = new THREE.BoxGeometry(1.5, 1.5, 1.5); break;
        case "Küre": obsGeometry = new THREE.SphereGeometry(1.0, 32, 32); break; 
        case "Piramit": obsGeometry = new THREE.ConeGeometry(1.0, 2.0, 4); break;
        case "Silindir": obsGeometry = new THREE.CylinderGeometry(0.8, 0.8, 2.0, 32); break;
        case "Halka": obsGeometry = new THREE.TorusGeometry(0.8, 0.35, 16, 32); break;
        case "Yıldız": obsGeometry = new THREE.OctahedronGeometry(1.2); break;
        default: obsGeometry = new THREE.BoxGeometry(1.5, 1.5, 1.5);
    }

    const obsMaterial = new THREE.MeshPhysicalMaterial({ 
        color: config.c1, roughness: 0.2, metalness: 0.6, clearcoat: 1.0, clearcoatRoughness: 0.1
    });

    const obstacleMesh = new THREE.Mesh(obsGeometry, obsMaterial);
    obstacleMesh.userData.passed = false; 
    
    const randomCol = Math.floor(Math.random() * cols); 
    const randomX = (randomCol - Math.floor(cols / 2)) * tileWidth; 
    
    obstacleMesh.position.set(randomX, 20, -75); 
    obstacleMesh.castShadow = true;
    obstacleMesh.receiveShadow = true;
    
    scene.add(obstacleMesh);
    obstacles.push(obstacleMesh);
}

function startGame() {
    isGameStarted = true;
    isGameOver = false;
    score = 0;
    level = 1;
    obstacleSpeed = 0.35;
    currentSpawnRate = 1200;
    
    scoreDisplay.innerText = 'Skor: 0';
    levelDisplay.innerText = 'Level: 1';
    
    startScreen.style.display = 'none';
    gameOverScreen.style.display = 'none';
    
    playerMesh.position.set(0, baseY, 0);
    playerMesh.rotation.set(0, 0, 0);
    playerMesh.scale.set(1, 1, 1);
    playerYVelocity = 0;
    isJumping = false;
    diceAnim.active = false;

    updateDiceFaces(currentDiceValue);

    obstacles.forEach(obs => {
        scene.remove(obs);
        obs.geometry.dispose();
        obs.material.dispose();
    });
    obstacles = [];

    clearInterval(spawnIntervalId);
    spawnIntervalId = setInterval(spawnObstacle, currentSpawnRate);
}

// --- 8. KONTROLLER ---
const keys = { left: false, right: false, up: false };

window.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        if (!isGameStarted || isGameOver) {
            startGame();
        }
    }

    if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') keys.left = true;
    if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') keys.right = true;
    
    if ((e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') && !isJumping && isGameStarted && !isGameOver) {
        playerYVelocity = jumpStrength;
        isJumping = true;
    }

    if (e.key === ' ') rollDice();
});

window.addEventListener('keyup', (e) => {
    if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') keys.left = false;
    if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') keys.right = false;
});

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// --- 9. ANİMASYON VE ÇARPIŞMA ---
const playerBox = new THREE.Box3();
const obstacleBox = new THREE.Box3();

const moveSpeed = 0.35; // YENİ: Genişletilen ekrana göre zar hareketi hızlandırıldı
const xLimit = 6.5; 
const fallSpeed = 0.7;     

function animate() {
    requestAnimationFrame(animate);
    
    if (!isGameStarted) {
        playerMesh.rotation.x += 0.01;
        playerMesh.rotation.y += 0.01;
        
        platforms.forEach(p => {
            p.mesh.position.z += 0.05;
            if(p.mesh.position.z > tileDepth) {
                p.mesh.position.z -= (rows * tileDepth);
            }
        });
        
        renderer.render(scene, camera);
        return;
    }

    if (isGameOver) return;

    // YENİ: ZAR ANİMASYONU (Dönme ve Büyüme/Küçülme)
    if (diceAnim.active) {
        diceAnim.progress += diceAnim.speed;
        
        // Hızlıca kendi etrafında dön
        playerMesh.rotation.x += 0.4;
        playerMesh.rotation.y += 0.5;
        playerMesh.rotation.z += 0.3;
        
        // Matematiksel Sinüs dalgası ile pop-up efekti (Büyüyüp tekrar küçülme)
        const scale = 1.0 + Math.sin(diceAnim.progress * Math.PI) * 0.8;
        playerMesh.scale.set(scale, scale, scale);
        
        // Animasyonun tam yarısına gelince çevreyi ve zar yüzeyini güncelle
        if (diceAnim.progress >= 0.5 && currentDiceValue !== diceAnim.targetValue) {
            currentDiceValue = diceAnim.targetValue;
            updateEnvironment(currentDiceValue);
            updateDiceFaces(currentDiceValue);
        }
        
        // Animasyon bitişi
        if (diceAnim.progress >= 1.0) {
            diceAnim.active = false;
            playerMesh.scale.set(1.0, 1.0, 1.0);
            playerMesh.rotation.set(0, 0, 0);
        }
    } else {
        // Animasyon yokken sağa/sola giderken hafifçe yuvarlanma efekti
        if (keys.left && playerMesh.position.x > -xLimit) playerMesh.rotation.z += moveSpeed * 0.5;
        if (keys.right && playerMesh.position.x < xLimit) playerMesh.rotation.z -= moveSpeed * 0.5;
    }

    // FİZİK
    playerMesh.position.y += playerYVelocity;
    playerYVelocity -= gravity;

    if (playerMesh.position.y <= baseY) {
        playerMesh.position.y = baseY;
        playerYVelocity = 0;
        isJumping = false;
    }
    
    // YATAY HAREKET
    if (keys.left && playerMesh.position.x > -xLimit) {
        playerMesh.position.x -= moveSpeed;
    }
    if (keys.right && playerMesh.position.x < xLimit) {
        playerMesh.position.x += moveSpeed;
    }

    playerBox.setFromObject(playerMesh);
    playerBox.expandByScalar(-0.15); 

    for (let i = obstacles.length - 1; i >= 0; i--) {
        const obs = obstacles[i];
        
        obs.position.z += obstacleSpeed;

        if (obs.position.y > baseY) {
            obs.position.y -= fallSpeed;
        } else {
            obs.position.y = baseY; 
        }
        
        obs.rotation.x += 0.02;
        obs.rotation.y += 0.03;

        if (obs.position.z > playerMesh.position.z && !obs.userData.passed) {
            obs.userData.passed = true; 
            score += 1; 
            scoreDisplay.innerText = `Skor: ${score}`;

            if (score > 0 && score % 10 === 0) {
                level++;
                levelDisplay.innerText = `Level: ${level}`;
                
                showLevelUpNotification(level);
                
                if (obstacleSpeed < maxObstacleSpeed) {
                    obstacleSpeed += 0.05;
                }
                
                if (currentSpawnRate > minSpawnRate) {
                    currentSpawnRate -= 100;
                    clearInterval(spawnIntervalId);
                    spawnIntervalId = setInterval(spawnObstacle, currentSpawnRate);
                }
            }
        }

        obstacleBox.setFromObject(obs);
        obstacleBox.expandByScalar(-0.2); 

        if (playerBox.intersectsBox(obstacleBox)) {
            isGameOver = true;
            clearInterval(spawnIntervalId);
            finalScoreText.innerText = `Ulaşılan Skor: ${score} (Level ${level})`;
            gameOverScreen.style.display = 'flex'; 
        }

        if (obs.position.z > 15) {
            scene.remove(obs);
            obs.geometry.dispose();
            obs.material.dispose();
            obstacles.splice(i, 1);
        }
    }
    
    renderer.render(scene, camera);
}

animate();