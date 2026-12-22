
let editingJobId = null;

const recruitmentMessage =
    document.getElementById('recruitmentMessage');

function recruitmentFeedback(text, success = true) {

    recruitmentMessage.textContent = text;

    recruitmentMessage.className = success
        ? 'success-message'
        : 'error-message';
}

function makeElement(tag, text) {

    const element = document.createElement(tag);
    element.textContent = text;

    return element;
}

function makeButton(text, handler) {

    const button = makeElement('button', text);
    button.type = 'button';

    button.onclick = async () => {

        try {
            await handler();
        } catch (error) {
            recruitmentFeedback(error.message, false);
        }
    };

    return button;
}

// Employer: retrieve own job vacancies
async function loadEmployerJobs() {

    const jobs = await apiRequest('/api/jobs/mine');

    const container = document.getElementById('myJobs');

    container.replaceChildren();

    if (!jobs.length) {
        container.append(
            makeElement('p', 'No vacancies posted yet.')
        );
    }

    jobs.forEach(job => {

        const card = document.createElement('div');
        card.className = 'user-row';

        card.append(
            makeElement('h3', job.title),
            makeElement('p', job.company),
            makeElement('p', job.location),
            makeElement('p', job.salary),
            makeElement(
                'p',
                job.is_active ? 'Open' : 'Closed'
            )
        );

        if (job.is_active) {

            card.append(
                makeButton('Edit', () => editJob(job)),

                makeButton('Close Job', async () => {

                    if (!confirm('Close this vacancy?')) {
                        return;
                    }

                    const result = await apiRequest(
                        '/api/jobs/' + job.id,
                        'DELETE',
                        {}
                    );

                    recruitmentFeedback(result.message);
                    await loadEmployerJobs();
                })
            );
        }

        card.append(
            makeButton('View Applications', () =>
                loadReceivedApplications(job))
        );

        container.append(card);
    });
}

// Edit existing vacancy
function editJob(job) {

    editingJobId = job.id;

    document.getElementById('jobTitle').value = job.title;
    document.getElementById('jobCompany').value = job.company;
    document.getElementById('jobLocation').value = job.location;
    document.getElementById('jobSalary').value = job.salary;
    document.getElementById('jobType').value = job.type;

    document.getElementById('jobDescription').value =
        job.description;

    document.getElementById('jobFormTitle').textContent =
        'Edit Vacancy';

    document.getElementById('publishBtn').textContent =
        'Save Changes';

    document.getElementById('cancelEdit').hidden = false;

    document.getElementById('jobForm').scrollIntoView();
}

function resetJobForm() {

    editingJobId = null;

    document.getElementById('jobForm').reset();

    document.getElementById('jobFormTitle').textContent =
        'Post a Job';

    document.getElementById('publishBtn').textContent =
        'Publish Job';

    document.getElementById('cancelEdit').hidden = true;
}

document.getElementById('cancelEdit')
    .addEventListener('click', resetJobForm);

// Publish or update vacancy
document.getElementById('jobForm')
    .addEventListener('submit', async event => {

        event.preventDefault();

        const data = {
            title: document.getElementById('jobTitle').value,
            company: document.getElementById('jobCompany').value,
            location: document.getElementById('jobLocation').value,
            salary: document.getElementById('jobSalary').value,
            type: document.getElementById('jobType').value,
            description:
                document.getElementById('jobDescription').value
        };

        try {

            const result = await apiRequest(
                editingJobId
                    ? '/api/jobs/' + editingJobId
                    : '/api/jobs',

                editingJobId ? 'PUT' : 'POST',

                data
            );

            recruitmentFeedback(result.message);

            resetJobForm();

            await loadEmployerJobs();

        } catch (error) {

            recruitmentFeedback(error.message, false);
        }
    });

// Employer: review applications
async function loadReceivedApplications(job) {

    const jobId = job.id;

    const applications = await apiRequest(
        '/api/jobs/' + jobId + '/applications'
    );

    const container =
        document.getElementById('receivedApplications');

    container.replaceChildren();

    container.append(
        makeElement(
            'h3',
            'Applications for ' + job.title
        )
    );

    if (!applications.length) {

        container.append(
            makeElement(
                'p',
                'No applications received yet.'
            )
        );

    }

    applications.forEach(application => {

        const card = document.createElement('div');
        card.className = 'user-row';

        card.append(
            makeElement(
                'h3',
                application.applicant_name || 'Name unavailable'
            ),

            makeElement(
                'p',
                'Status: ' + application.status
            )
        );

        // Display submitted documents

        appendApplicationDocuments(card, application);

        // Application approval buttons

        if (application.status === 'Pending') {

            ['Accepted', 'Rejected'].forEach(status => {

                card.append(
                    makeButton(status, async () => {

                        const result = await apiRequest(
                            '/api/applications/'
                            + application.id
                            + '/status',

                            'PATCH',

                            { status }
                        );

                        recruitmentFeedback(result.message);

                        await loadReceivedApplications(job);

                    })
                );

            });

        }

        container.append(card);

    });

    container.scrollIntoView();

}

// Applicant: retrieve available jobs
async function loadAvailableJobs() {

    const jobs = await apiRequest('/api/jobs');

    const select =
        document.getElementById('availableJobs');

    select.replaceChildren();

    const available = jobs.filter(
        job => job.employer_id !== null
    );

    available.forEach(job => {

        const option = makeElement(
            'option',
            job.title + ' - ' + job.company
        );

        option.value = job.id;

        select.append(option);
    });

    const requestedJob = new URLSearchParams(
        window.location.search
    ).get('job');

    if (
        requestedJob &&
        available.some(job => String(job.id) === requestedJob)
    ) {
        select.value = requestedJob;
    }

    document.querySelector(
        '#applicationForm button[type="submit"]'
    ).disabled = available.length === 0;

    if (!available.length) {

        const option = makeElement(
            'option',
            'No vacancies currently accepting applications'
        );

        select.append(option);
    }
}

// Applicant: submit job application
document.getElementById('applicationForm')
    .addEventListener('submit', async (event) => {

        event.preventDefault();

        const jobId = document.getElementById(
            'availableJobs'
        ).value;

        const coverLetter = document.getElementById(
            'coverLetterFile'
        ).files[0];

        const message = document.getElementById(
            'applicationMessage'
        );

        const submitBtn = document.getElementById(
            'submitApplicationBtn'
        );

        function showMessage(text, success = false) {

            message.textContent = text;

            message.style.color = success
                ? '#15803d'
                : '#dc2626';

        }

        if (!jobId) {

            showMessage('Please select a job');

            return;

        }

        // Validate optional cover letter

        if (coverLetter) {

            if (!coverLetter.name.toLowerCase().endsWith('.pdf')) {

                showMessage('Cover letter must be a PDF file');

                return;

            }

            if (
                coverLetter.size === 0 ||
                coverLetter.size > 5 * 1024 * 1024
            ) {

                showMessage('Invalid cover letter file size');

                return;

            }

        }

        submitBtn.disabled = true;
        submitBtn.textContent = 'Submitting...';

        try {

            const response = await fetch(
                `/api/jobs/${encodeURIComponent(jobId)}/apply`,
                {
                    method: 'POST',

                    headers: {
                        'Content-Type':
                            'application/octet-stream',
                        'X-GetJOBS-Request': '1'
                    },

                    body: coverLetter || new Uint8Array(0)
                }
            );

            const data = await response.json();

            if (!response.ok) {

                throw new Error(data.message);

            }

            showMessage(data.message, true);

            document.getElementById(
                'applicationForm'
            ).reset();

            await loadMyApplications();

        } catch (error) {

            showMessage(error.message);

        } finally {

            submitBtn.disabled = false;
            submitBtn.textContent = 'Submit Application';

        }

    });

// Applicant: application status
async function loadMyApplications() {

    const applications = await apiRequest(
        '/api/applications/me'
    );

    const container =
        document.getElementById('myApplications');

    container.replaceChildren();

    if (!applications.length) {
        container.append(
            makeElement('p', 'No applications submitted yet.')
        );
    }

    applications.forEach(application => {

        const card = document.createElement('div');

        card.className = 'user-row';

        card.append(
            makeElement('h3', application.title),
            makeElement('p', application.company),
            makeElement(
                'p',
                'Status: ' + application.status
            )
        );

        container.append(card);
    });
}

async function loadRecruitment() {

    try {

        const user = await apiRequest('/api/auth/me');

        if (user.role === 'employer') {

            document.getElementById('employerNav').hidden =
                false;

            document.getElementById('employerSection').hidden =
                false;

            await loadEmployerJobs();

            scrollToDashboardSection([
                'post-job',
                'my-vacancies',
                'received-applications'
            ]);

        } else if (user.role === 'applicant') {

            document.getElementById('applicantSection').hidden =
                false;

            await loadAvailableJobs();

            await loadMyApplications();

            await loadResume();

            scrollToDashboardSection([
                'resume',
                'apply-job',
                'my-applications'
            ]);

        }

    } catch (error) {

        recruitmentFeedback(error.message, false);

    }

}

function appendApplicationDocuments(container, application) {

    const actions = document.createElement('div');

    actions.className = 'resume-actions application-documents';

    const applicationId = Number(
        application.id || application.application_id
    );

    if (
        !Number.isSafeInteger(applicationId) ||
        applicationId < 1
    ) {
        return;
    }

    function createDownloadLink(label, type) {

        const link = document.createElement('a');

        link.className = 'resume-download';

        link.textContent = label;

        link.href =
            `/api/applications/${applicationId}/documents/${type}`;

        return link;

    }

    if (Number(application.has_resume) === 1) {

        actions.appendChild(
            createDownloadLink(
                'Download Resume',
                'resume'
            )
        );

    }

    if (Number(application.has_cover_letter) === 1) {

        actions.appendChild(
            createDownloadLink(
                'Download Cover Letter',
                'cover-letter'
            )
        );

    }

    if (actions.children.length === 0) {

        const message = document.createElement('p');

        message.textContent = 'No documents attached';

        actions.appendChild(message);

    }

    container.appendChild(actions);

}

loadRecruitment();
