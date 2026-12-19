
// Temporary job data

const jobs = [
    {
        id: 1,
        title: "Software Developer",
        company: "Tech Solutions",
        location: "Kuala Lumpur",
        salary: "RM 3,500 - RM 5,000",
        type: "Full Time"
    },
    {
        id: 2,
        title: "IT Support Technician",
        company: "Digital Networks",
        location: "Johor Bahru",
        salary: "RM 2,500 - RM 3,500",
        type: "Full Time"
    },
    {
        id: 3,
        title: "Graphic Designer",
        company: "Creative Studio",
        location: "Selangor",
        salary: "RM 2,800 - RM 4,000",
        type: "Part Time"
    }
];

const jobList = document.getElementById("jobList");
const jobCount = document.getElementById("jobCount");

// Create an HTML element safely

function createElement(tag, text, className) {
    const element = document.createElement(tag);

    element.textContent = text;

    if (className) {
        element.className = className;
    }

    return element;
}

// Display job listings

function displayJobs(jobArray) {

    jobList.replaceChildren();

    jobCount.textContent =
        jobArray.length + " job(s) found";

    if (jobArray.length === 0) {
        jobList.appendChild(
            createElement("p", "No jobs found.")
        );
        return;
    }

    jobArray.forEach(function (job) {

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
            alert(
                "Please log in to apply for " + job.title
            );
        });

        card.appendChild(applyButton);

        jobList.appendChild(card);
    });
}

// Search functionality

document.getElementById("searchForm")
    .addEventListener("submit", function (event) {

        event.preventDefault();

        const keyword = document
            .getElementById("searchInput")
            .value.trim().toLowerCase();

        const filteredJobs = jobs.filter(function (job) {

            return job.title.toLowerCase().includes(keyword)
                || job.company.toLowerCase().includes(keyword)
                || job.location.toLowerCase().includes(keyword);
        });

        displayJobs(filteredJobs);

        document.getElementById("jobs").scrollIntoView();
    });

// Temporary login button

document.getElementById("loginBtn")
    .addEventListener("click", function () {

        alert("Login system will be available in Phase 4.");

    });

// Display all jobs when the website loads

displayJobs(jobs);
