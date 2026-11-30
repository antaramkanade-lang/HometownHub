document.addEventListener("DOMContentLoaded", () => {

    // =====================================
    // MOBILE NAVIGATION
    // =====================================

    const menuToggle = document.getElementById("menuToggle");
    const navLinks = document.getElementById("navLinks");

    menuToggle.addEventListener("click", () => {
        navLinks.classList.toggle("show");
    });

    document.querySelectorAll(".nav-links a").forEach(link => {
        link.addEventListener("click", () => {
            navLinks.classList.remove("show");
        });
    });


    // =====================================
    // DARK MODE
    // =====================================

    const themeToggle = document.getElementById("themeToggle");

    function updateThemeIcon() {
        const icon = themeToggle.querySelector("i");

        if (document.body.classList.contains("dark-mode")) {
            icon.className = "fa-solid fa-sun";
        } else {
            icon.className = "fa-solid fa-moon";
        }
    }

    if (localStorage.getItem("hometownTheme") === "dark") {
        document.body.classList.add("dark-mode");
    }

    updateThemeIcon();

    themeToggle.addEventListener("click", () => {

        document.body.classList.toggle("dark-mode");

        const theme = document.body.classList.contains("dark-mode")
            ? "dark"
            : "light";

        localStorage.setItem("hometownTheme", theme);

        updateThemeIcon();
    });


    // =====================================
    // SAMPLE COMMUNITY DATA
    // =====================================

    const communities = [
        {
            name: "Pune Circle",
            city: "Pune",
            state: "Maharashtra",
            emoji: "🌆",
            description: "From favorite cafés to weekend plans — everything Pune.",
            image: "https://images.unsplash.com/photo-1570168007204-dfb528c6958f?w=700"
        },
        {
            name: "Nashik Neighbors",
            city: "Nashik",
            state: "Maharashtra",
            emoji: "🍇",
            description: "Local stories, shared traditions and familiar faces.",
            image: "https://images.unsplash.com/photo-1477587458883-47145ed94245?w=700"
        },
        {
            name: "Mumbai Mates",
            city: "Mumbai",
            state: "Maharashtra",
            emoji: "🌊",
            description: "Big city energy, real neighborhood connections.",
            image: "https://images.unsplash.com/photo-1595658658481-d53d3f999875?w=700"
        },
        {
            name: "Bengaluru Buddies",
            city: "Bengaluru",
            state: "Karnataka",
            emoji: "🌿",
            description: "Discover the city beyond your everyday commute.",
            image: "https://images.unsplash.com/photo-1596176530529-78163a4f7af2?w=700"
        },
        {
            name: "Delhi Diaries",
            city: "New Delhi",
            state: "Delhi",
            emoji: "🕌",
            description: "Food, culture and conversations from the capital.",
            image: "https://images.unsplash.com/photo-1587474260584-136574528ed5?w=700"
        },
        {
            name: "Mysuru Memories",
            city: "Mysuru",
            state: "Karnataka",
            emoji: "🌺",
            description: "Celebrate heritage and make fresh connections.",
            image: "https://images.unsplash.com/photo-1606293926075-69a00dbfde81?w=700"
        }
    ];


    // =====================================
    // DISPLAY COMMUNITY CARDS
    // =====================================

    const communityGrid = document.getElementById("communityGrid");
    const searchInput = document.getElementById("communitySearch");
    const noResults = document.getElementById("noResults");

    let activeFilter = "all";

    function displayCommunities() {

        const searchText = searchInput.value.trim().toLowerCase();

        const filteredCommunities = communities.filter(community => {

            const matchesSearch = (
                community.name + " " +
                community.city + " " +
                community.state
            ).toLowerCase().includes(searchText);

            const matchesFilter =
                activeFilter === "all" ||
                community.state === activeFilter;

            return matchesSearch && matchesFilter;
        });

        communityGrid.innerHTML = "";

        filteredCommunities.forEach(community => {

            const card = document.createElement("div");

            card.className = "community-card";

            card.innerHTML = `
                <div class="community-image"
                    style="background-image: url('${community.image}')">

                    <span class="community-location">
                        ${community.emoji} ${community.city}
                    </span>

                </div>

                <div class="community-body">

                    <h3>${community.name}</h3>

                    <p>${community.description}</p>

                    <div class="community-footer">

                        <span>
                            <i class="fa-solid fa-location-dot"></i>
                            ${community.state}
                        </span>

                        <button class="join-community"
                            data-community="${community.name}">
                            Explore <i class="fa-solid fa-arrow-right"></i>
                        </button>

                    </div>

                </div>
            `;

            communityGrid.appendChild(card);
        });

        noResults.hidden = filteredCommunities.length > 0;
    }


    // =====================================
    // SEARCH COMMUNITIES
    // =====================================

    searchInput.addEventListener("input", displayCommunities);


    // =====================================
    // FILTER COMMUNITIES
    // =====================================

    const filterButtons = document.querySelectorAll(".filter-btn");

    filterButtons.forEach(button => {

        button.addEventListener("click", () => {

            filterButtons.forEach(btn => {
                btn.classList.remove("active");
            });

            button.classList.add("active");

            activeFilter = button.dataset.filter;

            displayCommunities();
        });

    });


    // =====================================
    // TOAST NOTIFICATION
    // =====================================

    const toast = document.getElementById("toast");

    let toastTimeout;

    function showToast(message) {

        toast.textContent = message;

        toast.classList.add("show");

        clearTimeout(toastTimeout);

        toastTimeout = setTimeout(() => {
            toast.classList.remove("show");
        }, 3500);
    }


    // =====================================
    // COMMUNITY EXPLORE BUTTONS
    // =====================================

    communityGrid.addEventListener("click", event => {

        const button = event.target.closest(".join-community");

        if (!button) return;

        const communityName = button.dataset.community;

        showToast(
            `${communityName} selected! Community pages are coming next.`
        );
    });


    // =====================================
    // INITIAL DISPLAY
    // =====================================

    displayCommunities();

});