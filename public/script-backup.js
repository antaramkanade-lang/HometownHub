document.addEventListener("DOMContentLoaded", () => {

    // Mobile navigation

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


    // Community search

    const searchInput = document.getElementById("communitySearch");
    const searchButton = document.getElementById("searchButton");
    const communityCards = document.querySelectorAll(".community-card");
    const noResults = document.getElementById("noResults");

    function searchCommunities() {

        const searchText = searchInput.value.toLowerCase().trim();

        let visibleCount = 0;

        communityCards.forEach(card => {

            const communityData = card.dataset.search.toLowerCase();

            if (communityData.includes(searchText)) {
                card.style.display = "";
                visibleCount++;
            } else {
                card.style.display = "none";
            }

        });

        noResults.hidden = visibleCount > 0;

        document.getElementById("communities").scrollIntoView({
            behavior: "smooth"
        });
    }

    searchButton.addEventListener("click", searchCommunities);

    searchInput.addEventListener("keydown", (event) => {

        if (event.key === "Enter") {
            searchCommunities();
        }

    });

});