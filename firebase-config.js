// Firebase Console > Project settings > Your apps から取得した値を入力してください。
// ここに入力するFirebase Web設定は公開サイト上で見える値です。秘密鍵やサービスアカウントJSONは絶対に置かないでください。
export const firebaseConfig = {
  apiKey: "AIzaSyAsCkduUQJvGryq0vMjDqNns4uIwvjUR7A",
  authDomain: "test-fbcf9.firebaseapp.com",
  projectId: "test-fbcf9",
  storageBucket: "test-fbcf9.firebasestorage.app",
  messagingSenderId: "6017881513",
  appId: "1:6017881513:web:810ac3a5c2085ae43b60b8",
  measurementId: "G-SHZZ22M6DV"
};

// 管理者として使うGoogleアカウントのFirebase Authentication UIDを設定します。
// Firestoreのfirestore.rulesにあるREPLACE_WITH_ADMIN_UIDも同じUIDに置き換えてください。
export const ADMIN_UID = "z50ftowUcMa8psmj1jmjEYZR7nL2";
