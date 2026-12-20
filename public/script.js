
const jobList = document.getElementById("jobList");
const jobCount = document.getElementById("jobCount");

// Create HTML elements safely
function createElement(tag, text, className) {

    const element = document.createElement(tag);

    element.textContent = text;

    if (className) {
        element.className = className;
    }

    return element;
}

// Display job listings
function displayJobs(jobs) {

    jobList.replaceChildren();

    jobCount.textContent =
        jobs.length + " job(s) found";

    if (jobs.length === 0) {
        jobList.appendChild(
            createElement("p", "No jobs found.")
        );
        return;
    }

    jobs.forEach(function (job) {

        const card = document.createElement("div");

        card.className = "job-card";

        card.appendChild(
            createElement("span", job.type, "job-type")
        );

        card.appendChild(
            createElement("h3", job.title)
        );

        card.appendChild(
            createElement("p", job.company)
        );

        card.appendChild(
            createElement("p", job.location)
        );

        card.appendChild(
            createElement("p", job.salary, "salary")
        );

        const applyButton = createElement(
            "button",
            "Apply Now",
            "apply-btn"
        );

        applyButton.addEventListener("click", function () {
            alert("Please log in to apply for " + job.title);
        });

        card.appendChild(applyButton);
        jobList.appendChild(card);
    });
}

// Retrieve jobs from MySQL through REST API
async function loadJobs(keyword = "") {

    jobCount.textContent = "Loading jobs...";
    jobList.replaceChildren();

    try {

        const response = await fetch(
            "/api/jobs?search=" +
            encodeURIComponent(keyword)
        );

        if (!response.ok) {
            throw new Error("Failed to retrieve jobs");
        }

        const jobs = await response.json();

        displayJobs(jobs);

    } catch (error) {

        jobCount.textContent = "Unable to load jobs.";

        jobList.appendChild(
            createElement("p", "Please try again later.")
        );
    }
}

// Search functionality
document.getElementById("searchForm")
    .addEventListener("submit", async function (event) {

        event.preventDefault();

        const keyword = document
            .getElementById("searchInput")
            .value.trim();

        await loadJobs(keyword);

        document.getElementById("jobs").scrollIntoView();
    });


// Check authentication status
async function checkSession() {

    const loginButton = document.getElementById('loginBtn');

    try {

        const response = await fetch('/api/auth/me');

        if (!response.ok) {
            throw new Error('Not logged in');
        }

        const user = await response.json();

        const welcome = document.createElement('span');

        welcome.textContent = 'Hi, ' + user.full_name + ' ';

        loginButton.before(welcome);

        const dashboardLink = document.createElement('a');

        dashboardLink.href = '/dashboard.html';

        dashboardLink.textContent = 'Dashboard';

        welcome.before(dashboardLink);
        welcome.style.margin = '0 12px';

        loginButton.textContent = 'Logout';

        loginButton.onclick = async function () {

            try {

                const result = await fetch('/api/auth/logout', {
                    method: 'POST',

                    headers: {
                        'Content-Type': 'application/json',
                        'X-GetJOBS-Request': '1'
                    },

                    body: JSON.stringify({})
                });

                if (!result.ok) {
                    throw new Error('Logout failed');
                }

                window.location.reload();

            } catch (error) {
                alert('Unable to log out.');
            }
        };

    } catch (error) {

        loginButton.textContent = 'Login';

        loginButton.onclick = function () {
            window.location.href = '/login.html';
        };
    }
}

checkSession();


// Retrieve all jobs when the website loads
loadJobs();
