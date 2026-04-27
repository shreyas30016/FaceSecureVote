# FaceSecure Vote

AI-powered digital voting system with face recognition.

## Quick Start (Frontend Only)
You can run the application entirely offline in your browser:
1. Navigate to the `frontend/pages/` directory.
2. Open `index.html` in Google Chrome or any modern browser.
3. Use the system as a demo. Data will be saved to your browser's `localStorage`.
4. To access the Admin Dashboard, click "Admin" on the index page or open `admin.html`. The default PIN is `1234`.

## Full Stack Setup (with Python Backend)
To run the connected system with the Flask server and SQLite database:
1. Make sure Python 3.10+ is installed.
2. Run `run_project.bat` to install dependencies and start the backend on port 5000.
3. Open `frontend/pages/index.html` as before, and it will (optionally) communicate with `http://localhost:5000/api`.

## Features
- **Face Liveness Detection**: Challenge-based liveness verification (smile, blink, head turn).
- **Face Authentication**: Euclidean distance duplicate checking and matching using face-api.js.
- **Blockchain Verification**: Vote blocks linked with SHA-256 / FNV-1a hashes.
- **Geofencing**: Blocks voters outside the allowed election radius.
- **Admin Dashboard**: Live chart results, voter logs, security alerts, and full CRUD for candidates.

## Technology Stack
- **Frontend**: HTML5, CSS3 Variables, Vanilla JS, Chart.js, QRCode.js, Face-API.js
- **Backend**: Python, Flask, SQLAlchemy, SQLite
- **Face External Systems**: Stubs for AWS Rekognition & Azure Face API
