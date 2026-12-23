// Connexion à Firebase (plan gratuit Spark, aucune carte).
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth, onAuthStateChanged, createUserWithEmailAndPassword,
  signInWithEmailAndPassword, signOut as fbSignOut, sendPasswordResetEmail,
  setPersistence, browserLocalPersistence, deleteUser, EmailAuthProvider, reauthenticateWithCredential
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  doc, getDoc, setDoc, updateDoc, deleteDoc, addDoc, collection, query, where,
  onSnapshot, writeBatch, serverTimestamp, getDocs, arrayUnion, arrayRemove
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
      const joint = inv.data().familyId || null; // code créé par un parent pour inviter son partenaire
      const fid = joint || doc(collection(db, "families")).id;
      const batch = writeBatch(db);
      batch.update(doc(db, "invitations", c), { used: true, usedBy: uid });
      if (joint) {
        batch.update(doc(db, "families", fid), { members: arrayUnion(uid), ["noms." + uid]: prenom.trim() });
        batch.set(doc(db, "users", uid), { prenom: prenom.trim(), email: email.trim(), familyId: fid, joinCode: c, createdAt: serverTimestamp() });
      } else {
        batch.set(doc(db, "families", fid), {
          nom: "Ma famille", members: [uid], inv: c, noms: { [uid]: prenom.trim() }, createdBy: uid, createdAt: serverTimestamp()
        });
        batch.set(doc(db, "users", uid), {
          prenom: prenom.trim(), email: email.trim(), familyId: fid, createdAt: serverTimestamp()
        });
      }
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
  // Section « vie de famille » (enfants, suivi, qui fait quoi…) : un document par sujet, contenu gardé en un seul texte JSON.
  watchVie(fid, cb) {
    return onSnapshot(collection(db, "families", fid, "vie"), (snap) => {
      const o = {}; snap.docs.forEach((d) => { try { o[d.id] = JSON.parse(d.data().j || "{}"); } catch (e) { o[d.id] = {}; } });
      cb(o);
    });
  },
  async setVie(fid, id, obj) { await setDoc(doc(db, "families", fid, "vie", id), { j: JSON.stringify(obj), maj: serverTimestamp() }); },
  async setNom(fid, uid, prenom) { await updateDoc(doc(db, "families", fid), { ["noms." + uid]: prenom }); },
  // Un parent crée un code à usage unique pour que son partenaire rejoigne la même famille.
  async creerCodePartenaire(fid, uid) {
    const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; const r = crypto.getRandomValues(new Uint8Array(12));
    const c = normalizeCode([...r].map((x) => A[x % A.length]).join(""));
    await setDoc(doc(db, "invitations", c), { used: false, familyId: fid, by: uid, createdAt: serverTimestamp() });
    return c;
  },
  // Supprime le compte de la personne ; ses recettes et tout ce qui est commun restent pour l'autre parent. Dernier parent : tout est supprimé.
  async deleteAccount(fid, uid, motDePasse) {
    const u = auth.currentUser;
    try { await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, motDePasse)); }
    catch (e) { throw new Error("Mot de passe incorrect."); }
    const fam = await getDoc(doc(db, "families", fid));
    const membres = (fam.exists() ? fam.data().members : []) || [];
    if (membres.filter((m) => m !== uid).length === 0) {
      for (const sous of ["blocs", "repas", "vie", "tasks"]) {
        const s = await getDocs(collection(db, "families", fid, sous));
        for (const d of s.docs) await deleteDoc(d.ref);
      }
      await deleteDoc(doc(db, "families", fid));
    } else {
      await updateDoc(doc(db, "families", fid), { members: arrayRemove(uid) });
    }
    await deleteDoc(doc(db, "users", uid));
    await deleteUser(u);
  },
  async updateProfile(uid, patch) { await updateDoc(doc(db, "users", uid), clean(patch)); },
  async setDone(fid, id, done) { await updateDoc(doc(db, "families", fid, "tasks", id), { done }); },
  async removeTask(fid, id) { await deleteDoc(doc(db, "families", fid, "tasks", id)); }
};
