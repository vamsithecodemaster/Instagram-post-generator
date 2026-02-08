/**
 * SpacePost - Auto Space Content Generator
 * Fetches trending space content and generates Instagram-ready posts
 */

// ============================================
// CONFIGURATION
// ============================================

const CONFIG = {
    NASA_API_KEY: 'AIzaSyCvq4PWbTx7Tt3RQkEbVDZbEP3tqWAJdOw',
    SPACEFLIGHT_NEWS_API: 'https://api.spaceflightnewsapi.net/v4',
    NASA_APOD_API: 'https://api.nasa.gov/planetary/apod',
    NASA_MARS_API: 'https://api.nasa.gov/mars-photos/api/v1/rovers/curiosity/latest_photos',
    // New sources
    REDDIT_API: 'https://www.reddit.com/r/space/hot.json',
    REDDIT_SPACEPORN_API: 'https://www.reddit.com/r/spaceporn/hot.json',
    SPACEX_API: 'https://api.spacexdata.com/v5/launches',
    NASA_IMAGES_API: 'https://images-api.nasa.gov/search',
    ESA_RSS: 'https://api.rss2json.com/v1/api.json?rss_url=https://www.esa.int/rssfeed/Our_Activities/Space_Science',
    GEMINI_API_KEY: 'AIzaSyALYiHXMBl1TsYhjPhUqOJCRFpJFEAIcL4' // Add your Google Gemini API key here for AI features
};

// Post templates for variety
const POST_TEMPLATES = [
    { gradient: ['#667eea', '#764ba2'], style: 'cosmic' },
    { gradient: ['#f093fb', '#f5576c'], style: 'nebula' },
    { gradient: ['#4facfe', '#00f2fe'], style: 'aurora' },
    { gradient: ['#fa709a', '#fee140'], style: 'sunset' },
    { gradient: ['#a8edea', '#fed6e3'], style: 'pastel' },
    { gradient: ['#ff0844', '#ffb199'], style: 'mars' },
    { gradient: ['#0c0c0c', '#2c2c2c'], style: 'dark' }
];

// Space-related hashtags
const HASHTAGS = [
    '#space', '#astronomy', '#cosmos', '#universe', '#nasa',
    '#spacex', '#astrophotography', '#galaxy', '#stars', '#planets',
    '#spaceexploration', '#science', '#cosmos', '#nebula', '#milkyway',
    '#rocket', '#spacecraft', '#astronaut', '#solarsystem', '#deepspace'
];

// ============================================
// STATE
// ============================================

let contentItems = [];
let currentItem = null;
let currentTemplate = 0;

// ============================================
// DOM ELEMENTS
// ============================================

const elements = {
    fetchBtn: document.getElementById('fetchBtn'),
    loadingState: document.getElementById('loadingState'),
    contentGrid: document.getElementById('contentGrid'),
    postModal: document.getElementById('postModal'),
    closeModal: document.getElementById('closeModal'),
    postCanvas: document.getElementById('postCanvas'),
    downloadBtn: document.getElementById('downloadBtn'),
    regenerateBtn: document.getElementById('regenerateBtn'),
    aiBtn: document.getElementById('aiBtn'),
    geminiTextBtn: document.getElementById('geminiTextBtn'),
    captionText: document.getElementById('captionText'),
    copyCaption: document.getElementById('copyCaption')
};

// ============================================
// API FUNCTIONS
// ============================================

async function fetchAPOD() {
    try {
        // Fetch last 5 days of APOD
        const endDate = new Date();
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - 5);

        const response = await fetch(
            `${CONFIG.NASA_APOD_API}?api_key=${CONFIG.NASA_API_KEY}&start_date=${formatDate(startDate)}&end_date=${formatDate(endDate)}`
        );

        if (!response.ok) throw new Error('Failed to fetch APOD');

        const data = await response.json();

        return data
            .filter(item => item.media_type === 'image')
            .map(item => ({
                id: `apod-${item.date}`,
                title: item.title,
                description: item.explanation,
                imageUrl: item.url,
                hdUrl: item.hdurl || item.url,
                date: item.date,
                source: 'nasa',
                sourceLabel: 'NASA APOD'
            }));
    } catch (error) {
        console.error('APOD fetch error:', error);
        return [];
    }
}

async function fetchSpaceNews() {
    try {
        const response = await fetch(
            `${CONFIG.SPACEFLIGHT_NEWS_API}/articles/?limit=10&ordering=-published_at`
        );

        if (!response.ok) throw new Error('Failed to fetch news');

        const data = await response.json();

        return data.results.map(item => ({
            id: `news-${item.id}`,
            title: item.title,
            description: item.summary,
            imageUrl: item.image_url,
            hdUrl: item.image_url,
            date: item.published_at.split('T')[0],
            source: 'news',
            sourceLabel: 'Space News',
            url: item.url
        }));
    } catch (error) {
        console.error('News fetch error:', error);
        return [];
    }
}

async function fetchMarsPhotos() {
    try {
        const response = await fetch(
            `${CONFIG.NASA_MARS_API}?api_key=${CONFIG.NASA_API_KEY}`
        );

        if (!response.ok) throw new Error('Failed to fetch Mars photos');

        const data = await response.json();

        // Get first 5 unique photos
        const photos = data.latest_photos.slice(0, 5);

        return photos.map(item => ({
            id: `mars-${item.id}`,
            title: `Mars Rover - ${item.camera.full_name}`,
            description: `Captured by ${item.rover.name} rover using the ${item.camera.full_name}. Sol ${item.sol} (Mars day ${item.sol} of the mission).`,
            imageUrl: item.img_src.replace('http:', 'https:'),
            hdUrl: item.img_src.replace('http:', 'https:'),
            date: item.earth_date,
            source: 'mars',
            sourceLabel: 'Mars Rover'
        }));
    } catch (error) {
        console.error('Mars photos fetch error:', error);
        return [];
    }
}

// Fetch Reddit r/space and r/spaceporn posts
async function fetchReddit() {
    try {
        // Fetch from both subreddits
        const [spaceRes, spacepornRes] = await Promise.all([
            fetch(`${CONFIG.REDDIT_API}?limit=15`),
            fetch(`${CONFIG.REDDIT_SPACEPORN_API}?limit=10`)
        ]);

        const spaceData = await spaceRes.json();
        const spacepornData = await spacepornRes.json();

        const allPosts = [
            ...spaceData.data.children,
            ...spacepornData.data.children
        ];

        // Filter for image posts only
        const imagePosts = allPosts
            .filter(post => {
                const p = post.data;
                // Check for direct image links or reddit gallery
                return (
                    p.url &&
                    !p.over_18 &&
                    !p.stickied &&
                    (p.url.includes('.jpg') ||
                        p.url.includes('.png') ||
                        p.url.includes('i.redd.it') ||
                        p.url.includes('i.imgur.com') ||
                        p.preview?.images?.[0]?.source?.url)
                );
            })
            .slice(0, 12);

        return imagePosts.map(post => {
            const p = post.data;
            // Get the best image URL
            let imageUrl = p.url;
            if (p.preview?.images?.[0]?.source?.url) {
                imageUrl = p.preview.images[0].source.url.replace(/&amp;/g, '&');
            }

            // Convert reddit timestamp to date
            const date = new Date(p.created_utc * 1000).toISOString().split('T')[0];

            return {
                id: `reddit-${p.id}`,
                title: p.title.length > 100 ? p.title.substring(0, 100) + '...' : p.title,
                description: `🔥 ${p.ups.toLocaleString()} upvotes on r/${p.subreddit}. ${p.num_comments.toLocaleString()} comments. Posted by u/${p.author}.`,
                imageUrl: imageUrl,
                hdUrl: imageUrl,
                date: date,
                source: 'reddit',
                sourceLabel: `Reddit r/${p.subreddit}`,
                url: `https://reddit.com${p.permalink}`
            };
        });
    } catch (error) {
        console.error('Reddit fetch error:', error);
        return [];
    }
}

// Fetch SpaceX launches
async function fetchSpaceX() {
    try {
        const response = await fetch(`${CONFIG.SPACEX_API}/latest`);
        if (!response.ok) throw new Error('Failed to fetch SpaceX data');

        const latest = await response.json();

        // Also fetch upcoming launches
        const upcomingRes = await fetch(`${CONFIG.SPACEX_API}/upcoming`);
        const upcoming = await upcomingRes.json();

        const launches = [latest, ...upcoming.slice(0, 4)];

        return launches
            .filter(launch => launch.links?.flickr?.original?.length > 0 || launch.links?.patch?.large)
            .map(launch => {
                const imageUrl = launch.links?.flickr?.original?.[0] || launch.links?.patch?.large;
                const date = launch.date_utc?.split('T')[0] || new Date().toISOString().split('T')[0];

                return {
                    id: `spacex-${launch.id}`,
                    title: `SpaceX: ${launch.name}`,
                    description: launch.details || `${launch.name} mission. Rocket: ${launch.rocket || 'Falcon 9'}. Flight number: ${launch.flight_number}.`,
                    imageUrl: imageUrl,
                    hdUrl: imageUrl,
                    date: date,
                    source: 'spacex',
                    sourceLabel: 'SpaceX',
                    url: launch.links?.webcast || launch.links?.wikipedia
                };
            });
    } catch (error) {
        console.error('SpaceX fetch error:', error);
        return [];
    }
}

// Fetch James Webb Space Telescope images
async function fetchJWST() {
    try {
        const response = await fetch(
            `${CONFIG.NASA_IMAGES_API}?q=james%20webb%20space%20telescope&media_type=image&year_start=2022`
        );

        if (!response.ok) throw new Error('Failed to fetch JWST images');

        const data = await response.json();
        const items = data.collection.items.slice(0, 10);

        return items
            .filter(item => item.links?.[0]?.href)
            .map(item => {
                const meta = item.data[0];
                return {
                    id: `jwst-${meta.nasa_id}`,
                    title: meta.title,
                    description: meta.description?.substring(0, 300) || 'Image from the James Webb Space Telescope.',
                    imageUrl: item.links[0].href,
                    hdUrl: item.links[0].href,
                    date: meta.date_created?.split('T')[0] || new Date().toISOString().split('T')[0],
                    source: 'jwst',
                    sourceLabel: 'James Webb Telescope'
                };
            });
    } catch (error) {
        console.error('JWST fetch error:', error);
        return [];
    }
}

// Fetch ESA (European Space Agency) content
async function fetchESA() {
    try {
        const response = await fetch(CONFIG.ESA_RSS);

        if (!response.ok) throw new Error('Failed to fetch ESA feed');

        const data = await response.json();

        if (data.status !== 'ok') throw new Error('ESA feed error');

        return data.items
            .filter(item => item.enclosure?.link || item.thumbnail)
            .slice(0, 8)
            .map((item, index) => ({
                id: `esa-${index}-${Date.now()}`,
                title: item.title,
                description: item.description?.replace(/<[^>]*>/g, '').substring(0, 300) || 'News from European Space Agency.',
                imageUrl: item.enclosure?.link || item.thumbnail,
                hdUrl: item.enclosure?.link || item.thumbnail,
                date: new Date(item.pubDate).toISOString().split('T')[0],
                source: 'esa',
                sourceLabel: 'ESA',
                url: item.link
            }));
    } catch (error) {
        console.error('ESA fetch error:', error);
        return [];
    }
}

// Fetch Twitter/X content via Nitter RSS
async function fetchTwitter() {
    const accounts = ['SpaceX', 'NASA', 'Space_Station', 'esa', 'StarshipGazer'];
    const nitterInstances = [
        'https://nitter.net',
        'https://nitter.privacydev.net',
        'https://nitter.moomoo.me',
        'https://nitter.it'
    ];

    const allTweets = [];

    for (const account of accounts.slice(0, 3)) {
        let success = false;

        // Try each instance until one works
        for (const instance of nitterInstances) {
            if (success) break;

            try {
                const rssUrl = `${instance}/${account}/rss`;
                const response = await fetch(
                    `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(rssUrl)}`
                );

                if (!response.ok) continue;

                const data = await response.json();
                if (data.status !== 'ok' || !data.items) continue;

                const tweets = data.items.slice(0, 5).map((item, index) => {
                    const imgMatch = item.content?.match(/<img[^>]+src="([^"]+)"/);
                    let imageUrl = imgMatch ? imgMatch[1] : `https://unavatar.io/twitter/${account}`;

                    // Proxy the image URL if it's from twitter/nitter to avoid CORS/403
                    if (imageUrl.includes('twimg.com') || imageUrl.includes('nitter')) {
                        imageUrl = getProxiedImageUrl(imageUrl);
                    }

                    return {
                        id: `twitter-${account}-${index}-${Date.now()}`,
                        title: `@${account}: ${item.title?.replace(/<[^>]*>/g, '').substring(0, 200)}`,
                        description: item.description?.replace(/<[^>]*>/g, '').substring(0, 300),
                        imageUrl: imageUrl,
                        hdUrl: imageUrl,
                        date: new Date(item.pubDate).toISOString().split('T')[0],
                        source: 'twitter',
                        sourceLabel: `Twitter @${account}`,
                        url: item.link
                    };
                });

                allTweets.push(...tweets);
                success = true;
            } catch (error) {
                console.warn(`Failed to fetch from ${instance} for @${account}`);
            }
        }
    }

    return allTweets;
}

// Generate professional Title and Caption using Gemini
async function generateGeminiText() {
    console.log('Gemini Text generation started');

    if (!CONFIG.GEMINI_API_KEY) {
        alert('Please add your Google Gemini API Key to CONFIG.GEMINI_API_KEY! 🔑');
        return;
    }

    if (!currentItem) {
        alert('No content selected!');
        return;
    }

    const textButton = document.getElementById('geminiTextBtn');
    showToast('✍️ Gemini is writing your post...');

    if (textButton) {
        textButton.disabled = true;
        textButton.innerHTML = '<span>⏳</span> Writing...';
    }

    try {
        const promptText = `
        Create an Instagram-ready title and caption for this space news:
        Topic: "${currentItem.title}"
        Details: "${currentItem.description}"
        
        Requirements:
        1. TITLE: A punchy, all-caps, hook title (max 12 words).
        2. CAPTION: A detailed, informative 3-paragraph explanation (like spaceman.in style).
        3. SOURCE: Mention the source: ${currentItem.sourceLabel}.
        4. CTA: Add "Follow @vamsithecodemaster for more space updates!"
        5. HASHTAGS: Add 10 relevant space/science hashtags.
        
        Format your response exactly as:
        TITLE: [The Title]
        CAPTION: [The Caption]
        `;

        const modelId = 'gemini-2.5-flash-lite'; // Confirmed available model in 2026
        const url = `https://generativelanguage.googleapis.com/v1/models/${modelId}:generateContent?key=${CONFIG.GEMINI_API_KEY}`;

        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ parts: [{ text: promptText }] }]
            })
        });

        if (!response.ok) throw new Error('Gemini Text API Error');

        const data = await response.json();
        const fullText = data.candidates[0].content.parts[0].text;

        // Parse Title and Caption
        const titleMatch = fullText.match(/TITLE:\s*(.*)/i);
        const captionMatch = fullText.match(/CAPTION:\s*([\s\S]*)/i);

        if (titleMatch && titleMatch[1]) {
            currentItem.title = titleMatch[1].toUpperCase();
        }

        if (captionMatch && captionMatch[1]) {
            currentItem.geminiCaption = captionMatch[1].trim();
            elements.captionText.value = currentItem.geminiCaption;
        }

        // Regenerate the post with the new title
        await generatePost();

        showToast('✍️ Gemini Text Applied! ✨');

    } catch (error) {
        console.error('Gemini Text error:', error);
        showToast('Text generation failed. Proceeding with defaults. 😕');
    } finally {
        if (textButton) {
            textButton.disabled = false;
            textButton.innerHTML = '<span>✍️</span> Gemini Text';
        }
    }
}

// Generate new image using STRICTLY Gemini Nano Banana (Google Gemini AI)
async function generateAIImage() {
    console.log('Gemini Nano Banana Art generation started');

    // Check for API Key
    if (!CONFIG.GEMINI_API_KEY || CONFIG.GEMINI_API_KEY === '') {
        alert('Please add your Google Gemini API Key to CONFIG.GEMINI_API_KEY at the top of app.js! 🔑');
        return;
    }

    if (!currentItem) {
        alert('No content selected! Please select a post first.');
        return;
    }

    const aiButton = document.getElementById('aiBtn');
    showToast('✨ Gemini Nano Banana is dreaming up an image...');

    if (aiButton) {
        aiButton.disabled = true;
        aiButton.innerHTML = '<span>⏳</span> Gemini Thinking...';
    }

    try {
        // High quality space prompt engineering for Gemini
        const baseTitle = currentItem.title.replace(/[^a-zA-Z0-9\s]/g, '').substring(0, 150);
        const promptText = `Generate a cinematic, hyper-realistic space photograph for: ${baseTitle}. Style: NASA professional, 8k resolution, cosmic lighting, breathtaking detail.`;

        // Call Gemini REST API for Image Generation
        const modelId = 'gemini-2.5-flash-lite';
        const url = `https://generativelanguage.googleapis.com/v1/models/${modelId}:generateContent?key=${CONFIG.GEMINI_API_KEY}`;

        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                contents: [{
                    parts: [{ text: promptText }]
                }],
                generationConfig: {
                    temperature: 0.9,
                    topP: 1.0,
                    maxOutputTokens: 2048
                }
            })
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error?.message || 'Gemini API Error');
        }

        const data = await response.json();

        // Extract image from Gemini response
        // Note: Gemini Image model returns a base64 encoded image in the response parts
        const imagePart = data.candidates?.[0]?.content?.parts?.find(p => p.inlineData || p.fileData);

        if (!imagePart) {
            throw new Error('No image was generated by Gemini. Check your prompt or API status.');
        }

        let imageUrl;
        if (imagePart.inlineData) {
            imageUrl = `data:${imagePart.inlineData.mimeType};base64,${imagePart.inlineData.data}`;
        } else {
            throw new Error('Unsupported image response format from Gemini.');
        }

        console.log('Gemini Nano Banana Art generated successfully');

        // Update item with the new Gemini Art
        currentItem.imageUrl = imageUrl;
        currentItem.hdUrl = imageUrl;
        currentItem.isAI = true;

        // Load it into the canvas
        await generatePost();

        showToast('✨ Gemini Art Generated! 🍌');

    } catch (error) {
        console.error('Gemini Art error:', error);
        alert('Gemini Art Error: ' + error.message);
        showToast('Gemini AI failed to respond. Check your API key! ❌');
    } finally {
        if (aiButton) {
            aiButton.disabled = false;
            aiButton.innerHTML = '<span>✨</span> Gemini Art';
        }
    }
}

// ============================================
// UI FUNCTIONS
// ============================================

function showLoading() {
    elements.loadingState.classList.remove('hidden');
    elements.contentGrid.innerHTML = '';
}

function hideLoading() {
    elements.loadingState.classList.add('hidden');
}

function getActiveFilters() {
    const filters = [];
    document.querySelectorAll('.filter-chip').forEach(chip => {
        if (chip.classList.contains('active')) {
            filters.push(chip.dataset.source);
        }
    });
    return filters;
}

function renderContentGrid(items) {
    if (items.length === 0) {
        elements.contentGrid.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">🌌</div>
                <h3>No content found</h3>
                <p>Try selecting different sources or check your internet connection.</p>
            </div>
        `;
        return;
    }

    elements.contentGrid.innerHTML = items.map(item => `
        <div class="content-card" data-id="${item.id}">
            <div class="card-image">
                <img src="${item.imageUrl}" alt="${item.title}" loading="lazy" onerror="this.src='https://images.unsplash.com/photo-1462331940025-496dfbfc7564?w=800'">
                <span class="card-source ${item.source}">${item.sourceLabel}</span>
            </div>
            <div class="card-content">
                <h3 class="card-title">${item.title}</h3>
                <p class="card-description">${item.description}</p>
                <div class="card-footer">
                    <span class="card-date">${formatDisplayDate(item.date)}</span>
                    <button class="create-post-btn" data-id="${item.id}">
                        <span>✨</span> Create Post
                    </button>
                </div>
            </div>
        </div>
    `).join('');

    // Add click handlers
    document.querySelectorAll('.create-post-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const id = btn.dataset.id;
            const item = contentItems.find(i => i.id === id);
            if (item) openPostModal(item);
        });
    });
}

// ============================================
// POST GENERATION
// ============================================

function openPostModal(item) {
    currentItem = item;
    currentTemplate = Math.floor(Math.random() * POST_TEMPLATES.length);

    elements.postModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';

    generatePost();
    generateCaption();
}

function closePostModal() {
    elements.postModal.classList.add('hidden');
    document.body.style.overflow = '';
    currentItem = null;
}

async function generatePost() {
    const canvas = elements.postCanvas;
    const ctx = canvas.getContext('2d');
    const template = POST_TEMPLATES[currentTemplate];

    // Clear canvas
    ctx.clearRect(0, 0, 1080, 1080);

    // Draw gradient background
    const gradient = ctx.createLinearGradient(0, 0, 1080, 1080);
    gradient.addColorStop(0, template.gradient[0]);
    gradient.addColorStop(1, template.gradient[1]);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 1080, 1080);

    // Load and draw image
    try {
        const img = await loadImage(currentItem.imageUrl);

        // Draw image with overlay
        const imgSize = 900;
        const imgX = (1080 - imgSize) / 2;
        const imgY = 90;

        // Draw image container shadow
        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
        ctx.shadowBlur = 40;
        ctx.shadowOffsetY = 20;

        // Draw rounded rectangle for image
        ctx.beginPath();
        roundRect(ctx, imgX, imgY, imgSize, imgSize * 0.65, 20);
        ctx.fill(); // Fill with background gradient first
        ctx.clip();

        // Draw image to fit
        const aspectRatio = img.width / img.height;
        let drawWidth, drawHeight, drawX, drawY;

        const containerHeight = imgSize * 0.65;
        if (aspectRatio > imgSize / containerHeight) {
            drawHeight = containerHeight;
            drawWidth = drawHeight * aspectRatio;
            drawX = imgX - (drawWidth - imgSize) / 2;
            drawY = imgY;
        } else {
            drawWidth = imgSize;
            drawHeight = drawWidth / aspectRatio;
            drawX = imgX;
            drawY = imgY - (drawHeight - containerHeight) / 2;
        }

        ctx.drawImage(img, drawX, drawY, drawWidth, drawHeight);
        ctx.restore();

    } catch (error) {
        console.error('Final Image load error:', error);
        // If image fails completely, fill with a darker color
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        roundRect(ctx, 90, 90, 900, 585, 20);
        ctx.fill();
    }

    // Draw title (Dynamic styling based on spaceman.in)
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.font = '900 68px Inter, sans-serif';

    const titleText = currentItem.title.toUpperCase();
    const maxWidth = 960;
    const titleX = 60;
    const titleY = 780;

    // Word wrap title
    const words = titleText.split(' ');
    let lines = [];
    let currentLine = '';

    words.forEach(word => {
        const testLine = currentLine + word + ' ';
        const metrics = ctx.measureText(testLine);
        if (metrics.width > maxWidth && currentLine !== '') {
            lines.push(currentLine.trim());
            currentLine = word + ' ';
        } else {
            currentLine = testLine;
        }
    });
    lines.push(currentLine.trim());

    // Highlight the last word or specific terms
    lines.slice(0, 3).forEach((line, i) => {
        const lineY = titleY + (i * 85);

        // Draw Shadow for readability
        ctx.shadowColor = 'rgba(0,0,0,0.5)';
        ctx.shadowBlur = 10;
        ctx.shadowOffsetY = 5;

        // Custom color logic: highlight the last word of the title in cyan
        if (i === lines.length - 1 || (lines.length > 3 && i === 2)) {
            const wordsInLine = line.split(' ');
            let currentX = titleX;

            wordsInLine.forEach((word, index) => {
                const isLastWord = index === wordsInLine.length - 1;
                ctx.fillStyle = isLastWord ? '#00e5ff' : '#ffffff';
                ctx.fillText(word + ' ', currentX, lineY);
                currentX += ctx.measureText(word + ' ').width;
            });
        } else {
            ctx.fillStyle = '#ffffff';
            ctx.fillText(line, titleX, lineY);
        }
    });

    // Reset shadow
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    // Draw source and date (Left-aligned to match title)
    const sourceY = titleY + (lines.length * 85) + 20;
    ctx.textAlign = 'left';
    ctx.font = '600 32px Inter, sans-serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.fillText(`${currentItem.sourceLabel}`, titleX, sourceY);

    ctx.font = '400 24px Inter, sans-serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.fillText(formatDisplayDate(currentItem.date), titleX, sourceY + 45);

    // Draw professional Watermark (Bottom Left style)
    ctx.font = '900 40px Inter, sans-serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.fillText('🚀 vamsithecodemaster', titleX, 1040);

    // Simple Astronaut Icon (Bottom Left, like the logo in photo)
    ctx.beginPath();
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.arc(titleX + 20, 1030, 15, 0, Math.PI * 2);
    ctx.stroke();
}

function generateCaption() {
    // Get random hashtags (8-12)
    const numHashtags = 8 + Math.floor(Math.random() * 5);
    const shuffledHashtags = [...HASHTAGS].sort(() => Math.random() - 0.5);
    const selectedHashtags = shuffledHashtags.slice(0, numHashtags);

    // Create caption
    const caption = `${getEmoji()} ${currentItem.title}

${truncateText(currentItem.description, 280)}

📅 ${formatDisplayDate(currentItem.date)}
📡 Source: ${currentItem.sourceLabel}

${selectedHashtags.join(' ')}

🚀 Follow for daily space content!`;

    elements.captionText.value = caption;
}

function regeneratePost() {
    currentTemplate = (currentTemplate + 1) % POST_TEMPLATES.length;
    generatePost();
}

function downloadPost() {
    const canvas = elements.postCanvas;
    const link = document.createElement('a');
    link.download = `spacepost-${currentItem.id}-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();

    showToast('Image downloaded! 🎉');
}

function copyCaption() {
    navigator.clipboard.writeText(elements.captionText.value);
    showToast('Caption copied! 📋');
}

// ============================================
// UTILITY FUNCTIONS
// ============================================

function formatDate(date) {
    return date.toISOString().split('T')[0];
}

function formatDisplayDate(dateStr) {
    const options = { year: 'numeric', month: 'short', day: 'numeric' };
    return new Date(dateStr).toLocaleDateString('en-US', options);
}

function truncateText(text, maxLength) {
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength).trim() + '...';
}

function getEmoji() {
    const emojis = ['🌌', '🚀', '✨', '🌟', '🪐', '🌙', '☄️', '🛸', '🔭', '🌠'];
    return emojis[Math.floor(Math.random() * emojis.length)];
}

// Helper to get proxied image URL to bypass CORS issues
function getProxiedImageUrl(url) {
    if (!url) return '';
    // Don't proxy if already proxied or local
    if (url.includes('images.weserv.nl') || url.startsWith('data:') || url.startsWith('blob:') || url.includes('unsplash.com')) {
        return url;
    }
    // Use weserv.nl as CORS proxy
    return `https://images.weserv.nl/?url=${encodeURIComponent(url)}`;
}

function loadImage(src) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = (err) => {
            console.warn(`Failed to load image: ${src}. Trying fallback...`);
            // Try fallback to random space image if it fails
            if (!src.includes('unsplash.com')) {
                const fallback = `https://images.unsplash.com/photo-1462331940025-496dfbfc7564?w=1080`;
                const fallbackImg = new Image();
                fallbackImg.crossOrigin = 'anonymous';
                fallbackImg.onload = () => resolve(fallbackImg);
                fallbackImg.onerror = reject;
                fallbackImg.src = fallback;
            } else {
                reject(err);
            }
        };
        img.src = getProxiedImageUrl(src);
    });
}

function roundRect(ctx, x, y, width, height, radius) {
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
}

function showToast(message) {
    // Remove existing toast
    const existingToast = document.querySelector('.toast');
    if (existingToast) existingToast.remove();

    // Create new toast
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    document.body.appendChild(toast);

    // Show toast
    setTimeout(() => toast.classList.add('show'), 10);

    // Hide and remove
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 400);
    }, 2500);
}

// ============================================
// EVENT LISTENERS
// ============================================

// Fetch button
elements.fetchBtn.addEventListener('click', async () => {
    const filters = getActiveFilters();

    if (filters.length === 0) {
        showToast('Please select at least one source! 🔍');
        return;
    }

    showLoading();

    const promises = [];

    if (filters.includes('apod')) promises.push(fetchAPOD());
    if (filters.includes('news')) promises.push(fetchSpaceNews());
    if (filters.includes('mars')) promises.push(fetchMarsPhotos());
    if (filters.includes('reddit')) promises.push(fetchReddit());
    if (filters.includes('spacex')) promises.push(fetchSpaceX());
    if (filters.includes('jwst')) promises.push(fetchJWST());
    if (filters.includes('esa')) promises.push(fetchESA());
    if (filters.includes('twitter')) promises.push(fetchTwitter());

    try {
        const results = await Promise.all(promises);
        contentItems = results.flat();

        // Sort by date (newest first)
        contentItems.sort((a, b) => new Date(b.date) - new Date(a.date));

        hideLoading();
        renderContentGrid(contentItems);

        if (contentItems.length > 0) {
            showToast(`Found ${contentItems.length} cosmic updates! ✨`);
        }
    } catch (error) {
        console.error('Fetch error:', error);
        hideLoading();
        showToast('Failed to fetch content. Please try again. 😞');
    }
});

// Filter chips
document.querySelectorAll('.filter-chip').forEach(chip => {
    chip.addEventListener('click', () => {
        chip.classList.toggle('active');
    });
});

// Modal controls
elements.closeModal.addEventListener('click', closePostModal);
elements.postModal.querySelector('.modal-overlay').addEventListener('click', closePostModal);

// Post actions
elements.downloadBtn.addEventListener('click', downloadPost);
elements.regenerateBtn.addEventListener('click', regeneratePost);
elements.copyCaption.addEventListener('click', copyCaption);

// AI Art generation
if (elements.aiBtn) {
    elements.aiBtn.addEventListener('click', generateAIImage);
}

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !elements.postModal.classList.contains('hidden')) {
        closePostModal();
    }
});

// ============================================
// INITIAL RENDER
// ============================================

// Show empty state initially
renderContentGrid([]);

// Expose functions to window so onclick can access them
window.generateAIImage = generateAIImage;
window.generateGeminiText = generateGeminiText;

console.log('🚀 SpacePost initialized!');
