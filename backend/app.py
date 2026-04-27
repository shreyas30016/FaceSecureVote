from flask import Flask, jsonify
from flask_cors import CORS
from dotenv import load_dotenv
import os
import sys
import logging
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address

# Configure Python Logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s [%(levelname)s] %(name)s - %(message)s',
    handlers=[logging.StreamHandler(sys.stdout)]
)
logger = logging.getLogger(__name__)

# Ensure the parent directory is in the system path so 'backend' module is found
current_dir = os.path.dirname(os.path.abspath(__file__))
parent_dir = os.path.abspath(os.path.join(current_dir, '..'))
if parent_dir not in sys.path:
    sys.path.insert(0, parent_dir)

from backend.database.db import init_db
from backend.routes.auth_routes import auth_bp
from backend.routes.vote_routes import vote_bp
from backend.routes.admin_routes import admin_bp
from backend.routes.face_routes import face_bp

# Load env variables
load_dotenv()

def create_app():
    app = Flask(__name__)
    app.config['SECRET_KEY'] = os.getenv('SECRET_KEY', 'default_secret')
    
    # Enable CORS
    CORS(app)
    
    from flask import request

    # Initialize Rate Limiter (Memory Storage for local)
    limiter = Limiter(
        get_remote_address,
        app=app,
        default_limits=["200 per day", "50 per hour"],
        storage_uri="memory://",
        default_limits_exempt_when=lambda: getattr(request, 'method', None) == 'OPTIONS'
    )
    app.limiter = limiter
    
    # Initialize DB
    init_db(app)
    
    # Register blueprints
    app.register_blueprint(auth_bp, url_prefix='/api/auth')
    app.register_blueprint(vote_bp, url_prefix='/api/vote')
    app.register_blueprint(admin_bp, url_prefix='/api/admin')
    app.register_blueprint(face_bp, url_prefix='/api/face')
    
    @app.route('/api/health', methods=['GET'])
    def health_check():
        return jsonify({"status": "ok", "message": "FaceSecure Vote API running"})
        
    @app.errorhandler(Exception)
    def handle_exception(e):
        logger.error(f"Global Error Catch: {str(e)}")
        if hasattr(e, 'code'):
            return jsonify({"status": "error", "message": getattr(e, 'description', str(e))}), e.code
        return jsonify({"status": "error", "message": "Internal Server Error"}), 500

    return app

if __name__ == '__main__':
    app = create_app()
    port = int(os.getenv('PORT', 5000))
    # Run the app
    app.run(host='0.0.0.0', port=port, debug=os.getenv('FLASK_ENV') == 'development')
