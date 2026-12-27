
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getDatabase } from "firebase/database";
import { getAnalytics, isSupported } from "firebase/analytics";

// Your Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyDmKVT-gRkE8T3QS3Gj5iKQEj6Zwhabep4",
  authDomain: "riskgame-48.firebaseapp.com",
  databaseURL: "https://riskgame-48-default-rtdb.firebaseio.com",
  projectId: "riskgame-48",
  storageBucket: "riskgame-48.firebasestorage.app",
  messagingSenderId: "855625903616",
  appId: "1:855625903616:web:1d367e37195210db2732e5",
  measurementId: "G-NFF6PQYJ9F",
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Authentication
export const auth = getAuth(app);

// Initialize Realtime Database
export const db = getDatabase(app);

// Initialize Analytics when supported by the browser
isSupported()
  .then((supported) => {
    if (supported) {
      getAnalytics(app);
    }
  })
  .catch((error) => {
    console.warn("Firebase Analytics is unavailable:", error);
  });

export default app;
