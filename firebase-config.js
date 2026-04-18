// Firebase Configuration and Initialization
// Standard ES Module Imports from CDN (Browser Compatible)

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-analytics.js";
import { getFirestore, collection, addDoc, onSnapshot, query, orderBy, serverTimestamp, updateDoc, doc, where, deleteDoc, setDoc, getDoc, increment } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyAgaMkvM_rrL_IUVz4TUiKTyOXoj9qg9IQ",
  authDomain: "zenvyraherb.firebaseapp.com",
  projectId: "zenvyraherb",
  storageBucket: "zenvyraherb.firebasestorage.app",
  messagingSenderId: "494496143605",
  appId: "1:494496143605:web:57cbb96275ff82ccec8dbc",
  measurementId: "G-1S7YJVL6HH"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
const db = getFirestore(app);
const auth = getAuth(app);

// Real-time Delivery Settings Watcher
// Exposes window.deliverySettings globally so every page (and the cart) stays in sync
onSnapshot(doc(db, "settings", "delivery"), (snap) => {
    if (snap.exists()) {
        window.deliverySettings = snap.data();
        window.isSettingsLoaded = true;
        // Trigger cart re-render if it exists
        if (window.cartManager) {
            window.cartManager.renderCart();
        }
        // Dispatch custom event for pages that need to know immediately
        window.dispatchEvent(new CustomEvent('deliverySettingsLoaded', { detail: snap.data() }));
    }
});

// Export instances and useful Firebase functions
export { 
    db, 
    auth, 
    collection, 
    addDoc, 
    onSnapshot, 
    query, 
    orderBy, 
    serverTimestamp, 
    signInWithEmailAndPassword, 
    onAuthStateChanged, 
    signOut,
    updateDoc,
    doc,
    where,
    deleteDoc,
    setDoc,
    getDoc,
    increment
};
