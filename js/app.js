
// Import Firebase using CDN for Vanilla JS (No Bundler)
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import { getDatabase, ref, push, set, onValue, remove } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js";

// --- Firebase Configuration ---
const firebaseConfig = {
    apiKey: "AIzaSyDT5KQaaor4rclfLuxpsfK8Tbl7f9FJeqI",
    authDomain: "skills-roadmap-23e17.firebaseapp.com",
    databaseURL: "https://skills-roadmap-23e17-default-rtdb.firebaseio.com",
    projectId: "skills-roadmap-23e17",
    storageBucket: "skills-roadmap-23e17.firebasestorage.app",
    messagingSenderId: "436584615930",
    appId: "1:436584615930:web:0b92c59986fdf7dc1e9e43",
    measurementId: "G-BLM5B6L2KB"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

// State
let apiKey = localStorage.getItem('openai_api_key') || '';
let currentRoadmap = null;
let savedRoadmaps = []; // Now Synced with Firebase
let currentUser = null;

// DOM Elements
const views = document.querySelectorAll('.view');
const toastEl = document.getElementById('toast');
const apiStatus = document.getElementById('api-status-indicator');

// Init
document.addEventListener('DOMContentLoaded', () => {
    updateApiStatus();

    // Auth Listener
    onAuthStateChanged(auth, (user) => {
        if (user) {
            currentUser = user;
            document.getElementById('user-name').textContent = user.displayName;
            document.getElementById('user-info').style.display = 'flex';
            switchView('view-home');
            initDataSync(user.uid);
        } else {
            currentUser = null;
            document.getElementById('user-info').style.display = 'none';
            switchView('view-login'); // Force Login
        }
    });

    // Navigation Listeners
    document.querySelectorAll('.back-btn').forEach(btn => {
        btn.addEventListener('click', () => switchView('view-home'));
    });

    document.getElementById('settings-btn').addEventListener('click', () => {
        document.getElementById('api-key-input').value = apiKey;
        switchView('view-settings');
    });

    document.getElementById('view-saved-btn').addEventListener('click', () => {
        renderSavedList();
        switchView('view-saved');
    });

    // Category Buttons
    document.querySelectorAll('.category-card').forEach(card => {
        card.addEventListener('click', () => {
            const skill = card.dataset.skill;
            handleSkillRequest(skill);
        });
    });

    // Custom Skill Input
    document.getElementById('custom-skill-btn').addEventListener('click', () => {
        const input = document.getElementById('custom-skill-input');
        const skill = input.value.trim();
        if (skill) {
            handleSkillRequest(skill);
            input.value = '';
        }
    });

    // Settings Save
    document.getElementById('save-settings-btn').addEventListener('click', () => {
        const input = document.getElementById('api-key-input');
        apiKey = input.value.trim();
        localStorage.setItem('openai_api_key', apiKey);
        updateApiStatus();
        showToast('API Key Saved');
        switchView('view-home');
    });

    // Save Roadmap
    document.getElementById('save-roadmap-btn').addEventListener('click', () => {
        if (currentRoadmap && currentUser) {
            saveRoadmapToFirebase(currentRoadmap);
        } else if (!currentUser) {
            showToast('Please login to save');
        }
    });

    // Login Handler
    document.getElementById('google-login-btn').addEventListener('click', async () => {
        if (window.location.protocol === 'file:') {
            alert("Security Error: Google Login does not work when opening the file directly (file://).\n\nPlease host this app (e.g. Netlify) or use 'Guest Mode'.");
            return;
        }

        const provider = new GoogleAuthProvider();
        try {
            await signInWithPopup(auth, provider);
            // onAuthStateChanged handles routing
        } catch (error) {
            console.error("Login Error:", error);
            if (error.code === 'auth/unauthorized-domain') {
                alert(`Firebase Error: Domain not authorized.\n\nGo to Firebase Console -> Authentication -> Settings -> Authorized Domains.\nAdd this domain: ${window.location.hostname}`);
            } else {
                showToast(`Login Failed: ${error.message}`);
            }
        }
    });

    // Guest Mode Handler
    document.getElementById('guest-login-btn').addEventListener('click', () => {
        currentUser = { uid: 'guest', displayName: 'Guest User', isAnonymous: true };
        document.getElementById('user-name').textContent = 'Guest Mode (No Sync)';
        document.getElementById('user-info').style.display = 'flex';
        switchView('view-home');
        showToast("Logged in as Guest");
    });

    // Logout Handler
    document.getElementById('logout-btn').addEventListener('click', () => {
        if (currentUser && currentUser.isAnonymous) {
            currentUser = null;
            document.getElementById('user-info').style.display = 'none';
            switchView('view-login');
        } else {
            signOut(auth);
        }
    });
});

// Navigation Logic
function switchView(viewId) {
    views.forEach(view => {
        view.classList.remove('active');
        if (view.id === viewId) {
            // Force redraw for animation
            setTimeout(() => view.classList.add('active'), 10);
        }
    });
}

function updateApiStatus() {
    if (apiKey && apiKey.startsWith('sk-')) {
        apiStatus.classList.remove('offline');
        apiStatus.title = "API Key Configured";
    } else {
        apiStatus.classList.add('offline');
        apiStatus.title = "API Key Missing";
    }
}

function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.remove('hidden');
    setTimeout(() => toastEl.classList.add('hidden'), 3000);
}

// Core Logic
async function handleSkillRequest(skill) {
    switchView('view-roadmap');
    const container = document.getElementById('roadmap-content');
    const title = document.getElementById('roadmap-title');

    title.textContent = `Roadmap: ${skill}`;
    container.innerHTML = `<div class="loader">
        <span class="material-icons" style="font-size: 3rem; animation: spin 1s linear infinite;">autorenew</span>
        <br><br>Consulting AI about ${skill}...</div>`;

    try {
        const roadmap = await fetchRoadmapFromAI(skill);
        currentRoadmap = roadmap; // Store in state
        renderRoadmap(roadmap);
    } catch (error) {
        console.error(error);
        container.innerHTML = `<div style="text-align:center; color: var(--error-color);">
            <span class="material-icons" style="font-size: 3rem">error_outline</span>
            <p>Failed to generate roadmap.</p>
            <p>${error.message}</p>
            <br>
            <button onclick="switchView('view-settings')" class="secondary-btn">Check Settings</button>
        </div>`;
    }
}

async function fetchRoadmapFromAI(skill) {
    if (!apiKey) {
        // Mock Response for Demo
        return new Promise(resolve => {
            setTimeout(() => {
                resolve(getMockRoadmap(skill));
            }, 1000);
        });
    }

    const prompt = `
    Create a comprehensive learning roadmap for "${skill}".
    Structure it into 3 levels: Beginner, Intermediate, and Advanced.
    For each level, provide 3-5 key topics.
    For each topic, provide a short "Simple Explanation" and a "Daily Plan" (e.g., "Day 1-2").
    
    Return ONLY valid JSON with this structure:
    {
        "skill": "${skill}",
        "levels": [
            {
                "levelName": "Beginner",
                "topics": [
                    { "title": "Topic Name", "explanation": "Simple explanation...", "plan": "Day 1-3" }
                ]
            }
        ]
    }
    `;

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
            model: "gpt-3.5-turbo",
            messages: [{ role: "user", content: prompt }],
            temperature: 0.7
        })
    });

    if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error?.message || 'API Request Failed');
    }

    const data = await response.json();
    const content = data.choices[0].message.content;

    try {
        const cleanJson = content.replace(/```json/g, '').replace(/```/g, '').trim();
        return JSON.parse(cleanJson);
    } catch (e) {
        throw new Error("AI returned invalid JSON format.");
    }
}

function renderRoadmap(data) {
    const container = document.getElementById('roadmap-content');
    let html = '';

    if (!data.levels) {
        container.innerHTML = '<p>Invalid data format.</p>';
        return;
    }

    data.levels.forEach(level => {
        html += `<div class="roadmap-level">
            <h3>${level.levelName}</h3>`;
        level.topics.forEach(topic => {
            html += `<div class="roadmap-topic">
                <h4>${topic.title}</h4>
                <p><strong>Explain:</strong> ${topic.explanation}</p>
                <div style="margin-top:0.5rem; display:flex; gap:0.5rem; align-items:center;">
                    <span class="material-icons" style="font-size:1rem; color:var(--primary-color)">calendar_today</span>
                    <small style="color:var(--primary-color)">${topic.plan}</small>
                </div>
            </div>`;
        });
        html += `</div>`;
    });

    container.innerHTML = html;
}

// --- Firebase Sync Logic ---

function initDataSync(userId) {
    const roadmapsRef = ref(db, 'users/' + userId + '/roadmaps');
    onValue(roadmapsRef, (snapshot) => {
        const data = snapshot.val();
        savedRoadmaps = [];
        if (data) {
            // Convert Object to Array with Firebase Key
            Object.keys(data).forEach(key => {
                savedRoadmaps.push({
                    firebaseKey: key,
                    ...data[key]
                });
            });
        }
        // If user is currently viewing 'saved-list', update it
        if (document.getElementById('view-saved').classList.contains('active')) {
            renderSavedList();
        }
    });
}

function saveRoadmapToFirebase(data) {
    const userId = auth.currentUser.uid;
    // Check dupe locally first to avoid spam
    const exists = savedRoadmaps.find(r => r.skill.toLowerCase() === data.skill.toLowerCase());
    if (exists) {
        showToast('Already saved!');
        return;
    }

    const newRef = push(ref(db, 'users/' + userId + '/roadmaps'));
    set(newRef, data).then(() => {
        showToast('Saved to Cloud');
    }).catch(err => {
        console.error(err);
        showToast('Save Failed');
    });
}

function deleteSavedFromFirebase(firebaseKey) {
    const userId = auth.currentUser.uid;
    remove(ref(db, 'users/' + userId + '/roadmaps/' + firebaseKey)).then(() => {
        showToast('Deleted');
    });
}

function renderSavedList() {
    const list = document.getElementById('saved-list');
    list.innerHTML = '';

    if (savedRoadmaps.length === 0) {
        list.innerHTML = '<p style="text-align:center; color:gray; padding:2rem;">No saved roadmaps yet.</p>';
        return;
    }

    savedRoadmaps.forEach((item, index) => {
        const div = document.createElement('div');
        div.className = 'saved-item';
        div.innerHTML = `
            <span>${item.skill}</span>
            <div style="display:flex; gap:10px;">
                <button class="icon-btn" onclick="openSavedContext(${index})">
                    <span class="material-icons">visibility</span>
                </button>
                <button class="icon-btn" onclick="deleteSavedContext(${index})" style="color:var(--error-color)">
                    <span class="material-icons">delete</span>
                </button>
            </div>
        `;
        list.appendChild(div);
    });
}

// Global Wrappers for HTML onclick because of Module Scope
window.openSavedContext = (index) => {
    currentRoadmap = savedRoadmaps[index];
    document.getElementById('roadmap-title').textContent = `Roadmap: ${currentRoadmap.skill}`;
    renderRoadmap(currentRoadmap);
    switchView('view-roadmap');
};

window.deleteSavedContext = (index) => {
    const item = savedRoadmaps[index];
    if (item.firebaseKey) {
        deleteSavedFromFirebase(item.firebaseKey);
    }
};
window.switchView = switchView; // Expose to HTML

// MOCK Data
function getMockRoadmap(skill) {
    return {
        "skill": skill + " (Demo)",
        "levels": [
            {
                "levelName": "Beginner",
                "topics": [
                    { "title": "Introduction", "explanation": "Basic concepts and setup.", "plan": "Day 1-2" },
                    { "title": "Core Syntax", "explanation": "Learning variables, loops, etc.", "plan": "Day 3-7" }
                ]
            },
            {
                "levelName": "Intermediate",
                "topics": [
                    { "title": "Frameworks", "explanation": "Using standard libraries.", "plan": "Week 2-3" },
                    { "title": "Projects", "explanation": "Building small apps.", "plan": "Week 4" }
                ]
            },
            {
                "levelName": "Advanced",
                "topics": [
                    { "title": "Optimization", "explanation": "Making code fast and clean.", "plan": "Month 2" }
                ]
            }
        ]
    };
}
