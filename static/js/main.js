
document.addEventListener('DOMContentLoaded', () => {
    // --- DOM ELEMENTS ---
    const bubbles = document.querySelectorAll('.filter-bubble');
    const panel = document.getElementById('selectionPanel');
    const panelTitle = document.getElementById('panelTitle');
    const panelSearch = document.getElementById('panelSearch');
    const pillsContainer = document.getElementById('pillsContainer');
    const closePanelBtn = document.getElementById('closePanelBtn');
    
    const resultsContainer = document.getElementById('resultsContainer');
    const carousel = document.getElementById('carousel');
    const emptyState = document.getElementById('emptyState');
    const resultTitle = document.getElementById('resultTitle');
    const globalResetBtn = document.getElementById('globalResetBtn');
    const carouselRightBtn = document.getElementById('carouselRightBtn');

    // --- STATE ---
    const state = {
        genre: '',
        contenttype: '',
        language: '',
        activeCategory: null // 'genre', 'contenttype', or 'language'
    };

    // Load data from window object (injected by Flask template)
    // Fallback empty arrays if undefined
    const dataOptions = window.FILTER_DATA || { genre: [], contenttype: [], language: [] };

    // --- BUBBLE CLICK HANDLER ---
    bubbles.forEach(bubble => {
        bubble.addEventListener('click', () => {
            const category = bubble.dataset.category;
            
            // If clicking the already active bubble, close it
            if (state.activeCategory === category && !panel.classList.contains('hidden')) {
                closePanel();
                return;
            }

            openPanel(category);
        });
    });

    closePanelBtn.addEventListener('click', closePanel);

    // --- PANEL LOGIC ---
    function openPanel(category) {
        state.activeCategory = category;

        // Visual Active State on Bubbles
        bubbles.forEach(b => {
            if (b.dataset.category === category) {
                b.classList.add('active');
            } else {
                b.classList.remove('active');
            }
        });

        // Setup Panel Content
        panel.classList.remove('hidden');
        panelTitle.textContent = `SELECT ${category === 'contenttype' ? 'CONTENT TYPE' : category.toUpperCase()}`;
        panelSearch.value = '';
        panelSearch.focus();

        renderPills(category);
    }

    function closePanel() {
        state.activeCategory = null;
        panel.classList.add('hidden');
        bubbles.forEach(b => b.classList.remove('active'));
    }

    function renderPills(category, searchTerm = '') {
        pillsContainer.innerHTML = '';
        const options = dataOptions[category] || [];
        console.log(`[DEBUG] Options for ${category} before filter:`, options);
        
        // Filter out "unknown" for contenttype category
        const filteredOptions = (category === 'contenttype')
            ? options.filter(opt => opt.toLowerCase() !== 'unknown')
            : options;

        console.log(`[DEBUG] Options for ${category} after 'unknown' filter:`, filteredOptions);

        // Filter options based on search
        const filtered = filteredOptions.filter(opt => opt.toLowerCase().includes(searchTerm.toLowerCase()));

        // Add "Any/Reset" option for this category if value exists
        if (state[category]) {
            const clearPill = createPill('Clear Selection', '', true);
            pillsContainer.appendChild(clearPill);
        }

        filtered.forEach(opt => {
            const isSelected = state[category] === opt;
            const pill = createPill(opt, opt, false, isSelected);
            pillsContainer.appendChild(pill);
        });

        if (filtered.length === 0) {
            pillsContainer.innerHTML = '<div class="text-gray-500 text-sm w-full text-center py-4">No options found</div>';
        }
    }

    function createPill(label, value, isClearBtn = false, isSelected = false) {
        const btn = document.createElement('button');
        btn.className = `filter-chip ${isSelected ? 'selected' : ''} ${isClearBtn ? 'border-red-500/50 text-red-400 hover:bg-red-500/10' : ''}`;
        btn.textContent = categoryLabel(state.activeCategory, label);
        
        if (isClearBtn) btn.textContent = "Clear Selection";

        btn.addEventListener('click', () => {
            selectValue(state.activeCategory, value);
        });
        return btn;
    }

    function categoryLabel(cat, val) {
        if (!val) return val;
        if (cat === 'contenttype') return val.toUpperCase();
        return val.charAt(0).toUpperCase() + val.slice(1);
    }

    // Search Handler
    panelSearch.addEventListener('input', (e) => {
        if (state.activeCategory) {
            renderPills(state.activeCategory, e.target.value);
        }
    });

    // --- SELECTION LOGIC ---
    function selectValue(category, value) {
        state[category] = value;
        
        // Update Bubble Visual
        const bubble = document.querySelector(`.filter-bubble[data-category="${category}"]`);
        const valueDisplay = bubble.querySelector('.bubble-value');
        
        if (value) {
            bubble.classList.add('has-value');
            valueDisplay.textContent = categoryLabel(category, value);
            valueDisplay.classList.remove('hidden');
        } else {
            bubble.classList.remove('has-value');
            valueDisplay.textContent = '';
            valueDisplay.classList.add('hidden');
        }

        // Close panel after selection for cleaner flow
        closePanel();

        // Check if we should fetch results
        checkAndFetch();
    }

    // --- RESULT FETCHING ---
    function checkAndFetch() {
        const hasSelection = state.genre || state.contenttype || state.language;
        
        if (hasSelection) {
            globalResetBtn.classList.remove('hidden');
            fetchResults();
        } else {
            globalResetBtn.classList.add('hidden');
            // Hide results if everything cleared
            resultsContainer.classList.add('opacity-0');
            emptyState.classList.remove('hidden');
            emptyState.querySelector('p').textContent = "Complete your selection to view content.";
        }
    }

    const fetchResults = async () => {
        const params = new URLSearchParams();
        if(state.genre) params.append('genre', state.genre);
        if(state.contenttype) params.append('contenttype', state.contenttype);
        if(state.language) params.append('language', state.language);

        try {
            // Using API endpoint
            const response = await fetch(`/api/search?${params.toString()}`);
            const data = await response.json();
            updateCarousel(data);
        } catch (error) {
            console.error('Error fetching data:', error);
        }
    };

    const updateCarousel = (items) => {
        carousel.innerHTML = '';
        
        if (items.length === 0) {
            resultsContainer.classList.add('opacity-0');
            emptyState.classList.remove('hidden');
            emptyState.querySelector('p').textContent = "No content matches this specific combination.";
            return;
        }

        emptyState.classList.add('hidden');
        resultsContainer.classList.remove('opacity-0');
        
        // Dynamic Title
        const parts = [];
        if (state.contenttype) parts.push(state.contenttype.toUpperCase());
        if (state.genre) parts.push(state.genre.charAt(0).toUpperCase() + state.genre.slice(1));
        if (state.language) parts.push(`in ${state.language.charAt(0).toUpperCase() + state.language.slice(1)}`);
        
        resultTitle.textContent = parts.length > 0 ? parts.join(' ') : 'Trending Content';

        items.forEach(item => {
            const card = document.createElement('div');
            card.className = 'flex-none w-[200px] snap-start transition-all duration-300 hover:scale-105 hover:z-10 group/card cursor-pointer';
            
            // Poster UI
            card.innerHTML = `
                <div class="relative rounded-xl overflow-hidden aspect-video bg-gray-800 shadow-xl border border-gray-800">
                    <img src="${item.image_url}" alt="${item.name}" class="w-full h-full object-cover transition-opacity opacity-90 group-hover/card:opacity-100" loading="lazy">
                    <div class="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent opacity-80"></div>
                    
                    <div class="absolute inset-0 flex items-center justify-center opacity-0 group-hover/card:opacity-100 transition-opacity duration-300">
                        <div class="w-12 h-12 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center border border-white/50">
                            <svg class="w-6 h-6 text-white fill-current ml-1" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
                        </div>
                    </div>
                </div>
                <div class="mt-3 px-2">
                    <h3 class="font-semibold text-white text-sm line-clamp-2 leading-snug">${item.name}</h3>
                    <p class="text-[10px] text-indigo-400 font-medium uppercase mt-1 tracking-wider">${item.contenttype || 'Unknown Type'}</p>
                </div>
            `;
            carousel.appendChild(card);

            // Add click listener for redirection
            card.addEventListener('click', () => {
                const contenttype = item.contenttype.toLowerCase();
                const contentname = item.name.toLowerCase().replace(/\s+/g, '-');
                const redirect_url = `https://www.watcho.com/${contenttype}/${contentname}`;
                window.open(redirect_url, '_blank');
            });
        });
    };

    // Carousel Navigation
    carouselRightBtn.addEventListener('click', () => {
        carousel.scrollBy({ left: 300, behavior: 'smooth' }); 
    });

    // Global Reset
    globalResetBtn.addEventListener('click', () => {
        state.genre = '';
        state.contenttype = '';
        state.language = '';
        state.activeCategory = null;

        // Reset Bubbles
        bubbles.forEach(b => {
            b.classList.remove('active', 'has-value');
            b.querySelector('.bubble-value').classList.add('hidden');
            b.querySelector('.bubble-value').textContent = '';
        });

        // Close Panel
        panel.classList.add('hidden');
        
        checkAndFetch();
    });
});
