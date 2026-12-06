/* ==========================================================================
   LYRICA 4 · Firebase başlatma
   Firebase compat SDK, uygulama kodundan önce yüklenir.
   Bu dosya gizli anahtar içermez; Firebase web yapılandırması herkese açıktır.
   ========================================================================== */
(function () {
  'use strict';

  var FIREBASE_CONFIG = {
    apiKey: 'AIzaSyAF2BbCMhHdkZfPwDYGMPZY1CmYi4wTMsM',
    authDomain: 'lyrica-app-bytensh.firebaseapp.com',
    projectId: 'lyrica-app-bytensh',
    storageBucket: 'lyrica-app-bytensh.firebasestorage.app',
    messagingSenderId: '206932948764',
    appId: '1:206932948764:web:459cf8cef5b4cd1c1a6cd9'
  };

  var readyResolve;
  window.FB = {
    ready: false,
    error: null,
    hazir: new Promise(function (resolve) { readyResolve = resolve; })
  };

  function fail(message, err) {
    window.FB.error = err || new Error(message);
    window.FB.hazirDurum = 'hata';
    console.error('[Firebase]', message, err || '');
    try { window.dispatchEvent(new CustomEvent('fbhazir', { detail: { ok: false, error: message } })); } catch (e) {}
    readyResolve(null);
  }

  try {
    if (!window.firebase || !firebase.initializeApp) {
      return fail('Firebase SDK yüklenemedi. İnternet bağlantısını kontrol et.');
    }
    if (!firebase.apps || !firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);

    var auth = firebase.auth();
    var db = firebase.firestore();
    var GoogleProvider = firebase.auth.GoogleAuthProvider;
    var provider = new GoogleProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    try { auth.useDeviceLanguage(); } catch (e) {}
    try { auth.languageCode = 'tr'; } catch (e) {}

    // Oturum bu cihazda kalsın; uygulama yeniden açıldığında kullanıcı hazır gelsin.
    try {
      auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(function (e) {
        console.warn('[Firebase] Kalıcı oturum ayarlanamadı:', e && e.code);
      });
    } catch (e) {}

    // Çevrimdışı önce çalış: Firestore yazımları bağlantı gelince kendisi gönderir.
    try {
      db.enablePersistence({ synchronizeTabs: true }).catch(function (e) {
        if (e && e.code !== 'failed-precondition' && e.code !== 'unimplemented') {
          console.warn('[Firebase] Çevrimdışı önbellek:', e.code || e.message);
        }
      });
    } catch (e) {}

    window.FB.auth = auth;
    window.FB.db = db;
    window.FB.googleProvider = provider;
    window.FB.FieldValue = firebase.firestore.FieldValue;
    window.FB.Timestamp = firebase.firestore.Timestamp;
    window.FB.EmailAuthProvider = firebase.auth.EmailAuthProvider;

    window.FB.onAuthStateChanged = function (cb) { return auth.onAuthStateChanged(cb); };
    window.FB.signInWithEmailAndPassword = function (email, password) { return auth.signInWithEmailAndPassword(email, password); };
    window.FB.createUserWithEmailAndPassword = function (email, password) { return auth.createUserWithEmailAndPassword(email, password); };
    window.FB.signInWithPopup = function (p) { return auth.signInWithPopup(p || provider); };
    window.FB.signInWithRedirect = function (p) { return auth.signInWithRedirect(p || provider); };
    window.FB.getRedirectResult = function () { return auth.getRedirectResult(); };
    window.FB.signOut = function () { return auth.signOut(); };
    window.FB.sendPasswordResetEmail = function (email) { return auth.sendPasswordResetEmail(email); };
    window.FB.sendEmailVerification = function (user) { return (user || auth.currentUser).sendEmailVerification(); };
    window.FB.updateProfile = function (profile) { return (auth.currentUser || {}).updateProfile ? auth.currentUser.updateProfile(profile) : Promise.reject(new Error('Oturum yok')); };
    window.FB.updatePassword = function (newPassword) { return auth.currentUser.updatePassword(newPassword); };
    window.FB.updateEmail = function (newEmail) { return auth.currentUser.updateEmail(newEmail); };
    window.FB.reloadUser = function () { return auth.currentUser ? auth.currentUser.reload() : Promise.resolve(); };
    window.FB.deleteUser = function () { return auth.currentUser.delete(); };
    window.FB.reauthenticateWithCredential = function (credential) { return auth.currentUser.reauthenticateWithCredential(credential); };
    window.FB.reauthenticateWithPopup = function (p) { return auth.currentUser.reauthenticateWithPopup(p || provider); };
    window.FB.credential = function (email, password) { return firebase.auth.EmailAuthProvider.credential(email, password); };

    window.FB.doc = function (dbRef, path) { return dbRef.doc(path); };
    window.FB.collection = function (dbRef, path) { return dbRef.collection(path); };
    window.FB.getDoc = function (ref) { return ref.get(); };
    window.FB.getDocs = function (ref) { return ref.get(); };
    window.FB.setDoc = function (ref, data, opts) { return ref.set(data, opts || {}); };
    window.FB.updateDoc = function (ref, data) { return ref.update(data); };
    window.FB.deleteDoc = function (ref) { return ref.delete(); };
    window.FB.onSnapshot = function (ref, next, error) { return ref.onSnapshot(next, error); };
    window.FB.query = function (ref, opts) { return opts ? ref.where(opts.field, opts.op || '==', opts.value) : ref; };
    window.FB.serverTimestamp = function () { return firebase.firestore.FieldValue.serverTimestamp(); };

    window.FB.hazirDurum = 'hazir';
    window.FB.ready = true;
    readyResolve(window.FB);
    try { window.dispatchEvent(new CustomEvent('fbhazir', { detail: { ok: true } })); } catch (e) {}
  } catch (e) {
    fail('Firebase başlatılamadı. Yapılandırmayı kontrol et.', e);
  }
})();
