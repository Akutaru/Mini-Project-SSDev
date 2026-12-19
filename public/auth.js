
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

        try {

            await authRequest('register', data);

            alert('Registration successful! You can now log in.');

            window.location.href = '/login.html';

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
