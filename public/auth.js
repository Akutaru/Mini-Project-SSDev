
const registerForm = document.getElementById('registerForm');
const loginForm = document.getElementById('loginForm');
const message = document.getElementById('message');

async function authRequest(action, data) {

    const response = await fetch('/api/auth/' + action, {
        method: 'POST',

        headers: {
            'Content-Type': 'application/json',
            'X-GetJOBS-Request': '1'
        },

        body: JSON.stringify(data)
    });

    const result = await response.json();

    if (!response.ok) {
        throw new Error(result.message);
    }

    return result;
}

// Registration
if (registerForm) {

    registerForm.addEventListener('submit', async (event) => {

        event.preventDefault();

        const data = {
            full_name: document.getElementById('full_name').value.trim(),
            email: document.getElementById('email').value.trim(),
            password: document.getElementById('password').value,
            role: document.getElementById('role').value
        };

        const confirmPassword = document
            .getElementById('confirm_password').value;

        // Check whether both passwords match
        if (data.password !== confirmPassword) {

            message.textContent = 'Passwords do not match.';
            message.className = 'error-message';

            return;
        }

        message.textContent = '';

        try {

            await authRequest('register', data);

            message.textContent =
                'Registration successful! Redirecting to login...';

            message.className = 'success-message';

            registerForm.reset();

            registerForm.querySelector('button[type="submit"]')
                .disabled = true;

            setTimeout(() => {
                window.location.href = '/login.html';
            }, 2000);

        } catch (error) {

            message.textContent = error.message;
            message.className = 'error-message';
        }
    });
}

// Login
if (loginForm) {

    loginForm.addEventListener('submit', async (event) => {

        event.preventDefault();

        const data = {
            email: document.getElementById('email').value.trim(),
            password: document.getElementById('password').value
        };

        try {

            await authRequest('login', data);

            window.location.href = '/';

        } catch (error) {

            message.textContent = error.message;
            message.className = 'error-message';
        }
    });
}
