document.addEventListener("DOMContentLoaded", () => {
    if (typeof io === "undefined") {
        console.error("Socket.IO client library not loaded.");
        return;
    }

    const socket = io();

    socket.on("connect", () => {
        console.log("Connected to real-time notifications.");
    });

    socket.on("connect_error", (error) => {
        console.error("Notification connection error:", error.message);
    });

    socket.on("newNotification", (data) => {
        const { notification, unreadNotificationCount } = data;

        const bell = document.querySelector(".notification-bell-btn");

        if (!bell) return;

        let badge = bell.querySelector(".notification-badge");

        if (unreadNotificationCount > 0) {
            if (!badge) {
                badge = document.createElement("span");
                badge.className = "notification-badge";
                bell.appendChild(badge);
            }

            badge.textContent =
                unreadNotificationCount > 99
                    ? "99+"
                    : unreadNotificationCount;
        } else if (badge) {
            badge.remove();
        }

        console.log("New notification received:", notification.message);
    });
});