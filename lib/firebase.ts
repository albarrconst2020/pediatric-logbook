import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";   // <-- add this
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyAijY5RMKQNVNxW9uwjtmx6YeZcIMreK9E",
  authDomain: "hospital-logbook.firebaseapp.com",
  projectId: "hospital-logbook",
  storageBucket: "hospital-logbook.firebasestorage.app",
  messagingSenderId: "939593162664",
  appId: "1:939593162664:web:f415ef7362248fc410879d"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);   // now this works
export const db = getFirestore(app);
