class NapkinMap {
    constructor() {
        this.canvas = document.getElementById('mapCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.userLocation = null;
        this.streets = [];
        this.scale = 100000; // pixels per degree
        this.offsetX = 0;
        this.offsetY = 0;
        this.isDragging = false;
        this.lastX = 0;
        this.lastY = 0;

        this.setupCanvas();
        this.setupEventListeners();
        this.init();
    }

    setupCanvas() {
        const dpr = window.devicePixelRatio || 1;
        this.canvas.width = window.innerWidth * dpr;
        this.canvas.height = window.innerHeight * dpr;
        this.canvas.style.width = window.innerWidth + 'px';
        this.canvas.style.height = window.innerHeight + 'px';
        this.ctx.scale(dpr, dpr);
    }

    setupEventListeners() {
        window.addEventListener('resize', () => this.setupCanvas());

        // Touch and mouse events for panning
        this.canvas.addEventListener('mousedown', (e) => this.startDrag(e.clientX, e.clientY));
        this.canvas.addEventListener('mousemove', (e) => this.drag(e.clientX, e.clientY));
        this.canvas.addEventListener('mouseup', () => this.endDrag());
        this.canvas.addEventListener('mouseleave', () => this.endDrag());

        this.canvas.addEventListener('touchstart', (e) => {
            e.preventDefault();
            const touch = e.touches[0];
            this.startDrag(touch.clientX, touch.clientY);
        });
        this.canvas.addEventListener('touchmove', (e) => {
            e.preventDefault();
            const touch = e.touches[0];
            this.drag(touch.clientX, touch.clientY);
        });
        this.canvas.addEventListener('touchend', () => this.endDrag());

        // Control buttons
        document.getElementById('recenterBtn').addEventListener('click', () => {
            this.offsetX = 0;
            this.offsetY = 0;
            this.draw();
        });

        document.getElementById('refreshBtn').addEventListener('click', () => {
            if (this.userLocation) {
                this.fetchStreets(this.userLocation.lat, this.userLocation.lon);
            }
        });
    }

    startDrag(x, y) {
        this.isDragging = true;
        this.lastX = x;
        this.lastY = y;
    }

    drag(x, y) {
        if (!this.isDragging) return;
        const dx = x - this.lastX;
        const dy = y - this.lastY;
        this.offsetX += dx;
        this.offsetY += dy;
        this.lastX = x;
        this.lastY = y;
        this.draw();
    }

    endDrag() {
        this.isDragging = false;
    }

    async init() {
        try {
            const position = await this.getLocation();
            this.userLocation = {
                lat: position.coords.latitude,
                lon: position.coords.longitude
            };

            await this.fetchStreets(this.userLocation.lat, this.userLocation.lon);

            document.getElementById('loading').classList.add('hidden');
            document.getElementById('controls').classList.remove('hidden');

            this.draw();
        } catch (error) {
            this.showError(error.message);
        }
    }

    getLocation() {
        return new Promise((resolve, reject) => {
            if (!navigator.geolocation) {
                reject(new Error('Geolocation is not supported by your browser'));
                return;
            }

            navigator.geolocation.getCurrentPosition(resolve, (error) => {
                let message = 'Unable to get your location';
                if (error.code === error.PERMISSION_DENIED) {
                    message = 'Location permission denied. Please enable location access.';
                }
                reject(new Error(message));
            });
        });
    }

    async fetchStreets(lat, lon) {
        const radius = 0.005; // roughly 500m
        const bbox = `${lat - radius},${lon - radius},${lat + radius},${lon + radius}`;

        const query = `
            [out:json][timeout:25];
            (
                way["highway"]["highway"!~"footway|path|steps|pedestrian|cycleway|track|service"]
                    (${lat - radius},${lon - radius},${lat + radius},${lon + radius});
            );
            out geom;
        `;

        const url = `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(query)}`;

        try {
            const response = await fetch(url);
            const data = await response.json();
            this.streets = data.elements;
        } catch (error) {
            console.error('Error fetching streets:', error);
            this.streets = [];
        }
    }

    showError(message) {
        document.getElementById('loading').classList.add('hidden');
        document.getElementById('error').classList.remove('hidden');
        document.getElementById('error-message').textContent = message;
    }

    // Convert lat/lon to canvas coordinates
    toCanvas(lat, lon) {
        const x = (lon - this.userLocation.lon) * this.scale + this.canvas.width / 2 + this.offsetX;
        const y = (this.userLocation.lat - lat) * this.scale + this.canvas.height / 2 + this.offsetY;
        return { x, y };
    }

    // Add hand-drawn wobble to line
    drawWobblyLine(x1, y1, x2, y2) {
        const segments = 5;
        const wobble = 2;

        this.ctx.beginPath();
        this.ctx.moveTo(x1, y1);

        for (let i = 1; i <= segments; i++) {
            const t = i / segments;
            const x = x1 + (x2 - x1) * t + (Math.random() - 0.5) * wobble;
            const y = y1 + (y2 - y1) * t + (Math.random() - 0.5) * wobble;
            this.ctx.lineTo(x, y);
        }

        this.ctx.stroke();
    }

    // Draw arrow for street direction
    drawArrow(x1, y1, x2, y2) {
        const angle = Math.atan2(y2 - y1, x2 - x1);
        const arrowLength = 10;
        const arrowWidth = 5;

        const midX = (x1 + x2) / 2;
        const midY = (y1 + y2) / 2;

        this.ctx.beginPath();
        this.ctx.moveTo(
            midX - arrowLength * Math.cos(angle - Math.PI / 6),
            midY - arrowLength * Math.sin(angle - Math.PI / 6)
        );
        this.ctx.lineTo(midX, midY);
        this.ctx.lineTo(
            midX - arrowLength * Math.cos(angle + Math.PI / 6),
            midY - arrowLength * Math.sin(angle + Math.PI / 6)
        );
        this.ctx.stroke();
    }

    draw() {
        const ctx = this.ctx;
        const width = this.canvas.width;
        const height = this.canvas.height;

        // Clear canvas with napkin color
        ctx.fillStyle = '#f5f5dc';
        ctx.fillRect(0, 0, width, height);

        // Draw streets with hand-drawn style
        ctx.strokeStyle = '#333';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        this.streets.forEach(street => {
            if (!street.geometry) return;

            const isOneWay = street.tags && street.tags.oneway === 'yes';

            for (let i = 0; i < street.geometry.length - 1; i++) {
                const p1 = this.toCanvas(street.geometry[i].lat, street.geometry[i].lon);
                const p2 = this.toCanvas(street.geometry[i + 1].lat, street.geometry[i + 1].lon);

                this.drawWobblyLine(p1.x, p1.y, p2.x, p2.y);

                if (isOneWay && i % 2 === 0) {
                    this.drawArrow(p1.x, p1.y, p2.x, p2.y);
                }
            }
        });

        // Draw "You are here" marker
        if (this.userLocation) {
            const pos = this.toCanvas(this.userLocation.lat, this.userLocation.lon);

            // Red circle
            ctx.fillStyle = '#e74c3c';
            ctx.beginPath();
            ctx.arc(pos.x, pos.y, 12, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = '#c0392b';
            ctx.lineWidth = 3;
            ctx.stroke();

            // White center
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            ctx.arc(pos.x, pos.y, 5, 0, Math.PI * 2);
            ctx.fill();

            // Label
            ctx.fillStyle = '#333';
            ctx.font = 'bold 14px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('You are here', pos.x, pos.y - 20);
        }
    }
}

// Start the app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    new NapkinMap();
});
