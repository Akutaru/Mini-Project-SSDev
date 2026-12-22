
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

        if (job.employer_id === null) {

            applyButton.textContent = 'Sample Vacancy';
            applyButton.disabled = true;

        } else {

            applyButton.addEventListener("click", async function () {

                try {

                    const response = await fetch('/api/auth/me');

                    if (response.status === 401) {
                        window.location.href = '/login.html';
                        return;
                    }

                    if (!response.ok) {
                        throw new Error('Unable to verify session');
                    }

                    const user = await response.json();

                    if (user.role !== 'applicant') {

                        alert('Only applicants can apply for jobs.');
                        return;
                    }

                    window.location.href =
                        '/dashboard.html?job='
                        + encodeURIComponent(job.id)
                        + '#apply-job';

                } catch (error) {

                    alert('Unable to open application.');
                }
            });
        }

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

    const loginButton =
        document.getElementById('loginBtn');

    const dashboardNav =
        document.getElementById('dashboardNav');

    const applicantNav =
        document.getElementById('applicantNav');

        const employerNav =
        document.getElementById('employerNav');

    const adminNav =
        document.getElementById('adminNav');

    const accountNav =
        document.getElementById('accountNav');

    const sidebarWelcome =
        document.getElementById('sidebarWelcome');

    const sidebarRole =
        document.getElementById('sidebarRole');

    try {

        const response = await fetch('/api/auth/me');

        if (!response.ok) {
            throw new Error('Not logged in');
        }

        const user = await response.json();

        sidebarWelcome.textContent =
            'Hi, ' + user.full_name;

        sidebarRole.textContent = user.role;

        dashboardNav.hidden = false;

        accountNav.hidden = false;

        applicantNav.hidden =
            user.role !== 'applicant';

        employerNav.hidden =
            user.role !== 'employer';

        adminNav.hidden =
            user.role !== 'admin';

        loginButton.textContent = 'Logout';

        loginButton.onclick = async function () {

            try {

                const result = await fetch(
                    '/api/auth/logout',
                    {
                        method: 'POST',

                        headers: {
                            'Content-Type': 'application/json',
                            'X-GetJOBS-Request': '1'
                        },

                        body: JSON.stringify({})
                    }
                );

                if (!result.ok) {
                    throw new Error('Logout failed');
                }

                window.location.reload();

            } catch (error) {

                alert('Unable to log out.');
            }
        };

    } catch (error) {

        sidebarWelcome.textContent = 'Welcome to GetJOBS';

        sidebarRole.textContent = 'Guest';

        dashboardNav.hidden = true;

        applicantNav.hidden = true;

        employerNav.hidden = true;

        adminNav.hidden = true;

        accountNav.hidden = true;

        loginButton.textContent = 'Login';

        loginButton.onclick = function () {

            window.location.href = '/login.html';
        };
    }
}

checkSession();

// Retrieve all jobs when the website loads
loadJobs();
