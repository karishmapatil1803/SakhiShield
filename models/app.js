const API = "/api";


// =========================
// SHOW LOGIN
// =========================

function showLogin() {

    document
        .getElementById("loginBox")
        .classList.remove("hidden");

    document
        .getElementById("registerBox")
        .classList.add("hidden");
}


// =========================
// SHOW REGISTER
// =========================

function showRegister() {

    document
        .getElementById("registerBox")
        .classList.remove("hidden");

    document
        .getElementById("loginBox")
        .classList.add("hidden");
}


// =========================
// REGISTER
// =========================

async function register() {

    const name =
        document.getElementById("registerName").value.trim();

    const email =
        document.getElementById("registerEmail").value.trim();

    const phone =
        document.getElementById("registerPhone").value.trim();

    const password =
        document.getElementById("registerPassword").value;

    const message =
        document.getElementById("registerMessage");


    if (!name || !email || !phone || !password) {

        message.innerText =
            "Please fill all fields.";

        return;
    }


    try {

        const response = await fetch(
            `${API}/register`,
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    name,
                    email,
                    phone,
                    password
                })
            }
        );


        const data = await response.json();


        if (data.success) {

            message.innerText =
                "Registration successful!";

            setTimeout(() => {

                showLogin();

            }, 1000);

        } else {

            message.innerText =
                data.message;

        }

    } catch (error) {

        console.error(error);

        message.innerText =
            "Server connection error.";

    }
}


// =========================
// LOGIN
// =========================

async function login() {

    const email =
        document.getElementById("loginEmail").value.trim();

    const password =
        document.getElementById("loginPassword").value;

    const message =
        document.getElementById("loginMessage");


    if (!email || !password) {

        message.innerText =
            "Enter email and password.";

        return;
    }


    try {

        const response = await fetch(
            `${API}/login`,
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    email,
                    password
                })
            }
        );


        const data = await response.json();


        if (data.success) {

            localStorage.setItem(
                "token",
                data.token
            );

            localStorage.setItem(
                "user",
                JSON.stringify(data.user)
            );

            window.location.href =
                "/dashboard.html";

        } else {

            message.innerText =
                data.message;

        }

    } catch (error) {

        console.error(error);

        message.innerText =
            "Server connection error.";

    }
}


// =========================
// LOGOUT
// =========================

function logout() {

    localStorage.removeItem("token");

    localStorage.removeItem("user");

    window.location.href = "/";
}


// =========================
// AUTH CHECK
// =========================

function getToken() {

    return localStorage.getItem("token");
}


function authHeaders() {

    return {
        "Content-Type": "application/json",

        Authorization:
            `Bearer ${getToken()}`
    };
}


// =========================
// DASHBOARD LOAD
// =========================

if (
    window.location.pathname.includes(
        "dashboard.html"
    )
) {

    if (!getToken()) {

        window.location.href = "/";

    } else {

        loadProfile();
        loadContacts();
        loadIncidents();

    }
}


// =========================
// PROFILE
// =========================

async function loadProfile() {

    try {

        const response = await fetch(
            `${API}/profile`,
            {
                headers: authHeaders()
            }
        );

        const data = await response.json();

        if (data.success) {

            document.getElementById(
                "userName"
            ).innerText =
                data.user.name;

        }

    } catch (error) {

        console.log(error);

    }
}


// =========================
// ADD CONTACT
// =========================

async function addContact() {

    const name =
        document.getElementById(
            "contactName"
        ).value.trim();

    const phone =
        document.getElementById(
            "contactPhone"
        ).value.trim();

    const relation =
        document.getElementById(
            "contactRelation"
        ).value.trim();


    if (!name || !phone) {

        alert(
            "Please enter contact name and phone."
        );

        return;
    }


    try {

        const response = await fetch(
            `${API}/contacts`,
            {
                method: "POST",

                headers: authHeaders(),

                body: JSON.stringify({
                    name,
                    phone,
                    relation
                })
            }
        );


        const data =
            await response.json();


        if (data.success) {

            document.getElementById(
                "contactName"
            ).value = "";

            document.getElementById(
                "contactPhone"
            ).value = "";

            document.getElementById(
                "contactRelation"
            ).value = "";

            loadContacts();

        } else {

            alert(data.message);

        }

    } catch (error) {

        console.error(error);

        alert(
            "Unable to add contact."
        );

    }
}


// =========================
// LOAD CONTACTS
// =========================

async function loadContacts() {

    const list =
        document.getElementById(
            "contactsList"
        );


    try {

        const response = await fetch(
            `${API}/contacts`,
            {
                headers: authHeaders()
            }
        );


        const data =
            await response.json();


        if (!data.success) {

            list.innerHTML =
                "<p>Unable to load contacts.</p>";

            return;
        }


        if (data.contacts.length === 0) {

            list.innerHTML =
                "<p>No trusted contacts added yet.</p>";

            return;
        }


        list.innerHTML =
            data.contacts.map(contact => {

                return `
                    <div class="contact-item">

                        <div class="contact-info">

                            <strong>
                                ${escapeHtml(contact.name)}
                            </strong>

                            <span>
                                📞 ${escapeHtml(contact.phone)}
                            </span>

                            <small>
                                ${escapeHtml(contact.relation || "")}
                            </small>

                        </div>

                        <button
                            class="delete-btn"
                            onclick="deleteContact('${contact._id}')"
                        >
                            Delete
                        </button>

                    </div>
                `;

            }).join("");


    } catch (error) {

        console.error(error);

        list.innerHTML =
            "<p>Server connection error.</p>";

    }
}


// =========================
// DELETE CONTACT
// =========================

async function deleteContact(id) {

    if (!confirm("Delete this contact?")) {
        return;
    }


    try {

        const response = await fetch(
            `${API}/contacts/${id}`,
            {
                method: "DELETE",

                headers: authHeaders()
            }
        );


        const data =
            await response.json();


        if (data.success) {

            loadContacts();

        } else {

            alert(data.message);

        }

    } catch (error) {

        console.error(error);

    }
}


// =========================
// GET LOCATION
// =========================

function getLocation() {

    const result =
        document.getElementById(
            "locationResult"
        );


    if (!navigator.geolocation) {

        result.innerText =
            "Geolocation is not supported.";

        return;
    }


    result.innerText =
        "Detecting location...";


    navigator.geolocation.getCurrentPosition(

        (position) => {

            const latitude =
                position.coords.latitude;

            const longitude =
                position.coords.longitude;


            localStorage.setItem(
                "latitude",
                latitude
            );

            localStorage.setItem(
                "longitude",
                longitude
            );


            result.innerHTML = `
                <strong>Location detected ✅</strong>
                <br><br>
                Latitude: ${latitude}
                <br>
                Longitude: ${longitude}
                <br><br>

                <a
                    href="https://www.google.com/maps?q=${latitude},${longitude}"
                    target="_blank"
                >
                    Open in Google Maps
                </a>
            `;

        },

        (error) => {

            console.log(error);

            result.innerText =
                "Unable to access location. Please allow location permission.";

        },

        {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 0
        }
    );
}


// =========================
// SOS
// =========================

let sosTimer;


function startSOS() {

    const countdown =
        document.getElementById(
            "countdown"
        );

    const message =
        document.getElementById(
            "sosMessage"
        );


    let seconds = 5;


    countdown.innerText =
        seconds;


    message.innerText =
        "SOS will activate...";


    clearInterval(sosTimer);


    sosTimer = setInterval(() => {

        seconds--;

        countdown.innerText =
            seconds;


        if (seconds <= 0) {

            clearInterval(sosTimer);

            activateSOS();

        }

    }, 1000);
}


// =========================
// ACTIVATE SOS
// =========================

async function activateSOS() {

    const message =
        document.getElementById(
            "sosMessage"
        );


    message.innerText =
        "🚨 SOS ACTIVATED!";


    let latitude =
        localStorage.getItem(
            "latitude"
        );

    let longitude =
        localStorage.getItem(
            "longitude"
        );


    if (!latitude || !longitude) {

        try {

            const position =
                await getCurrentPositionPromise();

            latitude =
                position.coords.latitude;

            longitude =
                position.coords.longitude;

        } catch (error) {

            console.log(
                "Location unavailable"
            );

        }
    }


    let location = "";

    if (latitude && longitude) {

        location =
            `https://www.google.com/maps?q=${latitude},${longitude}`;

    }


    try {

        const response = await fetch(
            `${API}/incidents`,
            {
                method: "POST",

                headers: authHeaders(),

                body: JSON.stringify({
                    latitude,
                    longitude,
                    location
                })
            }
        );


        const data =
            await response.json();


        if (data.success) {

            message.innerText =
                "🚨 SOS SENT SUCCESSFULLY!";

            loadIncidents();

        } else {

            message.innerText =
                data.message;

        }

    } catch (error) {

        console.error(error);

        message.innerText =
            "SOS server error.";

    }
}


// =========================
// GEOLOCATION PROMISE
// =========================

function getCurrentPositionPromise() {

    return new Promise(
        (resolve, reject) => {

            navigator.geolocation.getCurrentPosition(
                resolve,
                reject,
                {
                    enableHighAccuracy: true,
                    timeout: 10000
                }
            );

        }
    );
}


// =========================
// INCIDENTS
// =========================

async function loadIncidents() {

    const list =
        document.getElementById(
            "incidentsList"
        );


    if (!list) return;


    try {

        const response = await fetch(
            `${API}/incidents`,
            {
                headers: authHeaders()
            }
        );


        const data =
            await response.json();


        if (!data.success) {

            list.innerHTML =
                "<p>Unable to load incidents.</p>";

            return;
        }


        if (data.incidents.length === 0) {

            list.innerHTML =
                "<p>No incidents recorded.</p>";

            return;
        }


        list.innerHTML =
            data.incidents.map(incident => {

                const date =
                    new Date(
                        incident.createdAt
                    ).toLocaleString();


                return `
                    <div class="incident-item">

                        <strong>
                            🚨 ${incident.type}
                        </strong>

                        <p>
                            Status:
                            ${incident.status}
                        </p>

                        <p>
                            Date:
                            ${date}
                        </p>

                        ${
                            incident.latitude
                                ? `
                                <p>
                                    📍
                                    ${incident.latitude},
                                    ${incident.longitude}
                                </p>
                                `
                                : ""
                        }

                        ${
                            incident.location
                                ? `
                                <p>
                                    <a
                                        href="${incident.location}"
                                        target="_blank"
                                    >
                                        View Location
                                    </a>
                                </p>
                                `
                                : ""
                        }

                        ${
                            incident.status === "Active"
                                ? `
                                <button
                                    class="close-btn"
                                    onclick="closeIncident('${incident._id}')"
                                >
                                    Mark Resolved
                                </button>
                                `
                                : ""
                        }

                    </div>
                `;

            }).join("");


    } catch (error) {

        console.error(error);

        list.innerHTML =
            "<p>Server connection error.</p>";

    }
}


// =========================
// CLOSE INCIDENT
// =========================

async function closeIncident(id) {

    try {

        const response = await fetch(
            `${API}/incidents/${id}/close`,
            {
                method: "PUT",

                headers: authHeaders()
            }
        );


        const data =
            await response.json();


        if (data.success) {

            loadIncidents();

        } else {

            alert(data.message);

        }

    } catch (error) {

        console.error(error);

    }
}


// =========================
// SOCKET.IO
// =========================

if (
    typeof io !== "undefined"
) {

    const socket = io();


    socket.on(
        "connect",
        () => {

            console.log(
                "Socket connected"
            );

        }
    );


    socket.on(
        "live-location",
        (data) => {

            console.log(
                "Live location:",
                data
            );

        }
    );


    socket.on(
        "sos-alert",
        (data) => {

            console.log(
                "SOS Alert:",
                data
            );

        }
    );
}


// =========================
// SECURITY HELPER
// =========================

function escapeHtml(text) {

    const div =
        document.createElement(
            "div"
        );

    div.textContent =
        text;

    return div.innerHTML;
}