// Inject spinner animation
const style = document.createElement('style');
style.innerHTML = `@keyframes spin { to { transform: rotate(360deg); } }`;
document.head.appendChild(style);

/* ============================================================
   CampusConnect — script.js (Connected to Backend)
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
let bestMatchOnly = false;

function $(id) { return document.getElementById(id); }
function makeId(prefix) { return prefix + "_" + Date.now() + Math.floor(Math.random() * 1000); }
function getInitials(name) { return name.split(" ").filter(Boolean).map(w => w[0].toUpperCase()).join("").slice(0, 2); }
function getAvatarColor(name) { return AVATAR_COLORS[name.length % AVATAR_COLORS.length]; }

let toastTimeout;
function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove("show"), 2600);
}

/* --- API FUNCTIONS --- */
async function loadData() {
  try {
    const sRes = await fetch(`${API_URL}/students`);
    const gRes = await fetch(`${API_URL}/groups`);
    students = await sRes.json();
    groups = await gRes.json();
    
    const savedId = localStorage.getItem("cc_myId");
    myProfile = students.find(s => s.id === savedId) || null;
    joinedGroupIds = JSON.parse(localStorage.getItem("cc_joined")) || [];
  } catch (err) {
    console.error("Failed to load from API:", err);
  }
}

    // Hide the loading screen once data is loaded
    const overlay = document.getElementById("loadingOverlay");
    if (overlay) {
      overlay.style.opacity = "0";
      setTimeout(() => overlay.style.display = "none", 400); // Wait for fade out
    }

async function saveNewStudentToAPI(student) {
  await fetch(`${API_URL}/students`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(student)
  });
}

async function saveNewGroupToAPI(group) {
  await fetch(`${API_URL}/groups`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(group)
  });
}

function saveJoined() { localStorage.setItem("cc_joined", JSON.stringify(joinedGroupIds)); }

async function updateStudentInAPI(student) {
  await fetch(`${API_URL}/students/${student.id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(student)
  });
}

/* --- CONFIRM DIALOG --- */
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

/* --- MATCH SCORE --- */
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

/* --- NAVIGATION --- */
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

/* --- RENDERING --- */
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
    <button class="skill-chip" data-skill="${skill}">
      <span>${SKILL_META[skill].emoji}</span> ${skill}
      <span style="color:var(--muted);font-size:12px;">${count}</span>
    </button>
  `).join("");

  container.querySelectorAll(".skill-chip").forEach(chip => {
    chip.addEventListener("click", () => {
      $("filterSkillSelect").value = chip.dataset.skill;
      renderStudents();
      navigateTo("discover");
    });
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
      ${showBadge ? `<span class="match-badge">${percent}% match</span>` : ""}
      ${isMe ? `<span class="match-badge" style="background:linear-gradient(135deg,#0ca678,#37b24d)">You</span>` : ""}
      <div class="student-top">
        <div class="avatar" style="background:${getAvatarColor(student.name)}">${getInitials(student.name)}</div>
        <div><h3>${student.name}</h3><small>${student.department}</small></div>
      </div>
      <div class="card-row"><span class="card-label">Knows</span><div class="tag-group">${knownTags || '<span class="muted">—</span>'}</div></div>
      <div class="card-row"><span class="card-label">Wants to learn</span><div class="tag-group">${learnTags || '<span class="muted">—</span>'}</div></div>
      <div class="tag-group">
        <span class="tag tag-meta">📍 ${student.method}</span>
        <span class="tag tag-meta">🕒 ${student.availability}</span>
      </div>
    </article>
  `;
}

function renderStudents() {
  const query = $("searchStudentsInput").value.trim().toLowerCase();
  const filter = $("filterSkillSelect").value;
  $("matchToggleWrap").style.display = myProfile ? "flex" : "none";

  let filtered = students.filter(student => {
    const haystack = [student.name, student.department, ...student.knownSkills, ...student.learnSkills].join(" ").toLowerCase();
    const matchesQuery = !query || haystack.includes(query);
    const matchesFilter = !filter || student.knownSkills.includes(filter) || student.learnSkills.includes(filter);
    return matchesQuery && matchesFilter;
  });

  if (bestMatchOnly && myProfile) {
    filtered = filtered.filter(s => s.id !== myProfile.id).sort((a, b) => computeMatchScore(b) - computeMatchScore(a));
  }

  const grid = $("studentsGrid");
  const empty = $("studentsEmpty");
  grid.innerHTML = filtered.map(buildStudentCardHTML).join("");
  $("studentsCount").textContent = `${filtered.length} student${filtered.length === 1 ? "" : "s"} found`;
  empty.style.display = filtered.length === 0 ? "block" : "none";
  
  if (filtered.length === 0) {
    empty.innerHTML = myProfile 
      ? `<p style="margin-bottom:16px;">No students match your search.</p><button class="btn btn-outline" onclick="document.getElementById('searchStudentsInput').value='';document.getElementById('filterSkillSelect').value='';renderStudents();">Clear filters</button>`
      : `<p style="margin-bottom:16px;">Create a profile first so we can match you.</p><button class="btn btn-primary" onclick="document.querySelector('[data-nav=profile]').click()">Create Profile</button>`;
  }
}

$("bestMatchToggle").addEventListener("change", (e) => { bestMatchOnly = e.target.checked; renderStudents(); });

function buildGroupCardHTML(group) {
  const membersHTML = group.members.slice(0, 4).map(name => `<div class="avatar" style="background:${getAvatarColor(name)}">${getInitials(name)}</div>`).join("");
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
        ${isCreator ? `<button class="btn btn-delete btn-sm group-delete-btn" data-group-id="${group.id}">Delete</button>` : ""}
      </div>
    </article>
  `;
}

function attachGroupCardEvents(container) {
  container.querySelectorAll(".group-join-btn").forEach(btn => btn.addEventListener("click", () => toggleJoinGroup(btn.dataset.groupId)));
  container.querySelectorAll(".group-delete-btn").forEach(btn => btn.addEventListener("click", () => confirmDeleteGroup(btn.dataset.groupId)));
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
  }
  saveJoined(); renderGroups(); renderFeaturedGroups(); renderMyGroups();
}

function confirmDeleteGroup(groupId) {
  const group = groups.find(g => g.id === groupId);
  if (!group) return;
  askConfirm("Delete this group?", `"${group.name}" will be removed permanently.`, () => {
    groups = groups.filter(g => g.id !== groupId);
    joinedGroupIds = joinedGroupIds.filter(id => id !== groupId);
    saveJoined(); renderGroups(); renderFeaturedGroups(); renderMyGroups(); renderHomeStats();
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

/* --- PROFILE FORM --- */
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

  myProfile = { id: myProfile?.id || makeId("me"), name, email, department: dept, knownSkills: [...selectedKnownSkills], learnSkills: [...selectedLearnSkills], method, availability };
  localStorage.setItem("cc_myId", myProfile.id);

    const idx = students.findIndex(s => s.id === myProfile.id);
  if (idx > -1) {
    // Profile already exists, update it!
    students[idx] = myProfile; 
    await updateStudentInAPI(myProfile); 
  } else {
    // Brand new profile, create it!
    students.push(myProfile);
    await saveNewStudentToAPI(myProfile); 
  }

  renderProfilePreview(); renderStudents(); renderHomeStats(); renderPopularSkills();
  $("deleteProfileBtn").style.display = "block";
  $("profileSavedNote").textContent = "✓ Profile saved successfully!";
  showToast("Profile saved ✓");
  setTimeout(() => { $("profileSavedNote").textContent = ""; }, 3000);
}

function renderProfilePreview() {
  const container = $("profilePreview");
  if (!myProfile) {
    container.innerHTML = `<p class="muted">No profile saved yet.</p>`;
    $("deleteProfileBtn").style.display = "none";
    return;
  }
  container.innerHTML = `
    <div class="student-top" style="margin-bottom:18px;">
      <div class="avatar" style="background:${getAvatarColor(myProfile.name)}">${getInitials(myProfile.name)}</div>
      <div><h3>${myProfile.name}</h3><small>${myProfile.department} · ${myProfile.email}</small></div>
    </div>
    <div class="card-row" style="margin-bottom:12px;"><span class="card-label">Knows</span><div class="tag-group">${myProfile.knownSkills.map(s => `<span class="tag tag-know">${s}</span>`).join("")}</div></div>
    <div class="card-row" style="margin-bottom:12px;"><span class="card-label">Wants to learn</span><div class="tag-group">${myProfile.learnSkills.map(s => `<span class="tag tag-learn">${s}</span>`).join("")}</div></div>
    <div class="tag-group"><span class="tag tag-meta">📍 ${myProfile.method}</span><span class="tag tag-meta">🕒 ${myProfile.availability}</span></div>
  `;
  $("deleteProfileBtn").style.display = "block";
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
}

function deleteProfile() {
  askConfirm("Delete your profile?", "This cannot be undone.", () => {
    students = students.filter(s => s.id !== myProfile.id);
    groups.forEach(g => { g.members = g.members.filter(m => m !== myProfile.name); });
    joinedGroupIds = []; saveJoined();
    myProfile = null;
    localStorage.removeItem("cc_myId");
    $("profileForm").reset();
    selectedKnownSkills = []; selectedLearnSkills = [];
    document.querySelectorAll(".chip-option").forEach(c => c.classList.remove("selected"));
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
  
  await saveNewGroupToAPI(newGroup); // Send to database!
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

function populateSkillFilters() {
  const filter = $("filterSkillSelect");
  const groupSkill = $("groupSkill");
  ALL_SKILLS.forEach(skill => {
    const o1 = document.createElement("option"); o1.value = skill; o1.textContent = skill; filter.appendChild(o1);
    const o2 = document.createElement("option"); o2.value = skill; o2.textContent = skill; groupSkill.appendChild(o2);
  });
}

async function init() {
  await loadData(); // Wait for the database before drawing the page!
  populateSkillFilters();
  buildSkillChips();
  loadProfileIntoForm();
  renderHomeStats(); renderPopularSkills(); renderFeaturedGroups();
  renderStudents(); renderGroups(); renderProfilePreview(); renderMyGroups();
  navigateTo("home");
}

document.addEventListener("DOMContentLoaded", init);