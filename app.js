import { firebaseConfig, ADMIN_UID } from "./firebase-config.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged,
  setPersistence, browserLocalPersistence
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, updateDoc, addDoc, collection, getDocs,
  query, where, orderBy, serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const ONSEN = [
  {
    id: "komorebi", name: "木漏れ日の湯", area: "山あいの静かな温泉", price: 1800,
    tags: ["露天風呂", "自然"], category: "art-mountain",
    description: "木々のざわめきを聞きながら、四季の景色と一緒に深呼吸。"
  },
  {
    id: "shizuku", name: "森音の湯", area: "森に囲まれた温泉", price: 2200,
    tags: ["貸切風呂", "自然"], category: "art-forest",
    description: "森の香りに包まれる、ゆったりとしたプライベート湯浴み。"
  },
  {
    id: "tsukimi", name: "月見の露天", area: "夜景を楽しむ温泉", price: 2600,
    tags: ["露天風呂", "貸切風呂"], category: "art-moon",
    description: "やわらかな灯りと夜空を眺める、少し特別なご褒美時間。"
  }
];
const STATUS = { received: "受付済み", confirmed: "予約確定", cancelled: "キャンセル" };
const $ = (selector) => document.querySelector(selector);
const mainContent = $("#mainContent");
const adminView = $("#adminView");
const toast = $("#toast");
let auth = null;
let db = null;
let currentUser = null;
let selectedFilter = "all";
let activeAdminTab = "bookings";
let toastTimer = null;

const configReady = firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith("YOUR_") &&
  firebaseConfig.projectId && !firebaseConfig.projectId.startsWith("YOUR_") &&
  firebaseConfig.appId && !firebaseConfig.appId.startsWith("YOUR_");

if (configReady) {
  try {
    const app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
    setPersistence(auth, browserLocalPersistence).catch((error) => console.warn("Auth persistence:", error));
    onAuthStateChanged(auth, async (user) => {
      currentUser = user;
      if (user) {
        try {
          await syncUserProfile(user);
        } catch (error) {
          console.error("[Firestore] users プロフィールの読み書きに失敗しました", {
            code: error?.code || "unknown",
            message: error?.message || String(error),
            projectId: firebaseConfig.projectId,
            uid: user.uid
          });
          notify(`アカウント情報を保存できませんでした（${error?.code || "unknown"}）。Firestoreのルールと接続先プロジェクトを確認してください。`);
        }
      }
      updateHeader();
      await renderRoute();
    });
  } catch (error) {
    console.error(error);
    showConfigError("Firebaseの初期化に失敗しました。firebase-config.jsの設定を確認してください。");
  }
} else {
  showConfigError("Firebaseの設定がまだ完了していません。README.mdの手順に沿ってfirebase-config.jsを編集してください。");
  renderOnsenCards();
}

function showConfigError(message) {
  const warning = document.createElement("div");
  warning.className = "config-warning";
  warning.textContent = message;
  document.body.prepend(warning);
}

function notify(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 3200);
}

function localDateString(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function formatDate(value) {
  if (!value) return "—";
  const [y, m, d] = value.split("-").map(Number);
  if (!y || !m || !d) return value;
  return `${y}年${m}月${d}日`;
}

async function syncUserProfile(user) {
  const userRef = doc(db, "users", user.uid);
  const profile = {
    uid: user.uid,
    displayName: user.displayName || "名前未設定",
    email: user.email || "",
    photoURL: user.photoURL || "",
    updatedAt: serverTimestamp(),
    lastLoginAt: serverTimestamp()
  };
  const snapshot = await getDoc(userRef);
  if (snapshot.exists()) await updateDoc(userRef, profile);
  else await setDoc(userRef, { ...profile, createdAt: serverTimestamp() });
}

function updateHeader() {
  const header = $("#headerActions");
  if (!currentUser) {
    header.innerHTML = '<button class="button button-outline button-small" id="loginButton">Googleでログイン</button>';
    return;
  }
  const name = escapeHTML(currentUser.displayName || "マイページ");
  header.innerHTML = `<button class="button button-outline button-small" id="myPageButton">${name} さん</button><button class="text-button" id="logoutButton">ログアウト</button>`;
}

function renderOnsenCards() {
  const search = ($("#onsenSearch")?.value || "").trim().toLowerCase();
  const filtered = ONSEN.filter((item) => {
    const matchesFilter = selectedFilter === "all" || item.tags.includes(selectedFilter);
    const searchable = `${item.name} ${item.area} ${item.description} ${item.tags.join(" ")}`.toLowerCase();
    return matchesFilter && searchable.includes(search);
  });
  const grid = $("#onsenGrid");
  if (!grid) return;
  if (!filtered.length) {
    grid.innerHTML = '<div class="loading-card">条件に合う温泉が見つかりませんでした。</div>';
    return;
  }
  grid.innerHTML = filtered.map((item, index) => `
    <article class="onsen-card">
      <div class="onsen-art ${item.category}"><span class="art-detail">YUMEGURI / 0${ONSEN.indexOf(item) + 1}</span></div>
      <div class="card-body">
        <div class="card-tags">${item.tags.map((tag) => `<span class="card-tag">${escapeHTML(tag)}</span>`).join("")}</div>
        <h3>${escapeHTML(item.name)}</h3>
        <p class="card-description">${escapeHTML(item.description)}</p>
        <div class="card-meta"><span>${escapeHTML(item.area)}</span><span class="card-price">¥${item.price.toLocaleString("ja-JP")} <small>/ 1名</small></span></div>
        <button class="card-book" data-book="${item.id}">この温泉を予約する　→</button>
      </div>
    </article>`).join("");
}

async function renderRoute() {
  const adminRoute = location.hash === "#admin";
  mainContent.hidden = adminRoute;
  adminView.hidden = !adminRoute;
  if (adminRoute) {
    await renderAdmin();
    return;
  }
  renderOnsenCards();
  if (currentUser) {
    $("#myAccount").hidden = false;
    $("#signedInProfile").innerHTML = `
      ${currentUser.photoURL ? `<img src="${escapeHTML(currentUser.photoURL)}" alt="">` : '<span class="avatar-fallback">湯</span>'}
      <span class="profile-meta">${escapeHTML(currentUser.displayName || "ログイン中")}<small>${escapeHTML(currentUser.email || "")}</small></span>
      <button class="text-button" id="logoutInlineButton">ログアウト</button>`;
    await loadMyBookings();
  } else {
    $("#myAccount").hidden = true;
  }
}

function openModal(id) { const modal = document.getElementById(id); if (modal) modal.hidden = false; }
function closeModals() { document.querySelectorAll(".modal-backdrop").forEach((modal) => modal.hidden = true); }

async function loginWithGoogle() {
  if (!auth) {
    notify("先にFirebaseの設定を完了してください。");
    return;
  }
  try {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    await signInWithPopup(auth, provider);
    closeModals();
    notify("ログインしました。");
  } catch (error) {
    console.error(error);
    const messages = {
      "auth/popup-closed-by-user": "ログインをキャンセルしました。",
      "auth/unauthorized-domain": "Firebase Authenticationの承認済みドメインに、このサイトのドメインを追加してください。",
      "auth/popup-blocked": "ポップアップがブロックされました。ブラウザの設定を確認してください。"
    };
    notify(messages[error.code] || `ログインに失敗しました: ${error.message}`);
  }
}

async function logout() {
  if (!auth) return;
  try { await signOut(auth); notify("ログアウトしました。"); }
  catch (error) { console.error(error); notify("ログアウトできませんでした。"); }
}

function startBooking(onsenId) {
  if (!currentUser) { openModal("loginModal"); return; }
  const onsen = ONSEN.find((item) => item.id === onsenId);
  if (!onsen) return;
  $("#bookingOnsenId").value = onsen.id;
  $("#bookingFacility").innerHTML = `<strong>${escapeHTML(onsen.name)}</strong><span>¥${onsen.price.toLocaleString("ja-JP")} / 1名</span>`;
  $("#bookingUser").textContent = `予約者：${currentUser.displayName || "名前未設定"}（${currentUser.email || ""}）`;
  const dateInput = $("#bookingDate");
  dateInput.min = localDateString();
  const maxDate = new Date(); maxDate.setDate(maxDate.getDate() + 90);
  dateInput.max = localDateString(maxDate);
  dateInput.value = localDateString();
  $("#bookingNote").value = "";
  openModal("bookingModal");
}

async function submitBooking(event) {
  event.preventDefault();
  if (!currentUser || !db) { openModal("loginModal"); return; }
  const onsen = ONSEN.find((item) => item.id === $("#bookingOnsenId").value);
  const date = $("#bookingDate").value;
  const time = $("#bookingTime").value;
  const guests = Number($("#bookingGuests").value);
  const note = $("#bookingNote").value.trim();
  if (!onsen || !date || date < localDateString() || guests < 1 || guests > 8) {
    notify("入力内容を確認してください。"); return;
  }
  const submit = $("#submitBooking");
  submit.disabled = true; submit.textContent = "送信しています…";
  try {
    await addDoc(collection(db, "bookings"), {
      uid: currentUser.uid,
      userName: currentUser.displayName || "名前未設定",
      userEmail: currentUser.email || "",
      onsenId: onsen.id,
      onsenName: onsen.name,
      date,
      time,
      guests,
      note,
      status: "received",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    closeModals();
    notify("予約リクエストを受け付けました。");
    await loadMyBookings();
    $("#myAccount").hidden = false;
    $("#myAccount").scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    console.error(error);
    notify(error.code === "permission-denied" ? "予約を保存できません。Firestoreのセキュリティルールを確認してください。" : "予約の送信に失敗しました。通信状態を確認してください。");
  } finally {
    submit.disabled = false; submit.innerHTML = '予約リクエストを送信 <span aria-hidden="true">→</span>';
  }
}

async function loadMyBookings() {
  const container = $("#myBookings");
  if (!container || !currentUser || !db) return;
  container.innerHTML = '<p class="empty-state">予約情報を読み込んでいます…</p>';
  try {
    const q = query(collection(db, "bookings"), where("uid", "==", currentUser.uid));
    const snapshot = await getDocs(q);
    const items = snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() }));
    items.sort((a, b) => `${b.date || ""} ${b.time || ""}`.localeCompare(`${a.date || ""} ${a.time || ""}`));
    if (!items.length) {
      container.innerHTML = '<p class="empty-state">まだ予約はありません。気になる温泉を探してみましょう。</p>';
      return;
    }
    container.innerHTML = items.map((item) => `
      <article class="booking-row">
        <div><strong>${escapeHTML(item.onsenName || "温泉")}</strong><small>${formatDate(item.date)}　${escapeHTML(item.time || "")}</small></div>
        <div><span class="status-pill ${item.status === "confirmed" ? "status-confirmed" : item.status === "cancelled" ? "status-cancelled" : ""}">${STATUS[item.status] || "受付済み"}</span><small>${Number(item.guests) || 1}名で予約</small></div>
        <div><small>予約番号</small><small>${escapeHTML(item.id.slice(0, 10))}</small></div>
        <div><small>ご要望</small><small>${escapeHTML(item.note || "なし")}</small></div>
        <button class="cancel-booking" data-cancel-booking="${item.id}" ${item.status === "cancelled" ? "disabled" : ""}>キャンセル</button>
      </article>`).join("");
  } catch (error) {
    console.error("[Firestore] bookings の本人予約一覧の取得に失敗しました", {
      code: error?.code || "unknown",
      message: error?.message || String(error),
      projectId: firebaseConfig.projectId,
      uid: currentUser.uid
    });
    container.innerHTML = `<p class="empty-state">予約を読み込めませんでした（${escapeHTML(error?.code || "unknown")}）。Firestoreのルールと接続先プロジェクトを確認してください。</p>`;
  }
}

async function cancelBooking(id) {
  if (!currentUser || !db || !confirm("この予約をキャンセルしますか？")) return;
  try {
    await updateDoc(doc(db, "bookings", id), { status: "cancelled", updatedAt: serverTimestamp() });
    notify("予約をキャンセルしました。");
    await loadMyBookings();
  } catch (error) {
    console.error(error); notify("キャンセルできませんでした。管理者にお問い合わせください。");
  }
}

async function renderAdmin() {
  adminView.innerHTML = '<div class="admin-login"><p class="admin-label">ADMIN CONSOLE</p><h2>管理画面</h2><p>ログイン状態を確認しています…</p></div>';
  if (!currentUser) {
    adminView.innerHTML = `<div class="admin-login"><p class="admin-label">ADMIN CONSOLE</p><h2>管理者ログイン</h2><p>管理画面を開くには、管理者アカウントでログインしてください。</p><button class="button button-dark" id="adminLoginButton">Googleでログイン</button><p><a class="text-button" href="#home">トップページへ戻る</a></p></div>`;
    return;
  }
  if (!ADMIN_UID || ADMIN_UID === "REPLACE_WITH_ADMIN_UID" || currentUser.uid !== ADMIN_UID) {
    adminView.innerHTML = `<div class="admin-login"><p class="admin-label">ACCESS RESTRICTED</p><h2>管理者権限がありません。</h2><p>このGoogleアカウントには管理画面のアクセス権がありません。</p><p>ログイン中：${escapeHTML(currentUser.email || "")}</p><button class="button button-outline" id="adminLogoutButton">別のアカウントでログイン</button><p><a class="text-button" href="#home">トップページへ戻る</a></p></div>`;
    return;
  }
  if (!db) {
    adminView.innerHTML = '<div class="admin-error">Firebaseが初期化されていません。設定を確認してください。</div>';
    return;
  }
  adminView.innerHTML = `
    <div class="admin-top"><div><p class="admin-label">YUMEGURI / ADMINISTRATION</p><h1>管理ダッシュボード</h1><p>予約と会員情報を管理できます。</p></div><div class="admin-toolbar"><button id="adminRefresh">更新</button><button id="adminLogout">ログアウト</button><a class="text-button" href="#home">サイトへ戻る</a></div></div>
    <div class="admin-stats" id="adminStats"><div class="stat-card"><span>予約総数</span><strong>—</strong></div><div class="stat-card"><span>受付中</span><strong>—</strong></div><div class="stat-card"><span>登録アカウント</span><strong>—</strong></div></div>
    <div class="admin-tabs"><button class="admin-tab ${activeAdminTab === "bookings" ? "active" : ""}" data-admin-tab="bookings">予約一覧</button><button class="admin-tab ${activeAdminTab === "users" ? "active" : ""}" data-admin-tab="users">アカウント一覧</button></div>
    <div class="admin-panel" id="adminPanel"><div class="admin-empty">データを読み込んでいます…</div></div>`;
  await loadAdminData();
}

async function loadAdminData() {
  const panel = $("#adminPanel");
  if (!panel || !db) return;
  panel.innerHTML = '<div class="admin-empty">データを読み込んでいます…</div>';
  try {
    const [bookingSnapshot, userSnapshot] = await Promise.all([
      getDocs(query(collection(db, "bookings"), orderBy("createdAt", "desc"))),
      getDocs(query(collection(db, "users"), orderBy("createdAt", "desc")))
    ]);
    const bookings = bookingSnapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() }));
    const users = userSnapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() }));
    const pending = bookings.filter((item) => item.status === "received").length;
    $("#adminStats").innerHTML = `
      <div class="stat-card"><span>予約総数</span><strong>${bookings.length.toLocaleString("ja-JP")}</strong></div>
      <div class="stat-card"><span>受付中</span><strong>${pending.toLocaleString("ja-JP")}</strong></div>
      <div class="stat-card"><span>登録アカウント</span><strong>${users.length.toLocaleString("ja-JP")}</strong></div>`;
    if (activeAdminTab === "bookings") renderAdminBookings(bookings);
    else renderAdminUsers(users);
  } catch (error) {
    console.error("[Firestore] 管理データの取得に失敗しました", {
      code: error?.code || "unknown",
      message: error?.message || String(error),
      projectId: firebaseConfig.projectId,
      signedInUid: currentUser?.uid,
      configuredAdminUid: ADMIN_UID
    });
    panel.innerHTML = `<div class="admin-error">管理データを読み込めませんでした。Firestoreのルールが、ログイン中のUIDと同じ管理者UIDに更新・公開されているか確認してください。<br><small>${escapeHTML(error.code || error.message || "")}</small></div>`;
  }
}

function renderAdminBookings(items) {
  const panel = $("#adminPanel");
  if (!items.length) {
    panel.innerHTML = '<div class="admin-empty">まだ予約はありません。</div>';
    return;
  }
  panel.innerHTML = `<div class="admin-panel-head"><h2>予約一覧</h2><small>${items.length} 件</small></div>
    <table class="admin-table"><thead><tr><th>予約日・時間</th><th>施設</th><th>予約者</th><th>人数</th><th>連絡事項</th><th>ステータス</th></tr></thead><tbody>
    ${items.map((item) => `<tr>
      <td><strong>${formatDate(item.date)}</strong><br>${escapeHTML(item.time || "")}</td>
      <td>${escapeHTML(item.onsenName || "")}</td>
      <td><strong>${escapeHTML(item.userName || "")}</strong><br>${escapeHTML(item.userEmail || "")}</td>
      <td>${Number(item.guests) || 1}名</td>
      <td>${escapeHTML(item.note || "—")}</td>
      <td><select data-admin-status="${item.id}" aria-label="予約ステータス"><option value="received" ${item.status === "received" ? "selected" : ""}>受付済み</option><option value="confirmed" ${item.status === "confirmed" ? "selected" : ""}>予約確定</option><option value="cancelled" ${item.status === "cancelled" ? "selected" : ""}>キャンセル</option></select></td>
    </tr>`).join("")}</tbody></table>`;
}

function renderAdminUsers(items) {
  const panel = $("#adminPanel");
  if (!items.length) {
    panel.innerHTML = '<div class="admin-empty">登録アカウントはまだありません。</div>';
    return;
  }
  panel.innerHTML = `<div class="admin-panel-head"><h2>アカウント一覧</h2><small>${items.length} 件</small></div>
    <table class="admin-table"><thead><tr><th>ユーザー</th><th>メールアドレス</th><th>UID</th><th>登録日</th><th>最終ログイン</th></tr></thead><tbody>
    ${items.map((item) => `<tr>
      <td><div class="admin-user">${item.photoURL ? `<img src="${escapeHTML(item.photoURL)}" alt="">` : ""}<div><strong>${escapeHTML(item.displayName || "名前未設定")}</strong></div></div></td>
      <td>${escapeHTML(item.email || "")}</td><td>${escapeHTML(item.uid || item.id)}</td>
      <td>${timestampDate(item.createdAt)}</td><td>${timestampDate(item.lastLoginAt)}</td>
    </tr>`).join("")}</tbody></table>`;
}

function timestampDate(value) {
  if (!value || typeof value.toDate !== "function") return "—";
  return value.toDate().toLocaleString("ja-JP", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
}

document.addEventListener("click", async (event) => {
  const target = event.target.closest("button, a");
  if (!target) return;
  if (target.id === "loginButton" || target.id === "modalLoginButton" || target.id === "adminLoginButton") { await loginWithGoogle(); return; }
  if (target.id === "logoutButton" || target.id === "logoutInlineButton" || target.id === "adminLogout") { await logout(); return; }
  if (target.id === "myPageButton") { location.hash = "home"; $("#myAccount").scrollIntoView({ behavior: "smooth" }); return; }
  if (target.id === "adminLogoutButton") { await logout(); return; }
  if (target.id === "adminRefresh") { await loadAdminData(); return; }
  if (target.hasAttribute("data-close-modal")) { closeModals(); return; }
  if (target.dataset.book) { startBooking(target.dataset.book); return; }
  if (target.dataset.cancelBooking) { await cancelBooking(target.dataset.cancelBooking); return; }
  if (target.dataset.filter) {
    selectedFilter = target.dataset.filter;
    document.querySelectorAll(".chip").forEach((chip) => chip.classList.toggle("active", chip === target));
    renderOnsenCards(); return;
  }
  if (target.dataset.adminTab) {
    activeAdminTab = target.dataset.adminTab;
    document.querySelectorAll(".admin-tab").forEach((tab) => tab.classList.toggle("active", tab === target));
    await loadAdminData(); return;
  }
  if (target.hash === "#home" && location.hash === "#admin") { mainContent.hidden = false; adminView.hidden = true; }
});

document.addEventListener("change", async (event) => {
  const select = event.target.closest("[data-admin-status]");
  if (!select || !db || !currentUser || currentUser.uid !== ADMIN_UID) return;
  try {
    await updateDoc(doc(db, "bookings", select.dataset.adminStatus), { status: select.value, updatedAt: serverTimestamp() });
    notify("予約ステータスを更新しました。");
    await loadAdminData();
  } catch (error) {
    console.error(error); notify("ステータスを変更できませんでした。Firestoreルールを確認してください。");
    await loadAdminData();
  }
});

$("#onsenSearch")?.addEventListener("input", renderOnsenCards);
$("#bookingForm")?.addEventListener("submit", submitBooking);
document.querySelectorAll(".modal-backdrop").forEach((modal) => modal.addEventListener("click", (event) => {
  if (event.target === modal) closeModals();
}));
window.addEventListener("hashchange", renderRoute);
window.addEventListener("keydown", (event) => { if (event.key === "Escape") closeModals(); });
