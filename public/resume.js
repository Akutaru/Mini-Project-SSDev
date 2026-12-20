const resumeForm = document.getElementById('resumeForm');
const resumeFile = document.getElementById('resumeFile');
const resumeMessage = document.getElementById('resumeMessage');

const resumeDetails = document.getElementById('resumeDetails');
const resumeName = document.getElementById('resumeName');
const resumeInfo = document.getElementById('resumeInfo');

const uploadResumeBtn = document.getElementById('uploadResumeBtn');
const deleteResumeBtn = document.getElementById('deleteResumeBtn');

// Display success or error message

function showResumeMessage(message, success = false) {

    resumeMessage.textContent = message;

    resumeMessage.style.color = success
        ? '#15803d'
        : '#dc2626';

}

// Load existing resume

async function loadResume() {

    try {

        const response = await fetch('/api/files/resume');

        const data = await response.json();

        if (!response.ok) {

            throw new Error(data.message);

        }

        resumeDetails.hidden = !data.exists;

        const applicationResumeStatus = document.getElementById(
            'applicationResumeStatus'
        );

        if (applicationResumeStatus) {

            if (data.exists) {

                const size = (data.size / 1024).toFixed(1);

                applicationResumeStatus.textContent =
                    `resume.pdf | ${size} KB | Ready to attach`;

                applicationResumeStatus.style.color = '#15803d';

            } else {

                applicationResumeStatus.textContent =
                    'Please upload your resume before applying.';

                applicationResumeStatus.style.color = '#dc2626';

            }

        }

        if (data.exists) {

            const size = (data.size / 1024).toFixed(1);

            resumeName.textContent = data.filename;

            resumeInfo.textContent =
                `${size} KB | Updated: ${
                    new Date(data.updatedAt).toLocaleString()
                }`;

            uploadResumeBtn.textContent = 'Replace Resume';

        } else {

            uploadResumeBtn.textContent = 'Upload Resume';

        }

    } catch (error) {

        showResumeMessage(error.message);

    }

}

// Upload resume

resumeForm.addEventListener('submit', async (event) => {

    event.preventDefault();

    const file = resumeFile.files[0];

    if (!file) {

        showResumeMessage('Please select a resume');

        return;

    }

    if (!file.name.toLowerCase().endsWith('.pdf')) {

        showResumeMessage('Only PDF files are allowed');

        return;

    }

    if (file.size > 5 * 1024 * 1024) {

        showResumeMessage('Maximum file size is 5 MB');

        return;

    }

    uploadResumeBtn.disabled = true;

    try {

        const response = await fetch('/api/files/resume', {

            method: 'POST',

            headers: {
                'Content-Type': 'application/pdf',
                'X-GetJOBS-Request': '1'
            },

            body: file

        });

        const data = await response.json();

        if (!response.ok) {

            throw new Error(data.message);

        }

        showResumeMessage(data.message, true);

        resumeForm.reset();

        await loadResume();

    } catch (error) {

        showResumeMessage(error.message);

    } finally {

        uploadResumeBtn.disabled = false;

    }

});

// Delete resume

deleteResumeBtn.addEventListener('click', async () => {

    const confirmed = confirm(
        'Are you sure you want to delete your resume?'
    );

    if (!confirmed) {
        return;
    }

    deleteResumeBtn.disabled = true;

    try {

        const response = await fetch('/api/files/resume', {

            method: 'DELETE',

            headers: {
                'X-GetJOBS-Request': '1'
            }

        });

        const data = await response.json();

        if (!response.ok) {

            throw new Error(data.message);

        }

        showResumeMessage(data.message, true);

        await loadResume();

    } catch (error) {

        showResumeMessage(error.message);

    } finally {

        deleteResumeBtn.disabled = false;

    }

});