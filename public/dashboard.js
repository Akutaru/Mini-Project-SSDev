
const profileMessage =
    document.getElementById('profileMessage');

const passwordMessage =
    document.getElementById('passwordMessage');

const adminMessage =
    document.getElementById('adminMessage');

// API request helper
async function apiRequest(url, method = 'GET', data) {

    const response = await fetch(url, {

        method,

        headers: {
            'Content-Type': 'application/json',
            'X-GetJOBS-Request': '1'
        },

        body: method === 'GET'
            ? undefined
            : JSON.stringify(data || {})
    });

    if (response.status === 401) {

        window.location.href = '/login.html';

        throw new Error('Please log in');
    }

    const result = await response.json();

    if (!response.ok) {
        throw new Error(result.message);
    }

    return result;
}

// Display feedback safely
function showMessage(element, text, success) {

    element.textContent = text;

    element.className = success
        ? 'success-message'
        : 'error-message';
}

function scrollToDashboardSection(allowedSections) {

    const sectionId = window.location.hash.slice(1);

    if (!allowedSections.includes(sectionId)) {
        return;
    }

    const section = document.getElementById(sectionId);

    if (!section || section.closest('[hidden]')) {
        return;
    }

    requestAnimationFrame(() => {

        section.scrollIntoView({

            behavior: window.matchMedia(
                '(prefers-reduced-motion: reduce)'
            ).matches ? 'instant' : 'smooth',

            block: 'start'

        });

    });

}

// Load authenticated user's profile
async function loadProfile() {

    try {

        const user = await apiRequest('/api/users/profile');

        document.getElementById('sidebarWelcome').textContent =
            'Hi, ' + user.full_name;

        document.getElementById('sidebarRole').textContent =
            user.role;

        // Show sidebar navigation according to user role

        document.getElementById('applicantNav').hidden =
            user.role !== 'applicant';

        document.getElementById('employerNav').hidden =
            user.role !== 'employer';

        document.getElementById('adminNav').hidden =
            user.role !== 'admin';

        document.getElementById('welcomeMessage').textContent =
            'Welcome, ' + user.full_name;

        document.getElementById('userRole').textContent =
            user.role;

        document.getElementById('fullName').value =
            user.full_name;

        document.getElementById('email').value =
            user.email;

        document.getElementById('phone').value =
            user.phone || '';

        document.getElementById('bio').value =
            user.bio || '';

        if (user.role === 'admin') {

            document.getElementById('adminSection').hidden =
                false;

            document.getElementById('auditSection').hidden =
                false;

            await loadUsers();
            await loadAuditLogs();

            scrollToDashboardSection([
                'adminSection',
                'auditSection'
            ]);

        }

    } catch (error) {

        showMessage(profileMessage, error.message, false);
    }
}

// Save own profile
document.getElementById('profileForm')
    .addEventListener('submit', async (event) => {

        event.preventDefault();

        const data = {

            phone: document.getElementById('phone').value,
            bio: document.getElementById('bio').value
        };

        try {

            const result = await apiRequest(
                '/api/users/profile',
                'POST',
                data
            );

            showMessage(
                profileMessage,
                result.message,
                true
            );

        } catch (error) {

            showMessage(
                profileMessage,
                error.message,
                false
            );
        }
    });

// Change password
document.getElementById('passwordForm')
    .addEventListener('submit', async (event) => {

        event.preventDefault();

        const currentPassword =
            document.getElementById('currentPassword').value;

        const newPassword =
            document.getElementById('newPassword').value;

        const confirmPassword =
            document.getElementById('confirmPassword').value;

        if (newPassword !== confirmPassword) {

            showMessage(
                passwordMessage,
                'New passwords do not match',
                false
            );

            return;
        }

        try {

            const result = await apiRequest(
                '/api/auth/password',
                'POST',
                {
                    current_password: currentPassword,
                    new_password: newPassword
                }
            );

            showMessage(
                passwordMessage,
                result.message,
                true
            );

            event.target.reset();

            event.target.querySelector('button').disabled =
                true;

            setTimeout(() => {
                window.location.href = '/login.html';
            }, 2000);

        } catch (error) {

            showMessage(
                passwordMessage,
                error.message,
                false
            );
        }
    });

// Administrator: load registered accounts
async function loadUsers() {

    try {

        const users = await apiRequest('/api/auth/accounts');

        auditUserNames = new Map(
            users.map(user => [
                Number(user.id),
                user.full_name
            ])
        );

        const userList = document.getElementById('userList');

        userList.replaceChildren();

        users.forEach((user) => {

            const row = document.createElement('div');

            row.className = 'user-row';

            const name = document.createElement('h3');
            name.textContent = user.full_name;

            const email = document.createElement('p');
            email.textContent = user.email;

            const role = document.createElement('p');
            role.textContent = 'Role: ' + user.role;

            row.append(name, email, role);

            if (user.role !== 'admin') {

                const select = document.createElement('select');

                ['applicant', 'employer'].forEach((value) => {

                    const option = document.createElement('option');

                    option.value = value;
                    option.textContent = value;
                    option.selected = user.role === value;

                    select.appendChild(option);
                });

                const button = document.createElement('button');

                button.textContent = 'Update Role';

                button.addEventListener('click', async () => {

                    try {

                        const result = await apiRequest(
                            '/api/auth/role',
                            'POST',
                            {
                                user_id: user.id,
                                role: select.value
                            }
                        );

                        showMessage(
                            adminMessage,
                            result.message,
                            true
                        );

                        await loadUsers();

                    } catch (error) {

                        showMessage(
                            adminMessage,
                            error.message,
                            false
                        );
                    }
                });

                row.append(select, button);
            }

            userList.appendChild(row);
        });

    } catch (error) {

        showMessage(adminMessage, error.message, false);
    }
}

// Logout
document.getElementById('logoutBtn')
    .addEventListener('click', async () => {

        try {

            await apiRequest('/api/auth/logout', 'POST', {});

            window.location.href = '/';

        } catch (error) {

            alert('Unable to log out');
        }
    });

// Load profile when dashboard opens
loadProfile();
