// State Management
const state = {
    releases: [],
    filteredReleases: [],
    bookmarks: new Set(),
    activeFilter: 'all',
    searchQuery: '',
    sortOrder: 'newest',
    currentView: 'timeline', // 'timeline' or 'grid'
    feedTitle: 'BigQuery Release Notes',
    feedUpdated: ''
};

// DOM Elements
const elements = {
    releasesContainer: document.getElementById('releases-container'),
    skeletonContainer: document.getElementById('feed-skeleton'),
    emptyStateView: document.getElementById('empty-state-view'),
    themeToggleBtn: document.getElementById('theme-toggle'),
    refreshBtn: document.getElementById('btn-refresh'),
    searchInput: document.getElementById('search-input'),
    searchClearBtn: document.getElementById('search-clear'),
    sortSelect: document.getElementById('sort-select'),
    viewTimelineBtn: document.getElementById('view-timeline'),
    viewGridBtn: document.getElementById('view-grid'),
    exportBtn: document.getElementById('btn-export'),
    resetSearchBtn: document.getElementById('btn-reset-search'),
    feedLastUpdated: document.getElementById('feed-last-updated'),
    feedStatusIndicator: document.getElementById('feed-status-indicator'),
    activeFiltersBar: document.getElementById('active-filters-bar'),
    activeFiltersTags: document.getElementById('active-filters-tags-container'),
    clearFiltersBtn: document.getElementById('btn-clear-filters'),
    
    // Stats Count Fields
    countAll: document.getElementById('count-all'),
    countFeature: document.getElementById('count-feature'),
    countChange: document.getElementById('count-change'),
    countDeprecation: document.getElementById('count-deprecation'),
    countStarred: document.getElementById('count-starred'),
    statsGrid: document.getElementById('stats-summary'),
    
    // Filter Pills Navigation
    filterPills: document.querySelectorAll('.filter-pill'),
    
    // Details Drawer Elements
    drawerOverlay: document.getElementById('detail-drawer-overlay'),
    drawerPanel: document.getElementById('detail-drawer'),
    drawerCloseBtn: document.getElementById('drawer-close'),
    drawerDate: document.getElementById('drawer-date'),
    drawerTitle: document.getElementById('drawer-title'),
    drawerTypeBadge: document.getElementById('drawer-type-badge'),
    drawerSourceLink: document.getElementById('drawer-source-link'),
    drawerBody: document.getElementById('drawer-body'),
    drawerStarBtn: document.getElementById('drawer-star-btn'),
    drawerStarText: document.getElementById('drawer-star-text'),
    drawerShareBtn: document.getElementById('drawer-share-btn'),
    drawerTweetBtn: document.getElementById('drawer-tweet-btn'),
    drawerCopyContentBtn: document.getElementById('drawer-copy-content-btn'),
    
    // Toast Notification Container
    toastContainer: document.getElementById('toast-container')
};

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    loadBookmarks();
    initEventListeners();
    fetchReleaseNotes();
});

// Theme Management (Default Dark, saves to LocalStorage)
function initTheme() {
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme) {
        document.documentElement.setAttribute('data-theme', savedTheme);
    } else {
        // Default is dark
        document.documentElement.setAttribute('data-theme', 'dark');
        localStorage.setItem('theme', 'dark');
    }
}

function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
    showToast(`Switched to ${newTheme} mode`, 'info');
}

// Bookmark Storage Management
function loadBookmarks() {
    try {
        const saved = localStorage.getItem('bq_bookmarks');
        if (saved) {
            const list = JSON.parse(saved);
            state.bookmarks = new Set(list);
        }
    } catch (e) {
        console.error("Error loading bookmarks:", e);
    }
}

function saveBookmarks() {
    localStorage.setItem('bq_bookmarks', JSON.stringify(Array.from(state.bookmarks)));
    updateStatsCounters();
}

function toggleBookmark(id) {
    if (state.bookmarks.has(id)) {
        state.bookmarks.delete(id);
        showToast("Bookmark removed", "info");
    } else {
        state.bookmarks.add(id);
        showToast("Bookmark saved", "success");
    }
    saveBookmarks();
    renderFeed(); // Re-render to update the star icons
    
    // If details drawer is open, update drawer buttons
    if (elements.drawerOverlay.classList.contains('active') && activeDrawerItem && activeDrawerItem.id === id) {
        updateDrawerButtons(activeDrawerItem);
    }
}

// Event Listeners Registration
function initEventListeners() {
    // Theme Toggle
    elements.themeToggleBtn.addEventListener('click', toggleTheme);
    
    // Refresh Feed
    elements.refreshBtn.addEventListener('click', () => {
        fetchReleaseNotes(true);
    });
    
    // Search
    elements.searchInput.addEventListener('input', (e) => {
        state.searchQuery = e.target.value;
        elements.searchClearBtn.style.display = state.searchQuery ? 'flex' : 'none';
        applyFiltersAndSort();
    });
    
    elements.searchClearBtn.addEventListener('click', () => {
        elements.searchInput.value = '';
        state.searchQuery = '';
        elements.searchClearBtn.style.display = 'none';
        applyFiltersAndSort();
        elements.searchInput.focus();
    });
    
    // Sorting
    elements.sortSelect.addEventListener('change', (e) => {
        state.sortOrder = e.target.value;
        applyFiltersAndSort();
    });
    
    // View Switchers (Timeline / Grid)
    elements.viewTimelineBtn.addEventListener('click', () => {
        setViewMode('timeline');
    });
    elements.viewGridBtn.addEventListener('click', () => {
        setViewMode('grid');
    });
    
    // Stats Summary Clicks (Act as filter pills shortcut)
    elements.statsGrid.addEventListener('click', (e) => {
        const card = e.target.closest('.stat-card');
        if (card) {
            const filterValue = card.getAttribute('data-filter');
            setFilter(filterValue);
        }
    });
    
    // Filter Pills Navigation Clicks
    elements.filterPills.forEach(pill => {
        pill.addEventListener('click', () => {
            const filterValue = pill.getAttribute('data-filter');
            setFilter(filterValue);
        });
    });
    
    // Close Drawer
    elements.drawerCloseBtn.addEventListener('click', closeDrawer);
    elements.drawerOverlay.addEventListener('click', (e) => {
        if (e.target === elements.drawerOverlay) closeDrawer();
    });
    
    // Reset Search button inside Empty State view
    elements.resetSearchBtn.addEventListener('click', resetFiltersAndSearch);
    elements.clearFiltersBtn.addEventListener('click', resetFiltersAndSearch);
    
    // Export Button
    elements.exportBtn.addEventListener('click', exportReleaseNotes);
}

// Fetch Data from Server Endpoint
function fetchReleaseNotes(forceRefresh = false) {
    // Show loading skeleton screen
    elements.releasesContainer.style.display = 'none';
    elements.skeletonContainer.style.display = 'flex';
    elements.emptyStateView.style.display = 'none';
    
    // Pulse animation on refresh
    const refreshIcon = elements.refreshBtn.querySelector('i');
    if (forceRefresh && refreshIcon) {
        refreshIcon.classList.add('fa-spin');
        elements.feedStatusIndicator.innerHTML = '<span class="pulse-dot" style="background-color: var(--color-deprecation)"></span> Syncing...';
    }
    
    fetch('/api/releases')
        .then(response => {
            if (!response.ok) {
                throw new Error(`Server returned status code ${response.status}`);
            }
            return response.json();
        })
        .then(data => {
            if (data.status === 'success') {
                state.releases = data.releases;
                state.feedTitle = data.feed_title;
                state.feedUpdated = data.feed_updated;
                
                // Update header details
                updateFeedMetadata();
                
                // Filter and display
                applyFiltersAndSort();
                
                if (forceRefresh) {
                    showToast("Release notes feed synchronized!", "success");
                }
                
                // Handle deep linking via query URL parameter
                handleDeepLink();
            } else {
                throw new Error(data.message || "Unknown server error");
            }
        })
        .catch(error => {
            console.error("Error fetching release notes:", error);
            showToast(`Error fetching updates: ${error.message}`, "error");
            
            // Re-render empty feed or keep skeleton if empty
            if (state.releases.length === 0) {
                elements.releasesContainer.innerHTML = `<div class="empty-state">
                    <i class="fa-solid fa-triangle-exclamation" style="font-size: 3rem; color: var(--color-fix)"></i>
                    <h4 style="margin-top: 1rem">Failed to Load Releases</h4>
                    <p>${error.message}</p>
                    <button class="btn btn-primary" onclick="window.location.reload()">Retry Connection</button>
                </div>`;
                elements.releasesContainer.style.display = 'block';
                elements.skeletonContainer.style.display = 'none';
            }
        })
        .finally(() => {
            if (refreshIcon) {
                refreshIcon.classList.remove('fa-spin');
            }
            elements.feedStatusIndicator.innerHTML = '<span class="pulse-dot"></span> Feed synced';
        });
}

// Update Header details
function updateFeedMetadata() {
    if (state.feedUpdated) {
        // Parse date e.g. "2026-07-06T00:00:00-07:00"
        try {
            const date = new Date(state.feedUpdated);
            elements.feedLastUpdated.textContent = date.toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });
        } catch (e) {
            elements.feedLastUpdated.textContent = state.feedUpdated;
        }
    } else {
        elements.feedLastUpdated.textContent = 'Unknown';
    }
}

// Filter and Sort Controller
function applyFiltersAndSort() {
    let result = [...state.releases];
    
    // 1. Filter by release type
    if (state.activeFilter !== 'all' && state.activeFilter !== 'starred') {
        result = result.filter(item => {
            // Support matching both "Fix" and "Bug Fix" release note headers
            if (state.activeFilter === 'Fix') {
                return item.type.toLowerCase().includes('fix');
            }
            return item.type.toLowerCase() === state.activeFilter.toLowerCase();
        });
    } else if (state.activeFilter === 'starred') {
        result = result.filter(item => state.bookmarks.has(item.id));
    }
    
    // 2. Filter by search keywords
    if (state.searchQuery) {
        const query = state.searchQuery.toLowerCase();
        result = result.filter(item => {
            const matchesText = item.content.toLowerCase().includes(query);
            const matchesDate = item.date_str.toLowerCase().includes(query);
            const matchesType = item.type.toLowerCase().includes(query);
            return matchesText || matchesDate || matchesType;
        });
    }
    
    // 3. Sorting
    result.sort((a, b) => {
        const dateA = new Date(a.date_iso);
        const dateB = new Date(b.date_iso);
        
        if (state.sortOrder === 'newest') {
            return dateB - dateA;
        } else {
            return dateA - dateB;
        }
    });
    
    state.filteredReleases = result;
    
    // Update toolbar indicator and empty states
    updateActiveFiltersBar();
    updateStatsCounters();
    
    // Render list
    renderFeed();
}

// Update counters in stats panels
function updateStatsCounters() {
    const counts = {
        all: state.releases.length,
        feature: 0,
        change: 0,
        deprecation: 0,
        starred: state.bookmarks.size
    };
    
    state.releases.forEach(item => {
        const type = item.type.toLowerCase();
        if (type === 'feature') counts.feature++;
        else if (type === 'change') counts.change++;
        else if (type === 'deprecation') counts.deprecation++;
    });
    
    elements.countAll.textContent = counts.all;
    elements.countFeature.textContent = counts.feature;
    elements.countChange.textContent = counts.change;
    elements.countDeprecation.textContent = counts.deprecation;
    elements.countStarred.textContent = counts.starred;
}

// Display Toolbar tags for active filters
function updateActiveFiltersBar() {
    const hasSearch = state.searchQuery;
    const hasFilter = state.activeFilter !== 'all';
    
    if (hasSearch || hasFilter) {
        elements.activeFiltersBar.style.display = 'flex';
        elements.activeFiltersTags.innerHTML = '';
        
        if (hasFilter) {
            const filterName = state.activeFilter === 'starred' ? 'Bookmarked Only' : state.activeFilter + 's';
            createFilterTag('Type: ' + filterName, () => setFilter('all'));
        }
        
        if (hasSearch) {
            createFilterTag('Keyword: "' + state.searchQuery + '"', () => {
                elements.searchInput.value = '';
                state.searchQuery = '';
                elements.searchClearBtn.style.display = 'none';
                applyFiltersAndSort();
            });
        }
    } else {
        elements.activeFiltersBar.style.display = 'none';
    }
}

function createFilterTag(label, removeCallback) {
    const tag = document.createElement('div');
    tag.className = 'filter-tag-pill';
    tag.innerHTML = `
        <span>${label}</span>
        <button aria-label="Remove filter"><i class="fa-solid fa-xmark"></i></button>
    `;
    tag.querySelector('button').addEventListener('click', removeCallback);
    elements.activeFiltersTags.appendChild(tag);
}

// Set active filter & pill class styles
function setFilter(filterType) {
    state.activeFilter = filterType;
    
    // Update pills navigation visual active states
    elements.filterPills.forEach(pill => {
        const pillFilter = pill.getAttribute('data-filter');
        if (pillFilter === filterType) {
            pill.classList.add('active');
        } else {
            pill.classList.remove('active');
        }
    });
    
    // Also highlight the corresponding stat card
    const statCards = document.querySelectorAll('.stat-card');
    statCards.forEach(card => {
        if (card.getAttribute('data-filter') === filterType) {
            card.style.borderColor = 'var(--accent-color)';
            card.style.boxShadow = '0 0 15px var(--accent-glow)';
        } else {
            card.style.borderColor = '';
            card.style.boxShadow = '';
        }
    });
    
    applyFiltersAndSort();
}

// Switch between Timeline and Grid layouts
function setViewMode(view) {
    state.currentView = view;
    
    if (view === 'timeline') {
        elements.viewTimelineBtn.classList.add('active');
        elements.viewGridBtn.classList.remove('active');
        
        elements.releasesContainer.className = 'feed-list view-timeline-layout';
    } else {
        elements.viewTimelineBtn.classList.remove('active');
        elements.viewGridBtn.classList.add('active');
        
        elements.releasesContainer.className = 'feed-list view-grid-layout';
    }
}

// Reset filters to default state
function resetFiltersAndSearch() {
    elements.searchInput.value = '';
    state.searchQuery = '';
    elements.searchClearBtn.style.display = 'none';
    setFilter('all');
}

// HTML safe search query text highlight
function highlightText(htmlString, query) {
    if (!query || query.trim() === '') return htmlString;
    
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = htmlString;
    
    const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(${escapedQuery})`, 'gi');
    
    // Walk text nodes only to prevent breaking HTML tags or attributes
    const walk = document.createTreeWalker(tempDiv, NodeFilter.SHOW_TEXT, null, false);
    let node;
    const nodesToReplace = [];
    
    while (node = walk.nextNode()) {
        // Make sure it doesn't process content inside pre/code blocks, or style tags (not relevant here but safe)
        const parentTag = node.parentNode ? node.parentNode.tagName.toUpperCase() : '';
        if (parentTag !== 'SCRIPT' && parentTag !== 'STYLE' && node.nodeValue.match(regex)) {
            nodesToReplace.push(node);
        }
    }
    
    nodesToReplace.forEach(textNode => {
        const parent = textNode.parentNode;
        if (!parent) return;
        
        // Skip nodes already wrapped
        if (parent.classList && parent.classList.contains('search-highlight')) {
            return;
        }
        
        const tempSpan = document.createElement('span');
        tempSpan.innerHTML = textNode.nodeValue.replace(regex, '<span class="search-highlight">$1</span>');
        
        parent.replaceChild(tempSpan, textNode);
        
        // Unwrap the tempSpan parent wrapper helper
        while (tempSpan.firstChild) {
            parent.insertBefore(tempSpan.firstChild, tempSpan);
        }
        parent.removeChild(tempSpan);
    });
    
    return tempDiv.innerHTML;
}

// Render dynamic Feed cards
function renderFeed() {
    elements.skeletonContainer.style.display = 'none';
    elements.releasesContainer.innerHTML = '';
    
    if (state.filteredReleases.length === 0) {
        elements.releasesContainer.style.display = 'none';
        elements.emptyStateView.style.display = 'block';
        return;
    }
    
    elements.releasesContainer.style.display = state.currentView === 'timeline' ? 'flex' : 'grid';
    elements.emptyStateView.style.display = 'none';
    
    const fragment = document.createDocumentFragment();
    
    state.filteredReleases.forEach(item => {
        const card = document.createElement('article');
        card.className = 'release-card';
        card.setAttribute('data-id', item.id);
        card.setAttribute('data-type', item.type);
        
        const isStarred = state.bookmarks.has(item.id);
        const starClass = isStarred ? 'fa-solid fa-bookmark active' : 'fa-regular fa-bookmark';
        
        // Safe type classes
        let typeBadgeClass = 'badge-general';
        const typeLower = item.type.toLowerCase();
        if (typeLower.includes('feature')) typeBadgeClass = 'badge-feature';
        else if (typeLower.includes('change')) typeBadgeClass = 'badge-change';
        else if (typeLower.includes('deprecation')) typeBadgeClass = 'badge-deprecation';
        else if (typeLower.includes('fix')) typeBadgeClass = 'badge-fix';
        
        // Parse date for visual hierarchy
        const displayDate = item.date_str;
        
        // Highlight query search matches inside preview content
        const previewContent = highlightText(item.content, state.searchQuery);
        
        card.innerHTML = `
            <div class="card-header-row">
                <div class="card-header-left">
                    <span class="card-date"><i class="fa-regular fa-calendar-days"></i> ${displayDate}</span>
                    <span class="badge ${typeBadgeClass}">${item.type}</span>
                </div>
                <div class="card-actions">
                    <button class="card-action-btn btn-star ${isStarred ? 'active' : ''}" title="Bookmark update" aria-label="Bookmark release note">
                        <i class="${starClass}"></i>
                    </button>
                    <button class="card-action-btn btn-card-share" title="Copy share link" aria-label="Copy direct link to this update">
                        <i class="fa-solid fa-arrow-up-from-bracket"></i>
                    </button>
                    <button class="card-action-btn btn-card-tweet" title="Share on X / Twitter" aria-label="Tweet about this update">
                        <i class="fa-brands fa-x-twitter"></i>
                    </button>
                </div>
            </div>
            
            <div class="card-content-body">
                ${previewContent}
            </div>
            
            <div class="card-footer">
                <button class="read-more-btn">
                    <span>Read Details</span> <i class="fa-solid fa-angle-right"></i>
                </button>
            </div>
        `;
        
        // Event Listeners on Card
        // Star Button click
        card.querySelector('.btn-star').addEventListener('click', (e) => {
            e.stopPropagation();
            toggleBookmark(item.id);
        });
        
        // Share Button click
        card.querySelector('.btn-card-share').addEventListener('click', (e) => {
            e.stopPropagation();
            copyShareLink(item.id);
        });
        
        // Tweet Button click
        card.querySelector('.btn-card-tweet').addEventListener('click', (e) => {
            e.stopPropagation();
            shareOnTwitter(item);
        });
        
        // Whole card click opens detail drawer
        card.addEventListener('click', (e) => {
            // Avoid triggering when clicked on action buttons
            if (e.target.closest('.card-action-btn')) return;
            openDrawer(item);
        });
        
        fragment.appendChild(card);
    });
    
    elements.releasesContainer.appendChild(fragment);
}

// Detail Drawer Panel Management
let activeDrawerItem = null;

function openDrawer(releaseItem) {
    activeDrawerItem = releaseItem;
    
    // Fill content
    elements.drawerDate.textContent = releaseItem.date_str;
    elements.drawerTitle.textContent = `${releaseItem.type} Update`;
    
    // Update Badge
    elements.drawerTypeBadge.className = 'badge';
    let typeBadgeClass = 'badge-general';
    const typeLower = releaseItem.type.toLowerCase();
    if (typeLower.includes('feature')) typeBadgeClass = 'badge-feature';
    else if (typeLower.includes('change')) typeBadgeClass = 'badge-change';
    else if (typeLower.includes('deprecation')) typeBadgeClass = 'badge-deprecation';
    else if (typeLower.includes('fix')) typeBadgeClass = 'badge-fix';
    elements.drawerTypeBadge.classList.add(typeBadgeClass);
    elements.drawerTypeBadge.textContent = releaseItem.type;
    
    // External link
    if (releaseItem.link) {
        elements.drawerSourceLink.style.display = 'inline-flex';
        elements.drawerSourceLink.href = releaseItem.link;
    } else {
        elements.drawerSourceLink.style.display = 'none';
    }
    
    // Render full raw HTML body inside drawer
    elements.drawerBody.innerHTML = releaseItem.content;
    
    // Setup action buttons state
    updateDrawerButtons(releaseItem);
    
    // Rebind action click listeners (removing previous ones via cloning)
    const newStarBtn = elements.drawerStarBtn.cloneNode(true);
    elements.drawerStarBtn.replaceWith(newStarBtn);
    elements.drawerStarBtn = newStarBtn;
    
    elements.drawerStarBtn.addEventListener('click', () => {
        toggleBookmark(releaseItem.id);
    });
    
    const newShareBtn = elements.drawerShareBtn.cloneNode(true);
    elements.drawerShareBtn.replaceWith(newShareBtn);
    elements.drawerShareBtn = newShareBtn;
    elements.drawerShareBtn.addEventListener('click', () => {
        copyShareLink(releaseItem.id);
    });
    
    const newTweetBtn = elements.drawerTweetBtn.cloneNode(true);
    elements.drawerTweetBtn.replaceWith(newTweetBtn);
    elements.drawerTweetBtn = newTweetBtn;
    elements.drawerTweetBtn.addEventListener('click', () => {
        shareOnTwitter(releaseItem);
    });
    
    const newCopyContentBtn = elements.drawerCopyContentBtn.cloneNode(true);
    elements.drawerCopyContentBtn.replaceWith(newCopyContentBtn);
    elements.drawerCopyContentBtn = newCopyContentBtn;
    elements.drawerCopyContentBtn.addEventListener('click', () => {
        copyContentText(releaseItem);
    });
    
    // Trigger CSS animation drawer slide-in
    elements.drawerOverlay.classList.add('active');
    document.body.style.overflow = 'hidden'; // Lock background scrolling
    
    // Update browser URL query to support deep sharing without reload
    const url = new URL(window.location);
    url.searchParams.set('id', releaseItem.id);
    window.history.pushState({}, '', url);
}

function updateDrawerButtons(releaseItem) {
    const isStarred = state.bookmarks.has(releaseItem.id);
    
    if (isStarred) {
        elements.drawerStarBtn.className = 'btn btn-secondary starred';
        elements.drawerStarBtn.innerHTML = '<i class="fa-solid fa-bookmark" style="color: var(--color-starred)"></i> <span>Bookmarked</span>';
    } else {
        elements.drawerStarBtn.className = 'btn btn-secondary';
        elements.drawerStarBtn.innerHTML = '<i class="fa-regular fa-bookmark"></i> <span>Bookmark</span>';
    }
}

function closeDrawer() {
    elements.drawerOverlay.classList.remove('active');
    document.body.style.overflow = ''; // Unlock scrolling
    activeDrawerItem = null;
    
    // Clean URL parameter
    const url = new URL(window.location);
    url.searchParams.delete('id');
    window.history.pushState({}, '', url);
}

// Deep Linking Routing Handler
function handleDeepLink() {
    const urlParams = new URLSearchParams(window.location.search);
    const releaseId = urlParams.get('id');
    
    if (releaseId) {
        // Find release item matching ID
        const matchedItem = state.releases.find(item => item.id === releaseId);
        if (matchedItem) {
            // Scroll to the card if present in DOM after rendering
            setTimeout(() => {
                const cardElement = document.querySelector(`[data-id="${CSS.escape(releaseId)}"]`);
                if (cardElement) {
                    cardElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    // Flash effect
                    cardElement.style.borderColor = 'var(--accent-color)';
                    cardElement.style.boxShadow = '0 0 20px var(--accent-glow)';
                    setTimeout(() => {
                        cardElement.style.borderColor = '';
                        cardElement.style.boxShadow = '';
                    }, 2000);
                }
                
                // Open the details drawer
                openDrawer(matchedItem);
            }, 100);
        }
    }
}

// Share direct URL link helper
function copyShareLink(id) {
    const url = new URL(window.location.origin);
    url.searchParams.set('id', id);
    
    navigator.clipboard.writeText(url.toString())
        .then(() => {
            showToast("Shareable link copied to clipboard!", "success");
        })
        .catch(err => {
            console.error("Failed to copy link:", err);
            showToast("Failed to copy link", "error");
        });
}

// Copy clean text contents helper
function copyContentText(releaseItem) {
    // Simple HTML strip utility
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = releaseItem.content;
    const cleanText = `${releaseItem.date_str} - [${releaseItem.type}]\n\n${tempDiv.innerText || tempDiv.textContent}`;
    
    navigator.clipboard.writeText(cleanText)
        .then(() => {
            showToast("Text content copied!", "success");
        })
        .catch(err => {
            console.error("Failed to copy content:", err);
            showToast("Failed to copy content", "error");
        });
}

// Export release notes format handler
function exportReleaseNotes() {
    if (state.filteredReleases.length === 0) {
        showToast("No release notes to export", "error");
        return;
    }
    
    // Choose format using a prompt
    const format = confirm("Would you like to export as Markdown format? (Click Cancel to export as JSON)") ? 'md' : 'json';
    
    let mimeType = 'text/plain';
    let fileExtension = 'txt';
    let outputContent = '';
    
    if (format === 'md') {
        mimeType = 'text/markdown';
        fileExtension = 'md';
        
        outputContent = `# Google BigQuery Release Notes\n\n`;
        outputContent += `*Exported on: ${new Date().toLocaleDateString()}*\n`;
        outputContent += `*Total updates exported: ${state.filteredReleases.length}*\n\n`;
        outputContent += `----\n\n`;
        
        state.filteredReleases.forEach(item => {
            const tempDiv = document.createElement('div');
            tempDiv.innerHTML = item.content;
            
            outputContent += `## ${item.date_str} - [${item.type}]\n`;
            if (item.link) {
                outputContent += `*Source Link: [Official Release Notes](${item.link})*\n\n`;
            }
            outputContent += `${tempDiv.textContent || tempDiv.innerText}\n\n`;
            outputContent += `---\n\n`;
        });
    } else {
        mimeType = 'application/json';
        fileExtension = 'json';
        outputContent = JSON.stringify(state.filteredReleases, null, 2);
    }
    
    // Download File anchor trigger
    const blob = new Blob([outputContent], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `bigquery_release_notes_export.${fileExtension}`;
    document.body.appendChild(link);
    link.click();
    
    // Clean up
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    
    showToast(`Successfully exported ${state.filteredReleases.length} notes!`, "success");
}

// Show Toast Alerts System
function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let iconClass = 'fa-solid fa-circle-info';
    if (type === 'success') iconClass = 'fa-solid fa-circle-check';
    else if (type === 'error') iconClass = 'fa-solid fa-circle-exclamation';
    else if (type === 'info') iconClass = 'fa-solid fa-circle-info';
    
    toast.innerHTML = `
        <i class="${iconClass}"></i>
        <span>${message}</span>
    `;
    
    elements.toastContainer.appendChild(toast);
    
    // Remove toast element after transitions
    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => {
            if (toast.parentNode === elements.toastContainer) {
                elements.toastContainer.removeChild(toast);
            }
        }, 300);
    }, 3200);
}

// Tweet sharing utility
function shareOnTwitter(releaseItem) {
    const prefix = `BigQuery Update [${releaseItem.type}]: `;
    
    // Strip HTML content to get plain text preview
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = releaseItem.content;
    const rawText = tempDiv.textContent || tempDiv.innerText || "";
    const cleanText = rawText.replace(/\s+/g, ' ').trim();
    
    // 280 max characters. Reserve 23 chars for short link, plus prefix and spacing
    const urlLength = 23;
    const maxChars = 280 - prefix.length - urlLength - 10;
    
    let tweetContent = cleanText;
    if (cleanText.length > maxChars) {
        tweetContent = cleanText.substring(0, maxChars - 3) + '...';
    }
    
    const tweetText = `${prefix}${tweetContent}`;
    
    // Construct sharing link
    const shareUrl = new URL(window.location.origin);
    shareUrl.searchParams.set('id', releaseItem.id);
    
    const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText)}&url=${encodeURIComponent(shareUrl.toString())}`;
    window.open(twitterUrl, '_blank');
}
