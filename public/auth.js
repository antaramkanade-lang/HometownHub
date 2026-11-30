document.addEventListener("DOMContentLoaded", () => {

    // Show / hide password
    document.querySelectorAll(".show-password").forEach((button) => {

        button.addEventListener("click", () => {

            const input = button.parentElement.querySelector("input");

            const isPassword = input.type === "password";

            input.type = isPassword ? "text" : "password";

            button.innerHTML = isPassword
                ? '<i class="fa-regular fa-eye-slash"></i>'
                : '<i class="fa-regular fa-eye"></i>';

        });

    });

    async function submitForm(form, endpoint) {

        const submitButton = form.querySelector('button[type="submit"]');

        const originalText = submitButton.innerHTML;

        submitButton.disabled = true;
        submitButton.textContent = "Please wait...";

        try {

            const formData = new FormData(form);

            const data = Object.fromEntries(formData.entries());

            const response = await fetch(endpoint, {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify(data)
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
                alert(result.message || "Something went wrong.");
                return;
            }

            window.location.href = result.redirect;

        } catch (error) {

            console.error(error);

            alert("Unable to connect to the server. Please try again.");

        } finally {

            submitButton.disabled = false;
            submitButton.innerHTML = originalText;

        }
    }

    const loginForm = document.getElementById("loginForm");

    if (loginForm) {

        loginForm.addEventListener("submit", (event) => {
            event.preventDefault();

            submitForm(loginForm, "/login");
        });

    }

    const signupForm = document.getElementById("signupForm");

    if (signupForm) {

        signupForm.addEventListener("submit", (event) => {
            event.preventDefault();

            submitForm(signupForm, "/signup");
        });

    }

});