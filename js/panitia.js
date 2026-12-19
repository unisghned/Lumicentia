const divisions = [
  {
    name: "Acara",
    code: "AC",
    focus: "Rangkaian kegiatan & panggung",
    head: "Josefa Maria Davina",
    members: [
      "Maria Christina Putri", "Ray Emmanuel Mulia", "Glynn Melvin Darmawan",
      "Fransiskus Karel Satria Tristano", "Keytha Eleanor Jingga", "Callysta Zephania Jocelyn",
      "Raymond Jonathan", "Michael Wijaya Tjhang", "Bethania Stefanie"
    ]
  },
  {
    name: "LO Talent",
    code: "LO",
    focus: "Pendamping talent & performer",
    head: "Desmond Edmundo",
    members: [
      "Jelita Theresia Simanjuntak", "Sherryl Aurelia Chendra", "Stefanfie Jeniffer Poernomo",
      "Irene Christy", "Michelle Valeria Halim", "Davin Richie Anrio",
      "Jonathan Christopher Chandra", "Febrian Gavriel Tanu", "Chelsea Ransquella Faustine Nadapdap"
    ]
  },
  {
    name: "Multimedia",
    code: "MM",
    focus: "Visual, media & dokumentasi digital",
    head: "Kleon Alfeus Efendi",
    members: [
      "Marvell Lee", "Reinhart Matthew Liem", "Christoff Marvell Renato", "Keenan Blaire Lim",
      "Glen Alvano", "Richie Pratama", "Vincent Wong", "Matthew Cornelius Urip",
      "Joseph Guardiola Wara", "Aryanto Amos Tristan Posumah", "Raphael Jaeson Ongkosari"
    ]
  },
  {
    name: "Artistik",
    code: "AR",
    focus: "Dekorasi & suasana acara",
    head: "Caroline Kezia Budijanto",
    members: [
      "Elena Putri Christ Kalla", "Regina Almadea Crystie Ginting", "Caroline Carla",
      "Gwen Rachael Sunariya", "Sharleen Valencia Christalina", "Mikaela Dewi Sumitro",
      "Kimmy Glennia", "Gregorius Kenzo Evannanta", "Ayleen Gracia Andrean",
      "Vivienne Lucitta Yaputra", "Michael Liemitra", "Elbert Danielle Ng",
      "Ignatius Davin", "Verline Audrey", "Bryan Nathaniel Ngui"
    ]
  },
  {
    name: "Keamanan",
    code: "KM",
    focus: "Keamanan & ketertiban pengunjung",
    head: "Aldi Pangestu",
    members: [
      "Mochammad Zaki Chandra", "Ed Agung Wikanta", "Kevin Andrian", "Fredick Delsen",
      "Steven Zhu", "Bernadetha Louisa Hernawan", "Justin Manuel", "Reyvan Dafin Efendi",
      "Bryan Alexander", "Gabrielle Vallerine Mercy Andrean", "Henry Sebastian Winarto",
      "Steve Gerald Nathanael", "Christopher Julian Nadeak"
    ]
  },
  {
    name: "Medis",
    code: "MD",
    focus: "Kesiapan dan bantuan kesehatan",
    head: "Daviena Caitlin Kurnia",
    members: [
      "Victoria Angelina Jansen", "Abygail Charlotte Wirawan", "Darren Lemuel Kenzie",
      "Gavin Alexander Linardi", "Calvin Aurelio Santosa"
    ]
  },
  {
    name: "Publikasi",
    code: "PB",
    focus: "Informasi & komunikasi acara",
    head: "Jeanna Mayoree Setiadi",
    members: [
      "Jessica Felicia Gunawan", "Callista Aurelia Gunawan", "Indah Falencia Sihombing",
      "Priska Civica", "Vanessa Michelle Agatha", "Cheryl Caroline Gabriela",
      "Queensa Luvena", "Natasha Anabelle Quinn Budi Susanto", "Devallia Kheisya Sudarna",
      "Caroline Angie Wijaya", "Vionna Cynthia"
    ]
  },
  {
    name: "Dokumentasi",
    code: "DK",
    focus: "Foto & rekaman momen",
    head: "Luvena Eve Aileen",
    members: [
      "Kenneth Abrams Tanubudi", "Grandy Marvel", "Kanda Zulyarshy Bezzy",
      "Henry Christian Natanael", "Andreas Terence Wijaya", "Ribka Angelina Leman"
    ]
  },
  {
    name: "Partnership",
    code: "PT",
    focus: "Relasi & kolaborasi",
    head: "Francine Vanette Talar",
    members: [
      "Yeremia Ferrel Armali", "Aaronn Alexander Lais", "Adriel Jordan Ariyanto",
      "Josephine Abigail", "Regina Natania Sanjaya", "Vallerie Angelica",
      "Kornelius Yoram Sanbudi", "Aldrick Hayden Jonathan"
    ]
  },
  {
    name: "Logistik & Konsumsi",
    code: "LK",
    focus: "Perlengkapan & konsumsi",
    head: "Rachel Anabella Widiyanto",
    members: [
      "Kenji Wijaya", "Eilene Natania Salim", "Michael Aaron Christopher",
      "Melkiyor Betha Nobis", "Euangelion Christopher Salim", "Christian Ong",
      "Filbert", "Sebastian Bimantara Yudhatama", "Maynard Theophillus Hen Hui",
      "Kevin Alan Hazel", "Clio Sinclaire"
    ]
  },
  {
    name: "Sekretaris",
    code: "SK",
    focus: "Administrasi & pencatatan",
    head: "Tantiana Anjanhi",
    members: ["Kaiya Abigail", "Angeline Lawiarsa"]
  },
  {
    name: "Bendahara",
    code: "BN",
    focus: "Administrasi keuangan",
    head: "Caroline Novilia Kushadi",
    members: [
      "Kevin Cornelius Kiantono", "Helena Farren", "Jonathan Christian", "Gabriella Angelin"
    ]
  }
];

const committeeGrid = document.getElementById("committee-grid");
const divisionDialog = document.getElementById("division-dialog");
const divisionDialogKicker = document.getElementById("division-dialog-kicker");
const divisionDialogTitle = document.getElementById("division-dialog-title");
const divisionDialogFocus = document.getElementById("division-dialog-focus");
const divisionHeadCard = document.getElementById("division-head-card");
const divisionMembersTitle = document.getElementById("division-members-title");
const divisionMembers = document.getElementById("division-members");
const portraitAssets = [
  "Untitled193_20260928130153.png",
  "Untitled193_20260928130158.png",
  "Untitled193_20260928131101.png",
  "Untitled194_20260928130126.png",
  "Untitled194_20260928130132.png",
  "Untitled194_20261018211643.png",
  "Untitled194_20261018213253.png"
].map((filename) => `Internal%20Assets/mascots/${filename}`);

function createTextElement(tagName, className, text) {
  const element = document.createElement(tagName);
  element.className = className;
  element.textContent = text;
  return element;
}

function createPersonCard(name, role, imageIndex, isHead = false) {
  const card = document.createElement("article");
  card.className = isHead ? "person-card person-card-head" : "person-card";

  const portrait = document.createElement("div");
  portrait.className = "person-portrait";
  const image = document.createElement("img");
  image.src = portraitAssets[imageIndex % portraitAssets.length];
  image.alt = "";
  image.loading = "lazy";
  image.decoding = "async";
  portrait.append(image);

  const details = document.createElement("div");
  details.className = "person-card-details";
  details.append(
    createTextElement("h4", "person-name", name),
    createTextElement("span", "person-role", role)
  );
  card.append(portrait, details);
  return card;
}

function openDivisionRoster(division, index) {
  divisionDialogKicker.textContent = `PANITIA LUMICENTIA · DIVISI ${String(index + 1).padStart(2, "0")}`;
  divisionDialogTitle.textContent = division.name;
  divisionDialogFocus.textContent = division.focus;
  divisionHeadCard.replaceChildren(createPersonCard(division.head, `Head · ${division.name}`, index * 2, true));
  divisionMembersTitle.textContent = `Anggota · ${division.members.length}`;
  divisionMembers.replaceChildren(...division.members.map((name, memberIndex) =>
    createPersonCard(name, `${division.name} · Anggota ${String(memberIndex + 1).padStart(2, "0")}`, index + memberIndex + 1)
  ));
  divisionMembers.setAttribute("aria-label", `Anggota divisi ${division.name}`);
  divisionDialog.showModal();
}

function createDivisionCard(division, index) {
  const card = document.createElement("button");
  card.type = "button";
  card.className = "division-card glass-card";
  card.setAttribute("aria-haspopup", "dialog");
  card.setAttribute("aria-controls", "division-dialog");

  const cover = document.createElement("div");
  cover.className = "division-cover";
  const top = document.createElement("div");
  top.className = "division-cover-top";
  top.append(
    createTextElement("span", "division-number", `PANITIA LUMICENTIA · DIVISI ${String(index + 1).padStart(2, "0")}`),
    createTextElement("span", "division-seal", "✳")
  );

  const main = document.createElement("div");
  main.className = "division-cover-main";
  const titleGroup = document.createElement("div");
  main.append(createTextElement("span", "committee-initial", division.code), titleGroup);
  titleGroup.append(
    createTextElement("h2", "", division.name),
    createTextElement("p", "", division.focus)
  );

  const bottom = document.createElement("div");
  bottom.className = "division-cover-bottom";
  bottom.append(
    createTextElement("span", "", `${division.members.length + 1} orang · head & anggota`),
    createTextElement("span", "division-open-label", "Lihat kartu →")
  );
  cover.append(top, main, bottom);
  card.append(cover);
  card.addEventListener("click", () => openDivisionRoster(division, index));
  return card;
}

document.getElementById("close-division-dialog")?.addEventListener("click", () => {
  divisionDialog.close();
});
divisionDialog?.addEventListener("cancel", (event) => {
  event.preventDefault();
  divisionDialog.close();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && divisionDialog?.open) {
    divisionDialog.close();
  }
});
divisionDialog?.addEventListener("click", (event) => {
  if (event.target === divisionDialog) divisionDialog.close();
});

if (committeeGrid && divisionDialog) {
  divisions.forEach((division, index) => {
    committeeGrid.append(createDivisionCard(division, index));
  });
}
