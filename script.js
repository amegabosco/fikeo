// Hand-Drawn Location Map - Interactive Features

document.addEventListener('DOMContentLoaded', function() {
    // Get all waypoint elements
    const waypoints = document.querySelectorAll('.waypoint');
    const infoPanel = document.getElementById('infoPanel');
    const waypointName = document.getElementById('waypointName');
    const waypointInfo = document.getElementById('waypointInfo');

    // Add click event listeners to each waypoint
    waypoints.forEach(waypoint => {
        waypoint.addEventListener('click', function() {
            // Remove active class from all waypoints
            waypoints.forEach(w => w.classList.remove('active'));

            // Add active class to clicked waypoint
            this.classList.add('active');

            // Get waypoint data
            const name = this.getAttribute('data-name');
            const info = this.getAttribute('data-info');

            // Update info panel
            updateInfoPanel(name, info);

            // Add animation to info panel
            infoPanel.classList.add('active');
            setTimeout(() => {
                infoPanel.classList.remove('active');
            }, 300);
        });

        // Add hover effect
        waypoint.addEventListener('mouseenter', function() {
            const marker = this.querySelector('.waypoint-marker');
            if (marker && !marker.classList.contains('current')) {
                marker.style.transform = 'scale(1.2)';
            }
        });

        waypoint.addEventListener('mouseleave', function() {
            const marker = this.querySelector('.waypoint-marker');
            if (marker && !marker.classList.contains('current')) {
                marker.style.transform = 'scale(1)';
            }
        });
    });

    // Function to update info panel
    function updateInfoPanel(name, info) {
        waypointName.textContent = name;
        waypointInfo.textContent = info;
    }

    // Add keyboard navigation
    document.addEventListener('keydown', function(e) {
        const activeWaypoint = document.querySelector('.waypoint.active');
        const waypointArray = Array.from(waypoints);

        if (!activeWaypoint && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
            // If no waypoint is active, activate the first one
            waypoints[0].click();
            return;
        }

        if (activeWaypoint) {
            const currentIndex = waypointArray.indexOf(activeWaypoint);
            let nextIndex;

            if (e.key === 'ArrowRight') {
                // Move to next waypoint
                nextIndex = (currentIndex + 1) % waypointArray.length;
                waypointArray[nextIndex].click();
            } else if (e.key === 'ArrowLeft') {
                // Move to previous waypoint
                nextIndex = (currentIndex - 1 + waypointArray.length) % waypointArray.length;
                waypointArray[nextIndex].click();
            }
        }
    });

    // Add smooth zoom effect on double-click
    const mapContainer = document.querySelector('.map-container');
    let isZoomed = false;

    mapContainer.addEventListener('dblclick', function() {
        if (!isZoomed) {
            this.style.transform = 'scale(1.3)';
            this.style.cursor = 'zoom-out';
            isZoomed = true;
        } else {
            this.style.transform = 'scale(1)';
            this.style.cursor = 'default';
            isZoomed = false;
        }
    });

    // Add transition for zoom
    mapContainer.style.transition = 'transform 0.3s ease';

    // Initialize with current location info
    const currentLocation = document.querySelector('.current-location');
    if (currentLocation) {
        setTimeout(() => {
            currentLocation.click();
        }, 500);
    }

    // Add drawing animation effect
    animateStreets();

    // Console welcome message
    console.log('%c🗺️ Hand-Drawn Location Map', 'font-size: 20px; color: #3498db; font-weight: bold;');
    console.log('%cClick on waypoints to explore!', 'font-size: 14px; color: #2c3e50;');
    console.log('%cKeyboard: Arrow keys to navigate | Double-click to zoom', 'font-size: 12px; color: #7f8c8d;');
});

// Function to animate street drawing
function animateStreets() {
    const streets = document.querySelectorAll('.street, .side-street');
    streets.forEach((street, index) => {
        const length = street.getTotalLength();
        street.style.strokeDasharray = length;
        street.style.strokeDashoffset = length;
        street.style.animation = `drawStreet 2s ease-in-out ${index * 0.3}s forwards`;
    });
}

// Add CSS animation keyframe dynamically
const style = document.createElement('style');
style.textContent = `
    @keyframes drawStreet {
        to {
            stroke-dashoffset: 0;
        }
    }
`;
document.head.appendChild(style);

// Add touch support for mobile devices
if ('ontouchstart' in window) {
    const waypoints = document.querySelectorAll('.waypoint');
    waypoints.forEach(waypoint => {
        waypoint.addEventListener('touchstart', function(e) {
            e.preventDefault();
            this.click();
        });
    });
}

// Utility function to add new waypoints dynamically (for future use)
function addWaypoint(x, y, name, info, icon = null) {
    const svg = document.getElementById('map');
    const waypointsGroup = document.getElementById('waypoints');

    const waypointGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    waypointGroup.classList.add('waypoint');
    waypointGroup.setAttribute('data-name', name);
    waypointGroup.setAttribute('data-info', info);

    const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    circle.setAttribute('cx', x);
    circle.setAttribute('cy', y);
    circle.setAttribute('r', '15');
    circle.classList.add('waypoint-marker');

    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('x', x);
    text.setAttribute('y', y - 25);
    text.classList.add('waypoint-label');
    text.textContent = name;

    waypointGroup.appendChild(circle);
    waypointGroup.appendChild(text);
    waypointsGroup.appendChild(waypointGroup);

    // Re-initialize event listeners
    initializeWaypoint(waypointGroup);
}

// Initialize single waypoint (helper function)
function initializeWaypoint(waypoint) {
    waypoint.addEventListener('click', function() {
        const name = this.getAttribute('data-name');
        const info = this.getAttribute('data-info');
        document.getElementById('waypointName').textContent = name;
        document.getElementById('waypointInfo').textContent = info;
    });
}
