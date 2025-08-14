  import { initializeApp } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js";
  import { getAnalytics } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-analytics.js";
    import { getFirestore, collection, addDoc, getDocs, query, where, orderBy, limit, startAfter, deleteDoc, doc, getDoc, updateDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";
    import { getStorage, ref, uploadBytes, getDownloadURL } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-storage.js";
       import { getAuth, onAuthStateChanged ,signOut ,signInWithEmailAndPassword     }  from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";

  const firebaseConfig = {
    apiKey: "AIzaSyDfbOmRAf_w3e3SqkXa2FFL4wvxcvuOsB4",
  authDomain: "edughanablog.firebaseapp.com",
  projectId: "edughanablog",
  storageBucket: "edughanablog.firebasestorage.app",
  messagingSenderId: "77305972971",
  appId: "1:77305972971:web:addca583ab4ab1ed6016ae"
  };

  // Initialize Firebase
  const app = initializeApp(firebaseConfig);
  const analytics = getAnalytics(app);
  const db     = getFirestore(app);
  const storage = getStorage(app);
  const auth   = getAuth(app);

  export {
    app,
    analytics,
    db,
    storage,
    auth,
    onAuthStateChanged,
    signOut,
    signInWithEmailAndPassword,
    collection,
    addDoc,
    serverTimestamp,
    ref,
    uploadBytes,
    getDownloadURL,
    getDocs,
    query,
    where,
    orderBy,
    limit,
    startAfter,
    deleteDoc,
    doc,
    getDoc,
    updateDoc
  };