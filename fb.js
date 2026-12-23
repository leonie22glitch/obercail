// Connexion à Firebase (plan gratuit Spark, aucune carte).
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth, onAuthStateChanged, createUserWithEmailAndPassword,
  signInWithEmailAndPassword, signOut as fbSignOut, sendPasswordResetEmail,
  setPersistence, browserLocalPersistence
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  doc, getDoc, setDoc, updateDoc, deleteDoc, addDoc, collection, query, where,
  onSnapshot, writeBatch, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyCEYk85WYSLP1XKmvet2xQpbhseDMDrJZs",
  authDomain: "organisateur-maison.firebaseapp.com",
  projectId: "organisateur-maison",
  storageBucket: "organisateur-maison.firebasestorage.app",
  messagingSenderId: "522240537228",
  appId: "1:522240537228:web:4c934183b44d12e86401a9"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
// Reste connecté jusqu'à ce que la personne se déconnecte elle-même.
setPersistence(auth, browserLocalPersistence).catch(() => {});
const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
});

export const normalizeCode = (c) => {
  const s = String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return s.match(/.{1,4}/g)?.join("-") || "";
};

const clean = (o) => JSON.parse(JSON.stringify(o)); // Firestore refuse les valeurs « undefined »

const friendly = (e) => {
  const c = e?.code || "";
  if (c.includes("email-already-in-use")) return "Ce courriel a déjà un compte. Utilise « Me connecter ».";
  if (c.includes("invalid-email")) return "Ce courriel ne semble pas valide.";
  if (c.includes("weak-password")) return "Le mot de passe doit avoir au moins 6 caractères.";
  if (c.includes("invalid-credential") || c.includes("wrong-password") || c.includes("user-not-found"))
    return "Courriel ou mot de passe incorrect.";
  if (c.includes("too-many-requests")) return "Trop d'essais. Attends quelques minutes.";
  if (c.includes("network")) return "Pas de connexion internet pour le moment.";
  if (c.includes("permission-denied")) return "Accès refusé. Vérifie ton code d'invitation.";
  return "Quelque chose n'a pas fonctionné. Réessaie.";
};

export const api = {
  mode: "firebase",
  onAuth(cb) { return onAuthStateChanged(auth, cb); },

  async signUpWithCode({ code, prenom, email, password }) {
    let c = normalizeCode(code);
    try {
      let inv = await getDoc(doc(db, "invitations", c));
      if (!inv.exists()) {
        const raw = String(code || "").trim();
        for (const v of [raw, raw.toLowerCase()]) {
          if (!v) continue;
          const t = await getDoc(doc(db, "invitations", v));
          if (t.exists()) { c = v; inv = t; break; }
        }
      }
      if (!inv.exists() || inv.data().used !== false) {
        throw { custom: "Ce code n'existe pas ou a déjà servi." };
      }
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const uid = cred.user.uid;
      const fid = doc(collection(db, "families")).id;
      const batch = writeBatch(db);
      batch.update(doc(db, "invitations", c), { used: true, usedBy: uid });
      batch.set(doc(db, "families", fid), {
        nom: "Ma famille", members: [uid], createdBy: uid, createdAt: serverTimestamp()
      });
      batch.set(doc(db, "users", uid), {
        prenom: prenom.trim(), email: email.trim(), familyId: fid, createdAt: serverTimestamp()
      });
      await batch.commit();
      return uid;
    } catch (e) {
      if (e?.custom) throw new Error(e.custom);
      throw new Error(friendly(e));
    }
  },

  async signIn({ email, password }) {
    try { await signInWithEmailAndPassword(auth, email.trim(), password); }
    catch (e) { throw new Error(friendly(e)); }
  },
  async resetPassword(email) {
    try { await sendPasswordResetEmail(auth, email.trim()); }
    catch (e) { throw new Error(friendly(e)); }
  },
  signOut() { return fbSignOut(auth); },

  async getProfile(uid) {
    const s = await getDoc(doc(db, "users", uid));
    return s.exists() ? s.data() : null;
  },
  async getFamily(fid) {
    const s = await getDoc(doc(db, "families", fid));
    return s.exists() ? { id: fid, ...s.data() } : null;
  },
  async renameFamily(fid, nom) { await updateDoc(doc(db, "families", fid), { nom }); },

  watchTasks(fid, date, cb) {
    const q = query(collection(db, "families", fid, "tasks"), where("date", "==", date));
    return onSnapshot(q, (snap) => {
      cb(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
  },
  async addTask(fid, uid, d) {
    await addDoc(collection(db, "families", fid, "tasks"), {
      title: d.title, date: d.date, kind: d.kind || "autre", start: d.start ?? null, dur: d.dur || 30,
      done: false, owner: uid, createdAt: serverTimestamp()
    });
  },
  async updateTask(fid, id, patch) { await updateDoc(doc(db, "families", fid, "tasks", id), patch); },
  // Blocs de l'agenda : on écoute toute la collection de la famille (quelques centaines de blocs au plus).
  watchBlocs(fid, cb) {
    return onSnapshot(collection(db, "families", fid, "blocs"), (snap) => {
      cb(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
  },
  async addBloc(fid, uid, data) {
    const ref = await addDoc(collection(db, "families", fid, "blocs"), { ...clean(data), owner: uid, createdAt: serverTimestamp() });
    return ref.id;
  },
  async updateBloc(fid, id, patch) { await updateDoc(doc(db, "families", fid, "blocs", id), clean(patch)); },
  async removeBloc(fid, id) { await deleteDoc(doc(db, "families", fid, "blocs", id)); },
  // Menu et épicerie : un document par semaine (« 2026-12-21 ») et un pour la configuration (« config »). Le contenu est gardé en un seul texte JSON.
  watchRepas(fid, cb) {
    return onSnapshot(collection(db, "families", fid, "repas"), (snap) => {
      const o = {}; snap.docs.forEach((d) => { try { o[d.id] = JSON.parse(d.data().j || "{}"); } catch (e) { o[d.id] = {}; } });
      cb(o);
    });
  },
  async setRepas(fid, id, obj) { await setDoc(doc(db, "families", fid, "repas", id), { j: JSON.stringify(obj), maj: serverTimestamp() }); },
  async updateProfile(uid, patch) { await updateDoc(doc(db, "users", uid), clean(patch)); },
  async setDone(fid, id, done) { await updateDoc(doc(db, "families", fid, "tasks", id), { done }); },
  async removeTask(fid, id) { await deleteDoc(doc(db, "families", fid, "tasks", id)); }
};
