document.addEventListener("DOMContentLoaded", () => {

    const searchInput = document.getElementById("communitySearch");
    const cityFilter = document.getElementById("cityFilter");
    const categoryFilter = document.getElementById("categoryFilter");
    const joinedFilter = document.getElementById("joinedFilter");
    const clearButton = document.getElementById("clearFilters");

    const cards = Array.from(
        document.querySelectorAll(".community-card")
    );

    const resultCount = document.getElementById("communityResultCount");
    const noResults = document.getElementById("noSearchResults");

    if (!searchInput || !cityFilter || !categoryFilter) {
        return;
    }

    // Get unique cities and categories
    const cities = new Set();
    const categories = new Set();

    cards.forEach(card => {
        const city = card.dataset.city.trim();
        const category = card.dataset.category.trim();

        if (city) cities.add(city);
        if (category) categories.add(category);
    });

    // Populate city dropdown
    [...cities].sort().forEach(city => {
        const option = document.createElement("option");
        option.value = city;
        option.textContent = city;
        cityFilter.appendChild(option);
    });

    // Populate category dropdown
    [...categories].sort().forEach(category => {
        const option = document.createElement("option");
        option.value = category;
        option.textContent = category;
        categoryFilter.appendChild(option);
    });

    // Filter communities
    function filterCommunities() {

        const searchText = searchInput.value.trim().toLowerCase();
        const selectedCity = cityFilter.value.toLowerCase();
        const selectedCategory = categoryFilter.value.toLowerCase();
        const joinedOnly = joinedFilter.checked;

        let visibleCount = 0;

        cards.forEach(card => {

            const name = card.dataset.name.toLowerCase();
            const city = card.dataset.city.toLowerCase();
            const category = card.dataset.category.toLowerCase();
            const joined = card.dataset.joined === "true";

            const matchesSearch = name.includes(searchText);

            const matchesCity =
                !selectedCity || city === selectedCity;

            const matchesCategory =
                !selectedCategory || category === selectedCategory;

            const matchesJoined =
                !joinedOnly || joined;

            const show =
                matchesSearch &&
                matchesCity &&
                matchesCategory &&
                matchesJoined;

            card.style.display = show ? "" : "none";

            if (show) visibleCount++;
        });

        resultCount.textContent =
            `${visibleCount} communit${visibleCount === 1 ? "y" : "ies"} found`;

        noResults.style.display =
            visibleCount === 0 ? "block" : "none";
    }

    searchInput.addEventListener("input", filterCommunities);
    cityFilter.addEventListener("change", filterCommunities);
    categoryFilter.addEventListener("change", filterCommunities);
    joinedFilter.addEventListener("change", filterCommunities);

    clearButton.addEventListener("click", () => {
        searchInput.value = "";
        cityFilter.value = "";
        categoryFilter.value = "";
        joinedFilter.checked = false;

        filterCommunities();
    });

    filterCommunities();
});