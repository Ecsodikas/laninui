let db;
const request = indexedDB.open("obituaryDB", 1);

request.onupgradeneeded = function (event) {
    db = event.target.result;
    db.createObjectStore("obituaries", { keyPath: "id", autoIncrement: true });
};

request.onsuccess = function (event) {
    db = event.target.result;

    const form = document.getElementById("obituary-form");
    const filter = document.getElementById("filter");

    if (form) setupForm();
    if (filter) setupFilter();
};

function setupForm() {
    const params = new URLSearchParams(window.location.search);
    const editId = params.get("id");
    let existingPhoto = null; // ⬅️ We'll store the old image here

    if (editId) {
        // Load existing data into form
        const tx = db.transaction(["obituaries"], "readonly");
        const store = tx.objectStore("obituaries");
        const request = store.get(Number(editId));

        request.onsuccess = function () {
            const data = request.result;
            if (!data) return;

            existingPhoto = data.photo; // ⬅️ Store the old image

            document.getElementById("name").value = data.name;
            document.getElementById("dob").value = data.dob;
            document.getElementById("dod").value = data.dod;
            document.getElementById("location").value = data.location;
            document.getElementById("notes").value = data.notes;

            if (existingPhoto) {
                const photoPreview = document.createElement("img");
                photoPreview.src = existingPhoto;
                photoPreview.width = 100;
                document.getElementById("photo").insertAdjacentElement("afterend", photoPreview);
            }
        };
    }

    document.getElementById("obituary-form").addEventListener("submit", function (e) {
        e.preventDefault();

        const photoInput = document.getElementById("photo");
        const reader = new FileReader();

        reader.onload = function () {
            const entry = {
                name: document.getElementById("name").value,
                dob: document.getElementById("dob").value,
                dod: document.getElementById("dod").value,
                location: document.getElementById("location").value,
                notes: document.getElementById("notes").value,
                photo: reader.result || existingPhoto // ✅ Use reader result or fallback
            };

            const tx = db.transaction(["obituaries"], "readwrite");
            const store = tx.objectStore("obituaries");

            if (editId) {
                entry.id = Number(editId);
                store.put(entry);
            } else {
                store.add(entry);
            }

            tx.oncomplete = () => window.location.href = "index.html";
        };

        if (photoInput.files[0]) {
            reader.readAsDataURL(photoInput.files[0]);
        } else {
            // No new image, so just "fake" the FileReader result and trigger onload
            reader.result = existingPhoto;
            reader.onload();
        }
    });
}

function setupFilter() {
    displayObituaries();

    const filterInput = document.getElementById("filter");
    const dobStartInput = document.getElementById("dob-start");
    const dobEndInput = document.getElementById("dob-end");
    const dodStartInput = document.getElementById("dod-start");
    const dodEndInput = document.getElementById("dod-end");

    function applyFilters() {
        displayObituaries({
            text: filterInput.value,
            dobStart: dobStartInput.value,
            dobEnd: dobEndInput.value,
            dodStart: dodStartInput.value,
            dodEnd: dodEndInput.value
        });
    }

    filterInput.addEventListener("input", applyFilters);
    dobStartInput.addEventListener("change", applyFilters);
    dobEndInput.addEventListener("change", applyFilters);
    dodStartInput.addEventListener("change", applyFilters);
    dodEndInput.addEventListener("change", applyFilters);

    document.getElementById("random-order").addEventListener("click", () => {
        const filters = {
            text: filterInput.value,
            dobStart: dobStartInput.value,
            dobEnd: dobEndInput.value,
            dodStart: dodStartInput.value,
            dodEnd: dodEndInput.value,
            random: true
        };
        displayObituaries(filters);
    });
}

function displayObituaries(filters = {}) {
    const list = document.getElementById("obituary-list");
    if (!list) return;
    list.innerHTML = "";

    const {
        text = "",
        dobStart = "",
        dobEnd = "",
        dodStart = "",
        dodEnd = "",
        random = false,
    } = filters;

    const entries = [];

    const transaction = db.transaction(["obituaries"], "readonly");
    const store = transaction.objectStore("obituaries");

    store.openCursor().onsuccess = function (event) {
        const cursor = event.target.result;
        if (cursor) {
            const entry = cursor.value;

            // Text filter (name)
            const textMatch = entry.name.toLowerCase().includes(text.toLowerCase());

            // Parse dates from entry and filters
            const dobDate = entry.dob ? new Date(entry.dob) : null;
            const dodDate = entry.dod ? new Date(entry.dod) : null;

            const dobStartDate = dobStart ? new Date(dobStart) : null;
            const dobEndDate = dobEnd ? new Date(dobEnd) : null;
            const dodStartDate = dodStart ? new Date(dodStart) : null;
            const dodEndDate = dodEnd ? new Date(dodEnd) : null;

            // Check dob range
            let dobMatch = true;
            if (dobStartDate && dobDate && dobDate < dobStartDate) dobMatch = false;
            if (dobEndDate && dobDate && dobDate > dobEndDate) dobMatch = false;

            // Check dod range
            let dodMatch = true;
            if (dodStartDate && dodDate && dodDate < dodStartDate) dodMatch = false;
            if (dodEndDate && dodDate && dodDate > dodEndDate) dodMatch = false;

            if (textMatch && dobMatch && dodMatch) {
                entries.push(entry);
            }

            cursor.continue();
        } else {
            if (random) {
                entries.sort(() => Math.random() - 0.5);
            }

            entries.forEach(entry => {
                const div = document.createElement("div");
                div.classList.add("obituary");

                div.innerHTML = `
          ${entry.photo ? `<img src="${entry.photo}" class="thumb" data-full="${entry.photo}" />` : ""}
          <h3>${entry.name}</h3>
          <p><strong>Geboren:</strong> ${entry.dob}</p>
          <p><strong>Verstorben:</strong> ${entry.dod}</p>
          ${entry.location ? `<p><strong>Ort:</strong> ${entry.location}</p>` : ""}
          ${entry.notes ? `<p><em>${entry.notes}</em></p>` : ""}
          <div class="obituary-actions">
            <button data-id="${entry.id}" class="edit-btn">Bearbeiten</button>
            <button data-id="${entry.id}" class="delete-btn">Löschen</button>
          </div>
        `;
                list.appendChild(div);
            });

            // Reattach listeners for edit, delete, and image modal (same as your existing code)
            setTimeout(() => {
                document.querySelectorAll(".delete-btn").forEach(btn => {
                    btn.addEventListener("click", () => {
                        const id = Number(btn.dataset.id);
                        const confirmed = window.confirm("Bist du sicher, dass du diese Todesanzeige löschen möchtest?");
                        if (!confirmed) return;

                        const tx = db.transaction(["obituaries"], "readwrite");
                        const store = tx.objectStore("obituaries");
                        store.delete(id);
                        tx.oncomplete = () => displayObituaries(filters);
                    });
                });

                document.querySelectorAll(".edit-btn").forEach(btn => {
                    btn.addEventListener("click", () => {
                        const id = btn.dataset.id;
                        window.location.href = `add.html?id=${id}`;
                    });
                });

                document.querySelectorAll(".thumb").forEach(img => {
                    img.addEventListener("click", () => {
                        const modal = document.getElementById("image-modal");
                        const modalImg = document.getElementById("modal-img");
                        modal.style.display = "block";
                        modalImg.src = img.dataset.full;
                    });
                });

                document.querySelector(".close").addEventListener("click", () => {
                    document.getElementById("image-modal").style.display = "none";
                });

                window.addEventListener("click", function (e) {
                    const modal = document.getElementById("image-modal");
                    if (e.target === modal) {
                        modal.style.display = "none";
                    }
                });

            }, 0);
        }
    };
}
