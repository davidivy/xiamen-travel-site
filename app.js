import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  addDoc,
  collection,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const collectionName = "xiamen_wordcloud_words";
const starterWords = ["鼓浪嶼", "沙茶麵", "海風", "沙坡尾", "環島路", "中山路", "花生湯", "老街", "閩南", "旅館"];

const form = document.querySelector("#wordForm");
const input = document.querySelector("#wordInput");
const cloud = document.querySelector("#wordCloud");
const statusText = document.querySelector("#statusText");
const totalCount = document.querySelector("#totalCount");
const quickTags = document.querySelectorAll("[data-word]");

let db = null;

function isConfigured(config) {
  return config.projectId && !config.projectId.startsWith("PASTE_");
}

function normalizeWord(value) {
  return value.replace(/\s+/g, " ").trim().slice(0, 24);
}

function countWords(records) {
  return records.reduce((acc, item) => {
    const word = normalizeWord(item.word || "");
    if (!word) return acc;
    acc[word] = (acc[word] || 0) + 1;
    return acc;
  }, {});
}

function renderCloud(counts) {
  cloud.innerHTML = "";
  const entries = Object.entries(counts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "zh-Hant"));
  const displayEntries = entries.length ? entries : starterWords.map((word) => [word, 1]);
  const max = Math.max(...displayEntries.map(([, count]) => count), 1);

  displayEntries.forEach(([word, count], index) => {
    const item = document.createElement("span");
    const size = 18 + Math.round((count / max) * 42);
    item.textContent = word;
    item.style.fontSize = `${size}px`;
    item.style.color = ["#0d6f73", "#d9634f", "#c99a3a", "#1d2b2f"][index % 4];
    item.title = `${word}: ${count} 次`;
    cloud.appendChild(item);
  });
}

function setStatus(message, isError = false) {
  statusText.textContent = message;
  statusText.classList.toggle("is-error", isError);
}

async function saveWord(word) {
  const cleanWord = normalizeWord(word);
  if (!cleanWord) return;
  if (!db) {
    setStatus("Firebase 尚未完成設定，請先填入 firebase-config.js。", true);
    return;
  }

  await addDoc(collection(db, collectionName), {
    word: cleanWord,
    createdAt: serverTimestamp(),
    source: "xiamen-wordcloud"
  });
}

function startFirebase() {
  if (!isConfigured(firebaseConfig)) {
    const demoCounts = countWords(starterWords.map((word) => ({ word })));
    renderCloud(demoCounts);
    totalCount.textContent = "0";
    setStatus("尚未填入 Firebase Web App 設定，目前顯示示範文字雲。", true);
    return;
  }

  try {
    const app = initializeApp(firebaseConfig);
    db = getFirestore(app);
    const wordsQuery = query(collection(db, collectionName), orderBy("createdAt", "desc"), limit(500));

    onSnapshot(
      wordsQuery,
      (snapshot) => {
        const records = snapshot.docs.map((doc) => doc.data());
        renderCloud(countWords(records));
        totalCount.textContent = String(records.length);
        setStatus("已連線 Firebase，文字雲會即時更新。");
      },
      (error) => {
        console.error(error);
        setStatus("讀取 Firebase 失敗，請檢查 Firestore 規則與 Web App 設定。", true);
      }
    );
  } catch (error) {
    console.error(error);
    setStatus("Firebase 初始化失敗，請檢查 firebase-config.js。", true);
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const word = normalizeWord(input.value);
  if (!word) return;

  try {
    await saveWord(word);
    input.value = "";
    input.focus();
  } catch (error) {
    console.error(error);
    setStatus("寫入 Firebase 失敗，請稍後再試。", true);
  }
});

quickTags.forEach((button) => {
  button.addEventListener("click", async () => {
    try {
      await saveWord(button.dataset.word);
    } catch (error) {
      console.error(error);
      setStatus("快速加入失敗，請稍後再試。", true);
    }
  });
});

startFirebase();
