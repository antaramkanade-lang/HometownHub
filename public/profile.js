document.addEventListener("DOMContentLoaded", () => {

    const fileInput = document.getElementById("profilePicture");
    const previewImage = document.getElementById("previewImage");
    const defaultAvatar = document.getElementById("defaultAvatar");

    if (fileInput) {

        fileInput.addEventListener("change", () => {

            const file = fileInput.files[0];

            if (!file) return;

            const allowedTypes = [
                "image/jpeg",
                "image/png",
                "image/webp"
            ];

            if (!allowedTypes.includes(file.type)) {
                alert("Please select a JPG, PNG or WEBP image.");
                fileInput.value = "";
                return;
            }

            if (file.size > 2 * 1024 * 1024) {
                alert("Image must be smaller than 2 MB.");
                fileInput.value = "";
                return;
            }

            const reader = new FileReader();

            reader.onload = (event) => {

                previewImage.src = event.target.result;
                previewImage.style.display = "block";

                if (defaultAvatar) {
                    defaultAvatar.style.display = "none";
                }
            };

            reader.readAsDataURL(file);

        });
    }

    const params = new URLSearchParams(window.location.search);

    if (params.get("updated") === "1") {

        const toast = document.getElementById("successToast");

        if (toast) {
            toast.classList.add("show");

            setTimeout(() => {
                toast.classList.remove("show");
            }, 3500);
        }

        window.history.replaceState({}, "", "/profile");
    }

});