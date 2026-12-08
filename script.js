/* ============================================================
   CampusConnect — script.js (Final Complete + X-Style Hub)
   ============================================================ */

const ALL_SKILLS = [
  "Web Development", "Graphic Design", "UI/UX Design", "Video Editing",
  "Data Analysis", "Digital Marketing", "Mobile Development",
  "Content Writing", "Photography", "Public Speaking",
];

const SKILL_META = {
  "Web Development":    { emoji: "💻", color: "#3b5bdb" },
  "Graphic Design":     { emoji: "🎨", color: "#7048e8" },
  "UI/UX Design":       { emoji: "✏️", color: "#9775fa" },
  "Video Editing":      { emoji: "🎬", color: "#e8590c" },
  "Data Analysis":      { emoji: "📊", color: "#0ca678" },
  "Digital Marketing":  { emoji: "📣", color: "#d6336c" },
  "Mobile Development": { emoji: "📱", color: "#1c7ed6" },
  "Content Writing":    { emoji: "✍️", color: "#f08c00" },
  "Photography":        { emoji: "📷", color: "#495057" },
  "Public Speaking":    { emoji: "🎤", color: "#c92a2a" },
};

const AVATAR_COLORS = [
  "linear-gradient(135deg,#3b5bdb,#7048e8)",
  "linear-gradient(135deg,#0ca678,#37b24d)",
  "linear-gradient(135deg,#e8590c,#f08c00)",
  "linear-gradient(135deg,#d6336c,#f06595)",
  "linear-gradient(135deg,#1c7ed6,#4dabf7)",
  "linear-gradient(135deg,#5f3dc4,#9775fa)",
];

const API_URL = "https://campusconnect-rog2.onrender.com/api";

let students = [];
let groups   = [];
let myProfile = null;
let joinedGroupIds = [];
let selectedKnownSkills = [];
let selectedLearnSkills = [];
let uploadedPhotoBase64 = "";
let posts = [];

let chatData = JSON.parse(localStorage.getItem("cc_chats")) || {};
let notifications = JSON.parse(localStorage.getItem("cc_notifs")) || [];
let postReplies = JSON.parse(localStorage.getItem("cc_replies")) || {};

const style = document.createElement('style');
style.innerHTML = `@keyframes spin { to { transform: rotate(360deg); } }`;
document.head.appendChild(style);

function $(id) { return document.getElementById(id); }
function makeId(prefix) { return prefix + "_" + Date.now() + Math.floor(Math.random() * 1000); }
function getInitials(name) { return name.split(" ").filter(Boolean).map(w => w[0].toUpperCase()).join("").slice(0, 2); }
function getAvatarColor(name) { return AVATAR_COLORS[name.length % AVATAR_COLORS.length]; }

function buildAvatar(name, photoUrl, extraClass = "") {
  const color = getAvatarColor(name);
  const initials = getInitials(name);
  if (photoUrl) {
    return `<div class="avatar ${extraClass}" style="background:${color}"><img src="${photoUrl}" alt="${name}" /></div>`;
  }
  return `<div class="avatar ${extraClass}" style="background:${color}">${initials}</div>`;
}

let toastTimeout;
function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove("show"), 2600);
}

function addNotification(message) {
  notifications.push(message);
  localStorage.setItem("cc_notifs", JSON.stringify(notifications));
  if (notifications.length > 0) $("notifDot").style.display = "block";
}
function clearNotifications() {
  notifications = [];
  localStorage.setItem("cc_notifs", JSON.stringify(notifications));
  $("notifDot").style.display = "none";
  showToast("Notifications cleared");
}

async function loadData() {
  try {
    const sRes = await fetch(`${API_URL}/students`);
    const gRes = await fetch(`${API_URL}/groups`);
    const pRes = await fetch(`${API_URL}/posts`);
    
    if (sRes.ok && gRes.ok) {
      students = await sRes.json();
      groups = await gRes.json();
    } else {
      students = []; groups = [];
    }
    
    if (pRes.ok) posts = await pRes.json();
    
  } catch (err) {
    students = []; groups = []; posts = [];
  } finally {
    const overlay = document.getElementById("loadingOverlay");
    if (overlay) {
      overlay.style.opacity = "0";
      setTimeout(() => overlay.style.display = "none", 400);
    }
  }
  
  const savedId = localStorage.getItem("cc_myId");
  myProfile = students.find(s => s.id === savedId) || null;
  joinedGroupIds = JSON.parse(localStorage.getItem("cc_joined")) || [];
  if (notifications.length > 0) $("notifDot").style.display = "block";
}

async function saveNewStudentToAPI(student) {
  try { await fetch(`${API_URL}/students`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(student) }); } catch (e) {}
}
async function updateStudentInAPI(student) {
  try { await fetch(`${API_URL}/students/${student.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(student) }); } catch (e) {}
}
async function saveNewGroupToAPI(group) {
  try { await fetch(`${API_URL}/groups`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(group) }); } catch (e) {}
}
async function saveNewPostToAPI(post) {
  try { await fetch(`${API_URL}/posts`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(post) }); } catch (e) {}
}

function saveJoined() { localStorage.setItem("cc_joined", JSON.stringify(joinedGroupIds)); }

let confirmCallback = null;
function askConfirm(title, message, onConfirm) {
  $("confirmTitle").textContent = title;
  $("confirmMessage").textContent = message;
  confirmCallback = onConfirm;
  $("confirmOverlay").classList.add("open");
}
function closeConfirm() { $("confirmOverlay").classList.remove("open"); confirmCallback = null; }
$("confirmCancelBtn").addEventListener("click", closeConfirm);
$("confirmOkBtn").addEventListener("click", () => { if (confirmCallback) confirmCallback(); closeConfirm(); });

function computeMatchScore(other) {
  if (!myProfile) return 0;
  let score = 0;
  other.knownSkills.forEach(sk => { if (myProfile.learnSkills.includes(sk)) score++; });
  myProfile.knownSkills.forEach(sk => { if (other.learnSkills.includes(sk)) score++; });
  return score;
}
function matchPercent(other) {
  const max = myProfile.learnSkills.length + myProfile.knownSkills.length;
  if (max === 0) return 0;
  return Math.min(100, Math.round((computeMatchScore(other) / max) * 100));
}

const sections = document.querySelectorAll(".page-section");
const navLinks = document.querySelectorAll(".nav-link");
function navigateTo(sectionId) {
  sections.forEach(sec => sec.classList.toggle("active-section", sec.id === sectionId));
  navLinks.forEach(link => link.classList.toggle("active", link.dataset.nav === sectionId));
  $("navLinks").classList.remove("open");
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (sectionId === "mygroups") renderMyGroups();
}

document.addEventListener("click", (e) => {
  const target = e.target.closest("[data-nav]");
  if (target) { e.preventDefault(); navigateTo(target.dataset.nav); }
});

$("hamburgerBtn").addEventListener("click", () => $("navLinks").classList.toggle("open"));
$("navCtaBtn").addEventListener("click", () => navigateTo("profile"));
$("getStartedBtn").addEventListener("click", () => navigateTo("profile"));
$("findPartnersBtn").addEventListener("click", () => navigateTo("discover"));
$("notifBellWrap").addEventListener("click", clearNotifications);

function renderHomeStats() {
  const uniqueSkills = new Set();
  students.forEach(s => s.knownSkills.forEach(sk => uniqueSkills.add(sk)));
  $("statStudents").textContent = students.length;
  $("statGroups").textContent   = groups.length;
  $("statSkills").textContent   = uniqueSkills.size;
}

function renderPopularSkills() {
  const container = $("popularSkillsGrid");
  const counts = {};
  students.forEach(s => s.knownSkills.forEach(sk => { counts[sk] = (counts[sk] || 0) + 1; }));
  const popular = ALL_SKILLS.map(skill => ({ skill, count: counts[skill] || 0 })).sort((a, b) => b.count - a.count).slice(0, 6);
  
  container.innerHTML = popular.map(({ skill, count }) => `
    <button class="skill-chip" data-skill="${skill}"><span>${SKILL_META[skill].emoji}</span> ${skill} <span style="color:var(--muted);font-size:12px;">${count}</span></button>
  `).join("");

  container.querySelectorAll(".skill-chip").forEach(chip => {
    chip.addEventListener("click", () => { $("filterSkillSelect").value = chip.dataset.skill; renderStudents(); navigateTo("discover"); });
  });
}

function renderFeaturedGroups() {
  const container = $("featuredGroupsGrid");
  container.innerHTML = groups.slice(0, 3).map(buildGroupCardHTML).join("");
  attachGroupCardEvents(container);
}

function buildStudentCardHTML(student) {
  const knownTags = student.knownSkills.map(sk => `<span class="tag tag-know">${sk}</span>`).join("");
  const learnTags = student.learnSkills.map(sk => `<span class="tag tag-learn">${sk}</span>`).join("");
  const isMe = myProfile && student.id === myProfile.id;
  const score = !isMe && myProfile ? computeMatchScore(student) : 0;
  const percent = !isMe && myProfile ? matchPercent(student) : 0;
  const showBadge = !isMe && myProfile && score > 0;

  return `
    <article class="student-card">
      ${showBadge ? `<span class="match-badge">🔥 ${percent}% Match</span>` : ""}
      ${isMe ? `<span class="match-badge" style="background:linear-gradient(135deg,#0ca678,#37b24d)">You</span>` : ""}
      <div class="student-top">
        ${buildAvatar(student.name, student.photo)}
        <div><h3>${student.name}</h3><small>${student.department}</small></div>
      </div>
      <div class="card-row"><span class="card-label">Knows</span><div class="tag-group">${knownTags || '<span class="muted">—</span>'}</div></div>
      <div class="card-row"><span class="card-label">Wants to learn</span><div class="tag-group">${learnTags || '<span class="muted">—</span>'}</div></div>
      <div class="tag-group"><span class="tag tag-meta">📍 ${student.method}</span><span class="tag tag-meta">🕒 ${student.availability}</span></div>
      ${!isMe && myProfile ? `<div class="card-actions"><button class="btn btn-outline btn-sm connect-btn" data-id="${student.id}">💬 Connect</button></div>` : ""}
    </article>
  `;
}

function renderStudents() {
  const query = $("searchStudentsInput").value.trim().toLowerCase();
  const filter = $("filterSkillSelect").value;
  const sort = $("sortSelect").value;

  let filtered = students.filter(student => {
    const haystack = [student.name, student.department, ...student.knownSkills, ...student.learnSkills].join(" ").toLowerCase();
    const matchesQuery = !query || haystack.includes(query);
    const matchesFilter = !filter || student.knownSkills.includes(filter) || student.learnSkills.includes(filter);
    return matchesQuery && matchesFilter;
  });

  if (sort === "best" && myProfile) {
    filtered = filtered.filter(s => s.id !== myProfile.id).sort((a, b) => computeMatchScore(b) - computeMatchScore(a));
  } else if (sort === "az") {
    filtered.sort((a, b) => a.name.localeCompare(b.name));
  }

  const grid = $("studentsGrid");
  const empty = $("studentsEmpty");
  
  if (filtered.length === 0) {
    grid.innerHTML = "";
    empty.style.display = "block";
    empty.innerHTML = `<p style="margin-bottom:16px;">No students match your search.</p><button class="btn btn-outline" onclick="document.getElementById('searchStudentsInput').value='';document.getElementById('filterSkillSelect').value='';document.getElementById('sortSelect').value='default';renderStudents();">Clear filters</button>`;
    return;
  }

  empty.style.display = "none";
  grid.innerHTML = filtered.map(buildStudentCardHTML).join("");
  $("studentsCount").textContent = `${filtered.length} student${filtered.length === 1 ? "" : "s"} found`;

  grid.querySelectorAll(".connect-btn").forEach(btn => {
    btn.addEventListener("click", () => openDM(btn.dataset.id));
  });
}

$("sortSelect").addEventListener("change", renderStudents);

/* --- HUB POSTS (X-Style) --- */
function renderPosts() {
  const container = $("postsGrid");
  if (posts.length === 0) {
    container.innerHTML = `<p class="empty-state">No topics shared yet. Be the first to post!</p>`;
    return;
  }
  
  container.innerHTML = posts.map(p => {
    const author = students.find(s => s.name === p.author) || { photo: "", department: "Student" };
    const replies = postReplies[p.id] || [];
    
    return `
      <article class="post-card">
        <div class="post-avatar-side">
          ${buildAvatar(p.author, author.photo)}
        </div>
        <div class="post-main">
          <div class="post-header">
            <div class="post-author-info">
              <span class="post-author-name">${p.author}</span>
              <span class="post-author-dept">${author.department}</span>
            </div>
            <span class="post-time">${new Date(p.timestamp).toLocaleDateString()}</span>
          </div>
          
          <div>
            <h3 class="post-title">${p.title}</h3>
            <p class="post-content">${p.content}</p>
          </div>

          <div class="post-actions">
            <button class="post-action-btn toggle-replies-btn" data-id="${p.id}">
              💬 ${replies.length} Repl${replies.length === 1 ? "y" : "ies"}
            </button>
            <button class="post-action-btn like-btn" onclick="showToast('Likes coming soon!')">❤️ Like</button>
          </div>

          <div class="replies-container" id="replies-${p.id}" style="display:none;">
            <div id="reply-list-${p.id}">
              ${replies.map(r => `
                <div class="reply-card">
                  ${buildAvatar(r.author, "")}
                  <div class="reply-content">
                    <div class="reply-author">${r.author}</div>
                    <div class="reply-text">${r.text}</div>
                  </div>
                </div>
              `).join("")}
            </div>
            <form class="reply-input-wrap" onsubmit="submitReply(event, '${p.id}')">
              <input type="text" id="reply-input-${p.id}" placeholder="Write a reply..." required />
              <button type="submit" class="btn btn-primary btn-sm">Reply</button>
            </form>
          </div>
        </div>
      </article>
    `;
  }).join("");

  container.querySelectorAll(".toggle-replies-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const c = $(`replies-${btn.dataset.id}`);
      c.style.display = c.style.display === "none" ? "block" : "none";
    });
  });
}

window.submitReply = function(e, postId) {
  e.preventDefault();
  if (!myProfile) { showToast("Create a profile first."); navigateTo("profile"); return; }
  
  const input = $(`reply-input-${postId}`);
  const text = input.value.trim();
  if (!text) return;

  if (!postReplies[postId]) postReplies[postId] = [];
  postReplies[postId].push({ author: myProfile.name, text, timestamp: Date.now() });
  
  localStorage.setItem("cc_replies", JSON.stringify(postReplies));
  renderPosts();
  
  setTimeout(() => {
    const c = $(`replies-${postId}`);
    if (c) c.style.display = "block";
  }, 50);
};

$("createPostBtn").addEventListener("click", () => {
  if (!myProfile) { showToast("Create a profile first."); navigateTo("profile"); return; }
  $("postModalOverlay").classList.add("open");
});
$("closePostModalBtn").addEventListener("click", () => $("postModalOverlay").classList.remove("open"));
$("postModalOverlay").addEventListener("click", (e) => { if (e.target === $("postModalOverlay")) $("postModalOverlay").classList.remove("open"); });

$("postForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const title = $("postTitle").value.trim();
  const content = $("postContent").value.trim();

  if (!title || !content) { showToast("Fill in the title and content"); return; }

  const autoSkill = myProfile.knownSkills.length > 0 ? myProfile.knownSkills[0] : "General";
  const newPost = { id: makeId("p"), author: myProfile.name, title, content, skill: autoSkill, timestamp: Date.now() };
  
  posts.unshift(newPost);
  renderPosts();
  $("postModalOverlay").classList.remove("open");
  $("postForm").reset();
  showToast("Topic shared! 🎉");
  
  await saveNewPostToAPI(newPost);
});

/* --- GROUPS & CHAT --- */
function buildGroupCardHTML(group) {
  const membersHTML = group.members.slice(0, 4).map(name => buildAvatar(name, "")).join("");
  const isJoined = joinedGroupIds.includes(group.id);
  const isCreator = myProfile && group.creator === myProfile.name;
  const isFull = group.members.length >= 8;

  return `
    <article class="group-card" data-group-id="${group.id}">
      <h3>${group.name}</h3>
      <p>${group.description}</p>
      <div class="tag-group">
        <span class="tag tag-know">${SKILL_META[group.skill]?.emoji || ""} ${group.skill}</span>
        ${isCreator ? '<span class="tag tag-success">Created by you</span>' : ""}
      </div>
      <div class="group-meta">
        <div class="member-stack">${membersHTML}</div>
        <span>${group.members.length} member${group.members.length === 1 ? "" : "s"} ${isFull ? "· Full" : ""}</span>
      </div>
      <div class="card-actions">
        <button class="btn btn-primary group-join-btn ${isJoined ? "btn-joined" : ""}" data-group-id="${group.id}" ${!isJoined && isFull ? "disabled" : ""}>
          ${isJoined ? "✓ Joined — Leave" : (isFull ? "Group Full" : "Join Group")}
        </button>
        ${isJoined ? `<button class="btn btn-outline btn-sm chat-btn" data-id="${group.id}">💬 Chat</button>` : ""}
        ${isCreator ? `<button class="btn btn-delete btn-sm group-delete-btn" data-group-id="${group.id}">Delete</button>` : ""}
      </div>
    </article>
  `;
}

function attachGroupCardEvents(container) {
  container.querySelectorAll(".group-join-btn").forEach(btn => btn.addEventListener("click", () => toggleJoinGroup(btn.dataset.groupId)));
  container.querySelectorAll(".group-delete-btn").forEach(btn => btn.addEventListener("click", () => confirmDeleteGroup(btn.dataset.groupId)));
  container.querySelectorAll(".chat-btn").forEach(btn => btn.addEventListener("click", () => openChat(btn.dataset.id)));
}

function toggleJoinGroup(groupId) {
  const group = groups.find(g => g.id === groupId);
  if (!group) return;
  if (!myProfile) { showToast("Please create a profile before joining."); navigateTo("profile"); return; }
  
  const name = myProfile.name;
  if (joinedGroupIds.includes(groupId)) {
    joinedGroupIds = joinedGroupIds.filter(id => id !== groupId);
    group.members = group.members.filter(m => m !== name);
    showToast(`Left "${group.name}"`);
  } else {
    joinedGroupIds.push(groupId);
    if (!group.members.includes(name)) group.members.push(name);
    showToast(`Joined "${group.name}" 🎉`);
    addNotification(`${name} joined your group "${group.name}"`);
  }
  saveJoined(); renderGroups(); renderFeaturedGroups(); renderMyGroups(); renderProfilePreview();
}

function confirmDeleteGroup(groupId) {
  const group = groups.find(g => g.id === groupId);
  if (!group) return;
  askConfirm("Delete this group?", `"${group.name}" will be removed permanently.`, () => {
    groups = groups.filter(g => g.id !== groupId);
    joinedGroupIds = joinedGroupIds.filter(id => id !== groupId);
    saveJoined(); renderGroups(); renderFeaturedGroups(); renderMyGroups(); renderHomeStats(); renderProfilePreview();
    showToast(`Deleted "${group.name}"`);
  });
}

function renderGroups() {
  const query = $("searchGroupsInput").value.trim().toLowerCase();
  const filtered = groups.filter(g => !query || (g.name + " " + g.description + " " + g.skill).toLowerCase().includes(query));
  const grid = $("groupsGrid");
  const empty = $("groupsEmpty");
  grid.innerHTML = filtered.map(buildGroupCardHTML).join("");
  attachGroupCardEvents(grid);
  empty.style.display = filtered.length === 0 ? "block" : "none";
  empty.innerHTML = `<p style="margin-bottom:16px;">No groups found.</p><button class="btn btn-primary" onclick="document.getElementById('openGroupModalBtn').click()">+ Create the first one</button>`;
}

function renderMyGroups() {
  const grid = $("myGroupsGrid");
  const empty = $("myGroupsEmpty");
  const mine = groups.filter(g => joinedGroupIds.includes(g.id));
  if (mine.length === 0) { grid.innerHTML = ""; empty.style.display = "block"; return; }
  empty.style.display = "none";
  grid.innerHTML = mine.map(buildGroupCardHTML).join("");
  attachGroupCardEvents(grid);
}

/* --- CHAT SYSTEM --- */
let currentChatId = null;
function openChat(groupId) {
  currentChatId = groupId;
  const group = groups.find(g => g.id === groupId);
  $("chatTitle").textContent = `💬 ${group.name}`;
  $("chatModalOverlay").classList.add("open");
  renderChatMessages();
}
function renderChatMessages() {
  const container = $("chatMessages");
  const msgs = chatData[currentChatId] || [];
  container.innerHTML = msgs.map(m => `<div class="chat-msg ${m.isMe ? "me" : ""}">${m.text}</div>`).join("");
  container.scrollTop = container.scrollHeight;
}
$("chatForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const text = $("chatInput").value.trim();
  if (!text || !currentChatId) return;
  if (!chatData[currentChatId]) chatData[currentChatId] = [];
  chatData[currentChatId].push({ text, isMe: true });
  localStorage.setItem("cc_chats", JSON.stringify(chatData));
  $("chatInput").value = "";
  renderChatMessages();
});
$("closeChatModalBtn").addEventListener("click", () => $("chatModalOverlay").classList.remove("open"));

/* --- DIRECT MESSAGES --- */
let dmTargetId = null;
function openDM(studentId) {
  if (!myProfile) { showToast("Create a profile first."); navigateTo("profile"); return; }
  dmTargetId = studentId;
  const student = students.find(s => s.id === studentId);
  $("dmTitle").textContent = `💬 Message ${student.name}`;
  $("dmModalOverlay").classList.add("open");
}
$("closeDmModalBtn").addEventListener("click", () => $("dmModalOverlay").classList.remove("open"));
$("dmForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const msg = $("dmMessage").value.trim();
  if (!msg) return;
  const student = students.find(s => s.id === dmTargetId);
  showToast(`Message sent to ${student.name}! ✉️`);
  $("dmModalOverlay").classList.remove("open");
  $("dmForm").reset();
  addNotification(`You messaged ${student.name}`);
});

/* --- PROFILE FORM & DASHBOARD --- */
function buildSkillChips() {
  const knownChips = $("knownSkillsChips");
  const learnChips = $("learnSkillsChips");
  knownChips.innerHTML = ""; learnChips.innerHTML = "";
  function makeChip(skill, container, selectedArray) {
    const chip = document.createElement("button");
    chip.type = "button"; chip.className = "chip-option"; chip.textContent = skill; chip.dataset.skill = skill;
    if (selectedArray.includes(skill)) chip.classList.add("selected");
    chip.addEventListener("click", () => {
      const idx = selectedArray.indexOf(skill);
      if (idx > -1) { selectedArray.splice(idx, 1); chip.classList.remove("selected"); }
      else { selectedArray.push(skill); chip.classList.add("selected"); }
    });
    container.appendChild(chip);
  }
  ALL_SKILLS.forEach(skill => { makeChip(skill, knownChips, selectedKnownSkills); makeChip(skill, learnChips, selectedLearnSkills); });
}

function setError(id, message) { $(id).textContent = message; }
function clearProfileErrors() { ["errName", "errEmail", "errDept", "errMethod", "errAvailability"].forEach(id => $(id).textContent = ""); }

async function handleProfileSubmit(e) {
  e.preventDefault();
  clearProfileErrors();
  const name = $("studentName").value.trim();
  const email = $("studentEmail").value.trim();
  const dept = $("studentDept").value.trim();
  const method = $("learningMethod").value;
  const availability = $("availability").value;
  let valid = true;

  if (name.length < 2) { setError("errName", "Please enter your full name."); valid = false; }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setError("errEmail", "Enter a valid email."); valid = false; }
  if (dept.length < 2) { setError("errDept", "Please enter your department."); valid = false; }
  if (!method) { setError("errMethod", "Choose a method."); valid = false; }
  if (!availability) { setError("errAvailability", "Choose availability."); valid = false; }
  if (selectedKnownSkills.length === 0) { showToast("Add at least one known skill."); valid = false; }
  if (selectedLearnSkills.length === 0) { showToast("Add at least one skill to learn."); valid = false; }
  if (!valid) return;

  const photo = uploadedPhotoBase64;
  myProfile = { id: myProfile?.id || makeId("me"), name, email, department: dept, knownSkills: [...selectedKnownSkills], learnSkills: [...selectedLearnSkills], method, availability, photo };
  localStorage.setItem("cc_myId", myProfile.id);

  const idx = students.findIndex(s => s.id === myProfile.id);
  if (idx > -1) { students[idx] = myProfile; await updateStudentInAPI(myProfile); } 
  else { students.push(myProfile); await saveNewStudentToAPI(myProfile); }

  renderProfilePreview(); renderStudents(); renderHomeStats(); renderPopularSkills();
  $("profileFormWrapper").style.display = "none"; 
  $("editProfileBtn").style.display = "block";
  $("showFormBtn").style.display = "none";
  showToast("Profile saved ✓");
}

function renderProfilePreview() {
  if (!myProfile) {
    $("dashboardName").textContent = "Guest User";
    $("dashboardDept").textContent = "No profile created yet";
    $("dashboardAvatar").textContent = "?";
    $("dashboardAvatar").style.background = "#ccc";
    $("dashKnownCount").textContent = "0";
    $("dashLearnCount").textContent = "0";
    $("dashGroupCount").textContent = "0";
    $("editProfileBtn").style.display = "none";
    $("showFormBtn").style.display = "block";
    $("deleteProfileBtn").style.display = "none";
    $("profileFormWrapper").style.display = "none"; 
    return;
  }

  $("dashboardName").textContent = myProfile.name;
  $("dashboardDept").textContent = `${myProfile.department} · ${myProfile.email}`;
  const avatar = $("dashboardAvatar");
  avatar.style.background = getAvatarColor(myProfile.name);
  if (myProfile.photo) avatar.innerHTML = `<img src="${myProfile.photo}" alt="Profile" />`;
  else avatar.textContent = getInitials(myProfile.name);

  $("dashKnownCount").textContent = myProfile.knownSkills.length;
  $("dashLearnCount").textContent = myProfile.learnSkills.length;
  const joinedCount = groups.filter(g => joinedGroupIds.includes(g.id)).length;
  $("dashGroupCount").textContent = joinedCount;

  $("editProfileBtn").style.display = "block";
  $("showFormBtn").style.display = "none";
  $("deleteProfileBtn").style.display = "block";
  $("profileFormWrapper").style.display = "none"; 
}

function loadProfileIntoForm() {
  if (!myProfile) return;
  $("studentName").value = myProfile.name;
  $("studentEmail").value = myProfile.email;
  $("studentDept").value = myProfile.department;
  $("learningMethod").value = myProfile.method;
  $("availability").value = myProfile.availability;
  selectedKnownSkills = [...myProfile.knownSkills];
  selectedLearnSkills = [...myProfile.learnSkills];
  document.querySelectorAll("#knownSkillsChips .chip-option").forEach(chip => chip.classList.toggle("selected", selectedKnownSkills.includes(chip.dataset.skill)));
  document.querySelectorAll("#learnSkillsChips .chip-option").forEach(chip => chip.classList.toggle("selected", selectedLearnSkills.includes(chip.dataset.skill)));
  if (myProfile.photo) { uploadedPhotoBase64 = myProfile.photo; $("photoPreview").innerHTML = `<img src="${myProfile.photo}" alt="Profile" />`; }
  else { uploadedPhotoBase64 = ""; $("photoPreview").textContent = "?"; }
}

function deleteProfile() {
  askConfirm("Delete your profile?", "This cannot be undone.", () => {
    students = students.filter(s => s.id !== myProfile.id);
    groups.forEach(g => { g.members = g.members.filter(m => m !== myProfile.name); });
    joinedGroupIds = []; saveJoined();
    myProfile = null;
    localStorage.removeItem("cc_myId");
    $("profileForm").reset();
    selectedKnownSkills = []; selectedLearnSkills = []; uploadedPhotoBase64 = "";
    document.querySelectorAll(".chip-option").forEach(c => c.classList.remove("selected"));
    $("photoPreview").textContent = "?";
    renderProfilePreview(); renderStudents(); renderGroups(); renderFeaturedGroups(); renderMyGroups(); renderHomeStats(); renderPopularSkills();
    showToast("Profile deleted");
  });
}

/* --- CREATE GROUP MODAL --- */
function openGroupModal() {
  if (!myProfile) { showToast("Create a profile first."); navigateTo("profile"); return; }
  $("groupModalOverlay").classList.add("open");
  $("groupCreator").value = myProfile.name;
}
function closeGroupModal() {
  $("groupModalOverlay").classList.remove("open");
  $("groupForm").reset();
  ["errGroupName", "errGroupDesc", "errGroupSkill", "errGroupCreator"].forEach(id => $(id).textContent = "");
}

async function handleGroupSubmit(e) {
  e.preventDefault();
  const name = $("groupName").value.trim();
  const desc = $("groupDesc").value.trim();
  const skill = $("groupSkill").value;
  const creator = $("groupCreator").value.trim();
  let valid = true;
  ["errGroupName", "errGroupDesc", "errGroupSkill", "errGroupCreator"].forEach(id => $(id).textContent = "");

  if (name.length < 3) { setError("errGroupName", "Name is too short."); valid = false; }
  if (desc.length < 10) { setError("errGroupDesc", "Describe the group."); valid = false; }
  if (!skill) { setError("errGroupSkill", "Choose a skill."); valid = false; }
  if (creator.length < 2) { setError("errGroupCreator", "Enter your name."); valid = false; }
  if (!valid) return;

  const newGroup = { id: makeId("g"), name, description: desc, skill, creator, members: [creator] };
  groups.unshift(newGroup);
  joinedGroupIds.push(newGroup.id);
  await saveNewGroupToAPI(newGroup); 
  saveJoined();
  renderGroups(); renderFeaturedGroups(); renderHomeStats(); renderMyGroups();
  closeGroupModal(); showToast(`Group "${name}" created 🎉`); navigateTo("groups");
}

/* --- EVENT LISTENERS & INIT --- */
$("searchStudentsInput").addEventListener("input", renderStudents);
$("filterSkillSelect").addEventListener("change", renderStudents);
$("searchGroupsInput").addEventListener("input", renderGroups);
$("profileForm").addEventListener("submit", handleProfileSubmit);
$("deleteProfileBtn").addEventListener("click", deleteProfile);
$("openGroupModalBtn").addEventListener("click", openGroupModal);
$("closeGroupModalBtn").addEventListener("click", closeGroupModal);
$("groupModalOverlay").addEventListener("click", (e) => { if (e.target === $("groupModalOverlay")) closeGroupModal(); });
$("groupForm").addEventListener("submit", handleGroupSubmit);

$("uploadPhotoBtn").addEventListener("click", () => { $("studentPhoto").click(); });
$("studentPhoto").addEventListener("change", function(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(event) {
    uploadedPhotoBase64 = event.target.result; 
    $("photoPreview").innerHTML = `<img src="${uploadedPhotoBase64}" alt="Profile" />`;
  };
  reader.readAsDataURL(file);
});

function populateSkillFilters() {
  const filter = $("filterSkillSelect");
  const groupSkill = $("groupSkill");
  ALL_SKILLS.forEach(skill => {
    const o1 = document.createElement("option"); o1.value = skill; o1.textContent = skill; filter.appendChild(o1);
    const o2 = document.createElement("option"); o2.value = skill; o2.textContent = skill; groupSkill.appendChild(o2);
  });
}

async function init() {
  await loadData();
  populateSkillFilters();
  buildSkillChips();
  loadProfileIntoForm();
  renderHomeStats(); renderPopularSkills(); renderFeaturedGroups();
  renderStudents(); renderGroups(); renderProfilePreview(); renderMyGroups();
  renderPosts();
  navigateTo("home");
}

document.addEventListener("DOMContentLoaded", () => {
  const editBtn = $("editProfileBtn");
  const showFormBtn = $("showFormBtn");
  if (editBtn) editBtn.addEventListener("click", () => { $("profileFormWrapper").style.display = "block"; editBtn.style.display = "none"; if (showFormBtn) showFormBtn.style.display = "none"; window.scrollTo({ top: 300, behavior: "smooth" }); });
  if (showFormBtn) showFormBtn.addEventListener("click", () => { $("profileFormWrapper").style.display = "block"; showFormBtn.style.display = "none"; });
  init();
});